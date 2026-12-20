import React, { useMemo, useRef, useState } from 'react';
import { Plus, Search, Tag as TagIcon, SlidersHorizontal, X, Image as ImageIcon } from 'lucide-react';
import { Diary, parseTags } from '../lib/storage';
import {
  diaristText, countImages, humanDate, MOODS, moodOf, weatherOf, TAG_SUGGESTIONS,
} from '../lib/ui';

interface Props {
  diaries: Diary[];
  ready: boolean;
  today: string;
  onCreate: (date: string) => void;
  onOpenDiary: (d: Diary) => void;
}

export const TimelineView: React.FC<Props> = ({ diaries, ready, today, onCreate, onOpenDiary }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMood, setFilterMood] = useState('');
  const [filterTag, setFilterTag] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [showTagInput, setShowTagInput] = useState(false);
  const tagInputRef = useRef<HTMLInputElement | null>(null);

  const filteredDiaries = useMemo(() => {
    let res = diaries;

    // 关键词搜索（标题 + 正文纯文本）
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      res = res.filter(d => d.title.toLowerCase().includes(q)
        || diaristText(d.content).toLowerCase().includes(q));
    }
    if (filterMood) res = res.filter(d => d.mood === filterMood);
    if (filterTag) res = res.filter(d => parseTags(d.tags).includes(filterTag));

    return res;
  }, [diaries, searchQuery, filterMood, filterTag]);

  const grouped = useMemo(() => {
    const map = new Map<string, Diary[]>();
    for (const d of filteredDiaries) {
      const arr = map.get(d.diary_date) || [];
      arr.push(d);
      map.set(d.diary_date, arr);
    }
    return map;
  }, [filteredDiaries]);

  const sortedDates = Array.from(grouped.keys()).sort((a, b) => b.localeCompare(a));

  return (
    <div className="pb-32">
      <header className="px-5 safe-top pb-4 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-[28px] font-bold tracking-tight flex items-center gap-2">时间轴 <span className="text-lg">🐱</span></h1>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-2 rounded-xl transition active:scale-90 ${showFilters ? 'bg-[#f28ba8]/15 text-[#eb6f92]' : 'text-[#9c8c86] hover:bg-black/5 dark:hover:bg-white/10'}`}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>

        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9c8c86]" />
          <input
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="搜索标题或正文…"
            className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] text-[13px] outline-none focus:ring-2 ring-[#f28ba8]"
          />
        </div>

        {showFilters && (
          <div className="space-y-3 animate-[slideUp_.2s_ease-out]">
            <div>
              <div className="text-[11px] font-semibold text-neutral-500 mb-1.5">心情</div>
              <div className="flex flex-wrap gap-2">
                {['', ...MOODS.map(m => m.key)].map(key => {
                  const active = filterMood === key;
                  return (
                    <button
                      key={key || 'all'}
                      onClick={() => setFilterMood(key)}
                      className={`px-3 py-1.5 rounded-xl text-[12px] transition active:scale-90
                        ${active ? 'bg-[#f28ba8] text-white font-medium' : 'bg-black/5 dark:bg-white/10 text-[#9c8c86]'}`}
                    >
                      {key === '' ? '全部' : moodOf(key)?.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="text-[11px] font-semibold text-neutral-500">标签</div>
                <button
                  onClick={() => {
                    setShowTagInput(!showTagInput);
                    if (!showTagInput) setTimeout(() => tagInputRef.current?.focus(), 100);
                  }}
                  className="text-[11px] text-[#eb6f92] flex items-center gap-0.5 active:scale-95 transition"
                >
                  <Plus size={10} /> {showTagInput ? '取消' : '添加'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2">
                {filterTag ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f28ba8]/15 text-[#eb6f92] text-[11px]">
                    #{filterTag}
                    <button onClick={() => setFilterTag('')} className="hover:text-red-500 transition">
                      <X size={10} />
                    </button>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#9c8c86]">未筛选标签</span>
                )}
              </div>

              {showTagInput && (
                <div className="flex gap-2">
                  <input
                    ref={tagInputRef}
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && tagInput.trim()) {
                        if (!filterTag) setFilterTag(tagInput.trim());
                        setTagInput('');
                        setShowTagInput(false);
                      }
                    }}
                    placeholder="输入标签名（回车确认）…"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-[12px] outline-none focus:ring-2 ring-[#f28ba8]"
                  />
                  <button
                    onClick={() => {
                      if (tagInput.trim()) {
                        if (!filterTag) setFilterTag(tagInput.trim());
                        setTagInput('');
                        setShowTagInput(false);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#f28ba8] text-white text-[12px] active:scale-95 transition"
                  >
                    确定
                  </button>
                </div>
              )}
            </div>

            {filterTag === '' && (
              <div>
                <div className="text-[11px] font-semibold text-neutral-500 mb-1.5">快捷建议</div>
                <div className="flex flex-wrap gap-2">
                  {TAG_SUGGESTIONS.map(tag => (
                    <button
                      key={tag}
                      onClick={() => setFilterTag(tag)}
                      className="px-2.5 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.07] text-[11px] text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10 transition active:scale-95"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-[#9c8c86]">
          {filteredDiaries.length > 0 ? `共 ${filteredDiaries.length} 篇记录` : '没有符合条件的日记'}
        </p>
      </header>

      {!ready && <p className="text-center text-[#9c8c86] pt-16 text-sm">加载中…</p>}

      {ready && sortedDates.length === 0 && (
        <div className="px-5 pt-16 text-center">
          <p className="text-[#9c8c86] text-sm">
            {diaries.length === 0 ? '还没有日记' : '没有符合条件的日记'}
          </p>
          {diaries.length === 0 && (
            <button
              onClick={() => onCreate(today)}
              className="mt-4 px-5 py-2.5 rounded-2xl bg-[#f28ba8] text-white text-sm font-medium active:scale-95 transition-transform"
            >
              写第一篇
            </button>
          )}
        </div>
      )}

      <div className="px-5 space-y-7">
        {sortedDates.map(date => (
          <section key={date}>
            <div className="flex items-baseline gap-2 mb-2.5">
              <span className="text-sm font-semibold">{humanDate(date)}</span>
              <span className="text-[11px] text-[#9c8c86]">{date}</span>
            </div>
            <div className="space-y-2.5">
              {grouped.get(date)!.map(d => {
                const text = diaristText(d.content);
                const imgs = countImages(d.content);
                const tags = parseTags(d.tags);
                const W = weatherOf(d.weather);
                const M = moodOf(d.mood);
                return (
                  <button
                    key={d.id}
                    onClick={() => onOpenDiary(d)}
                    className="w-full text-left p-4 rounded-[26px] cute-card active:scale-[0.99] transition-transform"
                  >
                    <div className="flex items-start gap-2 flex-wrap">
                      <div className="font-semibold text-[15px] flex-1 truncate">
                        {d.title || '（无标题）'}
                      </div>
                      {W && <W.Icon size={14} className="text-[#9c8c86] mt-0.5 shrink-0" />}
                      {M && <M.Icon size={14} className={`${M.color} mt-0.5 shrink-0`} />}
                    </div>
                    {text && (
                      <p className="text-[13px] text-neutral-500 dark:text-[#9c8c86] mt-1.5 line-clamp-3 leading-relaxed">
                        {text}
                      </p>
                    )}
                    {tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {tags.slice(0, 3).map(tag => (
                          <span key={tag} className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] text-[10px] text-neutral-500">
                            <TagIcon size={10} /> {tag}
                          </span>
                        ))}
                        {tags.length > 3 && (
                          <span className="text-[10px] text-[#9c8c86]">+{tags.length - 3}</span>
                        )}
                      </div>
                    )}
                    {imgs > 0 && (
                      <div className="mt-2 flex items-center gap-1 text-[11px] text-[#9c8c86]">
                        <ImageIcon size={12} /> {imgs} 张图片
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
