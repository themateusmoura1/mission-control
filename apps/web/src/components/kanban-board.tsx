'use client';

import { STAGES, STAGE_LABELS } from '@aiko/shared';
import type { Task } from '@aiko/shared';
import { KanbanColumn } from './kanban-column';

interface KanbanBoardProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
}

/**
 * Read-only Kanban board — stage transitions are controlled by Aiko-chan.
 * Dashboard users can click cards to view details and escalate priority.
 */
export function KanbanBoard({ tasks, onTaskClick }: KanbanBoardProps) {
  return (
    <div className="h-full min-h-0 overflow-x-auto overflow-y-hidden">
      {/* Mobile: Horizontal scroll with fixed-width columns. Desktop: Grid */}
      <div className="flex h-full min-h-0 gap-2 p-3 lg:grid lg:grid-cols-6 min-w-max lg:min-w-0">
        {STAGES.map((stage) => (
          <div key={stage} className="w-64 lg:w-auto flex-shrink-0 h-full min-h-0">
            <KanbanColumn
              id={stage}
              title={STAGE_LABELS[stage]}
              tasks={tasks.filter((t) => t.stage === stage)}
              onTaskClick={onTaskClick}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
