'use client';

import type { Task, Agent } from '@aiko/shared';
import { STAGES, STAGE_LABELS, type Stage } from '@aiko/shared';

interface DashboardSummaryProps {
  stageCounts: Record<string, number>;
  tasks: Task[];
  agents: Agent[];
}

const stageColors: Record<Stage, string> = {
  inbox: 'bg-slate-400',
  ready: 'bg-blue-500',
  running: 'bg-yellow-500',
  blocked: 'bg-red-500',
  review: 'bg-purple-500',
  done: 'bg-green-500',
};

export function DashboardSummary({ stageCounts, tasks, agents }: DashboardSummaryProps) {
  const total = tasks.length || 1;
  const recentDone = tasks
    .filter((t) => t.stage === 'done')
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 3);

  const busyAgents = agents.filter((a) => a.status === 'busy').length;

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-6 border-b border-border bg-muted/10 px-4 sm:px-6 py-2">
      {/* Pipeline bar */}
      <div className="flex flex-1 items-center gap-1 w-full sm:w-auto">
        {STAGES.map((stage) => {
          const count = stageCounts[stage] ?? 0;
          const pct = Math.max((count / total) * 100, count > 0 ? 4 : 0);
          return (
            <div
              key={stage}
              className="group relative flex items-center"
              style={{ flex: pct || 0.5 }}
            >
              <div
                className={`h-2 w-full rounded-full ${stageColors[stage]} opacity-80 transition-all group-hover:opacity-100 group-hover:h-3`}
              />
              <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity text-[10px] text-muted-foreground hidden sm:block">
                {STAGE_LABELS[stage]} ({count})
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick stats */}
      <div className="flex flex-wrap shrink-0 items-center gap-2 sm:gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-bold text-foreground">{stageCounts['running'] ?? 0}</span>
          <span>active</span>
        </div>
        <div className="h-3 w-px bg-border hidden sm:block" />
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-bold text-foreground">{stageCounts['blocked'] ?? 0}</span>
          <span>blocked</span>
        </div>
        <div className="h-3 w-px bg-border hidden sm:block" />
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-bold text-foreground">{busyAgents}/{agents.length}</span>
          <span>agents</span>
        </div>
        {recentDone.length > 0 && (
          <>
            <div className="h-3 w-px bg-border hidden sm:block" />
            <span className="truncate max-w-[150px] sm:max-w-[200px]" title={recentDone[0].title}>
              Last: #{recentDone[0].task_number}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
