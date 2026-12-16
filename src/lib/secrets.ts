import crypto from 'crypto';

// Secrets read from the environment, failing closed. Until 2026-10-22 each of these had a hard-coded
// fallback committed to the repo, so an unset variable
// silently ran the app on a public value, and rotating a secret after a leak protected nothing.

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

// Unsubscribe links are HMAC(contactId) with UNSUBSCRIBE_SECRET. Links already sitting in people's
// inboxes were signed with the OLD secret, so after a rotation put the old value in
// UNSUBSCRIBE_SECRET_PREVIOUS: new links are signed with the new secret only, and both verify, so no
// recipient loses a working unsubscribe link (CAN-SPAM / PDPA). Remove PREVIOUS after ~90 days.
function sign(secret: string, contactId: string): string {
  return crypto.createHmac('sha256', secret).update(contactId).digest('hex').slice(0, 16);
}

export function unsubscribeToken(contactId: string): string {
  return sign(requireEnv('UNSUBSCRIBE_SECRET'), contactId);
}

export function verifyUnsubscribeToken(contactId: string, token: string): boolean {
  const secrets = [process.env.UNSUBSCRIBE_SECRET, process.env.UNSUBSCRIBE_SECRET_PREVIOUS].filter(Boolean) as string[];
  const got = Buffer.from(String(token));
  return secrets.some((s) => {
    const want = Buffer.from(sign(s, contactId));
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  });
}

// Shared key for the CRM webhooks. An unset CRM_IMPORT_KEY used to compare undefined === undefined
// and let a request with no header through.
export function crmKeyOk(header: string | null): boolean {
  const key = process.env.CRM_IMPORT_KEY;
  if (!key || !header) return false;
  const a = Buffer.from(header), b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
