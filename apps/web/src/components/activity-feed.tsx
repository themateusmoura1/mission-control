'use client';

import type { TaskLog } from '@aiko/shared';
import { Badge } from '@aiko/ui';

interface ActivityFeedProps {
  logs: TaskLog[];
}

const levelVariant: Record<string, 'info' | 'warning' | 'error' | 'default'> = {
  info: 'info',
  warn: 'warning',
  error: 'error',
  debug: 'default',
};

const levelIcon: Record<string, string> = {
  info: '\u2139\uFE0F',
  warn: '\u26A0\uFE0F',
  error: '\u274C',
  debug: '\uD83D\uDD0D',
};

export function ActivityFeed({ logs }: ActivityFeedProps) {
  return (
    <div className="hidden shrink-0 border-l border-border bg-muted/10 lg:block lg:w-44 xl:w-56">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <h3 className="text-sm font-semibold">Activity</h3>
        <span className="text-[10px] text-muted-foreground">{logs.length} events</span>
      </div>
      <div className="flex flex-col gap-1 overflow-y-auto p-2" style={{ maxHeight: 'calc(100vh - 180px)' }}>
        {logs.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12">
            <p className="text-xs text-muted-foreground">No activity yet</p>
            <p className="mt-1 text-[10px] text-muted-foreground/60">Events will appear here in realtime</p>
          </div>
        )}
        {logs.map((log) => (
          <div
            key={log.id}
            className={`rounded-md border bg-background p-2.5 text-xs transition-colors ${
              log.level === 'error'
                ? 'border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/30'
                : log.level === 'warn'
                  ? 'border-yellow-200 bg-yellow-50/30 dark:border-yellow-900/50 dark:bg-yellow-950/20'
                  : 'border-border'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px]">{levelIcon[log.level] ?? ''}</span>
                <Badge variant={levelVariant[log.level] ?? 'default'} className="text-[10px]">
                  {log.level}
                </Badge>
              </div>
              <span className="font-mono text-[10px] text-muted-foreground">
                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <p className="mt-1.5 leading-relaxed text-muted-foreground">{log.message}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
