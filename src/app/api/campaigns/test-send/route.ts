import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

const RESEND_API_KEY = process.env.SMTP_PASS || '';
const FROM_NAME = process.env.FROM_NAME || 'LongHash Ventures';
const FROM_EMAIL = process.env.FROM_EMAIL || 'hello@longhash.vc';

export async function POST(req: NextRequest) {
  try {
    const { to, subject, body_html, template_id, from_name, from_email } = await req.json();

    if (!to || !subject) {
      return NextResponse.json({ error: 'Missing to or subject' }, { status: 400 });
    }

    // Get HTML content from template or inline body
    let html: string;
    if (template_id) {
      const db = getDb();
      const template = db.prepare('SELECT * FROM templates WHERE id = ?').get(template_id) as Record<string, unknown> | undefined;
      if (!template) return NextResponse.json({ error: 'Template not found' }, { status: 404 });
      html = template.html_content as string;
    } else if (body_html) {
      html = body_html;
    } else {
      return NextResponse.json({ error: 'Missing template_id or body_html' }, { status: 400 });
    }

    const senderName = from_name || FROM_NAME;
    const senderEmail = from_email || FROM_EMAIL;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${senderName} <${senderEmail}>`,
        to: [to],
        subject: `[TEST] ${subject}`,
        html: html,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      return NextResponse.json({ error: 'Send failed', details: errorData }, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json({ success: true, messageId: data.id });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
