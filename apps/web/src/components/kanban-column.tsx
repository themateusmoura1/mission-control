'use client';

import type { Task } from '@aiko/shared';
import type { Stage } from '@aiko/shared';
import { TaskCard } from './task-card';

interface KanbanColumnProps {
  id: string;
  title: string;
  tasks: Task[];
  onTaskClick: (task: Task) => void;
}

const stageAccent: Record<Stage, string> = {
  inbox: 'border-t-slate-400',
  ready: 'border-t-blue-500',
  running: 'border-t-yellow-500',
  blocked: 'border-t-red-500',
  review: 'border-t-purple-500',
  done: 'border-t-green-500',
};

export function KanbanColumn({ id, title, tasks, onTaskClick }: KanbanColumnProps) {
  return (
    <div
      className={`flex h-full min-h-0 min-w-0 flex-col rounded-lg border border-border border-t-2 bg-muted/30 ${
        stageAccent[id as Stage] ?? ''
      }`}
    >
      <div className="flex items-center justify-between px-3 py-2.5">
        <h3 className="text-sm font-semibold tracking-wide">{title}</h3>
        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-muted px-1.5 text-[10px] font-medium text-muted-foreground">
          {tasks.length}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} />
        ))}
        {tasks.length === 0 && (
          <div className="flex flex-1 items-center justify-center py-8">
            <p className="text-xs text-muted-foreground/60">No tasks</p>
          </div>
        )}
      </div>
    </div>
  );
}
