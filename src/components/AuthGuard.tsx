'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const checked = useRef(false);

  useEffect(() => {
    if (path === '/login') { setOk(true); return; }

    // Only check once per mount, not on every navigation
    if (checked.current) return;
    checked.current = true;

    fetch('/api/auth/check', { credentials: 'same-origin' })
      .then(r => {
        if (r.ok) setOk(true);
        else { checked.current = false; router.push('/login'); }
      })
      .catch(() => { checked.current = false; router.push('/login'); });
  }, [path, router]);

  if (!ok) return <div className="min-h-screen flex items-center justify-center"><div className="text-slate-400 text-sm">Loading...</div></div>;
  return <>{children}</>;
}
