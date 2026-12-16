'use client'
import { useEffect, useState } from 'react'
import Sidebar from '@/components/Sidebar'

export default function ContactsPage() {
  const [contacts, setContacts] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [allTags, setAllTags] = useState<{ name: string; count: number }[]>([])
  const [loading, setLoading] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [editContact, setEditContact] = useState<any | null>(null)
  const [editForm, setEditForm] = useState({ email: '', first_name: '', last_name: '', status: 'active', tags: '' })
  const [saving, setSaving] = useState(false); const [editError, setEditError] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const limit = 50

  const load = async () => {
    setLoading(true)
    const params = new URLSearchParams({ limit: String(limit), offset: String(page * limit) })
    if (search) params.set('search', search)
    if (tagFilter) params.set('tag', tagFilter)
    const r = await fetch(`/api/contacts?${params}`)
    const d = await r.json()
    setContacts(d.contacts || [])
    setTotal(d.total || 0)
    setLoading(false)
  }

  useEffect(() => { load() }, [page, search, tagFilter])

  useEffect(() => {
    fetch('/api/tags').then(r => r.json()).then(d => setAllTags(d.tags || []))
  }, [])

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    const data = JSON.parse(text)
    const contacts = Array.isArray(data) ? data : data.contacts
    for (let i = 0; i < contacts.length; i += 500) {
      await fetch('/api/contacts/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contacts: contacts.slice(i, i + 500) })
      })
    }
    setShowImport(false)
    load()
  }

  const openEdit = (contact: any) => {
    setEditContact(contact)
    let tagsArr: string[] = []
    try {
      const parsed = JSON.parse(contact.tags || '[]')
      tagsArr = Array.isArray(parsed) ? parsed : []
    } catch {}
    setEditForm({
      email: contact.email,
      first_name: contact.first_name || '',
      last_name: contact.last_name || '',
      status: contact.status || 'active',
      tags: tagsArr.join(', ')
    })
    setDeleteConfirm(false); setEditError('')
  }

  const handleSave = async () => {
    if (!editContact) return
    setSaving(true); setEditError('')
    const tagsArr = editForm.tags
      .split(',')
      .map(t => t.trim())
      .filter(Boolean)
    const res = await fetch(`/api/contacts/${editContact.email}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...editForm, tags: tagsArr })
    })
    setSaving(false)
    if (!res.ok) { const e = await res.json().catch(() => ({})); setEditError(e.error || `Save failed (${res.status}). Please try again.`); return }
    setEditContact(null)
    load()
  }

  const handleDelete = async (id: string) => {
    await fetch(`/api/contacts/${id}`, { method: 'DELETE' })
    setEditContact(null)
    load()
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
     <main className="flex-1 p-8 ml-64">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            Contacts <span className="text-gray-400 font-normal text-lg">({total.toLocaleString()})</span>
          </h1>
          <button
            onClick={() => setShowImport(true)}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700"
          >
            Import Contacts
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-3 mb-4">
          <input
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Search by email or name..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(0) }}
          />
          <select
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            value={tagFilter}
            onChange={e => { setTagFilter(e.target.value); setPage(0) }}
          >
            <option value="">All lists</option>
            {allTags.map(t => (
              <option key={t.name} value={t.name}>{t.name} ({t.count.toLocaleString()})</option>
            ))}
          </select>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
         <table className="w-full text-sm min-w-[1100px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600 min-w-[220px]">Email</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Lists</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Last Open</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Last Click</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">Loading...</td></tr>
              ) : contacts.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">No contacts found.</td></tr>
              ) : contacts.map(c => {
                let tags: string[] = []
                try {
                  const parsed = JSON.parse(c.tags || '[]')
                  tags = Array.isArray(parsed) ? parsed : []
                } catch {}
                return (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-900 whitespace-nowrap">{c.email}</td>
                    <td className="px-4 py-3 text-gray-600">{[c.first_name, c.last_name].filter(Boolean).join(' ') || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {tags.length === 0 ? <span className="text-gray-300">—</span> : tags.map(t => (
                          <span key={t} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700">
                            {t}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${c.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{c.last_open_date ? c.last_open_date.slice(0, 10) : '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{c.last_click_date ? c.last_click_date.slice(0, 10) : '—'}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => openEdit(c)} className="text-indigo-600 hover:text-indigo-800 text-xs font-medium">Edit</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 text-sm text-gray-600">
            <span>Page {page + 1} of {totalPages} ({total.toLocaleString()} contacts)</span>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
                className="px-3 py-1 border rounded-lg disabled:opacity-40">Prev</button>
              <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}
                className="px-3 py-1 border rounded-lg disabled:opacity-40">Next</button>
            </div>
          </div>
        )}

        {/* Import modal */}
        {showImport && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 max-w-sm w-full mx-4 shadow-xl">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Import Contacts</h2>
              <p className="text-sm text-gray-600 mb-4">Upload a JSON file with an array of contacts (email, first_name, last_name, tags).</p>
              <input type="file" accept=".json" onChange={handleImport} className="text-sm mb-4" />
              <button onClick={() => setShowImport(false)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium">Cancel</button>
            </div>
          </div>
        )}

        {/* Edit modal */}
        {editContact && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl p-6 max-w-sm w-full mx-4 shadow-xl">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Edit Contact</h2>
              <div className="space-y-3">
                {(['email', 'first_name', 'last_name'] as const).map(field => (
                  <div key={field}>
                    <label className="block text-xs font-medium text-gray-600 mb-1 capitalize">{field.replace('_', ' ')}</label>
                    <input className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={editForm[field]} onChange={e => setEditForm(f => ({ ...f, [field]: e.target.value }))} />
                  </div>
                ))}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Lists / Tags</label>
                  <input
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="lp-newsletter, existing-lp"
                    value={editForm.tags}
                    onChange={e => setEditForm(f => ({ ...f, tags: e.target.value }))}
                  />
                  <p className="text-xs text-gray-400 mt-1">Comma-separated. e.g. lp-newsletter, existing-lp</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
                  <select className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))}>
                    <option value="active">active</option>
                    <option value="unsubscribed">unsubscribed</option>
                  </select>
                </div>
              </div>
              {editError && <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{editError}</div>}              {deleteConfirm ? (
                <div className="mt-4 p-3 bg-red-50 rounded-lg border border-red-200">
                  <p className="text-sm text-red-700 mb-2">Delete this contact permanently?</p>
                  <div className="flex gap-2">
                    <button onClick={() => setDeleteConfirm(false)} className="flex-1 px-3 py-1.5 border rounded-lg text-sm">Cancel</button>
                    <button onClick={() => handleDelete(editContact.email)} className="flex-1 px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm">Delete</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 mt-4">
                  <button onClick={() => setDeleteConfirm(true)} className="px-3 py-2 text-red-600 text-sm hover:text-red-800">Delete</button>
                  <div className="flex-1" />
                  <button onClick={() => setEditContact(null)} className="px-4 py-2 border border-gray-300 rounded-lg text-sm">Cancel</button>
                  <button onClick={handleSave} disabled={saving} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm disabled:opacity-50">
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
