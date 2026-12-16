import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// POST /api/backfill-metrics { campaign_id }
// Recomputes a campaign's counters directly from the sends table (source of truth).
// sent_count = rows actually dispatched (sent_at set); other counters from their timestamps.
function recompute(db: any, campaignId: string) {
  const now = new Date().toISOString();
  const c = db.prepare(
    'SELECT ' +
    'SUM(CASE WHEN sent_at IS NOT NULL THEN 1 ELSE 0 END) as sent, ' +
    'SUM(CASE WHEN delivered_at IS NOT NULL THEN 1 ELSE 0 END) as delivered, ' +
    'SUM(CASE WHEN opened_at IS NOT NULL THEN 1 ELSE 0 END) as opened, ' +
    'SUM(CASE WHEN clicked_at IS NOT NULL THEN 1 ELSE 0 END) as clicked, ' +
    'SUM(CASE WHEN bounced_at IS NOT NULL THEN 1 ELSE 0 END) as bounced, ' +
    "SUM(CASE WHEN status = 'complained' THEN 1 ELSE 0 END) as complained " +
    'FROM sends WHERE campaign_id = ?'
  ).get(campaignId) as any;
  db.prepare(
    'UPDATE campaigns SET sent_count=?, delivered_count=?, open_count=?, click_count=?, bounce_count=?, complaint_count=?, updated_at=? WHERE id=?'
  ).run(c.sent || 0, c.delivered || 0, c.opened || 0, c.clicked || 0, c.bounced || 0, c.complained || 0, now, campaignId);
  return { sent: c.sent || 0, delivered: c.delivered || 0, opened: c.opened || 0, clicked: c.clicked || 0, bounced: c.bounced || 0, complained: c.complained || 0 };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const campaignId = body.campaign_id || body.campaignId;
    const db = getDb();
    if (campaignId) {
      return NextResponse.json({ recomputed: true, counts: recompute(db, campaignId) });
    }
    const ids = db.prepare('SELECT id FROM campaigns').all() as any[];
    const out: any = {};
    for (const r of ids) out[r.id] = recompute(db, r.id);
    return NextResponse.json({ recomputed: ids.length, counts: out });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
