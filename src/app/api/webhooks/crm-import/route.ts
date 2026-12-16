import { NextRequest, NextResponse } from 'next/server';
import { crmKeyOk } from '@/lib/secrets';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

// Public CRM ingest — sits under the /api/webhooks/ prefix (which the auth middleware
// treats as public), protected by a shared secret header. Lets the LongHash CRM sync
// engaged contacts (e.g. LP repliers) into the mailer under a tag.
//
// This previously used INSERT OR IGNORE, which meant an email already in the mailer
// was skipped ENTIRELY — its tags were never updated. Syncing an existing LP under a
// new tag reported success and silently did nothing. It now UPSERTS: new contacts are
// inserted, existing ones have the incoming tags MERGED into what they already carry.
//
// UNSUBSCRIBED CONTACTS ARE NEVER TOUCHED. Re-tagging someone who opted out would put
// them back on a list they left — they are counted and reported, never modified.

const parseTags = (raw: any): string[] => {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p.map(String) : [String(raw)];
    } catch {
      return raw.split(',').map((t) => t.trim()).filter(Boolean);
    }
  }
  return [];
};

export async function POST(req: NextRequest) {
  if (!crmKeyOk(req.headers.get('x-import-key'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { contacts } = await req.json();
  if (!contacts?.length) return NextResponse.json({ error: 'No contacts' }, { status: 400 });

  const db = getDb();
  const find = db.prepare('SELECT id, tags, first_name, last_name, status FROM contacts WHERE LOWER(email) = ?');
  const insert = db.prepare("INSERT INTO contacts (id, email, first_name, last_name, tags, status, last_open_date, last_click_date) VALUES (?, ?, ?, ?, ?, 'active', ?, ?)");
  const update = db.prepare("UPDATE contacts SET tags = ?, first_name = ?, last_name = ?, updated_at = datetime('now') WHERE id = ?");

  let imported = 0, tagsUpdated = 0, unchanged = 0, skippedUnsubscribed = 0;
  const unsubscribed: string[] = [];

  db.transaction(() => {
    for (const c of contacts) {
      if (!c.email) continue;
      const email = String(c.email).trim().toLowerCase();
      const incoming = parseTags(c.tags);
      const existing = find.get(email) as any;

      if (!existing) {
        insert.run(uuidv4(), email, c.first_name || '', c.last_name || '',
          JSON.stringify(incoming), c.last_open_date || null, c.last_click_date || null);
        imported++;
        continue;
      }

      if (existing.status !== 'active') {
        skippedUnsubscribed++;
        if (unsubscribed.length < 50) unsubscribed.push(email);
        continue;
      }

      const current = parseTags(existing.tags);
      // Plain dedupe — this project's tsconfig target predates Set spreading.
      const merged = current.slice();
      for (const t of incoming) if (merged.indexOf(t) === -1) merged.push(t);
      // Only fill names that are blank — never overwrite what the mailer already has.
      const first = existing.first_name || c.first_name || '';
      const last = existing.last_name || c.last_name || '';
      const tagsChanged = merged.length !== current.length;
      const namesChanged = first !== existing.first_name || last !== existing.last_name;

      if (!tagsChanged && !namesChanged) { unchanged++; continue; }
      update.run(JSON.stringify(merged), first, last, existing.id);
      tagsUpdated++;
    }
  })();

  return NextResponse.json({
    total: contacts.length,
    imported,          // brand-new contacts
    tagsUpdated,       // existing contacts that gained a tag (or a missing name)
    unchanged,         // already had everything
    skippedUnsubscribed,
    ...(unsubscribed.length ? { unsubscribedExamples: unsubscribed } : {}),
  });
}
