import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// Ensure images table exists
function ensureTable() {
    getDb().exec(`CREATE TABLE IF NOT EXISTS images (
          id TEXT PRIMARY KEY,
          data TEXT NOT NULL,
          content_type TEXT DEFAULT 'image/png',
          created_at TEXT DEFAULT (datetime('now'))
        )`);
  }

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
    ensureTable();
    const row = getDb().prepare('SELECT data, content_type FROM images WHERE id = ?').get(params.id) as any;
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const buf = Buffer.from(row.data, 'base64');
    return new NextResponse(buf, {
          headers: {
                  'Content-Type': row.content_type,
                  'Cache-Control': 'public, max-age=31536000, immutable',
                },
        });
  }

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    ensureTable();
    const { data, content_type } = await req.json();
    if (!data) return NextResponse.json({ error: 'data (base64) required' }, { status: 400 });
    getDb().prepare('INSERT OR REPLACE INTO images (id, data, content_type) VALUES (?, ?, ?)').run(params.id, data, content_type || 'image/png');
    return NextResponse.json({ success: true, url: `/api/images/${params.id}` });
  }
