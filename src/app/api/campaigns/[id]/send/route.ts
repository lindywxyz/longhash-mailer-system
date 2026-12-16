import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { sendCampaign } from '@/lib/mailer';
import { v4 as uuidv4 } from 'uuid';

export const dynamic = 'force-dynamic';
export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const campaignId = params.id;

    const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId) as any;
    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    // Lock: reject if campaign is already actively sending (started < 1 hour ago)
    if (campaign.status === 'sending' && campaign.started_at) {
      const startedAt = new Date(campaign.started_at).getTime();
      const oneHourAgo = Date.now() - 3600000;
      if (startedAt > oneHourAgo) {
        return NextResponse.json(
          { error: 'Campaign is already sending. If stalled, wait 1 hour for auto-unlock or manually set status to draft.' },
          { status: 409 }
        );
      }
    }

    const existingSends = db.prepare('SELECT COUNT(*) as c FROM sends WHERE campaign_id = ?').get(campaignId) as any;

    if (!existingSends || existingSends.c === 0) {
      let contacts: any[];
      if (campaign.tag) {
        contacts = db.prepare(
          "SELECT * FROM contacts WHERE status = 'active' AND tags LIKE '%' || ? || '%'"
        ).all(campaign.tag) as any[];
      } else {
        contacts = db.prepare("SELECT * FROM contacts WHERE status = 'active'").all() as any[];
      }

      const insert = db.prepare('INSERT INTO sends (id, campaign_id, contact_id, status) VALUES (?, ?, ?, ?)');
      const insertMany = db.transaction((items: any[]) => {
        for (const contact of items) {
          insert.run(uuidv4(), campaignId, contact.id, 'queued');
        }
      });
      insertMany(contacts);

      db.prepare('UPDATE campaigns SET total_recipients = ?, updated_at = ? WHERE id = ?')
        .run(contacts.length, new Date().toISOString(), campaignId);
    }

    sendCampaign(campaignId).catch(console.error);

    return NextResponse.json({ success: true, message: 'Campaign sending started' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
