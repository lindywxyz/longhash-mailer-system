import { NextRequest, NextResponse } from 'next/server';
import { crmKeyOk } from '@/lib/secrets';
import { getDb } from '@/lib/db';

// Public CRM read — the mirror of /api/webhooks/crm-import. Sits under the
// /api/webhooks/ prefix (which the auth middleware treats as public) and is
// protected by the same shared secret, so the LongHash CRM can READ the list it
// already writes to. Without this, the CRM can add contacts but never check what
// is already here — so it cannot tell whether a prospect is an existing LP, and
// cannot reconcile tags.
//
// GET /api/webhooks/crm-export            -> every active contact
// GET /api/webhooks/crm-export?tag=lp-existing
// GET /api/webhooks/crm-export?fields=email   -> emails only (small payload)
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!crmKeyOk(req.headers.get('x-import-key'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const tag = url.searchParams.get('tag') || '';
  const emailsOnly = url.searchParams.get('fields') === 'email';
  const includeInactive = url.searchParams.get('includeInactive') === '1';

  const db = getDb();
  const where: string[] = [];
  const params: any[] = [];
  if (!includeInactive) where.push("status = 'active'");
  if (tag) { where.push('tags LIKE ?'); params.push(`%"${tag}"%`); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const rows = db
    .prepare(`SELECT id, email, first_name, last_name, tags, status, last_open_date, last_click_date FROM contacts ${clause} ORDER BY email ASC`)
    .all(...params) as any[];

  // tags is stored as a JSON-array string; hand back a real array so callers don't
  // each have to re-implement the parse (and get it wrong on legacy rows).
  const contacts = rows.map((r) => {
    let tags: string[] = [];
    if (typeof r.tags === 'string' && r.tags) {
      try { tags = JSON.parse(r.tags); } catch { tags = r.tags.split(',').map((t: string) => t.trim()).filter(Boolean); }
    } else if (Array.isArray(r.tags)) tags = r.tags;
    return emailsOnly ? { email: r.email } : { ...r, tags };
  });

  return NextResponse.json({ contacts, total: contacts.length, ...(tag ? { tag } : {}) });
}
