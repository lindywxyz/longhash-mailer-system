import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(params.id);
    if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const sends = db.prepare(`
      SELECT s.id, s.status, s.sent_at, s.delivered_at, s.opened_at, s.clicked_at, s.bounced_at, s.error,
          c.email, c.first_name, c.last_name
      FROM sends s
      LEFT JOIN contacts c ON s.contact_id = c.id
      WHERE s.campaign_id = ?
      ORDER BY s.sent_at DESC
    `).all(params.id);

    return NextResponse.json({ campaign, sends });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(params.id) as any;
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const body = await req.json();
    const { name, subject, body_html, tag, from_name, from_email, cc, bcc, status } = body;

    db.prepare(`
      UPDATE campaigns SET
        name = ?,
        subject = ?,
        body_html = ?,
        tag = ?,
        from_name = ?,
        from_email = ?,
        cc = ?,
        bcc = ?,
        status = ?,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(
      name ?? existing.name,
      subject ?? existing.subject,
      body_html ?? existing.body_html,
      tag !== undefined ? tag : existing.tag,
      from_name ?? existing.from_name,
      from_email ?? existing.from_email,
      cc !== undefined ? cc : existing.cc,
      bcc !== undefined ? bcc : existing.bcc,
      status ?? existing.status,
      params.id
    );

    const updated = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(params.id);
    return NextResponse.json(updated);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(params.id);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    db.prepare('DELETE FROM sends WHERE campaign_id = ?').run(params.id);
    db.prepare('DELETE FROM campaigns WHERE id = ?').run(params.id);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
