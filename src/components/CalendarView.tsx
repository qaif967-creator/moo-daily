import React, { useState } from 'react';
import { Plus, ChevronLeft, ChevronRight, Check, Trash2 } from 'lucide-react';
import { Diary, TodoItem } from '../lib/storage';
import { humanDate, pad2 } from '../lib/ui';

interface Props {
  diaries: Diary[];
  todos: TodoItem[];
  today: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onCreateDiary: (date: string) => void;
  onOpenDiary: (d: Diary) => void;
  onToggleTodo: (t: TodoItem) => void;
  onDeleteTodo: (t: TodoItem) => void;
  onAddTodo: (date: string, text: string) => void;
}

/**
 * 注意：本组件必须是模块级定义。
 * 之前定义在 App() 函数体内，App 每次重渲染都会产生新的组件类型，
 * React 会把整棵子树卸载重建 —— 这正是「编辑器每输入几个字就闪一下」的根因。
 */
export const CalendarView: React.FC<Props> = ({
  diaries, todos, today, selectedDate,
  onSelectDate, onCreateDiary, onOpenDiary, onToggleTodo, onDeleteTodo, onAddTodo,
}) => {
  const now = new Date(selectedDate + 'T00:00:00');
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [draft, setDraft] = useState('');

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const goPrev = () => {
    if (calMonth === 0) { setCalYear(y => y - 1); setCalMonth(11); }
    else setCalMonth(m => m - 1);
  };
  const goNext = () => {
    if (calMonth === 11) { setCalYear(y => y + 1); setCalMonth(0); }
    else setCalMonth(m => m + 1);
  };
  const jumpToday = () => {
    const n = new Date();
    setCalYear(n.getFullYear());
    setCalMonth(n.getMonth());
    onSelectDate(today);
  };

  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const dayDiaries = diaries.filter(d => d.diary_date === selectedDate);
  const dayTodos = todos.filter(t => t.due_date === selectedDate);

  const submitTodo = () => {
    const text = draft.trim();
    if (!text) return;
    onAddTodo(selectedDate, text);
    setDraft('');
  };

  return (
    <div className="pb-32">
      <header className="px-5 safe-top pb-4 flex items-center justify-between">
        <h1 className="text-[28px] font-bold tracking-tight flex items-center gap-2">日历 <span className="text-lg">🐾</span></h1>
        <button
          onClick={jumpToday}
          className="text-xs text-[#eb6f92] px-3 py-1.5 rounded-full apple-glass active:scale-95 transition-transform"
        >
          回到今天
        </button>
      </header>

      <div className="px-5">
        <div className="apple-glass rounded-3xl p-3.5">
          <div className="flex items-center justify-between mb-3 px-1">
            <button onClick={goPrev} className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition">
              <ChevronLeft size={18} />
            </button>
            <span className="font-semibold text-sm tabular-nums">{calYear} 年 {calMonth + 1} 月</span>
            <button onClick={goNext} className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition">
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
            {weekDays.map(w => <div key={w} className="text-[11px] text-[#9c8c86] py-1">{w}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((d, i) => {
              if (d === null) return <div key={`e${i}`} />;
              const ds = `${calYear}-${pad2(calMonth + 1)}-${pad2(d)}`;
              const isToday = ds === today;
              const isSel = ds === selectedDate;
              const hasDiary = diaries.some(x => x.diary_date === ds);
              const todoCount = todos.filter(t => t.due_date === ds && t.is_completed === 0).length;
              return (
                <button
                  key={ds}
                  onClick={() => onSelectDate(ds)}
                  className={`relative aspect-square rounded-2xl text-[13px] transition-all active:scale-90
                    ${isSel ? 'bg-[#f28ba8] text-white font-semibold' : isToday ? 'text-[#eb6f92] font-semibold bg-[#f28ba8]/10' : 'hover:bg-black/5 dark:hover:bg-white/10'}`}
                >
                  <span className="tabular-nums">{d}</span>
                  <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                    {hasDiary && <span className={`w-1 h-1 rounded-full ${isSel ? 'bg-white' : 'bg-[#f28ba8]'}`} />}
                    {todoCount > 0 && <span className={`w-1 h-1 rounded-full ${isSel ? 'bg-white' : 'bg-amber-400'}`} />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="px-5 mt-4 space-y-3">
        <div className="apple-glass rounded-3xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="font-semibold text-sm">{humanDate(selectedDate)}</span>
              <span className="text-[11px] text-[#9c8c86] ml-2">{selectedDate}</span>
            </div>
            <button
              onClick={() => onCreateDiary(selectedDate)}
              className="text-xs text-[#eb6f92] flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f28ba8]/10 active:scale-95 transition"
            >
              <Plus size={13} /> {dayDiaries.length > 0 ? '新增' : '写日记'}
            </button>
          </div>
          {dayDiaries.length === 0 ? (
            <p className="text-xs text-[#9c8c86] py-2">当日暂无日记</p>
          ) : (
            <div className="space-y-1">
              {dayDiaries.map(d => (
                <button
                  key={d.id}
                  onClick={() => onOpenDiary(d)}
                  className="block w-full text-left px-3 py-2.5 rounded-2xl hover:bg-black/5 dark:hover:bg-white/10 text-sm"
                >
                  {d.title || '（无标题）'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="apple-glass rounded-3xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="font-semibold text-sm">当日待办</span>
            <span className="text-[11px] text-[#9c8c86]">
              {dayTodos.filter(t => t.is_completed === 0).length} 项未完成
            </span>
          </div>

          <div className="space-y-1.5 mb-3">
            {dayTodos.length === 0 && <p className="text-xs text-[#9c8c86] py-1">暂无待办</p>}
            {dayTodos.map(t => (
              <div key={t.id} className="flex items-center gap-2.5 px-2.5 py-2 rounded-2xl bg-black/[0.03] dark:bg-white/[0.06]">
                <button
                  onClick={() => onToggleTodo(t)}
                  className={`shrink-0 rounded-full border flex items-center justify-center transition
                    ${t.is_completed ? 'bg-[#f28ba8] border-[#f28ba8]' : 'border-neutral-300 dark:border-neutral-600'}`}
                  style={{ width: 18, height: 18 }}
                >
                  {t.is_completed === 1 && <Check size={11} className="text-white" />}
                </button>
                <span className={`flex-1 text-[13px] ${t.is_completed ? 'line-through text-[#9c8c86]' : ''}`}>{t.content}</span>
                <button onClick={() => onDeleteTodo(t)} className="text-neutral-300 hover:text-red-400 transition">
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') submitTodo(); }}
              placeholder={`在 ${selectedDate} 添加待办…`}
              className="flex-1 px-3 py-2 rounded-2xl bg-black/[0.04] dark:bg-white/[0.07] text-[13px] outline-none focus:ring-2 ring-[#f28ba8]"
            />
            <button
              onClick={submitTodo}
              className="px-3.5 py-2 rounded-2xl bg-[#f28ba8] text-white active:scale-95 transition"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
