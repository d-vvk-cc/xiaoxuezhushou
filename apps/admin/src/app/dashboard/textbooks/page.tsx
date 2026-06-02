'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  adminApi,
  AdminTextbookStatus,
  AdminTextbookView,
  BusinessError,
  CreateTextbookInput,
} from '@/lib/api';

const PUBLISHER_LABEL: Record<string, string> = {
  pep: '人教版',
  bsd: '北师大版',
};

const STATUS_LABEL: Record<AdminTextbookStatus, { text: string; className: string }> = {
  draft: { text: '草稿', className: 'bg-slate-100 text-slate-700' },
  reprocessing: { text: '重建中', className: 'bg-amber-100 text-amber-700' },
  published: { text: '已发布', className: 'bg-emerald-100 text-emerald-700' },
  retired: { text: '已下架', className: 'bg-slate-200 text-slate-500' },
};

export default function TextbooksPage() {
  const [list, setList] = useState<AdminTextbookView[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState<AdminTextbookStatus | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await adminApi.listTextbooks(
        filter === 'all' ? {} : { status: filter },
      );
      setList(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c = { all: list.length, draft: 0, published: 0, retired: 0, reprocessing: 0 };
    list.forEach((t) => { c[t.status] += 1; });
    return c;
  }, [list]);

  async function doPublish(t: AdminTextbookView) {
    if (!confirm(`确认发布《${PUBLISHER_LABEL[t.publisher] ?? t.publisher} ${t.grade}年级 第${t.term}学期》？`)) return;
    try {
      await adminApi.publishTextbook(t.id);
      await load();
    } catch (e) {
      alert(e instanceof BusinessError ? e.message : '发布失败');
    }
  }

  async function doRetire(t: AdminTextbookView) {
    if (!confirm(`确认下架《${PUBLISHER_LABEL[t.publisher] ?? t.publisher} ${t.grade}年级 第${t.term}学期》？\n下架后家长端将不再看到；已绑定的孩子不受影响。`)) return;
    try {
      await adminApi.retireTextbook(t.id);
      await load();
    } catch (e) {
      alert(e instanceof BusinessError ? e.message : '下架失败');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-ink">教材管理</h1>
        <button
          onClick={() => setModalOpen(true)}
          className="rounded-md bg-brand text-white px-3 py-1.5 text-sm hover:opacity-90"
        >
          + 新建教材
        </button>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} label={`全部 ${counts.all}`} />
        <FilterChip active={filter === 'draft'} onClick={() => setFilter('draft')} label={`草稿 ${counts.draft}`} />
        <FilterChip active={filter === 'published'} onClick={() => setFilter('published')} label={`已发布 ${counts.published}`} />
        <FilterChip active={filter === 'retired'} onClick={() => setFilter('retired')} label={`已下架 ${counts.retired}`} />
      </div>

      <div className="rounded-lg bg-surface border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-ink-muted text-xs">
            <tr>
              <Th>学科</Th>
              <Th>版本</Th>
              <Th>年级 / 学期</Th>
              <Th>出版年份</Th>
              <Th>状态</Th>
              <Th className="text-right pr-4">操作</Th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={6} className="p-6 text-center text-ink-muted">加载中…</td></tr>
            )}
            {!loading && err && (
              <tr><td colSpan={6} className="p-6 text-center text-red-600">{err}</td></tr>
            )}
            {!loading && !err && list.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-ink-muted">暂无数据</td></tr>
            )}
            {!loading && list.map((t) => (
              <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50">
                <Td>{t.subject}</Td>
                <Td>{PUBLISHER_LABEL[t.publisher] ?? t.publisher}</Td>
                <Td>{t.grade} 年级 · 第 {t.term} 学期</Td>
                <Td>{t.versionYear}</Td>
                <Td>
                  <span className={`inline-block rounded px-2 py-0.5 text-xs ${STATUS_LABEL[t.status].className}`}>
                    {STATUS_LABEL[t.status].text}
                  </span>
                </Td>
                <Td className="text-right pr-4 space-x-2">
                  {(t.status === 'draft' || t.status === 'retired') && (
                    <button
                      onClick={() => doPublish(t)}
                      className="text-brand hover:underline"
                    >
                      发布
                    </button>
                  )}
                  {t.status === 'published' && (
                    <button
                      onClick={() => doRetire(t)}
                      className="text-red-600 hover:underline"
                    >
                      下架
                    </button>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <CreateModal
          onClose={() => setModalOpen(false)}
          onCreated={() => { setModalOpen(false); load(); }}
        />
      )}
    </div>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <th className={`text-left font-medium px-4 py-2.5 ${className}`}>{children}</th>;
}

function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-2.5 text-ink ${className}`}>{children}</td>;
}

function FilterChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1 border ${active ? 'bg-brand text-white border-brand' : 'bg-surface border-slate-200 text-ink-muted hover:text-ink'}`}
    >
      {label}
    </button>
  );
}

function CreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState<CreateTextbookInput>({
    subject: 'math',
    publisher: 'pep',
    grade: 2,
    term: 2,
    versionYear: 2024,
    coverUrl: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setSubmitting(true);
    setErr(null);
    try {
      await adminApi.createTextbook({
        ...form,
        coverUrl: form.coverUrl?.trim() ? form.coverUrl.trim() : undefined,
      });
      onCreated();
    } catch (e) {
      setErr(e instanceof BusinessError ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-surface rounded-lg w-[480px] shadow-xl">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-ink">新建教材</h3>
          <button onClick={onClose} className="text-ink-muted hover:text-ink">✕</button>
        </div>
        <div className="p-5 space-y-3 text-sm">
          <Field label="学科">
            <select
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full rounded border border-slate-300 px-2 py-1.5"
            >
              <option value="math">数学</option>
            </select>
          </Field>
          <Field label="版本">
            <select
              value={form.publisher}
              onChange={(e) => setForm({ ...form, publisher: e.target.value })}
              className="w-full rounded border border-slate-300 px-2 py-1.5"
            >
              <option value="pep">人教版</option>
              <option value="bsd">北师大版</option>
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="年级">
              <input
                type="number"
                min={1}
                max={6}
                value={form.grade}
                onChange={(e) => setForm({ ...form, grade: Number(e.target.value) })}
                className="w-full rounded border border-slate-300 px-2 py-1.5"
              />
            </Field>
            <Field label="学期">
              <select
                value={form.term}
                onChange={(e) => setForm({ ...form, term: Number(e.target.value) })}
                className="w-full rounded border border-slate-300 px-2 py-1.5"
              >
                <option value={1}>上册</option>
                <option value={2}>下册</option>
              </select>
            </Field>
            <Field label="版本年份">
              <input
                type="number"
                min={2000}
                max={2100}
                value={form.versionYear}
                onChange={(e) => setForm({ ...form, versionYear: Number(e.target.value) })}
                className="w-full rounded border border-slate-300 px-2 py-1.5"
              />
            </Field>
          </div>
          <Field label="封面 URL（可选）">
            <input
              type="text"
              value={form.coverUrl ?? ''}
              onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
              placeholder="https://..."
              className="w-full rounded border border-slate-300 px-2 py-1.5"
            />
          </Field>
          {err && <div className="text-red-600 text-xs">{err}</div>}
          <p className="text-xs text-ink-muted">
            创建后状态默认 <code>draft</code>，需手动点「发布」才会对家长端可见。
          </p>
        </div>
        <div className="px-5 py-3 border-t border-slate-100 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-sm rounded border border-slate-200 text-ink hover:bg-slate-50"
          >
            取消
          </button>
          <button
            onClick={submit}
            disabled={submitting}
            className="px-3 py-1.5 text-sm rounded bg-brand text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? '创建中…' : '创建'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-xs text-ink-muted mb-1">{label}</div>
      {children}
    </label>
  );
}
