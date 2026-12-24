import React from 'react';
import { Search, SlidersHorizontal, X, Plus } from 'lucide-react';
import { MOODS, TAG_SUGGESTIONS } from '../lib/ui';

export interface FilterState {
  query: string;
  mood: string;
  tag: string;
}

interface Props {
  value: FilterState;
  onChange: (next: FilterState) => void;
  /** 用户日记里实际出现过的标签 */
  knownTags: string[];
}

/** 搜索框 + 心情/标签筛选抽屉（纯受控组件，状态由父级持有） */
export const DiarySearchFilter: React.FC<Props> = ({ value, onChange, knownTags }) => {
  const set = (patch: Partial<FilterState>) => onChange({ ...value, ...patch });
  const [showPanel, setShowPanel] = React.useState(false);
  const [tagInput, setTagInput] = React.useState('');
  const [showTagInput, setShowTagInput] = React.useState(false);
  const tagInputRef = React.useRef<HTMLInputElement | null>(null);

  const hasFilter = value.mood !== '' || value.tag !== '';

  const submitTag = () => {
    const t = tagInput.trim();
    if (!t) return;
    set({ tag: t });
    setTagInput('');
    setShowTagInput(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-sub)]" />
          <input
            value={value.query}
            onChange={e => set({ query: e.target.value })}
            placeholder="搜索标题或正文…"
            className="w-full pl-9 pr-8 py-2.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] text-[13px] outline-none focus:ring-2 ring-[var(--accent)]"
          />
          {value.query && (
            <button type="button" onClick={() => set({ query: '' })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--text-sub)]">
              <X size={14} />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowPanel(v => !v)}
          className={`p-2.5 rounded-xl transition active:scale-90 ${showPanel || hasFilter ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]' : 'text-[var(--text-sub)]'}`}
          title="筛选"
        >
          <SlidersHorizontal size={18} />
        </button>
      </div>

      {showPanel && (
        <div className="rounded-[18px] cute-card p-3 space-y-3 animate-[popIn_.18s_ease-out]">
          <div>
            <div className="text-[11px] font-semibold text-[var(--text-sub)] mb-1.5">心情</div>
            <div className="flex flex-wrap gap-2">
              <FilterChip active={value.mood === ''} onClick={() => set({ mood: '' })}>全部</FilterChip>
              {MOODS.map(m => (
                <FilterChip key={m.key} active={value.mood === m.key} onClick={() => set({ mood: m.key })}>
                  {m.label}
                </FilterChip>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-sub)]">标签</div>
              <button type="button" onClick={() => { setShowTagInput(v => !v); setTimeout(() => tagInputRef.current?.focus(), 60); }}
                className="text-[11px] text-[var(--accent-strong)] flex items-center gap-0.5">
                <Plus size={10} /> 自定义
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={value.tag === ''} onClick={() => set({ tag: '' })}>全部</FilterChip>
              {knownTags.concat(TAG_SUGGESTIONS.filter(t => !knownTags.includes(t))).slice(0, 8).map(t => (
                <FilterChip key={t} active={value.tag === t} onClick={() => set({ tag: value.tag === t ? '' : t })}>#{t}</FilterChip>
              ))}
            </div>
            {showTagInput && (
              <div className="flex gap-2 mt-2">
                <input
                  ref={tagInputRef}
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') submitTag(); }}
                  placeholder="输入标签名，回车确认"
                  className="flex-1 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.07] text-[12px] outline-none focus:ring-2 ring-[var(--accent)]"
                />
                <button type="button" onClick={submitTag}
                  className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-[12px] active:scale-95 transition">
                  确定
                </button>
              </div>
            )}
          </div>

          {(hasFilter || value.query) && (
            <button type="button" onClick={() => { onChange({ query: '', mood: '', tag: '' }); setShowPanel(false); }}
              className="text-[11px] text-[var(--accent-strong)]">
              清除全部筛选
            </button>
          )}
        </div>
      )}
    </div>
  );
};

const FilterChip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 rounded-xl text-[12px] transition active:scale-90
      ${active ? 'bg-[var(--accent)] text-white font-medium' : 'bg-black/5 dark:bg-white/10 text-[var(--text-sub)]'}`}
  >
    {children}
  </button>
);
