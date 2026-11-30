'use client';

import type { Task } from '@aiko/shared';
import { Badge, Card } from '@aiko/ui';

interface TaskCardProps {
  task: Task;
  onClick: () => void;
}

const priorityVariant: Record<string, 'default' | 'info' | 'warning' | 'error'> = {
  low: 'default',
  medium: 'info',
  high: 'warning',
  critical: 'error',
};

const priorityIcon: Record<string, string> = {
  low: '',
  medium: '',
  high: '\u25B2',
  critical: '\u25B2\u25B2',
};

export function TaskCard({ task, onClick }: TaskCardProps) {
  return (
    <Card
      className={`cursor-pointer p-2.5 transition-all hover:shadow-md hover:border-primary/30 ${
        task.stage === 'running' ? 'border-l-2 border-l-yellow-500' : ''
      } ${task.stage === 'blocked' ? 'border-l-2 border-l-red-500' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
        <span className="font-mono">#{task.task_number}</span>
        <Badge variant={priorityVariant[task.priority] ?? 'default'} className="ml-auto shrink-0 text-[9px] px-1.5 py-0">
          {priorityIcon[task.priority] ? `${priorityIcon[task.priority]} ` : ''}
          {task.priority}
        </Badge>
      </div>
      <p className="mt-1 text-xs font-medium leading-snug line-clamp-2">{task.title}</p>
      {task.assigned_agent && (
        <p className="mt-1 text-[10px] text-muted-foreground truncate">
          {task.assigned_agent}
        </p>
      )}
    </Card>
  );
}
