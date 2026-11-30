'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Task, Agent, TaskLog, Priority } from '@aiko/shared';
import { STAGES } from '@aiko/shared';
import { Header } from '@/components/header';
import { AgentStatusBar } from '@/components/agent-status-bar';
import { KanbanBoard } from '@/components/kanban-board';
import { TaskDrawer } from '@/components/task-drawer';
import { ActivityFeed } from '@/components/activity-feed';
import { CreateTaskDialog } from '@/components/create-task-dialog';
import { DashboardSummary } from '@/components/dashboard-summary';
import { useRepository } from '@/lib/repository';

export default function Home() {
  const repo = useRepository();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [logs, setLogs] = useState<TaskLog[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const selectedTaskRef = useRef<Task | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    selectedTaskRef.current = selectedTask;
  }, [selectedTask]);

  const fetchAll = useCallback(async () => {
    try {
      const [t, a, l] = await Promise.all([
        repo.getTasks(),
        repo.getAgents(),
        repo.getLogs(),
      ]);
      setTasks(t);
      setAgents(a);
      setLogs(l);

      // Keep selected task in sync if drawer is open
      if (selectedTaskRef.current) {
        const updated = t.find((task) => task.id === selectedTaskRef.current!.id);
        if (updated) setSelectedTask(updated);
      }
    } catch (err) {
      console.error('[Aiko] Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  }, [repo]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Realtime subscription (polls in live mode, SSE in api mode, no-op in json mode)
  useEffect(() => {
    const unsubscribe = repo.subscribe((event) => {
      if (
        event.type === 'task_created' ||
        event.type === 'task_updated' ||
        event.type === 'task_deleted' ||
        event.type === 'aiko_update'
      ) {
        fetchAll();
      }
      if (event.type === 'log') {
        setLogs((prev) =>
          [
            {
              id: crypto.randomUUID(),
              task_run_id: (event.taskRunId as string) ?? '',
              timestamp: new Date().toISOString(),
              level: (event.level as string) ?? 'info',
              message: (event.message as string) ?? '',
            } as TaskLog,
            ...prev,
          ].slice(0, 100),
        );
      }
    });
    return unsubscribe;
  }, [repo, fetchAll]);

  function handleTaskClick(task: Task) {
    setSelectedTask(task);
    setDrawerOpen(true);
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth', { method: 'DELETE' });
      window.location.href = '/login';
    } catch (err) {
      console.error('[Aiko] Failed to log out:', err);
    }
  }

  // Create task via server-side endpoint (persists for Aiko to pick up)
  async function handleCreateTask(input: { title: string; description: string; priority: string; auto_run: boolean }) {
    try {
      await fetch('/api/dashboard-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_task',
          title: input.title,
          description: input.description || null,
          priority: input.priority,
        }),
      });
      await fetchAll();
    } catch (err) {
      console.error('[Aiko] Failed to create task:', err);
    }
  }

  // Delete dashboard-created task via server-side endpoint
  async function handleDeleteTask(taskId: string) {
    try {
      await fetch('/api/dashboard-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_task', task_id: taskId }),
      });
      setDrawerOpen(false);
      setSelectedTask(null);
      await fetchAll();
    } catch (err) {
      console.error('[Aiko] Failed to delete task:', err);
    }
  }

  // Escalate priority via server-side endpoint
  async function handleEscalatePriority(taskId: string, newPriority: Priority) {
    try {
      await fetch('/api/dashboard-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'escalate_priority',
          task_id: taskId,
          priority: newPriority,
        }),
      });
      await fetchAll();
    } catch (err) {
      console.error('[Aiko] Failed to escalate priority:', err);
    }
  }

  // Update task details via server-side endpoint (dashboard-created inbox tasks only)
  async function handleUpdateTask(taskId: string, fields: { description?: string | null; acceptance_criteria?: string | null; constraints?: string | null }) {
    try {
      await fetch('/api/dashboard-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_task', task_id: taskId, ...fields }),
      });
      await fetchAll();
    } catch (err) {
      console.error('[Aiko] Failed to update task:', err);
    }
  }

  // Stage counts for the summary bar
  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of STAGES) counts[s] = 0;
    for (const t of tasks) counts[t.stage] = (counts[t.stage] ?? 0) + 1;
    return counts;
  }, [tasks]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-muted border-t-primary" />
          <p className="text-sm text-muted-foreground">Loading mission control...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-background">
      <Header
        onCreateTask={() => setCreateOpen(true)}
        onLogout={handleLogout}
        dataSource={repo.source}
        taskCount={tasks.length}
      />
      <AgentStatusBar agents={agents} />
      <DashboardSummary stageCounts={stageCounts} tasks={tasks} agents={agents} />
      {/* Mobile: Stack vertically. Desktop: Side by side */}
      <div className="flex flex-1 flex-col lg:flex-row overflow-hidden">
        <div className="min-w-0 flex-1 overflow-hidden">
          <KanbanBoard
            tasks={tasks}
            onTaskClick={handleTaskClick}
          />
        </div>
        {/* Activity feed: Full width on mobile, sidebar on desktop */}
        <div className="lg:w-80 w-full h-48 lg:h-auto border-t lg:border-t-0 lg:border-l">
          <ActivityFeed logs={logs} />
        </div>
      </div>
      <TaskDrawer
        task={selectedTask}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onDelete={handleDeleteTask}
        onEscalatePriority={handleEscalatePriority}
        onUpdate={handleUpdateTask}
      />
      <CreateTaskDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateTask}
      />
    </div>
  );
}
