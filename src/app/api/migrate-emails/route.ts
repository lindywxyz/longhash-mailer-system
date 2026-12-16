import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export const dynamic = 'force-dynamic'

function collisionGroups(db: any) {
  const dupes = db.prepare(
    "SELECT LOWER(email) AS lower_email FROM contacts GROUP BY LOWER(email) HAVING COUNT(*) > 1"
  ).all() as any[]
  return dupes.map((g: any) => ({
    lower_email: g.lower_email,
    rows: db.prepare(
      "SELECT id, email, first_name, last_name, tags, status, last_open_date, last_click_date FROM contacts WHERE LOWER(email) = ?"
    ).all(g.lower_email)
  }))
}

// GET /api/migrate-emails -> list case-duplicate groups (read-only)
export async function GET() {
  const db = getDb()
  return NextResponse.json({ groups: collisionGroups(db) })
}

// POST /api/migrate-emails
//   ?merge=1 -> for each case-duplicate group, keep the already-lowercase row,
//               reassign the other rows' sends to it, delete the extras, then lowercase all.
//   default  -> abort (409) if any case-duplicates exist, else lowercase all.
export async function POST(req: Request) {
  const db = getDb()
  const merge = new URL(req.url).searchParams.get('merge') === '1'
  const groups = collisionGroups(db)

  if (groups.length > 0 && !merge) {
    return NextResponse.json(
      { ok: false, error: 'Case-duplicate emails exist. Re-run with ?merge=1 to merge them, or resolve manually.', groups },
      { status: 409 }
    )
  }

  let mergedGroups = 0
  let reassignedSends = 0
  let deletedDuplicates = 0

  if (merge && groups.length > 0) {
    const run = db.transaction((grps: any[]) => {
      for (const g of grps) {
        const keeper = g.rows.find((r: any) => r.email === g.lower_email) || g.rows[0]
        const others = g.rows.filter((r: any) => r.id !== keeper.id)
        for (const o of others) {
          const info = db.prepare("UPDATE sends SET contact_id = ? WHERE contact_id = ?").run(keeper.id, o.id)
          reassignedSends += info.changes
          db.prepare("DELETE FROM contacts WHERE id = ?").run(o.id)
          deletedDuplicates++
        }
        mergedGroups++
      }
    })
    run(groups)
  }

  const before = db.prepare("SELECT COUNT(*) AS c FROM contacts WHERE email <> LOWER(email)").get() as any
  const info = db.prepare(
    "UPDATE contacts SET email = LOWER(email), updated_at = datetime('now') WHERE email <> LOWER(email)"
  ).run()

  return NextResponse.json({
    ok: true,
    mergedGroups,
    reassignedSends,
    deletedDuplicates,
    mixedCaseBefore: before.c,
    updated: info.changes
  })
}
