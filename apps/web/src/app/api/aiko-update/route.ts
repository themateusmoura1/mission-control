import { NextRequest, NextResponse } from 'next/server';
import { setLatestPayload, type AikoUpdatePayload } from '@/lib/aiko-store';

export async function POST(request: NextRequest) {
  try {
    // Authenticate via bearer token
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!process.env.AIKO_DASHBOARD_TOKEN) {
      console.warn('[Aiko] AIKO_DASHBOARD_TOKEN not set — rejecting all requests');
      return NextResponse.json({ error: 'Server misconfigured' }, { status: 500 });
    }

    if (token !== process.env.AIKO_DASHBOARD_TOKEN) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload: AikoUpdatePayload = await request.json();

    // Basic validation
    if (!payload.tasks || !Array.isArray(payload.tasks)) {
      return NextResponse.json({ error: 'Invalid payload: tasks array required' }, { status: 400 });
    }
    if (!payload.agents || !Array.isArray(payload.agents)) {
      return NextResponse.json({ error: 'Invalid payload: agents array required' }, { status: 400 });
    }

    setLatestPayload(payload);

    return NextResponse.json({
      status: 'received',
      timestamp: new Date().toISOString(),
      records_processed: {
        tasks: payload.tasks.length,
        agents: payload.agents.length,
      },
    });
  } catch (error) {
    console.error('[Aiko] Update error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
