import { NextRequest, NextResponse } from 'next/server';
import {
  createDashboardTask,
  escalatePriority,
  deleteDashboardTask,
  updateDashboardTask,
  getPendingActions,
  clearPendingActions,
} from '@/lib/aiko-store';
import type { Priority } from '@aiko/shared';

/**
 * POST /api/dashboard-action — handle dashboard user mutations.
 *
 * Actions:
 *   { action: "create_task", title, description?, priority? }
 *   { action: "escalate_priority", task_id, priority }
 *   { action: "delete_task", task_id }
 *   { action: "update_task", task_id, description?, acceptance_criteria?, constraints? }
 *
 * The dashboard does not authoritatively move stages. Aiko polls this queue,
 * decides assignment/sequencing, and publishes the resulting state back via /api/aiko-update.
 *
 * GET /api/dashboard-action — Aiko polls this to see pending actions.
 *   ?ack=true clears the queue after reading.
 */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;

    if (action === 'create_task') {
      if (!body.title?.trim()) {
        return NextResponse.json({ error: 'Title is required' }, { status: 400 });
      }
      const task = createDashboardTask({
        title: body.title.trim(),
        description: body.description || null,
        priority: body.priority || 'medium',
      });
      return NextResponse.json({ status: 'created', task });
    }

    if (action === 'escalate_priority') {
      if (!body.task_id || !body.priority) {
        return NextResponse.json({ error: 'task_id and priority required' }, { status: 400 });
      }
      const valid: Priority[] = ['low', 'medium', 'high', 'critical'];
      if (!valid.includes(body.priority)) {
        return NextResponse.json({ error: 'Invalid priority' }, { status: 400 });
      }
      const result = escalatePriority(body.task_id, body.priority);
      if (!result) {
        return NextResponse.json(
          { error: 'Cannot escalate — task not found or new priority is not higher' },
          { status: 400 },
        );
      }
      return NextResponse.json({ status: 'escalated', task: result });
    }

    if (action === 'delete_task') {
      if (!body.task_id) {
        return NextResponse.json({ error: 'task_id required' }, { status: 400 });
      }
      const deleted = deleteDashboardTask(body.task_id);
      if (!deleted) {
        return NextResponse.json(
          { error: 'Can only delete dashboard-created tasks' },
          { status: 400 },
        );
      }
      return NextResponse.json({ status: 'deleted' });
    }

    if (action === 'update_task') {
      if (!body.task_id) {
        return NextResponse.json({ error: 'task_id required' }, { status: 400 });
      }
      const result = updateDashboardTask(body.task_id, {
        description: body.description,
        acceptance_criteria: body.acceptance_criteria,
        constraints: body.constraints,
      });
      if (!result) {
        return NextResponse.json(
          { error: 'Can only edit dashboard-created tasks still in Inbox' },
          { status: 400 },
        );
      }
      return NextResponse.json({ status: 'updated', task: result });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    console.error('[Dashboard Action]', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

/**
 * GET /api/dashboard-action — Aiko reads pending dashboard actions.
 * Add ?ack=true to clear the queue after reading.
 */
export async function GET(request: NextRequest) {
  const ack = request.nextUrl.searchParams.get('ack') === 'true';

  // Optional auth for Aiko polling
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (process.env.AIKO_DASHBOARD_TOKEN && token !== process.env.AIKO_DASHBOARD_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const actions = ack ? clearPendingActions() : getPendingActions();

  return NextResponse.json({
    actions,
    count: actions.length,
    timestamp: new Date().toISOString(),
  });
}
