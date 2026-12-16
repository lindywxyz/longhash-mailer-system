import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(req: NextRequest) {
  const { smtpHost, smtpPort, smtpUser, smtpPass, fromName, fromEmail } = await req.json();
  try {
    const t = nodemailer.createTransport({ host: smtpHost, port: smtpPort, secure: smtpPort === 465, auth: { user: smtpUser, pass: smtpPass } });
    await t.verify();
    await t.sendMail({ from: `"${fromName}" <${fromEmail}>`, to: smtpUser, subject: 'LongHash Mailer - Test Email', html: '<p>SMTP connection successful!</p>' });
    return NextResponse.json({ success: true });
  } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}
