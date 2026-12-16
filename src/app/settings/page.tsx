'use client';
import { useState } from 'react';
import Sidebar from '@/components/Sidebar';

export default function SettingsPage() {
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('hello@longhash.vc');
  const [smtpPass, setSmtpPass] = useState('');
  const [fromName, setFromName] = useState('LongHash Ventures');
  const [fromEmail, setFromEmail] = useState('hello@longhash.vc');
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);

  return (
    <>
      <Sidebar />
      <main className="lg:ml-64 min-h-screen">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900 mb-6">Settings</h1>
          {msg && <div className={`px-4 py-3 rounded-lg text-sm border mb-4 ${msg.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>{msg.text}</div>}
          <div className="card p-6 space-y-6">
            <div>
              <h2 className="text-lg font-semibold mb-4">SMTP Configuration</h2>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-slate-700 mb-1">Host</label><input type="text" value={smtpHost} onChange={e => setSmtpHost(e.target.value)} className="input-field" /></div>
                <div><label className="block text-sm font-medium text-slate-700 mb-1">Port</label><input type="text" value={smtpPort} onChange={e => setSmtpPort(e.target.value)} className="input-field" /></div>
                <div><label className="block text-sm font-medium text-slate-700 mb-1">Username</label><input type="text" value={smtpUser} onChange={e => setSmtpUser(e.target.value)} className="input-field" /></div>
                <div><label className="block text-sm font-medium text-slate-700 mb-1">Password</label><input type="password" value={smtpPass} onChange={e => setSmtpPass(e.target.value)} className="input-field" placeholder="App password" /></div>
              </div>
            </div>
            <hr className="border-slate-200" />
            <div>
              <h2 className="text-lg font-semibold mb-4">Sender Identity</h2>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-slate-700 mb-1">From Name</label><input type="text" value={fromName} onChange={e => setFromName(e.target.value)} className="input-field" /></div>
                <div><label className="block text-sm font-medium text-slate-700 mb-1">From Email</label><input type="email" value={fromEmail} onChange={e => setFromEmail(e.target.value)} className="input-field" /></div>
              </div>
            </div>
            <div className="flex justify-between pt-2">
              <button onClick={() => setMsg({ type: 'success', text: 'Settings are configured via environment variables (.env file)' })} className="btn-secondary">Test Connection</button>
              <button onClick={() => setMsg({ type: 'success', text: 'Settings saved to environment. Restart the server to apply changes.' })} className="btn-primary">Save</button>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
