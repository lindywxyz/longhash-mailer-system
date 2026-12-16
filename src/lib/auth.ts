import { randomBytes } from 'crypto';

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
// No fallback: an unset ADMIN_PASS refuses every login rather than accepting a password committed here.
const ADMIN_PASS = process.env.ADMIN_PASS || '';
const sessions = new Map<string, { user: string; expires: number }>();

export function validateCredentials(username: string, password: string): boolean {
  console.log('Login attempt:', username, 'Expected:', ADMIN_USER);
  return !!ADMIN_PASS && username === ADMIN_USER && password === ADMIN_PASS;
}

export function createSession(username: string): string {
  const token = randomBytes(32).toString('hex');
  sessions.set(token, { user: username, expires: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  console.log('Session created for', username);
  return token;
}

export function validateSession(token: string): boolean {
  const session = sessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expires) { sessions.delete(token); return false; }
  return true;
}

export function destroySession(token: string): void { sessions.delete(token); }
