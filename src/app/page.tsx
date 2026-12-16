'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';

export default function Dashboard() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/stats').then(r => r.json()).then(setStats).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
            <div className="flex gap-2">
              <Link href="/campaigns/new" className="btn-primary">New Campaign</Link>
              <Link href="/contacts" className="btn-secondary">Import Contacts</Link>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {[1,2,3,4].map(i => <div key={i} className="card p-5 animate-pulse"><div className="h-4 bg-slate-200 rounded w-24 mb-2"></div><div className="h-8 bg-slate-200 rounded w-16"></div></div>)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <div className="card p-5"><div className="text-sm text-slate-500 mb-1">Total Contacts</div><div className="text-2xl font-bold">{stats?.totalContacts?.toLocaleString() || 0}</div></div>
              <div className="card p-5"><div className="text-sm text-slate-500 mb-1">Campaigns Sent</div><div className="text-2xl font-bold">{stats?.campaignsSent || 0}</div></div>
              <div className="card p-5"><div className="text-sm text-slate-500 mb-1">Avg Open Rate</div><div className="text-2xl font-bold">{stats?.avgOpenRate || '0%'}</div></div>
              <div className="card p-5"><div className="text-sm text-slate-500 mb-1">Avg Click Rate</div><div className="text-2xl font-bold">{stats?.avgClickRate || '0%'}</div></div>
            </div>
          )}

          <div className="card">
            <div className="px-6 py-4 border-b border-slate-200"><h2 className="font-semibold text-slate-900">Recent Campaigns</h2></div>
            <div className="p-6 text-sm text-slate-500">{stats?.recentCampaigns?.length ? (
              <table className="w-full text-left">
                <thead><tr className="border-b"><th className="pb-2 font-medium">Name</th><th className="pb-2 font-medium">Status</th><th className="pb-2 font-medium">Sent</th><th className="pb-2 font-medium">Opens</th></tr></thead>
                <tbody>{stats.recentCampaigns.map((c: any) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-3"><Link href={`/campaigns/${c.id}`} className="text-indigo-600 hover:underline">{c.name}</Link></td>
                    <td className="py-3"><span className={`px-2 py-1 rounded text-xs font-medium ${c.status === 'sent' ? 'bg-green-100 text-green-700' : c.status === 'sending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{c.status}</span></td>
                    <td className="py-3">{c.sent_count || 0}</td>
                    <td className="py-3">{c.open_count || 0}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : 'No campaigns yet. Create your first campaign to get started.'}</div>
          </div>
        </div>
      </main>
    </>
  );
}
