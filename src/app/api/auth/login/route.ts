import { NextRequest, NextResponse } from 'next/server';
import { validateCredentials, createSession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();
  if (!validateCredentials(username, password))
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  const token = createSession(username);
  const res = NextResponse.json({ success: true });
  res.cookies.set('session_token', token, { httpOnly: true, secure: false, sameSite: 'lax', maxAge: 60 * 60 * 24 * 7, path: '/' });
  return res;
}
