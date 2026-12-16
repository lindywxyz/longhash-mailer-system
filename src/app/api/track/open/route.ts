import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (id) {
    try {
      const db = getDb();
      const send = db.prepare('SELECT * FROM sends WHERE id = ?').get(id) as any;
      if (send && !send.opened_at) {
        db.prepare('UPDATE sends SET opened_at = ? WHERE id = ?').run(new Date().toISOString(), id);
        db.prepare('UPDATE campaigns SET open_count = open_count + 1, updated_at = ? WHERE id = ?').run(new Date().toISOString(), send.campaign_id);
      }
    } catch {}
  }
  // Return 1x1 transparent GIF
  const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  return new NextResponse(pixel, { headers: { 'Content-Type': 'image/gif', 'Cache-Control': 'no-store' } });
}
