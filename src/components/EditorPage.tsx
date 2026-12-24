import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Tag as TagIcon, Check, Plus, Trash2, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { parseTags, stringifyTags, Diary, TodoItem } from '../lib/storage';
import { WEATHERS, MOODS, diaristText } from '../lib/ui';
import { DiaryEditor, DiaryEditorHandle } from './editor/DiaryEditor';
import { FormatDrawer, FontPreset } from './editor/FormatDrawer';

const FONT_CLASS: Record<FontPreset, string> = {
  system: '',
  sans: 'font-preset-sans',
  serif: 'font-preset-serif',
};

interface Props {
  diary: Diary;
  todos: TodoItem[];
  today: string;
  onClose: () => void;
  onSave: (jsonStr: string) => void;
  onPatch: (patch: Partial<Diary>) => void;
  onAddTodo: (date: string, text: string, diaryId?: string | null) => void;
  onToggleTodo: (t: TodoItem) => void;
  onDeleteTodo: (t: TodoItem) => void;
}

export const EditorPage: React.FC<Props> = ({
  diary, todos, today, onClose, onSave, onPatch, onAddTodo, onToggleTodo, onDeleteTodo,
}) => {
  const [tagDraft, setTagDraft] = useState(() => parseTags(diary.tags).join(', '));
  const [closing, setClosing] = useState(false);
  const [todoExpanded, setTodoExpanded] = useState(true);
  const [todoDraft, setTodoDraft] = useState('');
  const swipeStartX = useRef<number | null>(null);

  // v2：格式抽屉 / 背景色卡 / 字体预设
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [wordCount, setWordCount] = useState(() => diaristText(diary.content).replace(/\s/g, '').length);
  const editorRef = useRef<DiaryEditorHandle>(null);
  const bgPreset = diary.bg_preset ?? 0;
  const fontPreset: FontPreset = diary.font_preset === 'sans' || diary.font_preset === 'serif' ? diary.font_preset : 'system';

  useEffect(() => {
    setTagDraft(parseTags(diary.tags).join(', '));
  }, [diary.id]);

  const patchBg = (n: number) => onPatch({ bg_preset: n });
  const patchFont = (f: FontPreset) => onPatch({ font_preset: f });

  const triggerClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      onClose();
    }, 220);
  };

  const onTouchStart = (e: React.TouchEvent) => {
    const x = e.touches[0].clientX;
    if (x <= 32) swipeStartX.current = x;
    else swipeStartX.current = null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (dx > 70) triggerClose();
  };

  // 日记内同步该日期的待办；若是今天，额外带入逾期未完成顺延项
  const carryOver = diary.diary_date === today
    ? todos.filter(t => t.due_date < today && t.is_completed === 0 && t.carry_over === 1)
    : [];
  const dateTodos = todos.filter(t => t.due_date === diary.diary_date);
  const displayTodos = [
    ...carryOver.filter(c => !dateTodos.some(d => d.id === c.id)),
    ...dateTodos,
  ];
  const pendingCount = displayTodos.filter(t => t.is_completed === 0).length;

  const submitTodo = () => {
    const text = todoDraft.trim();
    if (!text) return;
    onAddTodo(diary.diary_date, text, diary.id);
    setTodoDraft('');
  };

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className={`fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)]
        ${closing ? 'animate-[slideOutPage_.22s_ease-in_forwards]' : 'animate-[slideInPage_.26s_ease-out]'}`}
    >
      {/* 顶部栏：猫耳徽标 + 返回 + 完成 */}
      <div className="safe-top flex items-center gap-2 px-4 pb-2.5 shrink-0 apple-glass border-x-0 border-t-0">
        <button
          type="button"
          onClick={triggerClose}
          className="flex items-center gap-0.5 px-2.5 py-1.5 rounded-full text-[13px] font-medium text-[#eb6f92] bg-[#f28ba8]/15 active:scale-95 transition"
        >
          <ChevronLeft size={16} />
          返回
        </button>
        <div className="flex-1 text-center text-[12px] text-[#9c8c86] tabular-nums flex items-center justify-center gap-1.5">
          <span>🐾</span>
          <span>{diary.diary_date}</span>
        </div>
        <button
          type="button"
          onClick={triggerClose}
          className="px-3.5 py-1.5 rounded-full bg-[#f28ba8] text-white text-[12px] font-medium shadow-sm active:scale-95 transition"
        >
          完成
        </button>
      </div>

      <div className={`flex-1 overflow-y-auto px-5 pb-12 bg-preset-${bgPreset} ${FONT_CLASS[fontPreset]} transition-colors`}>
        <div className="pt-3 pb-1">
          <input
            value={diary.title}
            onChange={e => onPatch({ title: e.target.value })}
            placeholder="给今天起个喵喵标题…"
            className="w-full text-[22px] font-bold bg-transparent outline-none placeholder:text-[#d6c2bc] dark:placeholder:text-[#6e5f59]"
          />
          <div className="flex items-center gap-2.5 mt-2.5 mb-2 flex-wrap">
            <div className="flex items-center gap-1">
              {WEATHERS.map(({ key, Icon, label }) => (
                <button
                  key={key}
                  title={label}
                  onClick={() => onPatch({ weather: diary.weather === key ? undefined : key })}
                  className={`p-1.5 rounded-xl transition active:scale-90
                    ${diary.weather === key ? 'bg-[#ffe4ec] text-[#eb6f92]' : 'text-[#b5a39c] hover:bg-[#f28ba8]/10'}`}
                >
                  <Icon size={15} />
                </button>
              ))}
            </div>
            <div className="w-px h-4 bg-[#f4aeba]/35" />
            <div className="flex items-center gap-1">
              {MOODS.map(({ key, Icon, label, color }) => (
                <button
                  key={key}
                  title={label}
                  onClick={() => onPatch({ mood: diary.mood === key ? undefined : key })}
                  className={`p-1.5 rounded-xl transition active:scale-90
                    ${diary.mood === key ? `bg-[#fff0f3] ${color}` : 'text-[#b5a39c] hover:bg-[#f28ba8]/10'}`}
                >
                  <Icon size={15} />
                </button>
              ))}
            </div>
            <div className="w-px h-4 bg-[#f4aeba]/35" />
            <div className="flex items-center gap-1.5 flex-1 min-w-[110px]">
              <TagIcon size={13} className="text-[#c9a9b2] shrink-0" />
              <input
                value={tagDraft}
                onChange={e => {
                  const val = e.target.value;
                  setTagDraft(val);
                  const raw = val.split(/[,，]/).map(s => s.trim()).filter(Boolean);
                  onPatch({ tags: stringifyTags(raw) });
                }}
                placeholder="标签（逗号分隔）…"
                className="flex-1 text-[12px] bg-transparent outline-none placeholder:text-[#d6c2bc]"
              />
            </div>
          </div>
        </div>

        {/* 日记内嵌当日待办（与日历双向同步，无独立待办 Tab） */}
        <div className="mb-3 rounded-[22px] cute-card p-3.5">
          <button
            type="button"
            onClick={() => setTodoExpanded(v => !v)}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-[#eb6f92]" />
              <span className="text-[13px] font-semibold">当日待办</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#f28ba8]/15 text-[#eb6f92]">
                {pendingCount} 项未完成
              </span>
            </div>
            {todoExpanded ? <ChevronUp size={15} className="text-[#9c8c86]" /> : <ChevronDown size={15} className="text-[#9c8c86]" />}
          </button>

          {todoExpanded && (
            <div className="mt-2.5 space-y-2">
              {displayTodos.map(t => (
                <div
                  key={t.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#fff7f9]/80 dark:bg-white/[0.05]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTodo(t)}
                    className={`shrink-0 w-[18px] h-[18px] rounded-full border flex items-center justify-center transition
                      ${t.is_completed ? 'bg-[#f28ba8] border-[#f28ba8]' : 'border-[#e5b8c5]'}`}
                  >
                    {t.is_completed === 1 && <Check size={11} className="text-white" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={`text-[13px] ${t.is_completed ? 'line-through text-[#9c8c86]' : ''}`}>
                      {t.content}
                    </div>
                    {t.due_date < today && t.is_completed === 0 && (
                      <div className="text-[10px] text-amber-500">顺延自 {t.due_date}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTodo(t)}
                    className="text-[#c9b7b1] hover:text-rose-400 transition"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}

              <div className="flex gap-2 pt-0.5">
                <input
                  value={todoDraft}
                  onChange={e => setTodoDraft(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') submitTodo(); }}
                  placeholder="在日记里顺手加一条待办…"
                  className="flex-1 px-3 py-2 rounded-2xl bg-black/[0.03] dark:bg-white/[0.06] text-[12px] outline-none focus:ring-2 ring-[#f28ba8]"
                />
                <button
                  type="button"
                  onClick={submitTodo}
                  className="px-3 py-2 rounded-2xl bg-[#f28ba8] text-white active:scale-95 transition"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 胡须分隔线 */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-[#d6b5be] my-2 select-none">
          <span>～～</span>
          <span>🐱</span>
          <span>～～</span>
        </div>

        <DiaryEditor
          key={diary.id}
          ref={editorRef}
          diaryId={diary.id}
          initialContent={diary.content}
          legacySplitRows={diary.split_rows}
          onChange={(json) => { onSave(json); setWordCount(diaristText(json).replace(/\s/g, '').length); }}
        />
      </div>

      {/* v2 底部栏：严格居中对称（中间 ∧ 展开按钮绝对居中，右侧共 X 字） */}
      <div className="shrink-0 apple-glass border-x-0 border-b-0 safe-bottom px-4 pt-2.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div />
          <button
            type="button"
            onClick={() => setDrawerOpen(v => !v)}
            title="展开 / 收起格式工具"
            className="justify-self-center w-10 h-7 rounded-full bg-[var(--bg-soft)] text-[var(--text-main)] flex items-center justify-center"
          >
            <ChevronUp size={18} className={`chevron-spin ${drawerOpen ? 'open' : ''}`} />
          </button>
          <span className="justify-self-end px-3 py-1 rounded-full bg-[var(--bg-soft)] text-[11px] text-[var(--text-sub)] whitespace-nowrap">
            共 {wordCount} 字
          </span>
        </div>

        <FormatDrawer
          open={drawerOpen}
          editorRef={editorRef}
          bgPreset={bgPreset}
          fontPreset={fontPreset}
          onBgPreset={patchBg}
          onFontPreset={patchFont}
        />
      </div>
    </div>
  );
};
