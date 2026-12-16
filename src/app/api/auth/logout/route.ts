import { NextRequest, NextResponse } from 'next/server';
import { destroySession } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const token = req.cookies.get('session_token')?.value;
  if (token) destroySession(token);
  const res = NextResponse.json({ success: true });
  res.cookies.delete('session_token');
  return res;
}
