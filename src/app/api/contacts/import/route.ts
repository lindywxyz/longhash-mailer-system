import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
  const { contacts } = await req.json();
  if (!contacts?.length) return NextResponse.json({ error: 'No contacts' }, { status: 400 });

  const db = getDb();
  const insert = db.prepare('INSERT OR IGNORE INTO contacts (id, email, first_name, last_name, tags, status, last_open_date, last_click_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  let imported = 0;

  db.transaction(() => {
    for (const c of contacts) {
      if (!c.email) continue;
              const r = insert.run(uuidv4(), String(c.email).trim().toLowerCase(), c.first_name || '', c.last_name || '', JSON.stringify(Array.isArray(c.tags) ? c.tags : (typeof c.tags === 'string' && c.tags ? [c.tags] : [])), 'active', c.last_open_date || null, c.last_click_date || null);
      if (r.changes > 0) imported++;
    }
  })();

  return NextResponse.json({ imported, total: contacts.length });
}
