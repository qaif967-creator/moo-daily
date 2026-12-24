import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pad2 } from '../lib/ui';

interface Props {
  today: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  datesWithDiary: Set<string>;
}

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function toYmd(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

/** 某年某月的日历格（含前后补位，固定 6 行 42 格） */
function buildMonthCells(year: number, month: number): { date: string; inMonth: boolean }[] {
  const first = new Date(year, month, 1);
  const lead = first.getDay();
  const cells: { date: string; inMonth: boolean }[] = [];
  const start = new Date(year, month, 1 - lead);
  for (let i = 0; i < 42; i++) {
    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push({
      date: toYmd(cur.getFullYear(), cur.getMonth(), cur.getDate()),
      inMonth: cur.getMonth() === month,
    });
  }
  return cells;
}

export const MiniCalendar: React.FC<Props> = ({ today, selectedDate, onSelectDate, datesWithDiary }) => {
  const [view, setView] = useState(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  const cells = useMemo(() => buildMonthCells(view.year, view.month), [view]);

  const shiftMonth = (delta: number) => {
    setView(v => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const cellClass = (date: string, inMonth: boolean) => {
    const isActive = date === selectedDate;
    const isToday = date === today;
    const base = 'relative h-9 rounded-xl flex items-center justify-center text-[13px] transition active:scale-90 ';
    if (isActive) return base + 'bg-[var(--accent)] text-[var(--bg-card)] font-bold shadow-md';
    if (isToday) return base + 'ring-[1.2px] ring-inset ring-[var(--pink)] text-[var(--pink)] font-bold';
    if (!inMonth) return base + 'text-[var(--text-sub)] opacity-35';
    return base + 'text-[var(--text-main)] hover:bg-[var(--bg-soft)]';
  };

  return (
    <div className="rounded-[22px] p-3.5 cute-card">
      <div className="flex items-center justify-between mb-2 px-1">
        <button type="button" onClick={() => shiftMonth(-1)} title="上个月"
          className="w-7 h-7 rounded-[10px] border border-[var(--glass-border)] bg-[var(--bg-soft)] flex items-center justify-center active:scale-90 transition">
          <ChevronLeft size={14} strokeWidth={2.2} />
        </button>
        <span className="text-[14px] font-bold tracking-wide">
          {view.year}年{view.month + 1}月
        </span>
        <button type="button" onClick={() => shiftMonth(1)} title="下个月"
          className="w-7 h-7 rounded-[10px] border border-[var(--glass-border)] bg-[var(--bg-soft)] flex items-center justify-center active:scale-90 transition">
          <ChevronRight size={14} strokeWidth={2.2} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map(w => (
          <div key={w} className="text-[11px] text-[var(--text-sub)] pb-1.5 font-medium">{w}</div>
        ))}
        {cells.map(c => {
          const has = datesWithDiary.has(c.date);
          return (
            <button
              key={c.date}
              type="button"
              onClick={() => onSelectDate(c.date)}
              className={cellClass(c.date, c.inMonth)}
            >
              {Number(c.date.slice(8))}
              {has && (
                <span className={`absolute bottom-1 w-1 h-1 rounded-full ${c.date === selectedDate ? 'bg-[var(--bg-card)]' : 'bg-[var(--pink)]'}`} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
