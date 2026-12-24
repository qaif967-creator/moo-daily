import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Pin, PinOff, Clock } from 'lucide-react';
import { Anniversary } from '../lib/storage';
import { pad2 } from '../lib/ui';

interface Props {
  anniversaries: Anniversary[];
  today: string;
  onAdd: (title: string, date: string) => void;
  onTogglePin: (a: Anniversary) => void;
  onDelete: (a: Anniversary) => void;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function parseYmd(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return isNaN(d.getTime()) ? null : d;
}

/** 距离目标日已经/还有多少天（目标日当天 = 0） */
function dayDiff(target: string, todayStr: string): number | null {
  const t = parseYmd(target);
  const n = parseYmd(todayStr);
  if (!t || !n) return null;
  return Math.round((n.getTime() - t.getTime()) / 86400000);
}

const AnniversaryView: React.FC<Props> = ({ anniversaries, today, onAdd, onTogglePin, onDelete }) => {
  const [mode, setMode] = useState<'list' | 'timeline'>('list');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);

  const pinned = useMemo(
    () => anniversaries.filter(a => a.pinned === 1).sort((x, y) => x.sort_order - y.sort_order),
    [anniversaries],
  );
  const rest = useMemo(
    () => anniversaries.filter(a => a.pinned !== 1).sort((x, y) => x.sort_order - y.sort_order),
    [anniversaries],
  );
  const hero = pinned[0] || rest[0];

  const submit = () => {
    const t = title.trim();
    if (!t || !parseYmd(date)) return;
    onAdd(t, date);
    setTitle('');
    setDate(today);
  };

  const renderHero = () => {
    if (!hero) return null;
    const diff = dayDiff(hero.ann_date, today);
    if (diff === null) return null;
    const d = parseYmd(hero.ann_date)!;
    const label = diff >= 0 ? `距「${hero.title}」已经` : `距「${hero.title}」还有`;
    return (
      <div className="mb-4 rounded-[22px] p-4 bg-gradient-to-br from-[#2b2b2f] to-[#1a1a1d] border border-white/[0.08] shadow-[0_12px_28px_rgba(0,0,0,0.16)]">
        <div className="flex items-center justify-between mb-2.5 text-[10px] tracking-[1.4px] text-white/75">
          <span>MOO DAILY TAPE</span>
          <span>{hero.pinned === 1 ? '置顶' : '最新'}</span>
        </div>
        <div className="rounded-xl bg-[#f5f2ed] px-3.5 py-3.5 flex items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[12px] text-[#6e6863] truncate">{label}</div>
            <div className="text-[11px] text-[#99928c] mt-1">
              {d.getFullYear()}年{pad2(d.getMonth() + 1)}月{pad2(d.getDate())}日 {WEEKDAYS[d.getDay()]}
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[32px] font-extrabold leading-none tracking-tight text-[#2d2926] tabular-nums">{Math.abs(diff)}</span>
            <span className="text-[12px] font-semibold text-[#2d2926] ml-0.5">天</span>
          </div>
        </div>
      </div>
    );
  };

  const renderItem = (a: Anniversary) => {
    const diff = dayDiff(a.ann_date, today);
    if (diff === null) return null;
    const label = diff >= 0 ? `距「${a.title}」已经` : `距「${a.title}」还有`;
    return (
      <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-3.5 rounded-[18px] cute-card group">
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold truncate">{label}</div>
          <div className="text-[11px] text-[var(--text-sub)] mt-1 flex items-center gap-2">
            <span>{a.ann_date}</span>
            {a.pinned === 1 && <span className="px-1.5 py-px rounded bg-[var(--accent-soft)] text-[var(--accent-strong)]">置顶</span>}
          </div>
        </div>
        <div className="text-[20px] font-bold shrink-0 tabular-nums">
          {Math.abs(diff)}<span className="text-[12px] font-medium ml-0.5">天</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button type="button" title={a.pinned === 1 ? '取消置顶' : '置顶'} onClick={() => onTogglePin(a)}
            className={`p-1.5 rounded-xl transition active:scale-90 ${a.pinned === 1 ? 'text-[var(--accent-strong)] bg-[var(--accent-soft)]' : 'text-[var(--text-sub)] opacity-0 group-hover:opacity-100'}`}>
            {a.pinned === 1 ? <PinOff size={14} /> : <Pin size={14} />}
          </button>
          <button type="button" title="删除" onClick={() => onDelete(a)}
            className="p-1.5 rounded-xl text-[var(--text-sub)] hover:text-rose-400 transition active:scale-90 opacity-0 group-hover:opacity-100">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="pb-32">
      <header className="px-5 safe-top pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight">纪念航线</h1>
            <div className="text-[10px] tracking-[2.4px] text-[var(--text-sub)] mt-0.5">MY MEMORIES</div>
          </div>
          <div className="inline-flex p-[3px] rounded-full bg-black/[0.04] dark:bg-white/[0.07] border border-[var(--glass-border)]">
            {(['list', 'timeline'] as const).map(m => (
              <button key={m} type="button" onClick={() => setMode(m)}
                className={`px-3 py-1 rounded-full text-[11px] transition active:scale-95
                  ${mode === m ? 'bg-[var(--bg-card)] font-semibold text-[var(--text-main)] shadow-sm' : 'text-[var(--text-sub)]'}`}>
                {m === 'list' ? '列表' : '时间轴'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="px-5">
        {renderHero()}
        <div className="mb-4 rounded-[18px] cute-card p-3">
          <div className="text-[11px] font-semibold text-[var(--text-sub)] mb-2">新增纪念日</div>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="名称，如：Moo 的生日"
            className="w-full px-3 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-[13px] outline-none focus:ring-2 ring-[var(--accent)] mb-2" />
          <div className="flex gap-2">
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-[13px] outline-none focus:ring-2 ring-[var(--accent)]" />
            <button type="button" onClick={submit}
              className="px-3.5 py-2 rounded-xl bg-[var(--accent)] text-white text-[12px] font-medium active:scale-95 transition">
              添加
            </button>
          </div>
        </div>

        {anniversaries.length === 0 ? (
          <p className="text-center text-[13px] text-[var(--text-sub)] py-8">还没有纪念日，在上面添加一个吧</p>
        ) : (
          <div className="space-y-2.5">
            {mode === 'list' ? rest.map(renderItem) : [...anniversaries].sort((x, y) => x.ann_date.localeCompare(y.ann_date)).map(renderItem)}
          </div>
        )}
        <div className="mt-2 text-[10px] text-[var(--text-sub)] flex items-center gap-1"><Clock size={10} /> 天数按自然日计算，目标日当天为 0</div>
      </div>
    </div>
  );
};

export { AnniversaryView };
