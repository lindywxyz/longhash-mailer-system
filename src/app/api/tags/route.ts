import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
    const db = getDb()
    const rows = db.prepare(
          `SELECT tags FROM contacts WHERE status = 'active' AND tags IS NOT NULL AND tags != '[]'`
        ).all() as any[]

  const counts: Record<string, number> = {}
      for (const row of rows) {
            try {
                    const tags: string[] = JSON.parse(row.tags || '[]')
                    for (const t of tags) { if (t) counts[t] = (counts[t] || 0) + 1 }
            } catch {}
      }
    const tags = Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name))
    return NextResponse.json({ tags })
}
