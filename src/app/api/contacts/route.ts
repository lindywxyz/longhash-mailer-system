import { NextRequest, NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const db = getDb()
  const url = new URL(req.url)
  const limit = parseInt(url.searchParams.get('limit') || '50')
  const offset = parseInt(url.searchParams.get('offset') || '0')
  const search = url.searchParams.get('search') || ''
  const tag = url.searchParams.get('tag') || ''

  let where = "WHERE status = 'active'"
  const params: any[] = []

  if (search) {
    where += " AND (email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)"
    const s = `%${search}%`
    params.push(s, s, s)
  }

  if (tag) {
    where += ` AND tags LIKE ?`
    params.push(`%"${tag}"%`)
  }

  const total = (db.prepare(`SELECT COUNT(*) as c FROM contacts ${where}`).get(...params) as any)?.c || 0
  const contacts = db.prepare(`SELECT * FROM contacts ${where} ORDER BY email ASC LIMIT ? OFFSET ?`).all(...params, limit, offset)

  return NextResponse.json({ contacts, total, limit, offset })
}


export async function POST(req: NextRequest) {
  const db = getDb()
  const body = await req.json().catch(() => ({}))
  const email = String(body.email || '').trim().toLowerCase()
  if (!email || !email.includes('@')) return NextResponse.json({ error: 'Valid email required' }, { status: 400 })
  const existing = db.prepare('SELECT id FROM contacts WHERE LOWER(email) = LOWER(?)').get(email)
  if (existing) return NextResponse.json({ error: 'Contact already exists' }, { status: 409 })
  const tags = Array.isArray(body.tags) ? body.tags : (typeof body.tags === 'string' && body.tags ? [body.tags] : [])
  const id = globalThis.crypto.randomUUID()
  db.prepare("INSERT INTO contacts (id, email, first_name, last_name, tags, status) VALUES (?, ?, ?, ?, ?, 'active')").run(id, email, body.first_name || '', body.last_name || '', JSON.stringify(tags))
  const created = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id)
  return NextResponse.json(created, { status: 201 })
}
