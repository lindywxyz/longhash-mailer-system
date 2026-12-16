import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// Resend webhook event types we handle
type ResendEventType =
  | 'email.sent'
  | 'email.delivered'
  | 'email.delivery_delayed'
  | 'email.complained'
  | 'email.bounced'
  | 'email.opened'
  | 'email.clicked';

interface ResendWebhookEvent {
  type: ResendEventType;
  created_at: string;
  data: {
    email_id: string;
    from: string;
    to: string[];
    subject: string;
    created_at: string;
    click?: { link: string };
  };
}

export async function POST(request: NextRequest) {
  try {
    const event: ResendWebhookEvent = await request.json();
    const db = getDb();
    const now = new Date().toISOString();
    const resendId = event.data.email_id;

    if (!resendId) {
      return NextResponse.json({ error: 'Missing email_id' }, { status: 400 });
    }

    // Find the send record by resend_id
    const send = db.prepare('SELECT * FROM sends WHERE resend_id = ?').get(resendId) as any;

    if (!send) {
      // Not a tracked email â ignore silently
      return NextResponse.json({ received: true, matched: false });
    }

    const campaignId = send.campaign_id;

    switch (event.type) {
      case 'email.delivered':
        if (!send.delivered_at) {
          db.prepare('UPDATE sends SET delivered_at = ?, status = ? WHERE id = ?')
            .run(now, 'delivered', send.id);
          db.prepare('UPDATE campaigns SET delivered_count = delivered_count + 1, updated_at = ? WHERE id = ?')
            .run(now, campaignId);
        }
        break;

      case 'email.opened':
        if (!send.opened_at) {
          db.prepare('UPDATE sends SET opened_at = ? WHERE id = ?')
            .run(now, send.id);
          db.prepare('UPDATE campaigns SET open_count = open_count + 1, updated_at = ? WHERE id = ?')
            .run(now, campaignId);
          // Update contact's last open date
          db.prepare('UPDATE contacts SET last_open_date = ?, updated_at = datetime(?) WHERE id = ?')
            .run(now, now, send.contact_id);
        }
        break;

      case 'email.clicked':
        if (!send.clicked_at) {
          db.prepare('UPDATE sends SET clicked_at = ? WHERE id = ?')
            .run(now, send.id);
          db.prepare('UPDATE campaigns SET click_count = click_count + 1, updated_at = ? WHERE id = ?')
            .run(now, campaignId);
          // Update contact's last click date
          db.prepare('UPDATE contacts SET last_click_date = ?, updated_at = datetime(?) WHERE id = ?')
            .run(now, now, send.contact_id);
        }
        break;

      case 'email.bounced':
        if (!send.bounced_at) {
          db.prepare('UPDATE sends SET bounced_at = ?, status = ? WHERE id = ?')
            .run(now, 'bounced', send.id);
          db.prepare('UPDATE campaigns SET bounce_count = bounce_count + 1, updated_at = ? WHERE id = ?')
            .run(now, campaignId);
          // Mark contact as bounced
          db.prepare("UPDATE contacts SET status = 'bounced', updated_at = datetime(?) WHERE id = ?")
            .run(now, send.contact_id);
        }
        break;

      case 'email.complained':
        db.prepare('UPDATE sends SET status = ? WHERE id = ?')
          .run('complained', send.id);
        db.prepare('UPDATE campaigns SET complaint_count = complaint_count + 1, updated_at = ? WHERE id = ?')
          .run(now, campaignId);
        // Auto-unsubscribe on complaint
        db.prepare("UPDATE contacts SET status = 'unsubscribed', updated_at = datetime(?) WHERE id = ?")
          .run(now, send.contact_id);
        break;

      case 'email.delivery_delayed':
        db.prepare('UPDATE sends SET status = ? WHERE id = ?')
          .run('delayed', send.id);
        break;

      default:
        // Unknown event type â log and ignore
        break;
    }

    return NextResponse.json({ received: true, matched: true, type: event.type });
  } catch (error: any) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
