'use client';

import type { Agent } from '@aiko/shared';
import { Badge } from '@aiko/ui';

interface AgentStatusBarProps {
  agents: Agent[];
}

const statusVariant: Record<string, 'success' | 'warning' | 'error'> = {
  idle: 'success',
  busy: 'warning',
  offline: 'error',
};

const statusDot: Record<string, string> = {
  idle: 'bg-green-400',
  busy: 'bg-yellow-400 animate-pulse',
  offline: 'bg-red-400',
};

export function AgentStatusBar({ agents }: AgentStatusBarProps) {
  const busyCount = agents.filter((a) => a.status === 'busy').length;
  const idleCount = agents.filter((a) => a.status === 'idle').length;
  const offlineCount = agents.filter((a) => a.status === 'offline').length;

  return (
    <div className="flex items-center gap-3 border-b border-border bg-muted/20 px-4 py-1.5 text-sm">
      <span className="shrink-0 text-xs font-medium uppercase tracking-wider text-muted-foreground">Agents</span>

      {agents.length === 0 && (
        <span className="text-muted-foreground italic text-xs">No agents registered</span>
      )}

      <div className="flex flex-1 items-center gap-2 overflow-x-auto">
        {agents.map((agent) => (
          <div
            key={agent.id}
            className="flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-background/60 px-2.5 py-1"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${statusDot[agent.status] ?? 'bg-gray-400'}`} />
            <span className="text-xs font-medium whitespace-nowrap">{agent.name}</span>
            <Badge variant={statusVariant[agent.status] ?? 'default'} className="text-[10px]">
              {agent.status}
            </Badge>
          </div>
        ))}
      </div>

      {agents.length > 0 && (
        <div className="flex shrink-0 items-center gap-2 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-yellow-400" />{busyCount}</span>
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-green-400" />{idleCount}</span>
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-red-400" />{offlineCount}</span>
        </div>
      )}
    </div>
  );
}
