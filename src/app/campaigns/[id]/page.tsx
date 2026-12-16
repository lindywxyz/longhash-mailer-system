'use client';
import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';

export default function CampaignDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [campaign, setCampaign] = useState<any>(null);
  const [sends, setSends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editData, setEditData] = useState<any>({});
  const [editorMode, setEditorMode] = useState<'visual' | 'html'>('visual');
  const [showTestSend, setShowTestSend] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testSending, setTestSending] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const fetchCampaign = () => {
    fetch(`/api/campaigns/${id}`)
      .then(r => r.json())
      .then(d => { setCampaign(d.campaign); setSends(d.sends || []); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchCampaign(); }, [id]);

  if (loading) return (<><Sidebar /><main className="lg:ml-64 min-h-screen"><div className="p-6 lg:p-8 pt-16 lg:pt-8">Loading...</div></main></>);
  if (!campaign) return (<><Sidebar /><main className="lg:ml-64 min-h-screen"><div className="p-6 lg:p-8 pt-16 lg:pt-8">Campaign not found</div></main></>);

  const delivered = campaign.delivered_count || sends.filter((s: any) => s.status === 'delivered' || s.status === 'opened' || s.status === 'clicked').length;
  const opened = campaign.open_count || sends.filter((s: any) => s.status === 'opened' || s.status === 'clicked').length;
  const clicked = campaign.click_count || sends.filter((s: any) => s.status === 'clicked').length;
  const bounced = campaign.bounce_count || sends.filter((s: any) => s.status === 'bounced').length;
  const total = sends.length;
  const fmtDate = (d: string | null) => d ? new Date(d).toLocaleString() : '\u2014';

  const startEdit = () => {
    setEditData({
      name: campaign.name || '',
      subject: campaign.subject || '',
      body_html: campaign.body_html || '',
      tag: campaign.tag || '',
      from_name: campaign.from_name || '',
      from_email: campaign.from_email || '',
      cc: campaign.cc || '',
            bcc: campaign.bcc || '',
    });
    setEditorMode('visual');
    setEditing(true);
    setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = campaign.body_html || '';
    }, 50);
  };

  const cancelEdit = () => { setEditing(false); };

  const execCmd = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    editorRef.current?.focus();
  };

  const insertLink = () => {
    const url = prompt('Enter URL:');
    if (url) execCmd('createLink', url);
  };

  const switchToHtml = () => {
    if (editorRef.current) {
      setEditData((prev: any) => ({ ...prev, body_html: editorRef.current!.innerHTML }));
    }
    setEditorMode('html');
  };

  const switchToVisual = () => {
    setEditorMode('visual');
    setTimeout(() => {
      if (editorRef.current) editorRef.current.innerHTML = editData.body_html || '';
    }, 50);
  };

  const saveEdit = async () => {
    setSaving(true);
    const finalData = { ...editData };
    if (editorMode === 'visual' && editorRef.current) {
      finalData.body_html = editorRef.current.innerHTML;
    }
    try {
      const res = await fetch(`/api/campaigns/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalData),
      });
      if (res.ok) {
        const updated = await res.json();
        setCampaign(updated);
        setEditing(false);
      } else { alert('Save failed'); }
    } catch { alert('Save failed: network error'); }
    setSaving(false);
  };

  const deleteCampaign = async () => {
    if (!confirm('Delete this campaign? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/campaigns/${id}`, { method: 'DELETE' });
      if (res.ok) router.push('/campaigns');
      else alert('Delete failed');
    } catch { alert('Delete failed: network error'); }
  };

  const sendTestEmail = async () => {
    if (!testEmail) return;
    setTestSending(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/test-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaign_id: id, recipients: [testEmail] }),
      });
      const data = await res.json();
      if (res.ok) setTestResult('Test email sent successfully!');
      else setTestResult(`Error: ${data.error || 'Failed to send'}`);
    } catch { setTestResult('Error: Network failure'); }
    setTestSending(false);
  };

  const sendCampaign = async () => {
    if (!confirm(`Send this campaign now to everyone on tag "${campaign.tag}"? This cannot be undone.`)) return;
    setSending(true);
    setSendResult(null);
    try {
      const res = await fetch(`/api/campaigns/${id}/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSendResult('Campaign sending started - metrics will refresh shortly.');
        setTimeout(() => {
          fetch('/api/backfill-metrics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ campaign_id: id }) }).then(() => fetchCampaign()).catch(() => {});
        }, 8000);
        fetchCampaign();
      } else { setSendResult(`Error: ${data.error || 'Failed to send'}`); }
    } catch { setSendResult('Error: Network failure'); }
    setSending(false);
  };

  const isDraft = campaign.status === 'draft';

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8">
          <div className="flex items-center gap-2 mb-1">
            <Link href="/campaigns" className="text-slate-400 hover:text-slate-600 text-sm">&larr; Campaigns</Link>
          </div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-semibold text-slate-800">{campaign.name}</h1>
              <p className="text-sm text-slate-500 mt-0.5">{campaign.subject}</p>
            </div>
            <div className="flex gap-2">
                {isDraft && !editing && (
                  <button onClick={sendCampaign} disabled={sending} className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded hover:bg-indigo-700 disabled:opacity-50">{sending ? 'Sending...' : 'Send Campaign'}</button>
                )}
              {isDraft && !editing && (
                <button onClick={startEdit} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700">Edit Campaign</button>
              )}
              {isDraft && !editing && (
                <button onClick={() => setShowTestSend(!showTestSend)} className="px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700">Send Test</button>
              )}
              {isDraft && !editing && (
                <button onClick={deleteCampaign} className="px-3 py-1.5 text-sm bg-red-50 text-red-600 rounded hover:bg-red-100 border border-red-200">Delete</button>
              )}
            </div>
          </div>

          {showTestSend && !editing && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-sm font-medium text-green-800">Send Test Email</h3>
                <button onClick={() => { setShowTestSend(false); setTestResult(null); }} className="ml-auto text-green-600 hover:text-green-800 text-xs">Close</button>
              </div>
              <div className="flex gap-2">
                <input type="email" value={testEmail} onChange={e => setTestEmail(e.target.value)}
                  placeholder="recipient@example.com" className="flex-1 px-3 py-2 border border-green-300 rounded text-sm" />
                <button onClick={sendTestEmail} disabled={testSending || !testEmail}
                  className="px-4 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50">
                  {testSending ? 'Sending...' : 'Send'}
                </button>
              </div>
              {testResult && <p className={`text-xs mt-2 ${testResult.startsWith('Error') ? 'text-red-600' : 'text-green-700'}`}>{testResult}</p>}
            </div>
          )}

        {sendResult && !editing && (
          <div className="mb-6 p-3 bg-indigo-50 border border-indigo-200 rounded text-sm text-indigo-800">{sendResult}</div>
        )}

          {editing ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 mb-6">
              <h2 className="text-lg font-semibold text-slate-800 mb-4">Edit Campaign</h2>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Campaign Name</label>
                  <input type="text" value={editData.name} onChange={e => setEditData({...editData, name: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Subject Line</label>
                  <input type="text" value={editData.subject} onChange={e => setEditData({...editData, subject: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">From Name</label>
                  <input type="text" value={editData.from_name} onChange={e => setEditData({...editData, from_name: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">From Email</label>
                  <input type="text" value={editData.from_email} onChange={e => setEditData({...editData, from_email: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Tag (audience)</label>
                  <input type="text" value={editData.tag} onChange={e => setEditData({...editData, tag: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">CC</label>
                  <input type="text" value={editData.cc} onChange={e => setEditData({...editData, cc: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm" />
                </div>
                                <div>
                                                  <label className="block text-xs font-medium text-slate-500 mb-1">BCC</label>
                                                  <input type="text" value={editData.bcc} onChange={e => setEditData({...editData, bcc: e.target.value})}
                                                                        className="w-full px-3 py-2 border border-slate-200 rounded text-sm" placeholder="email1, email2" />
                                                    </div>
              </div>
              <div className="mb-4">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-500">Email Body</label>
                  <div className="flex border border-slate-200 rounded overflow-hidden">
                    <button onClick={editorMode === 'html' ? switchToVisual : undefined}
                      className={`px-3 py-1 text-xs ${editorMode === 'visual' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>Visual</button>
                    <button onClick={editorMode === 'visual' ? switchToHtml : undefined}
                      className={`px-3 py-1 text-xs ${editorMode === 'html' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}>HTML</button>
                  </div>
                </div>
                {editorMode === 'visual' && (
                  <>
                    <div className="flex gap-1 mb-1 p-1 bg-slate-50 border border-slate-200 rounded-t flex-wrap">
                      <button onClick={() => execCmd('bold')} className="px-2 py-1 text-xs font-bold bg-white border border-slate-200 rounded hover:bg-slate-100" title="Bold">B</button>
                      <button onClick={() => execCmd('italic')} className="px-2 py-1 text-xs italic bg-white border border-slate-200 rounded hover:bg-slate-100" title="Italic">I</button>
                      <button onClick={() => execCmd('underline')} className="px-2 py-1 text-xs underline bg-white border border-slate-200 rounded hover:bg-slate-100" title="Underline">U</button>
                      <span className="border-l border-slate-300 mx-1" />
                      <button onClick={() => execCmd('formatBlock', 'h2')} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-slate-100">H2</button>
                      <button onClick={() => execCmd('formatBlock', 'p')} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-slate-100">P</button>
                      <span className="border-l border-slate-300 mx-1" />
                      <button onClick={() => execCmd('insertUnorderedList')} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-slate-100">• List</button>
                      <button onClick={() => execCmd('insertOrderedList')} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-slate-100">1. List</button>
                      <span className="border-l border-slate-300 mx-1" />
                      <button onClick={insertLink} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-slate-100">Link</button>
                      <button onClick={() => execCmd('removeFormat')} className="px-2 py-1 text-xs bg-white border border-slate-200 rounded hover:bg-slate-100">Clear</button>
                    </div>
                    <div ref={editorRef} contentEditable suppressContentEditableWarning
                      className="w-full min-h-[300px] px-3 py-2 border border-slate-200 rounded-b text-sm focus:outline-none focus:ring-1 focus:ring-blue-300 bg-white"
                      style={{ lineHeight: '1.6' }} />
                  </>
                )}
                {editorMode === 'html' && (
                  <textarea value={editData.body_html} onChange={e => setEditData({...editData, body_html: e.target.value})}
                    rows={16} className="w-full px-3 py-2 border border-slate-200 rounded text-sm font-mono" />
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={saveEdit} disabled={saving}
                  className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                <button onClick={cancelEdit} className="px-4 py-2 text-sm bg-slate-100 text-slate-600 rounded hover:bg-slate-200">Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-5 gap-4 mb-6">
                {[
                  { label: 'Total Sent', value: total },
                  { label: 'Delivered', value: delivered },
                  { label: 'Opened', value: opened, pct: total > 0 ? ((opened / total) * 100).toFixed(1) + '%' : '' },
                  { label: 'Clicked', value: clicked, pct: total > 0 ? ((clicked / total) * 100).toFixed(1) + '%' : '' },
                  { label: 'Bounced', value: bounced },
                ].map(s => (
                  <div key={s.label} className="bg-white border border-slate-200 rounded-lg p-4">
                    <div className="text-xs text-slate-500 mb-1">{s.label}</div>
                    <div className="text-2xl font-semibold text-slate-800">{s.value}{s.pct && <span className="text-xs text-slate-400 ml-1">{s.pct}</span>}</div>
                  </div>
                ))}
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4 mb-6">
                <h2 className="text-sm font-semibold text-slate-700 mb-3">Campaign Details</h2>
                <div className="grid grid-cols-2 gap-y-2 text-sm">
                  <div className="text-slate-500">Status</div><div className="text-slate-800">{campaign.status}</div>
                  <div className="text-slate-500">Tag</div><div className="text-slate-800">{campaign.tag || '\u2014'}</div>
                  <div className="text-slate-500">From</div><div className="text-slate-800">{campaign.from_name || 'Default'} &lt;{campaign.from_email || 'default'}&gt;</div>
                  <div className="text-slate-500">CC</div><div className="text-slate-800">{campaign.cc || '\u2014'}</div>
                                    <div className="text-slate-500">BCC</div><div className="text-slate-800">{campaign.bcc || '\u2014'}</div>
                  <div className="text-slate-500">Created</div><div className="text-slate-800">{fmtDate(campaign.created_at)}</div>
                  <div className="text-slate-500">Updated</div><div className="text-slate-800">{fmtDate(campaign.updated_at)}</div>
                </div>
              </div>
              {sends.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200">
                    <h2 className="text-sm font-semibold text-slate-700">Recipients ({sends.length})</h2>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Email</th>
                        <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Name</th>
                        <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Status</th>
                        <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Sent</th>
                        <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Opened</th>
                        <th className="text-left px-4 py-2 text-xs font-medium text-slate-500">Clicked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sends.map((s: any) => (
                        <tr key={s.id} className="border-t border-slate-100">
                          <td className="px-4 py-2 text-slate-800">{s.email}</td>
                          <td className="px-4 py-2 text-slate-600">{s.first_name} {s.last_name}</td>
                          <td className="px-4 py-2">
                            <span className={`px-2 py-0.5 rounded text-xs ${
                              s.status === 'delivered' ? 'bg-green-100 text-green-700' :
                              s.status === 'opened' ? 'bg-blue-100 text-blue-700' :
                              s.status === 'clicked' ? 'bg-purple-100 text-purple-700' :
                              s.status === 'bounced' ? 'bg-red-100 text-red-700' :
                              'bg-slate-100 text-slate-600'
                            }`}>{s.status}</span>
                          </td>
                          <td className="px-4 py-2 text-slate-500 text-xs">{fmtDate(s.sent_at)}</td>
                          <td className="px-4 py-2 text-slate-500 text-xs">{fmtDate(s.opened_at)}</td>
                          <td className="px-4 py-2 text-slate-500 text-xs">{fmtDate(s.clicked_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
