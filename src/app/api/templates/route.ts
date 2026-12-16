import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

export const dynamic = 'force-dynamic';

export async function GET() {
  const templates = getDb().prepare('SELECT * FROM templates ORDER BY updated_at DESC').all();
  return NextResponse.json({ templates });
}

export async function POST(req: NextRequest) {
  const { name, subject, html_content } = await req.json();
  if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare('INSERT INTO templates (id, name, subject, html_content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, name, subject || '', html_content || '', now, now);
  const template = getDb().prepare('SELECT * FROM templates WHERE id = ?').get(id);
  return NextResponse.json({ template });
}
