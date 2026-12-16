'use client';
import { Suspense } from 'react';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';

const DEFAULT_HTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>body{margin:0;padding:0;font-family:Arial,sans-serif;background:#f4f4f4}
.container{max-width:600px;margin:0 auto;background:#fff}
.header{background:#1a1a2e;padding:30px;text-align:center;color:#fff}
.header h1{margin:0;font-size:24px}
.content{padding:30px}
.footer{background:#f8f8f8;padding:20px;text-align:center;font-size:12px;color:#888}</style>
</head><body>
<div class="container">
<div class="header"><h1>LongHash Ventures</h1><p style="margin:5px 0 0;opacity:0.8">Monthly Newsletter</p></div>
<div class="content"><h2>Your headline here</h2><p>Start writing your newsletter content...</p></div>
<div class="footer"><p>LongHash Ventures &copy; 2026</p></div>
</div></body></html>`;

function EditorContent() {
  const params = useSearchParams();
  const router = useRouter();
  const editId = params.get('id');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [html, setHtml] = useState(DEFAULT_HTML);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (editId) {
      fetch(`/api/templates/${editId}`).then(r => r.json()).then(d => {
        if (d.template) { setName(d.template.name); setSubject(d.template.subject); setHtml(d.template.html_content); }
      });
    }
  }, [editId]);

  const handleSave = async () => {
    if (!name) { setMsg('Template name required'); return; }
    setSaving(true); setMsg('');
    const body = { name, subject, html_content: html };
    const url = editId ? `/api/templates/${editId}` : '/api/templates';
    const method = editId ? 'PUT' : 'POST';
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error('Save failed');
      const data = await res.json();
      setMsg('Saved!');
      if (!editId && data.template?.id) router.push(`/templates/editor?id=${data.template.id}`);
    } catch { setMsg('Error saving'); }
    finally { setSaving(false); }
  };

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-4 lg:p-6 pt-16 lg:pt-6">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-slate-900">{editId ? 'Edit' : 'New'} Template</h1>
            <div className="flex gap-2 items-center">
              {msg && <span className={`text-sm ${msg === 'Saved!' ? 'text-green-600' : 'text-red-600'}`}>{msg}</span>}
              <button onClick={() => setPreview(!preview)} className="btn-secondary">{preview ? 'Edit' : 'Preview'}</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <input type="text" placeholder="Template name" value={name} onChange={e => setName(e.target.value)} className="input-field" />
            <input type="text" placeholder="Email subject line" value={subject} onChange={e => setSubject(e.target.value)} className="input-field" />
          </div>
          {preview ? (
            <div className="card overflow-hidden">
              <iframe srcDoc={html} className="w-full border-0" style={{ height: '70vh' }} title="Preview" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" style={{ height: '70vh' }}>
              <textarea value={html} onChange={e => setHtml(e.target.value)}
                className="w-full h-full p-4 font-mono text-sm border border-slate-300 rounded-lg resize-none focus:ring-2 focus:ring-indigo-500 outline-none bg-slate-900 text-green-400"
                spellCheck={false} />
              <div className="card overflow-hidden hidden lg:block">
                <iframe srcDoc={html} className="w-full h-full border-0" title="Live Preview" />
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="text-slate-400 text-sm">Loading editor...</div></div>}>
      <EditorContent />
    </Suspense>
  );
}
