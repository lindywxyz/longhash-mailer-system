import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { sendEmail } from '@/lib/mailer';

export const dynamic = 'force-dynamic';

function personalize(html: string, data: Record<string, string>): string {
    let result = html;
    for (const [key, value] of Object.entries(data)) {
        result = result.replace(new RegExp(`{{\\s*${key}\\s*}}`, 'g'), value);
    }
    return result;
}

export async function POST(req: NextRequest) {
    try {
        const { template_id, campaign_id, recipients, subject, cc, from_name, from_email } = await req.json();

        if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
            return NextResponse.json({ error: 'recipients[] required' }, { status: 400 });
        }

        if (!template_id && !campaign_id) {
            return NextResponse.json({ error: 'template_id or campaign_id required' }, { status: 400 });
        }

        if (recipients.length > 10) {
            return NextResponse.json({ error: 'Max 10 test recipients' }, { status: 400 });
        }

        const db = getDb();
        let htmlContent = '';
        let emailSubject = subject || 'Test Email';
        let emailFromName: string | undefined = from_name;
        let emailFromEmail: string | undefined = from_email;
        let ccList: string[] = [];
    let bccList: string[] = [];

        if (campaign_id) {
            // Campaign-based test send
            const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(campaign_id) as any;
            if (!campaign) {
                return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
            }
            htmlContent = campaign.body_html || '';
            emailSubject = subject || campaign.subject || 'Test Email';
            emailFromName = from_name || campaign.from_name;
            emailFromEmail = from_email || campaign.from_email;
            // Parse CC from campaign or request
            if (cc) {
                ccList = Array.isArray(cc) ? cc : cc.split(',').map((e: string) => e.trim()).filter(Boolean);
            } else if (campaign.cc) {
                ccList = campaign.cc.split(',').map((e: string) => e.trim()).filter(Boolean);
            }
        // Parse BCC from campaign
        if (campaign.bcc) {
            bccList = campaign.bcc.split(',').map((e: string) => e.trim()).filter(Boolean);
        }
        } else {
            // Template-based test send
            const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(template_id) as any;
            if (!template) {
                return NextResponse.json({ error: 'Template not found' }, { status: 404 });
            }
            htmlContent = template.html_content;
            emailSubject = subject || template.subject || 'Test Email';
            // Parse CC from request only (templates don't have CC)
            if (cc) {
                ccList = Array.isArray(cc) ? cc : cc.split(',').map((e: string) => e.trim()).filter(Boolean);
            }
        }

        const results = [];

        for (const email of recipients) {
            // Look up contact by email for personalization
            const contact = db.prepare('SELECT * FROM contacts WHERE email = ?').get(email) as any;
            const personalizedHtml = personalize(htmlContent, {
                first_name: contact?.first_name || '',
                last_name: contact?.last_name || '',
                email: email,
            });

            const result = await sendEmail(
                email,
                emailSubject,
                personalizedHtml,
                undefined,
                undefined,
                {
                    fromName: emailFromName,
                    fromEmail: emailFromEmail,
                    cc: ccList.length > 0 ? ccList : undefined,
                bcc: bccList.length > 0 ? bccList : undefined,
                }
            );
            results.push({ email, ...result });
        }

        return NextResponse.json({ success: true, results });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
