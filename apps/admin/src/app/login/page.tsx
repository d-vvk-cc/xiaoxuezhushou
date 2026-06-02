'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminApi, BusinessError, setAdminToken } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setErr(null);
    setSubmitting(true);
    try {
      const r = await adminApi.login(email.trim(), password);
      setAdminToken(r.token, r.tokenTtlSeconds);
      router.push('/dashboard');
    } catch (e: unknown) {
      if (e instanceof BusinessError) {
        setErr(e.message);
      } else {
        setErr('网络异常，请稍后重试');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-bg">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-sm bg-surface rounded-lg shadow-card p-8 space-y-5"
      >
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-ink">小学课程助学</h1>
          <p className="text-sm text-ink-muted">运营后台登录</p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm text-ink">邮箱</span>
          <input
            type="email"
            required
            autoFocus
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-slate-200 focus:outline-none focus:border-brand bg-white"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm text-ink">密码</span>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-slate-200 focus:outline-none focus:border-brand bg-white"
          />
        </label>

        {err && <p className="text-sm text-danger">{err}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-10 rounded-md bg-brand text-white font-medium disabled:opacity-60"
        >
          {submitting ? '登录中…' : '登录'}
        </button>

        <p className="text-xs text-ink-muted leading-relaxed">
          仅限授权运营人员使用。首次登录请联系系统管理员开户。
        </p>
      </form>
    </div>
  );
}
