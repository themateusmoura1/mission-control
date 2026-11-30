/**
 * DashboardRepository — data source abstraction for the Aiko frontend.
 *
 * Two implementations:
 *   1. LiveRepository — fetches from /api/aiko-data (default, receives Aiko-chan push updates)
 *   2. JsonRepository — reads from static JSON export (offline dev, no backend needed)
 *
 * Switch by setting NEXT_PUBLIC_DATA_SOURCE="json" | "live" in .env.local
 * Default: "live" (dashboard receives data from Aiko-chan via POST /api/aiko-update)
 */

import type { Task, Agent, TaskLog, CreateTaskInput, UpdateTaskInput } from '@aiko/shared';
import seedData from '@/data/aiko-export.json';

// The Aiko export JSON shape — may have extra top-level fields and
// 'meta' instead of 'logs'. The adapter handles both gracefully.
interface AikoExport {
  tasks: Task[];
  agents: Agent[];
  logs?: TaskLog[];
  meta?: Record<string, unknown>;
  [key: string]: unknown;
}

// ── Repository interface ────────────────────────────────────────────────────

export interface DashboardRepository {
  /** Readable label for debugging */
  readonly source: 'json' | 'live';

  getTasks(): Promise<Task[]>;
  getAgents(): Promise<Agent[]>;
  getLogs(): Promise<TaskLog[]>;

  createTask(input: CreateTaskInput): Promise<Task>;
  updateTask(id: string, input: UpdateTaskInput): Promise<Task>;
  deleteTask(id: string): Promise<void>;

  /**
   * Subscribe to realtime events. Returns an unsubscribe function.
   * In JSON mode this is a no-op (returns empty teardown).
   * In live mode this polls /api/aiko-data on an interval.
   */
  subscribe(handler: (event: RealtimeEvent) => void): () => void;
}

export interface RealtimeEvent {
  type: string;
  [key: string]: unknown;
}

// ── Live Repository (default — reads from /api/aiko-data, polls for changes) ─

class LiveRepository implements DashboardRepository {
  readonly source = 'live' as const;

  // In-memory cache of the latest fetched data
  private tasks: Task[] = [];
  private agents: Agent[] = [];
  private logs: TaskLog[] = [];
  private lastReceivedAt: string | null = null;
  private refreshPromise: Promise<void> | null = null;

  /**
   * Fetch latest data from the server. Deduplicates concurrent calls
   * so that Promise.all([getTasks(), getAgents(), getLogs()]) only
   * hits the network once.
   */
  private async refresh(): Promise<void> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      try {
        const res = await fetch('/api/aiko-data', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        this.tasks = data.tasks ?? [];
        this.agents = data.agents ?? [];
        this.logs = (data.logs ?? []) as TaskLog[];
        this.lastReceivedAt = data.last_received_at ?? null;
      } catch (err) {
        console.error('[Aiko] Failed to fetch live data:', err);
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  async getTasks(): Promise<Task[]> {
    await this.refresh();
    return this.tasks;
  }

  async getAgents(): Promise<Agent[]> {
    await this.refresh();
    return this.agents;
  }

  async getLogs(): Promise<TaskLog[]> {
    await this.refresh();
    return this.logs;
  }

  // These are no-ops in live mode — page.tsx calls /api/dashboard-action directly.
  // Dashboard input is limited to task creation + priority escalation; Aiko owns stage flow.
  async createTask(_input: CreateTaskInput): Promise<Task> {
    throw new Error('Use /api/dashboard-action in live mode');
  }

  async updateTask(_id: string, _input: UpdateTaskInput): Promise<Task> {
    throw new Error('Stage changes are controlled by Aiko-chan');
  }

  async deleteTask(_id: string): Promise<void> {
    throw new Error('Use /api/dashboard-action in live mode');
  }

  subscribe(handler: (event: RealtimeEvent) => void): () => void {
    // Poll /api/aiko-data every 10 seconds for new updates
    const interval = setInterval(async () => {
      const prevReceivedAt = this.lastReceivedAt;
      await this.refresh();
      if (this.lastReceivedAt && this.lastReceivedAt !== prevReceivedAt) {
        handler({ type: 'aiko_update', receivedAt: this.lastReceivedAt });
      }
    }, 10_000);

    return () => clearInterval(interval);
  }
}

// ── JSON Repository (offline dev mode) ──────────────────────────────────────

class JsonRepository implements DashboardRepository {
  readonly source = 'json' as const;

  // Mutable in-memory copy so create/update/delete work within a session
  private tasks: Task[];
  private agents: Agent[];
  private logs: TaskLog[];
  private nextNumber: number;

  constructor() {
    const data = seedData as AikoExport;
    this.tasks = structuredClone(data.tasks) as Task[];
    this.agents = structuredClone(data.agents) as Agent[];

    // The Aiko export may not have a 'logs' array — synthesise initial
    // activity entries from task status summaries so the feed isn't empty.
    if (data.logs && data.logs.length > 0) {
      this.logs = structuredClone(data.logs) as TaskLog[];
    } else {
      this.logs = this.tasks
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

    this.nextNumber = Math.max(...this.tasks.map((t) => t.task_number), 0) + 1;
  }

  async getTasks(): Promise<Task[]> {
    return this.tasks;
  }

  async getAgents(): Promise<Agent[]> {
    return this.agents;
  }

  async getLogs(): Promise<TaskLog[]> {
    return this.logs;
  }

  async createTask(input: CreateTaskInput): Promise<Task> {
    const now = new Date().toISOString();
    const task: Task = {
      id: `t-local-${crypto.randomUUID().slice(0, 8)}`,
      task_number: this.nextNumber++,
      title: input.title,
      description: input.description ?? null,
      stage: input.stage ?? 'inbox',
      priority: input.priority ?? 'medium',
      assigned_agent: input.assigned_agent ?? null,
      repo: input.repo ?? null,
      workspace: input.workspace ?? null,
      auto_run: input.auto_run ?? false,
      acceptance_criteria: input.acceptance_criteria ?? null,
      constraints: input.constraints ?? null,
      created_by: input.created_by ?? 'local',
      created_at: now,
      updated_at: now,
      status_summary: null,
      last_run_id: null,
    };
    this.tasks = [task, ...this.tasks];

    this.logs = [
      {
        id: `l-local-${crypto.randomUUID().slice(0, 8)}`,
        task_run_id: '',
        timestamp: now,
        level: 'info',
        message: `Task #${task.task_number} "${task.title}" created (local mode)`,
      },
      ...this.logs,
    ];

    return task;
  }

  async updateTask(id: string, input: UpdateTaskInput): Promise<Task> {
    const idx = this.tasks.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error(`Task ${id} not found`);

    const updated: Task = {
      ...this.tasks[idx],
      ...input,
      updated_at: new Date().toISOString(),
    } as Task;
    this.tasks[idx] = updated;

    if (input.stage) {
      this.logs = [
        {
          id: `l-local-${crypto.randomUUID().slice(0, 8)}`,
          task_run_id: '',
          timestamp: new Date().toISOString(),
          level: 'info',
          message: `Task #${updated.task_number} moved to ${input.stage} (local mode)`,
        },
        ...this.logs,
      ];
    }

    return updated;
  }

  async deleteTask(id: string): Promise<void> {
    const task = this.tasks.find((t) => t.id === id);
    this.tasks = this.tasks.filter((t) => t.id !== id);
    if (task) {
      this.logs = [
        {
          id: `l-local-${crypto.randomUUID().slice(0, 8)}`,
          task_run_id: '',
          timestamp: new Date().toISOString(),
          level: 'warn',
          message: `Task #${task.task_number} "${task.title}" deleted (local mode)`,
        },
        ...this.logs,
      ];
    }
  }

  subscribe(_handler: (event: RealtimeEvent) => void): () => void {
    // No realtime in JSON mode — return no-op teardown
    return () => {};
  }
}

// ── Factory ─────────────────────────────────────────────────────────────────

function resolveDataSource(): 'json' | 'live' {
  if (typeof window === 'undefined') return 'json'; // SSR fallback
  const env = process.env.NEXT_PUBLIC_DATA_SOURCE;
  if (env === 'json') return 'json';
  return 'live'; // default — uses /api/aiko-data with polling
}

let _instance: DashboardRepository | null = null;

export function getRepository(): DashboardRepository {
  if (!_instance) {
    const source = resolveDataSource();
    if (source === 'json') {
      _instance = new JsonRepository();
    } else {
      _instance = new LiveRepository();
    }
    console.log(`[Aiko] Data source: ${_instance.source}`);
  }
  return _instance;
}

/**
 * React hook convenience — just re-exports the singleton.
 * Using a function (not the raw instance) keeps SSR safe.
 */
export function useRepository(): DashboardRepository {
  return getRepository();
}
