'use client';

import { useState, useEffect } from 'react';
import type { Task, Priority } from '@aiko/shared';
import { STAGE_LABELS, type Stage } from '@aiko/shared';
import { Drawer, Badge, Button } from '@aiko/ui';

interface TaskDrawerProps {
  task: Task | null;
  open: boolean;
  onClose: () => void;
  onDelete: (taskId: string) => void;
  onEscalatePriority: (taskId: string, newPriority: Priority) => void;
  onUpdate: (taskId: string, fields: { description?: string | null; acceptance_criteria?: string | null; constraints?: string | null }) => Promise<void>;
}

const stageColor: Record<Stage, 'default' | 'info' | 'warning' | 'error' | 'success'> = {
  inbox: 'default',
  ready: 'info',
  running: 'warning',
  blocked: 'error',
  review: 'info',
  done: 'success',
};

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];
const PRIORITY_RANK: Record<Priority, number> = { low: 0, medium: 1, high: 2, critical: 3 };

export function TaskDrawer({ task, open, onClose, onDelete, onEscalatePriority, onUpdate }: TaskDrawerProps) {
  const [escalating, setEscalating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [editCriteria, setEditCriteria] = useState('');
  const [editConstraints, setEditConstraints] = useState('');

  // Reset edit state when task changes or drawer closes
  useEffect(() => {
    setEditing(false);
  }, [task?.id, open]);

  if (!task) return null;

  const isDashboardTask = task.id.startsWith('t-dash-');
  const isEditable = isDashboardTask && task.stage === 'inbox';
  const currentRank = PRIORITY_RANK[task.priority];
  const escalationOptions = PRIORITIES.filter((p) => PRIORITY_RANK[p] > currentRank);

  function startEditing() {
    setEditDescription(task!.description ?? '');
    setEditCriteria(task!.acceptance_criteria ?? '');
    setEditConstraints(task!.constraints ?? '');
    setEditing(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onUpdate(task!.id, {
        description: editDescription || null,
        acceptance_criteria: editCriteria || null,
        constraints: editConstraints || null,
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleEscalate(newPriority: Priority) {
    setEscalating(true);
    try {
      onEscalatePriority(task!.id, newPriority);
    } finally {
      setEscalating(false);
    }
  }

  return (
    <Drawer open={open} onClose={onClose} title={`Task #${task.task_number}`}>
      <div className="space-y-5">
        {/* Title & badges */}
        <div>
          <h3 className="text-lg font-semibold leading-tight">{task.title}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge variant={stageColor[task.stage as Stage] ?? 'default'}>
              {STAGE_LABELS[task.stage as Stage]}
            </Badge>
            <Badge variant="info">{task.priority}</Badge>
            {isDashboardTask && (
              <Badge variant="warning">Pending Aiko pickup</Badge>
            )}
          </div>
        </div>

        {/* Editable fields (dashboard-created inbox tasks) */}
        {editing ? (
          <div className="space-y-3">
            <EditableField
              label="Description"
              value={editDescription}
              onChange={setEditDescription}
              rows={3}
            />
            <EditableField
              label="Acceptance Criteria"
              value={editCriteria}
              onChange={setEditCriteria}
              rows={3}
            />
            <EditableField
              label="Constraints"
              value={editConstraints}
              onChange={setEditConstraints}
              rows={2}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Description */}
            {task.description && (
              <Section label="Description">
                <p className="text-sm leading-relaxed">{task.description}</p>
              </Section>
            )}

            {/* Acceptance Criteria */}
            {task.acceptance_criteria && (
              <Section label="Acceptance Criteria">
                <p className="text-sm leading-relaxed">{task.acceptance_criteria}</p>
              </Section>
            )}

            {/* Constraints */}
            {task.constraints && (
              <Section label="Constraints">
                <p className="text-sm leading-relaxed">{task.constraints}</p>
              </Section>
            )}

            {/* Edit button for editable tasks */}
            {isEditable && (
              <Button size="sm" variant="outline" onClick={startEditing}>
                Edit Details
              </Button>
            )}
          </>
        )}

        {/* Metadata grid */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-muted/40 p-3 text-sm">
          <MetaField label="Repo" value={task.repo} />
          <MetaField label="Workspace" value={task.workspace} />
          <MetaField label="Assigned Agent" value={task.assigned_agent} />
          <MetaField label="Created by" value={task.created_by} />
          <MetaField label="Created" value={new Date(task.created_at).toLocaleDateString()} />
          <MetaField label="Updated" value={new Date(task.updated_at).toLocaleDateString()} />
        </div>

        {/* Status summary */}
        {task.status_summary && (
          <Section label="Status Summary">
            <p className="text-sm italic text-muted-foreground">{task.status_summary}</p>
          </Section>
        )}

        {/* Priority escalation */}
        {escalationOptions.length > 0 && (
          <Section label="Escalate Priority">
            <p className="mb-2 text-xs text-muted-foreground">
              Bump this task so Aiko-chan picks it up sooner
            </p>
            <div className="flex gap-2">
              {escalationOptions.map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant={p === 'critical' ? 'destructive' : 'outline'}
                  onClick={() => handleEscalate(p)}
                  disabled={escalating}
                >
                  {p === 'critical' ? '\u25B2\u25B2 ' : p === 'high' ? '\u25B2 ' : ''}
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Button>
              ))}
            </div>
          </Section>
        )}

        {/* Actions — only delete dashboard-created tasks */}
        {isDashboardTask && (
          <div className="border-t border-border pt-4">
            <Button variant="destructive" size="sm" onClick={() => onDelete(task.id)}>
              Delete Task
            </Button>
          </div>
        )}
      </div>
    </Drawer>
  );
}

function EditableField({ label, value, onChange, rows = 2 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <textarea
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={`Enter ${label.toLowerCase()}...`}
      />
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function MetaField({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <p className="text-sm">{value ?? <span className="text-muted-foreground">&mdash;</span>}</p>
    </div>
  );
}
