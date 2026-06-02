'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminApi, BusinessError, clearAdminToken, getAdminToken } from '@/lib/api';
import { Sidebar } from '@/components/Sidebar';

interface MeView {
  id: string;
  email: string;
  nickname: string | null;
  role: 'root' | 'ops' | 'content';
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<MeView | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!getAdminToken()) {
      router.replace('/login');
      return;
    }
    adminApi
      .me()
      .then(setMe)
      .catch((e) => {
        if (e instanceof BusinessError) {
          setErr(e.message);
        } else {
          setErr('会话异常');
        }
      });
  }, [router]);

  function onLogout() {
    clearAdminToken();
    router.replace('/login');
  }

  if (!me && !err) {
    return <div className="min-h-screen flex items-center justify-center text-ink-muted">加载中…</div>;
  }
  if (err || !me) {
    return <div className="min-h-screen flex items-center justify-center text-danger">{err ?? '未登录'}</div>;
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar email={me.email} role={me.role} />
      <main className="flex-1 flex flex-col">
        <header className="h-12 px-6 border-b border-slate-200 bg-surface flex items-center justify-between">
          <div className="text-sm text-ink-muted">欢迎回来，{me.nickname ?? me.email}</div>
          <button
            type="button"
            onClick={onLogout}
            className="text-xs text-ink-muted hover:text-ink"
          >
            退出登录
          </button>
        </header>
        <div className="flex-1 p-6 overflow-auto">{children}</div>
      </main>
    </div>
  );
}
