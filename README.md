# Mailer: in-house email campaigns for a venture fund

I built this tool at LongHash Ventures to send newsletters and LP updates without a paid email platform. The team uses it to write campaigns, pick an audience by tag, send, and see who opened and clicked.

This is a portfolio copy. It holds no contacts, campaigns or send history. Settings come from environment variables.

## What it does

- **Contacts and tags.** Import contacts from JSON or from the team's CRM through a webhook. Tag them (for example `lp-newsletter`, `general-newsletter`) and send to one tag.
- **Templates and campaigns.** HTML template editor with merge fields such as `{{first_name}}`. Campaigns have CC/BCC and a test send.
- **Sending.** Sends through the Resend API with a rate limit (100 a minute, 200 ms gap between sends) so a large list does not trip spam limits.
- **Tracking.** Open pixel and click redirects per recipient. Resend webhooks update delivery and bounce status. The dashboard shows open and click rates per campaign.
- **Unsubscribe.** Each email has a signed (HMAC) unsubscribe link. The secret can rotate without breaking links already sent.
- **CRM sync.** Export and import webhooks keep tags in step with the team's CRM.

## Security choices

- No secret has a fallback in code. If `ADMIN_PASS`, `UNSUBSCRIBE_SECRET` or `ADMIN_TASK_SECRET` is missing, the app refuses the action.
- One-off admin routes need a secret from the environment, not one written in the code.
- Login is a single admin account. Tracking, unsubscribe and webhook routes are public by design. The CRM webhooks need a shared key in a header.

## Stack

Next.js 14 (App Router), TypeScript, Tailwind, SQLite (better-sqlite3), Resend. Runs in Docker on Railway.

## Run it

```bash
npm install
cp .env.example .env   # then set every value
npm run dev            # http://localhost:3000
```

`.env.example` lists every variable. Set `ADMIN_PASS`, `SESSION_SECRET`, `UNSUBSCRIBE_SECRET` and `ADMIN_TASK_SECRET` to long random strings.

## Deploy

```bash
docker build -t mailer .
docker run -p 3000:3000 --env-file .env -v $(pwd)/data:/app/data mailer
```

Mount `/app/data` on a volume so the SQLite database survives restarts.
