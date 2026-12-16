import { NextRequest, NextResponse } from 'next/server';

const PUBLIC = ['/login', '/api/auth/', '/api/webhooks/', '/api/track/', '/api/unsubscribe', '/api/images/', '/_next/', '/favicon.ico'];

export function middleware(req: NextRequest) {
  // Skip auth in development
  if (process.env.NODE_ENV !== 'production') return NextResponse.next();

  if (PUBLIC.some(p => req.nextUrl.pathname.startsWith(p))) return NextResponse.next();

  const token = req.cookies.get('session_token')?.value;
  if (!token) {
    if (req.nextUrl.pathname.startsWith('/api/'))
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.redirect(new URL('/login', req.url));
  }

  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
