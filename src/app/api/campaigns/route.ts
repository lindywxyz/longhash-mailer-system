import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { v4 as uuidv4 } from 'uuid'

export const dynamic = 'force-dynamic'

export async function GET() {
  const campaigns = getDb().prepare('SELECT * FROM campaigns ORDER BY created_at DESC').all()
  return NextResponse.json({ campaigns })
}

export async function POST(req: NextRequest) {
  const { name, subject, template_id, tag, body_html, from_name, from_email, cc, bcc } = await req.json()
  if (!name || !subject) return NextResponse.json({ error: 'Name and subject required' }, { status: 400 })

  const db = getDb()
  const id = uuidv4()
  const now = new Date().toISOString()

  db.prepare(
    'INSERT INTO campaigns (id, name, subject, template_id, body_html, tag, from_name, from_email, cc, bcc, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, name, subject, template_id || null, body_html || null, tag || null, from_name || null, from_email || null, cc || null, bcc || null, 'draft', now, now)

  // Scope sends to contacts with matching tag, or all active contacts if no tag
  let contacts: any[]
  if (tag) {
    contacts = db.prepare(`SELECT * FROM contacts WHERE status = 'active' AND tags LIKE ?`).all(`%"${tag}"%`) as any[]
  } else {
    contacts = db.prepare(`SELECT * FROM contacts WHERE status = 'active'`).all() as any[]
  }

  const insertSend = db.prepare('INSERT INTO sends (id, campaign_id, contact_id, status, created_at) VALUES (?, ?, ?, ?, ?)')
  db.transaction((rows: any[]) => {
    for (const c of rows) insertSend.run(uuidv4(), id, c.id, 'queued', now)
  })(contacts)

  db.prepare('UPDATE campaigns SET total_recipients = ? WHERE id = ?').run(contacts.length, id)

  const campaign = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id)
  return NextResponse.json({ campaign })
}
