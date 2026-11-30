# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Aiko-Control-Centre

## Project purpose
Aiko-Control-Centre is a mission control dashboard for Aiko-chan, an AI agent orchestrator.
The dashboard provides visibility into what Aiko is doing, and lets the human operator create tasks and escalate priorities.
Claude Code is used as the primary implementation agent for building this application.

## Interaction model
Aiko-chan is the actor — only Aiko moves tasks between Kanban stages via the API.
The dashboard is a **read-only visibility layer** with limited write actions:
- **Create task** — add new tasks for Aiko to pick up
- **Escalate priority** — bump a task's priority so Aiko picks it up sooner
- **Edit before pickup** — refine description/criteria on dashboard-created tasks still in Inbox
- **Delete** — remove dashboard-created tasks that haven't been picked up yet

The human operator cannot drag tasks between stages. Stage transitions are controlled exclusively by Aiko.

## Product goals for V1
Build a working V1 with:
- a read-only Kanban board (Aiko controls stage transitions)
- task creation from the dashboard
- priority escalation from the dashboard
- task editing for dashboard-created tasks before Aiko pickup
- an agent monitor panel
- an activity log panel
- persistence for dashboard-side state/actions
- a clean Aiko update ingestion path (POST /api/aiko-update)
- a clean dashboard-action queue back to Aiko (GET /api/dashboard-action)
- clear separation between dashboard visibility and Aiko orchestration

## Kanban stages
- Inbox
- Ready
- Running
- Blocked
- Review
- Done

## Stage rules
Stage transitions are driven by Aiko-chan, not the dashboard user.
- Inbox: no execution — tasks wait for Aiko to pick them up
- Ready: Aiko has picked up the task; execution may start if auto_run is true
- Running: task currently being executed by an agent
- Blocked: execution stopped pending human intervention
- Review: finished, waiting for human validation
- Done: completed

Do not allow invalid direct transitions such as Inbox to Done.
Do not execute tasks outside Ready.

## Preferred stack
Frontend:
- Next.js App Router
- TypeScript
- Tailwind
- shadcn/ui

Realtime:
- Polling (10s interval) for Aiko push updates

## Architecture preferences
Use a monorepo structure with:
- apps/web
- packages/ui
- packages/shared
- packages/db

Keep code modular and readable.
Prefer explicit types.
Avoid overengineering.
Do not add Redis in V1.
Do not add auth in the very first pass unless needed for architecture scaffolding.

## Data flow
Two-way communication between Aiko and the dashboard:

1. **Aiko → Dashboard**: Aiko pushes full state via `POST /api/aiko-update` (tasks, agents, meta).
   The dashboard stores this in-memory and serves it to the frontend via `GET /api/aiko-data`.

2. **Dashboard → Aiko**: Human creates tasks or escalates priorities via `POST /api/dashboard-action`.
   Aiko polls `GET /api/dashboard-action` to see pending actions and acknowledges with `?ack=true`.

Note: Dashboard state (created tasks, priority overrides) is in-memory and resets on server restart.
Aiko's canonical data survives via its own persistence.

## Data model
Core entities (defined in `packages/shared/src/types.ts`):
- tasks
- agents
- task_runs
- task_logs

Tasks must include:
- id
- task_number
- title
- description
- stage
- priority
- assigned_agent
- repo
- workspace
- auto_run
- acceptance_criteria
- constraints
- created_by
- created_at
- status_summary
- last_run_id

Agents must include:
- id
- name
- type
- status
- current_task_id
- model
- provider
- allowed_tools
- last_heartbeat

Task runs must include:
- id
- task_id
- agent_id
- started_at
- ended_at
- status
- result_summary
- raw_output
- error_message

Task logs must include:
- id
- task_run_id
- timestamp
- level
- message

## OpenClaw integration
V1 should not depend on a fully live OpenClaw integration.
Instead, implement:
- a clear OpenClaw bridge interface
- a dispatch service
- placeholder/mock execution mode
- clean contracts for future live integration

## UI requirements
Main layout should include:
- top header
- agent status bar
- dashboard summary pipeline bar
- kanban board (read-only stages)
- task detail drawer (with edit for dashboard-created inbox tasks)
- activity feed

## Delivery style
When implementing:
1. first inspect the repo structure
2. propose the implementation plan
3. scaffold the project
4. implement in vertical slices
5. explain files changed
6. list limitations or follow-up tasks

## Development commands

```bash
# Install all dependencies
npm install

# Run the dashboard
npm run dev        # Next.js on http://localhost:3000

# Run database migration (requires PostgreSQL running)
npm run db:migrate

# Type-check the whole monorepo
npm run lint
```

## Environment variables
- `apps/web/.env.local` — `NEXT_PUBLIC_DATA_SOURCE` (defaults to "live"), `AIKO_DASHBOARD_TOKEN` (optional auth for Aiko polling)

## Key implementation files
- Stage transitions: `packages/shared/src/stages.ts` — defines VALID_TRANSITIONS map
- Aiko store: `apps/web/src/lib/aiko-store.ts` — in-memory state for Aiko push/pull
- Dashboard actions API: `apps/web/src/app/api/dashboard-action/route.ts` — create, escalate, delete, update
- Aiko data API: `apps/web/src/app/api/aiko-data/route.ts` — merged state for frontend
- Aiko update API: `apps/web/src/app/api/aiko-update/route.ts` — receives Aiko state pushes
- Repository pattern: `apps/web/src/lib/repository.ts` — LiveRepository (default) or JsonRepository

## Guardrails
- Do not invent hidden requirements
- Keep V1 narrow
- Prefer working code over placeholder prose
- If something is uncertain, implement the simplest viable version with TODO notes
