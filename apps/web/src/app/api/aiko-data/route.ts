import { NextResponse } from 'next/server';
import { getLatestPayload, getLastReceivedAt, getLogs, getMergedTasks, getPendingActions } from '@/lib/aiko-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const payload = getLatestPayload();
  const tasks = getMergedTasks();
  const logs = getLogs();
  const receivedAt = getLastReceivedAt();
  const pendingActions = getPendingActions();

  return NextResponse.json({
    tasks,
    agents: payload.agents,
    meta: payload.meta,
    logs,
    exported_at: payload.exported_at,
    last_received_at: receivedAt,
    pending_action_count: pendingActions.length,
  });
}
