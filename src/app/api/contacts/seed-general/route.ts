import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const secret = url.searchParams.get('secret')
  if (!process.env.ADMIN_TASK_SECRET || secret !== process.env.ADMIN_TASK_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const db = getDb()
  const contacts = db.prepare('SELECT id, tags FROM contacts').all() as any[]

  let updated = 0
  let skipped = 0

  for (const contact of contacts) {
    try {
      const tags: string[] = JSON.parse(contact.tags || '[]')
      if (!tags.includes('general-newsletter')) {
        tags.push('general-newsletter')
        db.prepare('UPDATE contacts SET tags = ? WHERE id = ?')
          .run(JSON.stringify(tags), contact.id)
        updated++
      } else {
        skipped++
      }
    } catch {
      // skip malformed tags
    }
  }

  return NextResponse.json({
    success: true,
    updated,
    skipped,
    total: contacts.length,
  })
}
