import { getDb } from './db';
import { v4 as uuidv4 } from 'uuid';
import { unsubscribeToken } from './secrets';

const TRACKING_URL = process.env.TRACKING_URL || 'http://localhost:3000';
const RESEND_API_KEY = process.env.SMTP_PASS || '';
const FROM_NAME = process.env.FROM_NAME || 'LongHash Ventures';
const FROM_EMAIL = process.env.FROM_EMAIL || 'hello@longhash.vc';

let sentThisMinute = 0, sentToday = 0, minuteStart = Date.now(), dayStart = Date.now();

// Generate unsubscribe token for a contact
// Signed with the current UNSUBSCRIBE_SECRET only; throws if it is unset, so nothing is sent without a
// valid unsubscribe link.
function generateUnsubToken(contactId: string): string {
  return unsubscribeToken(contactId);
}

// Build unsubscribe URL for a contact
function getUnsubscribeUrl(contactId: string): string {
  const token = generateUnsubToken(contactId);
  return `${TRACKING_URL}/api/unsubscribe?id=${contactId}&token=${token}`;
}

// The tracking table is created in getDb() with the rest of the schema. It used to be created here at
// module load, which opened the database whenever this file was imported, including by `next build`.

async function waitForRateLimit() {
  const now = Date.now();
  if (now - minuteStart >= 60000) { sentThisMinute = 0; minuteStart = now; }
  if (now - dayStart >= 86400000) { sentToday = 0; dayStart = now; }
  if (sentToday >= 50000) return 'daily_limit';
  if (sentThisMinute >= 100) {
    await new Promise(r => setTimeout(r, 60000 - (Date.now() - minuteStart)));
    sentThisMinute = 0; minuteStart = Date.now();
  }
  sentThisMinute++; sentToday++;
  // Add 200ms delay between each send to avoid bursts
  await new Promise(r => setTimeout(r, 200));
}

function injectTracking(html: string, id: string): string {
  const pixel = `<img src="${TRACKING_URL}/api/track/open?id=${id}" width="1" height="1" style="display:none" />`;
  return html.replace('</body>', `${pixel}</body>`);
}

function injectUnsubscribeLink(html: string, unsubUrl: string): string {
  const unsubBlock = `<tr><td style="padding:16px 40px 24px 40px;text-align:center;"><p style="color:#999;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;margin:0;">You're receiving this because you subscribed to LongHash Ventures updates.<br><a href="${unsubUrl}" style="color:#999;text-decoration:underline;">Unsubscribe</a> from future emails.</p></td></tr>`;
  // Insert before the closing </table></td></tr></table> (the outer wrapper)
  return html.replace('</body>', `${unsubBlock}</body>`);
}

function personalize(html: string, data: Record<string, string>): string {
  let result = html;
  for (const [key, value] of Object.entries(data)) {
    result = result.replace(new RegExp(`{{\\s*${key}\\s*}}`, 'g'), value);
  }
  return result;
}

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  trackingId?: string,
  unsubscribeUrl?: string,
  options?: { fromName?: string; fromEmail?: string; cc?: string[]; bcc?: string[] }
) {
  const id = trackingId || uuidv4();
  let trackedHtml = injectTracking(html, id);

  // Inject unsubscribe link into the email body
  if (unsubscribeUrl) {
    trackedHtml = injectUnsubscribeLink(trackedHtml, unsubscribeUrl);
  }

  // Build headers including List-Unsubscribe for email clients
  const headers: Record<string, string> = {};
  if (unsubscribeUrl) {
    const oneClickUrl = `${unsubscribeUrl}&auto=1`;
    headers['List-Unsubscribe'] = `<${oneClickUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  // Use per-campaign sender if provided, otherwise fall back to env defaults
  const senderName = options?.fromName || FROM_NAME;
  const senderEmail = options?.fromEmail || FROM_EMAIL;

  // Retry logic for rate limit (429) errors
  let retries = 3;
  let lastError: any;

  while (retries > 0) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${senderName} <${senderEmail}>`,
        to: [to],
        cc: options?.cc && options.cc.length > 0 ? options.cc : undefined,
        bcc: options?.bcc && options.bcc.length > 0 ? options.bcc : undefined,
        subject: subject,
        html: trackedHtml,
        headers: Object.keys(headers).length > 0 ? headers : undefined,
      }),
    });

    if (response.status === 429) {
      retries--;
      if (retries > 0) {
        await new Promise(r => setTimeout(r, 10000));
        continue;
      }
      const errorData = await response.text();
      lastError = new Error(`Resend API error (429): ${errorData}`);
      throw lastError;
    }

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Resend API error (${response.status}): ${errorData}`);
    }

    const result = await response.json();

    try {
      const db = getDb();
      db.prepare(
        'INSERT OR IGNORE INTO tracking (id, email, status, created_at) VALUES (?, ?, ?, ?)'
      ).run(id, to, 'sent', new Date().toISOString());
    } catch (e) {
      // tracking table may not exist
    }

    return { id, resendId: result.id };
  }

  throw lastError || new Error('Failed after retries');
}

export async function sendCampaign(campaignId: string) {
  const db = getDb();
  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaignId) as any;
  if (!campaign) throw new Error('Campaign not found');

  // Get email HTML from template or inline body_html
  let emailHtml: string;
  const template = campaign.template_id
    ? db.prepare('SELECT * FROM templates WHERE id = ?').get(campaign.template_id) as any
    : null;
  if (campaign.template_id && !template) throw new Error('Template not found');
  if (template) {
    emailHtml = template.html_content;
  } else if (campaign.body_html) {
    emailHtml = campaign.body_html;
  } else {
    throw new Error('No template or body HTML provided');
  }

  db.prepare('UPDATE campaigns SET status=?, started_at=?, updated_at=? WHERE id=?')
    .run('sending', new Date().toISOString(), new Date().toISOString(), campaignId);

  // Parse per-campaign sender and CC settings
  const sendOptions: { fromName?: string; fromEmail?: string; cc?: string[]; bcc?: string[] } = {};
  if (campaign.from_name) sendOptions.fromName = campaign.from_name;
  if (campaign.from_email) sendOptions.fromEmail = campaign.from_email;
  if (campaign.cc) {
    sendOptions.cc = campaign.cc.split(',').map((e: string) => e.trim()).filter(Boolean);
  }
  if (campaign.bcc) {
        sendOptions.bcc = campaign.bcc.split(',').map((e: string) => e.trim()).filter(Boolean);
  }

  let sent = 0, failed = 0;

  // Atomic claim loop: grab one queued/failed send at a time inside a transaction
  // This prevents duplicate sends when multiple sendCampaign() processes run concurrently
  while (true) {
    const rec = db.transaction(() => {
      const r = db.prepare(
        "SELECT * FROM sends WHERE campaign_id = ? AND status IN ('queued', 'failed') LIMIT 1"
      ).get(campaignId) as any;
      if (r) {
        db.prepare("UPDATE sends SET status = 'processing' WHERE id = ?").run(r.id);
      }
      return r;
    })();

    if (!rec) break; // No more records to process

    try {
      const limitCheck = await waitForRateLimit();
      if (limitCheck === 'daily_limit') {
        db.prepare("UPDATE sends SET status = 'queued' WHERE id = ?").run(rec.id);
        continue;
      }

      const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(rec.contact_id) as any;
      if (!contact) {
        db.prepare("UPDATE sends SET status = 'failed', error = 'Contact not found' WHERE id = ?").run(rec.id);
        failed++;
        continue;
      }

      const html = personalize(emailHtml, {
        first_name: contact.first_name || '',
        last_name: contact.last_name || '',
        email: contact.email,
        company: contact.company || '',
      });

      // Generate per-recipient unsubscribe URL
      const unsubUrl = getUnsubscribeUrl(contact.id || contact.email);

      const result = await sendEmail(contact.email, campaign.subject || (template ? template.subject : ''), html, rec.id, unsubUrl, sendOptions);
      // Store resend_id for webhook matching
      db.prepare('UPDATE sends SET status=?, sent_at=?, resend_id=? WHERE id=?')
        .run('sent', new Date().toISOString(), result.resendId, rec.id);
      sent++;
    } catch (err: any) {
      db.prepare('UPDATE sends SET status=?, error=? WHERE id=?')
        .run('failed', err.message, rec.id);
      failed++;
    }
  }

      const sentCount = (db.prepare('SELECT COUNT(*) as c FROM sends WHERE campaign_id = ? AND sent_at IS NOT NULL').get(campaignId) as any).c;
  const remaining = (db.prepare("SELECT COUNT(*) as c FROM sends WHERE campaign_id = ? AND status IN ('queued', 'failed')").get(campaignId) as any).c;

  db.prepare('UPDATE campaigns SET status=?, completed_at=?, sent_count=?, updated_at=? WHERE id=?')
    .run(remaining > 0 ? 'paused' : 'sent', new Date().toISOString(), sentCount, new Date().toISOString(), campaignId);
}
