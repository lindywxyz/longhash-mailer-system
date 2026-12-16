import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

const SYNC_SECRET = process.env.ADMIN_TASK_SECRET;

interface ContactInput {
  email: string;
  first_name?: string;
  last_name?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (!SYNC_SECRET || body.secret !== SYNC_SECRET) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    const existing: ContactInput[] = body.existing || [];
    const potential: ContactInput[] = body.potential || [];
    const stats = { added: 0, updated: 0, errors: 0 };

    const allContacts = db.prepare('SELECT * FROM contacts').all() as Record<string, unknown>[];
    const byEmail = new Map<string, Record<string, unknown>>();
    allContacts.forEach(c => byEmail.set((c.email as string).toLowerCase(), c));

    const parseTags = (raw: unknown): string[] => {
      if (!raw) return [];
      const s = String(raw);
      try {
        const parsed = JSON.parse(s);
        if (Array.isArray(parsed)) return parsed;
      } catch { /* ignore */ }
      return s.split(',').map(t => t.trim()).filter(Boolean);
    };

    const syncList = (contacts: ContactInput[], addTag: string, removeTag: string) => {
      for (const c of contacts) {
        const email = (c.email || '').toLowerCase().trim();
        if (!email || !email.includes('@')) continue;
        const row = byEmail.get(email);
        if (row) {
          let tags = parseTags(row.tags);
          tags = tags.filter(t => t !== removeTag);
          if (!tags.includes(addTag)) tags.push(addTag);
          if (!tags.includes('lp-newsletter')) tags.push('lp-newsletter');
          db.prepare('UPDATE contacts SET tags = ? WHERE id = ?')
            .run(JSON.stringify(tags), row.id);
          stats.updated++;
        } else {
          const tags = JSON.stringify([addTag, 'lp-newsletter']);
          db.prepare(
            'INSERT INTO contacts (email, first_name, last_name, tags, status) VALUES (?, ?, ?, ?, ?)'
          ).run(email, c.first_name || '', c.last_name || '', tags, 'active');
          stats.added++;
        }
      }
    };

    syncList(existing, 'lp-existing', 'lp-potential');
    syncList(potential, 'lp-potential', 'lp-existing');

    const final = db.prepare('SELECT tags FROM contacts').all() as Record<string, unknown>[];
    const tagCounts: Record<string, number> = {};
    final.forEach(c => {
      parseTags(c.tags).forEach(t => { tagCounts[t] = (tagCounts[t] || 0) + 1; });
    });

    return NextResponse.json({ success: true, stats, tagCounts });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
