import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyUnsubscribeToken } from '@/lib/secrets';

// Accepts the current secret and UNSUBSCRIBE_SECRET_PREVIOUS (see src/lib/secrets.ts), so links in
// emails sent before a rotation keep working. A wrong-length token is a 403, not a 500.
const verifyToken = verifyUnsubscribeToken;

// GET: Show unsubscribe confirmation page
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const token = searchParams.get('token');
  const auto = searchParams.get('auto'); // for one-click List-Unsubscribe

  if (!id || !token) {
    return new NextResponse('Invalid unsubscribe link.', { status: 400 });
  }

  try {
    if (!verifyToken(id, token)) {
      return new NextResponse('Invalid unsubscribe link.', { status: 403 });
    }

    const db = getDb();
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id) as any;
    if (!contact) {
      return new NextResponse('Contact not found.', { status: 404 });
    }

    // One-click unsubscribe (from email client List-Unsubscribe header)
    if (auto === '1') {
      db.prepare("UPDATE contacts SET status = 'unsubscribed', updated_at = ? WHERE id = ?")
        .run(new Date().toISOString(), id);
      return new NextResponse(renderPage(contact.email, true), {
        headers: { 'Content-Type': 'text/html' },
      });
    }

    // Show confirmation page
    return new NextResponse(renderPage(contact.email, false), {
      headers: { 'Content-Type': 'text/html' },
    });
  } catch (e: any) {
    return new NextResponse('Something went wrong.', { status: 500 });
  }
}

// POST: Process unsubscribe
export async function POST(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  const token = searchParams.get('token');

  if (!id || !token) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
  }

  try {
    if (!verifyToken(id, token)) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 403 });
    }

    const db = getDb();
    const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id) as any;
    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 });
    }

    db.prepare("UPDATE contacts SET status = 'unsubscribed', updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), id);

    return new NextResponse(renderPage(contact.email, true), {
      headers: { 'Content-Type': 'text/html' },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

function renderPage(email: string, confirmed: boolean): string {
  const maskedEmail = email.replace(/(.{2})(.*)(@.*)/, '$1***$3');
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${confirmed ? 'Unsubscribed' : 'Unsubscribe'} - LongHash Ventures</title>
  <style>
    body { margin: 0; padding: 0; background: #f0f0f0; font-family: Arial, sans-serif; }
    .container { max-width: 480px; margin: 80px auto; background: #fff; padding: 48px 40px; text-align: center; }
    .logo { margin-bottom: 32px; }
    h1 { color: #333; font-size: 22px; margin: 0 0 16px 0; }
    p { color: #555; font-size: 15px; line-height: 1.6; margin: 0 0 24px 0; }
    .email { color: #E61E78; font-weight: 700; }
    .btn { display: inline-block; padding: 14px 32px; background: #E61E78; color: #fff; text-decoration: none; font-size: 14px; font-weight: 700; border: none; border-radius: 6px; cursor: pointer; letter-spacing: 0.5px; }
    .btn:hover { background: #c4165f; }
    .success { color: #2ecc71; font-size: 48px; margin-bottom: 16px; }
    .footer { margin-top: 32px; color: #999; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">
      <img src="https://cdn.prod.website-files.com/65711f4d982d7c36ae767750/65a894759a96b4844bf049eb_LHV%20Logo.png" alt="LongHash Ventures" width="160">
    </div>
    ${confirmed ? `
      <div class="success">&#10003;</div>
      <h1>You've been unsubscribed</h1>
      <p><span class="email">${maskedEmail}</span> has been removed from our mailing list. You will no longer receive newsletters from us.</p>
      <p class="footer">If this was a mistake, contact us at <a href="mailto:hello@longhash.vc" style="color:#E61E78;">hello@longhash.vc</a></p>
    ` : `
      <h1>Unsubscribe from LongHash Ventures</h1>
      <p>Click below to unsubscribe <span class="email">${maskedEmail}</span> from all future newsletters.</p>
      <form method="POST">
        <button type="submit" class="btn">UNSUBSCRIBE</button>
      </form>
      <p class="footer">You'll stop receiving newsletters. Investment-related communications may still be sent separately.</p>
    `}
  </div>
</body>
</html>`;
}
