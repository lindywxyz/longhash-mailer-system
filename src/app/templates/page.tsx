'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/templates').then(r => r.json()).then(d => setTemplates(d.templates || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Templates</h1>
            <Link href="/templates/editor" className="btn-primary">New Template</Link>
          </div>

          {loading ? <div className="text-slate-400">Loading...</div> : templates.length === 0 ? (
            <div className="card p-12 text-center">
              <p className="text-slate-500 mb-4">No templates yet. Create your first email template.</p>
              <Link href="/templates/editor" className="btn-primary">Create Template</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map(t => (
                <Link key={t.id} href={`/templates/editor?id=${t.id}`} className="card p-5 hover:border-indigo-300 transition-colors">
                  <h3 className="font-semibold text-slate-900 mb-1">{t.name}</h3>
                  <p className="text-sm text-slate-500 mb-3">{t.subject || 'No subject'}</p>
                  <p className="text-xs text-slate-400">Last edited: {t.updated_at?.slice(0, 10) || '—'}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
