-- Aiko Control Centre: initial schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Agents ──────────────────────────────────────────────────────────────────
CREATE TABLE agents (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('openclaw', 'mock')),
  status       TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'busy', 'offline')),
  current_task_id UUID,
  model        TEXT,
  provider     TEXT,
  allowed_tools TEXT[] DEFAULT '{}',
  last_heartbeat TIMESTAMPTZ
);

-- ── Tasks ───────────────────────────────────────────────────────────────────
CREATE SEQUENCE task_number_seq;

CREATE TABLE tasks (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_number       INT NOT NULL DEFAULT nextval('task_number_seq'),
  title             TEXT NOT NULL,
  description       TEXT,
  stage             TEXT NOT NULL DEFAULT 'inbox'
                    CHECK (stage IN ('inbox','ready','running','blocked','review','done')),
  priority          TEXT NOT NULL DEFAULT 'medium'
                    CHECK (priority IN ('low','medium','high','critical')),
  assigned_agent    UUID REFERENCES agents(id),
  repo              TEXT,
  workspace         TEXT,
  auto_run          BOOLEAN NOT NULL DEFAULT false,
  acceptance_criteria TEXT,
  constraints       TEXT,
  created_by        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_summary    TEXT,
  last_run_id       UUID
);

-- ── Task Runs ───────────────────────────────────────────────────────────────
CREATE TABLE task_runs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id         UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  agent_id        UUID REFERENCES agents(id),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at        TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'running'
                  CHECK (status IN ('running','success','failure','cancelled')),
  result_summary  TEXT,
  raw_output      TEXT,
  error_message   TEXT
);

-- back-reference from tasks to latest run
ALTER TABLE tasks ADD CONSTRAINT fk_last_run FOREIGN KEY (last_run_id) REFERENCES task_runs(id);

-- ── Task Logs ───────────────────────────────────────────────────────────────
CREATE TABLE task_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_run_id UUID NOT NULL REFERENCES task_runs(id) ON DELETE CASCADE,
  timestamp   TIMESTAMPTZ NOT NULL DEFAULT now(),
  level       TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error','debug')),
  message     TEXT NOT NULL
);

-- ── Indexes ─────────────────────────────────────────────────────────────────
CREATE INDEX idx_tasks_stage ON tasks(stage);
CREATE INDEX idx_task_runs_task_id ON task_runs(task_id);
CREATE INDEX idx_task_logs_run_id ON task_logs(task_run_id);
