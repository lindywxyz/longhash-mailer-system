import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

// Helper: lookup contact by id or by email (when param contains @)
const findContact = (db: any, param: string) => {
    const isEmail = param.includes('@');
    const query = isEmail
              ? 'SELECT * FROM contacts WHERE LOWER(email) = LOWER(?)'
        : 'SELECT * FROM contacts WHERE id = ?';
      return db.prepare(query).get(param);
};

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    const db = getDb();
    const contact = findContact(db, params.id);
    if (!contact) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(contact);
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
    const db = getDb();
    const body = await req.json();
    const { email, first_name, last_name, status, tags } = body;

    const existing = findContact(db, params.id) as any;
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    if (email && email !== existing.email) {
        const dupe = db.prepare('SELECT id FROM contacts WHERE email = ? AND email != ?').get(email, existing.email);
        if (dupe) return NextResponse.json({ error: 'Email already exists' }, { status: 409 });
    }

    // Use email as the stable identifier for WHERE clause (handles null id rows)
    db.prepare(`
        UPDATE contacts SET
            email = ?,
            first_name = ?,
            last_name = ?,
            status = ?,
            tags = ?,
            updated_at = datetime('now')
        WHERE email = ?
    `).run(
        email ?? existing.email,
        first_name !== undefined ? first_name : existing.first_name,
        last_name !== undefined ? last_name : existing.last_name,
        status ?? existing.status,
        tags ? JSON.stringify(tags) : existing.tags,
        existing.email
    );

    const updated = findContact(db, existing.email);
    return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
    const db = getDb();
    const existing = findContact(db, params.id);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    db.prepare('DELETE FROM contacts WHERE email = ?').run((existing as any).email);
    return NextResponse.json({ success: true });
}
