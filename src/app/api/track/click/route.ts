import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  const url = req.nextUrl.searchParams.get('url');
  if (id) {
    try {
      const db = getDb();
      const send = db.prepare('SELECT * FROM sends WHERE id = ?').get(id) as any;
      if (send && !send.clicked_at) {
        db.prepare('UPDATE sends SET clicked_at = ? WHERE id = ?').run(new Date().toISOString(), id);
        db.prepare('UPDATE campaigns SET click_count = click_count + 1, updated_at = ? WHERE id = ?').run(new Date().toISOString(), send.campaign_id);
      }
    } catch {}
  }
  return NextResponse.redirect(url ? decodeURIComponent(url) : 'https://longhash.vc');
}
