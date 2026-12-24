import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Diary, parseTags } from '../lib/storage';
import { humanDate, moodOf, weatherOf, countImages } from '../lib/ui';
import { MiniCalendar } from './MiniCalendar';
import { DiarySearchFilter, FilterState } from './DiarySearchFilter';

interface Props {
  diaries: Diary[];
  ready: boolean;
  today: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onCreate: (date: string) => void;
  onOpenDiary: (d: Diary) => void;
}

const EMPTY_FILTER: FilterState = { query: '', mood: '', tag: '' };

export const DiaryHomeView: React.FC<Props> = ({ diaries, ready, today, selectedDate, onSelectDate, onCreate, onOpenDiary }) => {
  const [calOpen, setCalOpen] = useState(false);
  const [filter, setFilter] = useState<FilterState>(EMPTY_FILTER);

  const datesWithDiary = useMemo(() => new Set(diaries.map(d => d.diary_date)), [diaries]);

  const filterActive = filter.query.trim() !== '' || filter.mood !== '' || filter.tag !== '';

  const filtered = useMemo(() => {
    if (!filterActive) return [];
    const q = filter.query.trim().toLowerCase();
    return diaries.filter(d => {
      if (q && !(d.title.toLowerCase().includes(q) || plainText(d.content).toLowerCase().includes(q))) return false;
      if (filter.mood && d.mood !== filter.mood) return false;
      if (filter.tag && !parseTags(d.tags).includes(filter.tag)) return false;
      return true;
    });
  }, [diaries, filter, filterActive]);

  const selectedDiaries = useMemo(
    () => diaries.filter(d => d.diary_date === selectedDate),
    [diaries, selectedDate],
  );

  const knownTags = useMemo(() => {
    const s = new Set<string>();
    diaries.forEach(d => parseTags(d.tags).forEach(t => s.add(t)));
    return Array.from(s);
  }, [diaries]);

  return (
    <div className="pb-32">
      <header className="px-5 safe-top pb-3">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-[28px] font-bold tracking-tight">日记 <span className="text-lg">🐱</span></h1>
          <span className="text-[11px] text-[var(--text-sub)]">{diaries.length} 篇</span>
        </div>

        <DiarySearchFilter value={filter} onChange={setFilter} knownTags={knownTags} />

        {/* 可折叠日历触发条 */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setCalOpen(v => !v)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setCalOpen(v => !v); }}
          className="mt-3 flex items-center justify-between rounded-2xl cute-card px-3.5 py-2.5 cursor-pointer active:scale-[0.985] transition"
        >
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)] text-[11px] font-bold">
              {selectedDate === today ? '今天' : humanDate(selectedDate)}
            </span>
            <span className="text-[13px] font-semibold">{selectedDate}</span>
          </div>
          <ChevronDown size={16} className={`text-[var(--text-sub)] chevron-spin ${calOpen ? 'open' : ''}`} />
        </div>

        <div className={`collapse-wrap ${calOpen ? 'open' : ''}`}>
          <MiniCalendar
            today={today}
            selectedDate={selectedDate}
            onSelectDate={(d) => { onSelectDate(d); }}
            datesWithDiary={datesWithDiary}
          />
        </div>
      </header>

      {!ready && <p className="text-center text-[var(--text-sub)] pt-16 text-sm">加载中…</p>}

      {ready && filterActive && (
        <section className="px-5">
          <div className="text-[12px] text-[var(--text-sub)] mb-2">找到 {filtered.length} 篇</div>
          {filtered.length === 0 ? (
            <p className="text-[13px] text-[var(--text-sub)] py-8 text-center">没有符合条件的日记</p>
          ) : (
            <div className="space-y-2.5">
              {filtered.map(d => <DiaryCard key={d.id} d={d} onOpen={onOpenDiary} />)}
            </div>
          )}
        </section>
      )}

      {ready && !filterActive && (
        <section className="px-5">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-[14px] font-semibold">{humanDate(selectedDate)}</span>
            {selectedDiaries.length > 0 && (
              <button type="button" onClick={() => onCreate(selectedDate)}
                className="text-[12px] text-[var(--accent-strong)]">再写一篇</button>
            )}
          </div>
          {selectedDiaries.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-[13px] text-[var(--text-sub)]">这一天还没有日记</p>
              <button type="button" onClick={() => onCreate(selectedDate)}
                className="mt-4 px-5 py-2.5 rounded-2xl bg-[var(--accent)] text-white text-sm font-medium active:scale-95 transition">
                写下这一天
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedDiaries.map(d => <DiaryCard key={d.id} d={d} onOpen={onOpenDiary} />)}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

function plainText(content: string): string {
  try {
    const doc = JSON.parse(content);
    const buf: string[] = [];
    const walk = (node: any) => {
      if (!node) return;
      if (node.type === 'text' && node.text) buf.push(node.text);
      if (Array.isArray(node.content)) node.content.forEach(walk);
    };
    walk(doc);
    return buf.join(' ').trim();
  } catch {
    return '';
  }
}

const DiaryCard: React.FC<{ d: Diary; onOpen: (d: Diary) => void }> = ({ d, onOpen }) => {
  const text = plainText(d.content);
  const imgs = countImages(d.content);
  const tags = parseTags(d.tags);
  const W = weatherOf(d.weather);
  const M = moodOf(d.mood);
  return (
    <button type="button" onClick={() => onOpen(d)}
      className="w-full text-left p-4 rounded-[26px] cute-card active:scale-[0.99] transition">
      <div className="flex items-start gap-2 flex-wrap">
        <div className="font-semibold text-[15px] flex-1 truncate">{d.title || '（无标题）'}</div>
        {W && <W.Icon size={14} className="text-[var(--text-sub)] mt-0.5 shrink-0" />}
        {M && <M.Icon size={14} className={`${M.color} mt-0.5 shrink-0`} />}
      </div>
      {text && <p className="text-[13px] text-[var(--text-sub)] mt-1.5 line-clamp-3 leading-relaxed">{text}</p>}
      {imgs > 0 && (
        <div className="mt-2 text-[11px] text-[var(--text-sub)]">{imgs} 张图片</div>
      )}
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.slice(0, 3).map(t => (
            <span key={t} className="px-2 py-0.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-[10px] text-[var(--text-sub)]">#{t}</span>
          ))}
        </div>
      )}
    </button>
  );
};
