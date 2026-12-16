'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/campaigns').then(r => r.json()).then(d => setCampaigns(d.campaigns || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const filtered = filter === 'all' ? campaigns : campaigns.filter(c => c.status === filter);
  const tabs = ['all', 'draft', 'sending', 'sent'];

  const pct = (n: number, d: number) => d > 0 ? Math.round((n / d) * 100) : 0;

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Campaigns</h1>
            <Link href="/campaigns/new" className="btn-primary">New Campaign</Link>
          </div>

          <div className="flex gap-2 mb-4">
            {tabs.map(t => (
              <button key={t} onClick={() => setFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${filter === t ? 'bg-indigo-100 text-indigo-700' : 'text-slate-500 hover:bg-slate-100'}`}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b"><tr>
                <th className="px-4 py-3 font-medium text-slate-600">Name</th>
                <th className="px-4 py-3 font-medium text-slate-600">Subject</th>
                <th className="px-4 py-3 font-medium text-slate-600">Status</th>
                <th className="px-4 py-3 font-medium text-slate-600 text-right">Sent</th>
                <th className="px-4 py-3 font-medium text-slate-600 text-right">Delivered</th>
                <th className="px-4 py-3 font-medium text-slate-600 text-right">Opens</th>
                <th className="px-4 py-3 font-medium text-slate-600 text-right">Clicks</th>
                <th className="px-4 py-3 font-medium text-slate-600 text-right">Bounced</th>
              </tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">Loading...</td></tr>
                : filtered.length === 0 ? <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No campaigns found</td></tr>
                : filtered.map(c => {
                  const s = c.sent_count || 0;
                  return (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-3"><Link href={`/campaigns/${c.id}`} className="text-indigo-600 hover:underline font-medium">{c.name}</Link></td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{c.subject}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-1 rounded text-xs font-medium ${
                        c.status === 'sent' ? 'bg-green-100 text-green-700' : c.status === 'sending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                      }`}>{c.status}</span></td>
                      <td className="px-4 py-3 text-right">{s}</td>
                      <td className="px-4 py-3 text-right">{s > 0 ? <span className="text-blue-600">{pct(c.delivered_count || 0, s)}%</span> : '\u2014'}</td>
                      <td className="px-4 py-3 text-right">{s > 0 ? <span className="text-green-600">{pct(c.open_count || 0, s)}%</span> : '\u2014'}</td>
                      <td className="px-4 py-3 text-right">{s > 0 ? <span className="text-indigo-600">{pct(c.click_count || 0, s)}%</span> : '\u2014'}</td>
                      <td className="px-4 py-3 text-right">{(c.bounce_count || 0) > 0 ? <span className="text-red-600">{c.bounce_count}</span> : '\u2014'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  );
}
