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
  const contacts = db.prepare("SELECT id, tags FROM contacts WHERE tags LIKE '%lp-newsletter%'").all() as any[]

  let fixed = 0

  for (const contact of contacts) {
    try {
      const tags: string[] = JSON.parse(contact.tags || '[]')
      if (tags.includes('lp-newsletter') && tags.includes('general-newsletter')) {
        const newTags = tags.filter(t => t !== 'general-newsletter')
        db.prepare('UPDATE contacts SET tags = ? WHERE id = ?')
          .run(JSON.stringify(newTags), contact.id)
        fixed++
      }
    } catch {
      // skip malformed tags
    }
  }

  return NextResponse.json({ success: true, fixed, total: contacts.length })
}
