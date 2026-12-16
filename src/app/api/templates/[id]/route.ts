import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
    const template = getDb().prepare('SELECT * FROM templates WHERE id = ?').get(params.id);
    if (!template) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ template });
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
    const body = await req.json();
    const existing = getDb().prepare('SELECT * FROM templates WHERE id = ?').get(params.id) as any;
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const name = body.name ?? existing.name;
    const subject = body.subject ?? existing.subject;
    const html_content = body.html_content ?? existing.html_content;
    getDb().prepare('UPDATE templates SET name=?, subject=?, html_content=?, updated_at=? WHERE id=?').run(name, subject, html_content, new Date().toISOString(), params.id);
    const template = getDb().prepare('SELECT * FROM templates WHERE id = ?').get(params.id);
    return NextResponse.json({ template });
}
