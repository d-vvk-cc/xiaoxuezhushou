'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';

const NAV = [
  { href: '/dashboard', label: '概览', tag: 'overview' },
  { href: '/dashboard/textbooks', label: '教材管理', tag: 'textbooks', soon: false },
  { href: '/dashboard/units', label: '单元管理', tag: 'units', soon: true },
  { href: '/dashboard/knowledge-points', label: '知识点', tag: 'kp', soon: true },
  { href: '/dashboard/question-bank', label: '题库', tag: 'qb', soon: true },
];

export function Sidebar({ email, role }: { email: string; role: string }) {
  const pathname = usePathname();

  return (
    <aside className="w-56 shrink-0 bg-surface border-r border-slate-200 flex flex-col">
      <div className="px-5 py-5 border-b border-slate-100">
        <div className="text-sm font-semibold text-ink">小学课程助学</div>
        <div className="text-[11px] text-ink-muted">运营后台</div>
      </div>
      <nav className="flex-1 p-2 space-y-0.5">
        {NAV.map((n) => {
          const active = pathname === n.href || (n.href !== '/dashboard' && pathname.startsWith(n.href));
          return (
            <Link
              key={n.href}
              href={n.soon ? '#' : n.href}
              className={clsx(
                'flex items-center justify-between px-3 py-2 rounded-md text-sm',
                active ? 'bg-brand/10 text-brand font-medium' : 'text-ink hover:bg-slate-50',
                n.soon && 'text-ink-muted cursor-not-allowed',
              )}
              onClick={(e) => {
                if (n.soon) e.preventDefault();
              }}
            >
              <span>{n.label}</span>
              {n.soon && <span className="text-[10px] text-ink-muted">Sprint 3</span>}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-100 text-[11px] text-ink-muted">
        <div className="truncate">{email}</div>
        <div>{role}</div>
      </div>
    </aside>
  );
}
