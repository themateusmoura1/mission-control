/**
 * Server-side in-memory store for Aiko update payloads + dashboard mutations.
 *
 * Two data flows:
 *   1. Aiko → Dashboard: POST /api/aiko-update writes the current system state
 *   2. Dashboard → Aiko: POST /api/dashboard-action creates tasks and escalates priority
 *      Aiko remains the orchestrator; dashboard input is advisory/control-light, not stage-authoritative
 */

import type { Task, Agent, TaskLog, Priority } from '@aiko/shared';
import seedData from '@/data/aiko-export.json';

export interface AikoUpdatePayload {
  exported_at: string;
  version: string;
  source: string;
  tasks: Task[];
  agents: Agent[];
  meta: Record<string, unknown>;
}

export interface DashboardAction {
  type: 'create_task' | 'escalate_priority' | 'update_task';
  task_id?: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

interface StoreState {
  payload: AikoUpdatePayload;
  receivedAt: string | null;
}

// Priority hierarchy for escalation enforcement
const PRIORITY_RANK: Record<Priority, number> = {
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

// Synthesise initial logs from task status summaries
function synthesiseLogs(tasks: Task[]): TaskLog[] {
  return tasks
    .filter((t) => t.status_summary)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .map((t, i) => ({
      id: `l-seed-${i}`,
      task_run_id: t.last_run_id ?? '',
      timestamp: t.updated_at,
      level: 'info' as const,
      message: `#${t.task_number} ${t.title} — ${t.status_summary}`,
    }));
}

const store: StoreState = {
  payload: seedData as AikoUpdatePayload,
  receivedAt: null,
};

// Dashboard-created tasks (persisted until Aiko pushes an update that includes them)
let dashboardTasks: Task[] = [];

// Priority overrides from dashboard (task_id → new priority)
let priorityOverrides: Map<string, Priority> = new Map();

// Pending actions queue (Aiko polls this to see what the dashboard user did)
let pendingActions: DashboardAction[] = [];

// Activity logs
let activityLogs: TaskLog[] = [];

function addLog(level: TaskLog['level'], message: string): void {
  activityLogs = [
    {
      id: `l-activity-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      task_run_id: '',
      timestamp: new Date().toISOString(),
      level,
      message,
    },
    ...activityLogs,
  ].slice(0, 100);
}

// ── Aiko → Dashboard ────────────────────────────────────────────────────────

export function setLatestPayload(payload: AikoUpdatePayload): void {
  store.payload = payload;
  store.receivedAt = new Date().toISOString();

  // Remove dashboard tasks that Aiko has now absorbed (matching by title or id)
  const aikoTaskIds = new Set(payload.tasks.map((t) => t.id));
  const aikoTaskTitles = new Set(payload.tasks.map((t) => t.title.toLowerCase()));
  dashboardTasks = dashboardTasks.filter(
    (dt) => !aikoTaskIds.has(dt.id) && !aikoTaskTitles.has(dt.title.toLowerCase()),
  );

  // Clear priority overrides that Aiko has acknowledged
  for (const task of payload.tasks) {
    priorityOverrides.delete(task.id);
  }

  addLog('info', `Aiko update received — ${payload.tasks.length} tasks, ${payload.agents.length} agents`);
}

export function getLatestPayload(): AikoUpdatePayload {
  return store.payload;
}

export function getLastReceivedAt(): string | null {
  return store.receivedAt;
}

// ── Dashboard → Aiko ────────────────────────────────────────────────────────

export function createDashboardTask(input: {
  title: string;
  description?: string | null;
  priority?: Priority;
  auto_run?: boolean;
}): Task {
  const allTasks = getMergedTasks();
  const nextNumber = Math.max(...allTasks.map((t) => t.task_number), 0) + 1;
  const now = new Date().toISOString();

  const task: Task = {
    id: `t-dash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    task_number: nextNumber,
    title: input.title,
    description: input.description ?? null,
    stage: 'inbox',
    priority: input.priority ?? 'medium',
    assigned_agent: null,
    repo: null,
    workspace: null,
    auto_run: false,
    acceptance_criteria: null,
    constraints: null,
    created_by: 'dashboard',
    created_at: now,
    updated_at: now,
    status_summary: null,
    last_run_id: null,
  };

  dashboardTasks = [task, ...dashboardTasks];

  // Queue action for Aiko to pick up
  pendingActions.push({
    type: 'create_task',
    task_id: task.id,
    payload: { ...task },
    timestamp: now,
  });

  addLog('info', `Task #${task.task_number} "${task.title}" created from dashboard`);
  store.receivedAt = now; // trigger polling change detection

  return task;
}

export function escalatePriority(taskId: string, newPriority: Priority): Task | null {
  const allTasks = getMergedTasks();
  const task = allTasks.find((t) => t.id === taskId);
  if (!task) return null;

  const currentRank = PRIORITY_RANK[task.priority];
  const newRank = PRIORITY_RANK[newPriority];

  // Only allow escalation (higher priority), not de-escalation
  if (newRank <= currentRank) return null;

  priorityOverrides.set(taskId, newPriority);
  const now = new Date().toISOString();

  // Queue action for Aiko
  pendingActions.push({
    type: 'escalate_priority',
    task_id: taskId,
    payload: { from: task.priority, to: newPriority },
    timestamp: now,
  });

  addLog('warn', `Task #${task.task_number} priority escalated: ${task.priority} → ${newPriority}`);
  store.receivedAt = now; // trigger polling change detection

  return { ...task, priority: newPriority, updated_at: now };
}

export function deleteDashboardTask(taskId: string): boolean {
  const task = dashboardTasks.find((t) => t.id === taskId);
  if (!task) return false;

  dashboardTasks = dashboardTasks.filter((t) => t.id !== taskId);
  pendingActions = pendingActions.filter((a) => a.task_id !== taskId);

  addLog('warn', `Task #${task.task_number} "${task.title}" deleted from dashboard`);
  store.receivedAt = new Date().toISOString();

  return true;
}

export function updateDashboardTask(
  taskId: string,
  fields: { description?: string | null; acceptance_criteria?: string | null; constraints?: string | null },
): Task | null {
  const idx = dashboardTasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return null;

  const task = dashboardTasks[idx];
  if (task.stage !== 'inbox') return null;

  const now = new Date().toISOString();
  const updated: Task = {
    ...task,
    ...(fields.description !== undefined && { description: fields.description }),
    ...(fields.acceptance_criteria !== undefined && { acceptance_criteria: fields.acceptance_criteria }),
    ...(fields.constraints !== undefined && { constraints: fields.constraints }),
    updated_at: now,
  };

  dashboardTasks[idx] = updated;

  pendingActions.push({
    type: 'update_task',
    task_id: taskId,
    payload: { ...fields },
    timestamp: now,
  });

  addLog('info', `Task #${task.task_number} "${task.title}" updated from dashboard`);
  store.receivedAt = now;

  return updated;
}

// ── Merged state (what the dashboard sees) ──────────────────────────────────

export function getMergedTasks(): Task[] {
  // Start with Aiko's tasks, apply priority overrides
  const aikoTasks = store.payload.tasks.map((t) => {
    const override = priorityOverrides.get(t.id);
    if (override && PRIORITY_RANK[override] > PRIORITY_RANK[t.priority]) {
      return { ...t, priority: override, updated_at: new Date().toISOString() };
    }
    return t;
  });

  // Append dashboard-created tasks that Aiko hasn't absorbed yet
  return [...aikoTasks, ...dashboardTasks];
}

export function getPendingActions(): DashboardAction[] {
  return pendingActions;
}

export function clearPendingActions(): DashboardAction[] {
  const actions = [...pendingActions];
  pendingActions = [];
  return actions;
}

export function getLogs(): TaskLog[] {
  const taskLogs = synthesiseLogs(store.payload.tasks);
  return [...activityLogs, ...taskLogs].slice(0, 100);
}
