export default function DashboardPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-ink">概览</h1>
      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="在库教材" value="2" hint="人教 · 二下 / 北师大 · 二下" />
        <MetricCard label="单元数" value="16" hint="已 published" />
        <MetricCard label="知识点" value="20" hint="全部 0002 种子" />
        <MetricCard label="题库" value="—" hint="Sprint 3 开放" />
      </div>

      <div className="rounded-lg bg-surface border border-slate-200 p-5 text-sm text-ink-muted leading-relaxed">
        <div className="text-ink font-medium mb-2">Sprint 2 Day 2 交付说明</div>
        <p>
          本后台当前仅开放「登录 / 会话 / 退出」最小闭环。下一步 Day 3 会上线「教材 / 单元 / 知识点」CRUD 面板，
          给内容运营补 0002/0003 之外的真实教材数据用。
        </p>
        <p className="mt-2">
          左侧侧栏灰色条目带 <span className="text-ink">Sprint 3</span> 标签的，属于待开项，点击无跳转。
        </p>
      </div>
    </div>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg bg-surface border border-slate-200 p-4 shadow-card">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className="text-2xl font-semibold text-ink mt-1">{value}</div>
      <div className="text-[11px] text-ink-muted mt-1">{hint}</div>
    </div>
  );
}
