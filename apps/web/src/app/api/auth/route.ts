import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, sessionValue } from '@/lib/session';

export async function POST(request: NextRequest) {
  const expected = await sessionValue();
  if (!expected) {
    return NextResponse.json({ error: 'DASHBOARD_PASSWORD is not set' }, { status: 503 });
  }

  try {
    const { password } = await request.json();
    if (typeof password !== 'string' || password !== process.env.DASHBOARD_PASSWORD) {
      return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set(SESSION_COOKIE, expected, {
      httpOnly: true,
      secure: request.nextUrl.protocol === 'https:',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
      path: '/',
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}
