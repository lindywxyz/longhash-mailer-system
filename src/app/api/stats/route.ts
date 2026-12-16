import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = getDb();
  const totalContacts = (db.prepare('SELECT COUNT(*) as c FROM contacts WHERE status = ?').get('active') as any)?.c || 0;
  const campaignsSent = (db.prepare("SELECT COUNT(*) as c FROM campaigns WHERE status = 'sent'").get() as any)?.c || 0;
  const recentCampaigns = db.prepare('SELECT * FROM campaigns ORDER BY created_at DESC LIMIT 10').all();

  let avgOpenRate = '0%', avgClickRate = '0%';
  const sent = db.prepare("SELECT * FROM campaigns WHERE status = 'sent' AND sent_count > 0").all() as any[];
  if (sent.length) {
    const totalOpen = sent.reduce((s: number, c: any) => s + (c.open_count || 0), 0);
    const totalClick = sent.reduce((s: number, c: any) => s + (c.click_count || 0), 0);
    const totalSent = sent.reduce((s: number, c: any) => s + c.sent_count, 0);
    if (totalSent > 0) { avgOpenRate = Math.round((totalOpen / totalSent) * 100) + '%'; avgClickRate = Math.round((totalClick / totalSent) * 100) + '%'; }
  }

  return NextResponse.json({ totalContacts, campaignsSent, avgOpenRate, avgClickRate, recentCampaigns });
}
