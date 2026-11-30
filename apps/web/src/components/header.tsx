'use client';

import { Button, Badge } from '@aiko/ui';

interface HeaderProps {
  onCreateTask: () => void;
  onLogout: () => void;
  dataSource: 'json' | 'live';
  taskCount: number;
}

export function Header({ onCreateTask, onLogout, dataSource, taskCount }: HeaderProps) {
  return (
    <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-border bg-background px-4 sm:px-6 py-3 gap-2 sm:gap-0">
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <span className="text-xs sm:text-sm font-bold">A</span>
          </div>
          <h1 className="text-base sm:text-lg font-bold tracking-tight">Aiko Control Centre</h1>
        </div>
        <Badge className="text-xs">V1</Badge>
        {dataSource === 'json' && (
          <Badge variant="warning" className="text-xs">Local</Badge>
        )}
        {dataSource === 'live' && (
          <Badge variant="success" className="text-xs">Live</Badge>
        )}
      </div>
      <div className="flex items-center gap-2 sm:gap-4 w-full sm:w-auto">
        <span className="text-xs text-muted-foreground ml-auto sm:ml-0">
          {taskCount} task{taskCount !== 1 ? 's' : ''}
        </span>
        <Button size="sm" variant="outline" onClick={onLogout} className="text-xs sm:text-sm">
          Log out
        </Button>
        <Button size="sm" onClick={onCreateTask} className="text-xs sm:text-sm">
          + New Task
        </Button>
      </div>
    </header>
  );
}
