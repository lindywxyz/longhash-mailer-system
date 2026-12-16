'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'

export default function NewCampaignPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [templateId, setTemplateId] = useState('')
  const [bodyHtml, setBodyHtml] = useState('')
  const [fromName, setFromName] = useState('')
  const [fromEmail, setFromEmail] = useState('')
  const [cc, setCc] = useState('')
    const [bcc, setBcc] = useState('')
  const [templates, setTemplates] = useState<any[]>([])
  const [tags, setTags] = useState<{ name: string; count: number }[]>([])
  const [selectedTag, setSelectedTag] = useState('')
  const [sending, setSending] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [totalCount, setTotalCount] = useState(0)
  const [tagCount, setTagCount] = useState(0)
  const [testEmail, setTestEmail] = useState('')
  const [testSending, setTestSending] = useState(false)
  const [testResult, setTestResult] = useState<{ok: boolean; message: string} | null>(null)

  useEffect(() => {
    fetch('/api/templates').then(r => r.json()).then(d => setTemplates(d.templates || []))
    fetch('/api/contacts?limit=1').then(r => r.json()).then(d => setTotalCount(d.total || 0))
    fetch('/api/tags').then(r => r.json()).then(d => setTags(d.tags || []))
  }, [])

  useEffect(() => {
    if (!selectedTag) { setTagCount(0); return }
    fetch(`/api/contacts?limit=1&tag=${encodeURIComponent(selectedTag)}`)
      .then(r => r.json()).then(d => setTagCount(d.total || 0))
  }, [selectedTag])

  const recipientCount = selectedTag ? tagCount : totalCount
  const GMAIL_DAILY_LIMIT = 2000
  const daysToSend = Math.ceil(recipientCount / GMAIL_DAILY_LIMIT)
  const hasContent = templateId || bodyHtml.trim()

  const handleSend = async () => {
    setSending(true)
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, subject,
          template_id: templateId || null,
          body_html: !templateId && bodyHtml ? bodyHtml : null,
          tag: selectedTag || null,
          from_name: fromName || null,
          from_email: fromEmail || null,
          cc: cc || null,
                    bcc: bcc || null,
        })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      await fetch(`/api/campaigns/${data.campaign.id}/send`, { method: 'POST' })
      router.push(`/campaigns/${data.campaign.id}`)
    } catch (e: any) { alert(e.message) } finally { setSending(false) }
  }

  const handleTestSend = async () => {
    if (!testEmail || !subject) {
      setTestResult({ok: false, message: 'Enter a test email and subject line'})
      return
    }
    setTestSending(true)
    setTestResult(null)
    try {
      const res = await fetch('/api/campaigns/test-send', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          to: testEmail,
          subject,
          template_id: templateId || undefined,
          body_html: bodyHtml || undefined,
          from_name: fromName || undefined,
          from_email: fromEmail || undefined,
                    cc: cc || undefined,
          bcc: bcc || undefined,
        })
      })
      const data = await res.json()
      if (data.success) {
        setTestResult({ok: true, message: 'Test email sent to ' + testEmail})
      } else {
        setTestResult({ok: false, message: data.error || 'Failed to send test'})
      }
    } catch (err) {
      setTestResult({ok: false, message: 'Network error'})
    } finally {
      setTestSending(false)
    }
  }

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-6">New Campaign</h1>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 max-w-2xl">

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Campaign Name</label>
              <input className="input-field" placeholder="July 2026 LP Update" value={name} onChange={e => setName(e.target.value)} />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Subject Line</label>
              <input className="input-field" placeholder="Your monthly crypto market update" value={subject} onChange={e => setSubject(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">From Name <span className="text-slate-400 font-normal">(optional)</span></label>
                <input className="input-field" placeholder="LongHash Ventures" value={fromName} onChange={e => setFromName(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">From Email <span className="text-slate-400 font-normal">(optional)</span></label>
                <input className="input-field" placeholder="hello@longhash.vc" value={fromEmail} onChange={e => setFromEmail(e.target.value)} />
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">CC <span className="text-slate-400 font-normal">(comma-separated, optional)</span></label>
              <input className="input-field" placeholder="teammate@example.com" value={cc} onChange={e => setCc(e.target.value)} />
            </div>

                        <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">BCC <span className="text-slate-400 font-normal">(comma-separated)</span></label>
              <input className="input-field" placeholder="manager@example.com" value={bcc} onChange={e => setBcc(e.target.value)} />
            </div>

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Template <span className="text-slate-400 font-normal">(or write below)</span></label>
              <select className="input-field" value={templateId} onChange={e => { setTemplateId(e.target.value); if (e.target.value) setBodyHtml(''); }}>
                <option value="">No template (write body below)</option>
                {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>

            {!templateId && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Email Body <span className="text-slate-400 font-normal">(HTML or plain text)</span></label>
                <textarea
                  className="input-field font-mono text-xs"
                  rows={12}
                  placeholder={"Hi {{first_name}},\n\nHope you are well...\n\nBest,\nLongHash Ventures"}
                  value={bodyHtml}
                  onChange={e => setBodyHtml(e.target.value)}
                />
                <p className="text-xs text-slate-400 mt-1">Supports HTML. Use {'{{first_name}}'}, {'{{last_name}}'}, {'{{email}}'}, {'{{company}}'} for personalization.</p>
              </div>
            )}

            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-700 mb-1">Recipient List</label>
              <select className="input-field" value={selectedTag} onChange={e => setSelectedTag(e.target.value)}>
                <option value="">All active contacts ({totalCount.toLocaleString()})</option>
                {tags.map(t => <option key={t.name} value={t.name}>{t.name} ({t.count.toLocaleString()})</option>)}
              </select>
              <div className="mt-2 p-3 bg-slate-50 rounded-lg border border-slate-200 text-sm text-slate-600">
                <div className="flex justify-between"><span className="font-medium">Recipients:</span><span>{recipientCount.toLocaleString()} contacts</span></div>
                {selectedTag && <div className="flex justify-between mt-1"><span>Tag filter:</span><span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">{selectedTag}</span></div>}
                {recipientCount > GMAIL_DAILY_LIMIT && <p className="mt-1 text-amber-600">Note: Resend limits apply. {recipientCount.toLocaleString()} contacts will be sent over ~{daysToSend} days.</p>}
              </div>
            </div>

            <div className="border-t pt-6 mt-2">
              <label className="block text-sm font-medium mb-2">Send Test Email</label>
              <div className="flex gap-3">
                <input type="email" placeholder="your@email.com" value={testEmail} onChange={e => setTestEmail(e.target.value)} className="input-field flex-1" />
                <button type="button" onClick={handleTestSend} disabled={testSending} className="btn-secondary whitespace-nowrap">
                  {testSending ? 'Sending...' : 'Send Test'}
                </button>
              </div>
              {testResult && (
                <p className={"text-sm mt-2 " + (testResult.ok ? "text-green-600" : "text-red-500")}>{testResult.message}</p>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={() => router.back()} className="btn-secondary flex-1">Cancel</button>
              <button onClick={() => setShowConfirm(true)} disabled={!name || !subject || !hasContent || recipientCount === 0} className="btn-primary flex-1">Send Campaign</button>
            </div>
          </div>

          {showConfirm && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-white rounded-xl p-6 max-w-sm w-full mx-4 shadow-xl">
                <h2 className="text-lg font-bold text-slate-900 mb-2">Confirm Send</h2>
                <p className="text-sm text-slate-600 mb-1"><strong>{name}</strong></p>
                <p className="text-sm text-slate-600 mb-4">
                  This will send to <strong>{recipientCount.toLocaleString()} contact{recipientCount !== 1 ? 's' : ''}</strong>
                  {selectedTag ? ` tagged "${selectedTag}"` : ''}.
                  {daysToSend > 1 ? ` Sending will complete in ~${daysToSend} days.` : ''}
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setShowConfirm(false)} className="btn-secondary flex-1">Cancel</button>
                  <button onClick={() => { setShowConfirm(false); handleSend() }} disabled={sending} className="btn-primary flex-1">{sending ? 'Sending...' : 'Confirm & Send'}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  )
}
