# Architecture

> This describes the full design. The Fastify backend in `apps/api` was planned and is not in this repo. The web app runs on its JSON data source.

Aiko-Control-Centre is a mission control dashboard for AI agents. It manages tasks through a Kanban workflow and triggers agent execution when tasks reach the Ready stage.

## High-level overview

```
Mateus / Browser          Mission Control UI        Aiko / OpenClaw
┌─────────────────┐     ┌────────────────────┐     ┌──────────────────────┐
│  Observe state   │────▶│  Agent + task view  │◀────│  POST /api/aiko-update │
│  Create tasks    │     │  Activity feed      │     │  publishes current     │
│  Escalate prio   │────▶│  /api/dashboard-action│────▶│  work + assignments    │
└─────────────────┘     └────────────────────┘     └──────────────────────┘
```

## Monorepo layout

```
aiko-control-centre/
├── apps/
│   ├── api/           Fastify REST API + execution engine (port 4000)
│   └── web/           Next.js App Router frontend (port 3000)
├── packages/
│   ├── shared/        TypeScript types, stage definitions, transition rules
│   ├── db/            PostgreSQL pool, migration runner, SQL migrations
│   └── ui/            Shared React components (Button, Badge, Card, Drawer)
├── package.json       npm workspaces root
└── tsconfig.json      Base TypeScript config
```

Managed with **npm workspaces**. Each package is referenced by its workspace name (e.g. `@aiko/shared`, `@aiko/db`, `@aiko/ui`).

## Frontend (`apps/web`)

- **Next.js App Router** with TypeScript and Tailwind CSS
- **dnd-kit** for drag-and-drop between Kanban columns
- **SSE client** connects to `/api/events` for live updates

### Key components

| Component           | Purpose                                     |
|---------------------|---------------------------------------------|
| `kanban-board.tsx`  | Renders six columns, handles drag-and-drop  |
| `kanban-column.tsx` | Single stage column with droppable zone     |
| `task-card.tsx`     | Card displayed within a column              |
| `task-drawer.tsx`   | Slide-out panel for task detail/editing     |
| `create-task-dialog.tsx` | Modal for creating new tasks           |
| `agent-status-bar.tsx`   | Displays agent status indicators       |
| `activity-feed.tsx` | Shows real-time execution logs              |
| `header.tsx`        | Top navigation bar                          |

### API client

`apps/web/src/lib/api.ts` — Thin fetch wrapper that talks to the Fastify backend. Base URL is configured via `NEXT_PUBLIC_API_URL`.

## Backend (`apps/api`)

Fastify with TypeScript. All routes are registered under `/api/`.

### Route map

| Prefix            | File               | Purpose                          |
|-------------------|--------------------|----------------------------------|
| `/api/tasks`      | `routes/tasks.ts`  | CRUD + stage transitions         |
| `/api/agents`     | `routes/agents.ts` | Agent CRUD + status              |
| `/api/task-runs`  | `routes/task-runs.ts` | Run history for a task        |
| `/api/task-logs`  | `routes/task-logs.ts` | Execution log entries         |
| `/api/events`     | `routes/sse.ts`    | SSE stream for real-time events  |
| `/api/health`     | `server.ts`        | Health check                     |

### Orchestration boundary

The dashboard should not be treated as the authoritative execution engine.

**Intended live model:**
- Aiko owns assignment, sequencing, and stage progression
- dashboard users can create tasks and escalate priorities
- Aiko receives those inputs, decides which agent should pick up the work, and publishes the resulting state back to the dashboard

Legacy execution-engine files still exist in the repo as prototype scaffolding, but the product direction is now **Aiko-orchestrated visibility**, not dashboard-driven execution.

### Real-time (SSE)

`routes/sse.ts` maintains a `Set<FastifyReply>` of connected clients. The `broadcast()` function pushes JSON payloads to all clients. Event types include `task_updated` and `log`.

## Database (`packages/db`)

PostgreSQL with `pgcrypto` for UUID generation.

### Schema (4 tables)

```
agents          tasks              task_runs          task_logs
────────        ──────────         ──────────         ──────────
id (PK)         id (PK)            id (PK)            id (PK)
name            task_number        task_id → tasks    task_run_id → task_runs
type            title              agent_id → agents  timestamp
status          description        started_at         level
current_task_id stage              ended_at           message
model           priority           status
provider        assigned_agent     result_summary
allowed_tools   repo               raw_output
last_heartbeat  workspace          error_message
                auto_run
                acceptance_criteria
                constraints
                created_by
                created_at
                updated_at
                status_summary
                last_run_id → task_runs
```

### Key relationships

- `tasks.assigned_agent` references `agents.id`
- `task_runs.task_id` references `tasks.id` (cascade delete)
- `task_runs.agent_id` references `agents.id`
- `tasks.last_run_id` references `task_runs.id` (back-reference to latest run)
- `task_logs.task_run_id` references `task_runs.id` (cascade delete)

### Migrations

SQL files in `packages/db/src/migrations/`. Run with `npm run db:migrate`.

## Shared logic (`packages/shared`)

### Stage transitions (`stages.ts`)

Six stages form a directed graph:

```
inbox ──▶ ready ──▶ running ──▶ review ──▶ done
  ▲         │          │          │
  └─────────┘          ▼          │
  ▲                 blocked       │
  └─────────────────────┘         │
  ▲                               │
  └───── ready ◀──────────────────┘
```

Invalid transitions (e.g. `inbox → done`) are rejected by `isValidTransition()`.

### Types (`types.ts`)

Shared TypeScript interfaces: `Task`, `Agent`, `TaskRun`, `TaskLog`, plus input types for create/update operations and enums for `Priority`, `AgentStatus`, `AgentType`, `RunStatus`, `LogLevel`.

## V1 constraints

- No authentication
- No Redis
- SSE only (no WebSockets)
- Mock agent bridge (no live OpenClaw)
- Single-process API server
kLog`, plus input types for create/update operations and enums for `Priority`, `AgentStatus`, `AgentType`, `RunStatus`, `LogLevel`.

## V1 constraints

- No authentication
- No Redis
- SSE only (no WebSockets)
- Mock agent bridge (no live OpenClaw)
- Single-process API server
entication
- No Redis
- SSE only (no WebSockets)
- Mock agent bridge (no live OpenClaw)
- Single-process API server
