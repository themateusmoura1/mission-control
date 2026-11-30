# Mission Control

A dashboard for watching my agents work. It shows every task on a Kanban board, which agent has it, and what each agent is doing right now.

I built it in March 2026 when I was running several agents on my own server and couldn't see what they were up to without reading logs. Aiko, my orchestrator agent, owns the work. The dashboard only shows it.

## How it works

Aiko pushes its state to `POST /api/aiko-update`: tasks, agents and a little context. That route needs a bearer token.

From the dashboard I can do four things: create a task, bump its priority, edit it before it's picked up, or delete it before it's picked up. Those go into a queue on `POST /api/dashboard-action` that Aiko polls. I can't drag cards between stages. Only Aiko moves work, so the board always shows what really happened.

Tasks move through Inbox, Ready, Running, Blocked, Review and Done. A task set to auto run starts as soon as it reaches Ready.

Everything sits behind a password. The session cookie is an HMAC derived from the password, so changing the password signs everyone out.

## How it was built

I wrote the spec and the interaction rules, and Claude Code built it. `CLAUDE.md` and `AGENTS.md` are the instructions it worked from.

## Run it

```bash
npm install
cp apps/web/.env.example apps/web/.env.local
```

Set `DASHBOARD_PASSWORD` in `apps/web/.env.local`, and `AIKO_DASHBOARD_TOKEN` if an agent will push updates. Then:

```bash
npm run dev
```

It starts on made up demo data in `apps/web/src/data/aiko-export.json`. `packages/db` has a PostgreSQL schema and migrations for a database backed version.

## Stack

Next.js, TypeScript and Tailwind, in an npm workspace with shared types and UI packages.
