import type { Stage } from './stages';

// ── Task ────────────────────────────────────────────────────────────────────

export type Priority = 'low' | 'medium' | 'high' | 'critical';

export interface Task {
  id: string;
  task_number: number;
  title: string;
  description: string | null;
  stage: Stage;
  priority: Priority;
  assigned_agent: string | null;
  repo: string | null;
  workspace: string | null;
  auto_run: boolean;
  acceptance_criteria: string | null;
  constraints: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  status_summary: string | null;
  last_run_id: string | null;
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  stage?: Stage;
  priority?: Priority;
  assigned_agent?: string | null;
  repo?: string | null;
  workspace?: string | null;
  auto_run?: boolean;
  acceptance_criteria?: string | null;
  constraints?: string | null;
  created_by?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  stage?: Stage;
  priority?: Priority;
  assigned_agent?: string | null;
  repo?: string | null;
  workspace?: string | null;
  auto_run?: boolean;
  acceptance_criteria?: string | null;
  constraints?: string | null;
  status_summary?: string | null;
}

// ── Agent ───────────────────────────────────────────────────────────────────

export type AgentStatus = 'idle' | 'busy' | 'offline';
export type AgentType = 'openclaw' | 'mock';

export interface Agent {
  id: string;
  name: string;
  type: AgentType;
  status: AgentStatus;
  current_task_id: string | null;
  model: string | null;
  provider: string | null;
  allowed_tools: string[];
  last_heartbeat: string | null;
}

export interface CreateAgentInput {
  name: string;
  type: AgentType;
  model?: string | null;
  provider?: string | null;
  allowed_tools?: string[];
}

// ── Task Run ────────────────────────────────────────────────────────────────

export type RunStatus = 'running' | 'success' | 'failure' | 'cancelled';

export interface TaskRun {
  id: string;
  task_id: string;
  agent_id: string | null;
  started_at: string;
  ended_at: string | null;
  status: RunStatus;
  result_summary: string | null;
  raw_output: string | null;
  error_message: string | null;
}

// ── Task Log ────────────────────────────────────────────────────────────────

export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

export interface TaskLog {
  id: string;
  task_run_id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
}
