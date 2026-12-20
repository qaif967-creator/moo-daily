import React, { useState } from 'react';
import { Plus, Check, Trash2 } from 'lucide-react';
import { TodoItem } from '../lib/storage';
import { humanDate, pad2 } from '../lib/ui';

interface Props {
  todos: TodoItem[];
  today: string;
  onToggleTodo: (t: TodoItem) => void;
  onDeleteTodo: (t: TodoItem) => void;
  onAddTodo: (date: string, text: string) => void;
}

/**
 * 注意：本组件必须是模块级定义。
 * 之前定义在 App() 函数体内，App 每次重渲染都会产生新的组件类型，
 * React 会把整棵子树卸载重建 —— 这正是「编辑器每输入几个字就闪一下」的根因。
 */
export const TodoView: React.FC<Props> = ({
  todos, today, onToggleTodo, onDeleteTodo, onAddTodo,
}) => {
  const carryOverTodos = todos
    .filter(t => t.due_date < today && t.is_completed === 0 && t.carry_over === 1)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const todayTodos = todos.filter(t => t.due_date === today);
  const pendingToday = [...carryOverTodos, ...todayTodos.filter(t => t.is_completed === 0)];
  const doneToday = todayTodos.filter(t => t.is_completed === 1);
  const [draft, setDraft] = useState('');

  const futureDates = Array.from(new Set(todos.filter(t => t.due_date > today).map(t => t.due_date)))
    .sort((a, b) => a.localeCompare(b));

  const submitTodo = () => {
    const text = draft.trim();
    if (!text) return;
    onAddTodo(today, text);
    setDraft('');
  };

  const Row = ({ t }: { t: TodoItem }) => (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-2xl apple-glass">
      <button
        onClick={() => onToggleTodo(t)}
        className={`shrink-0 rounded-full border flex items-center justify-center transition
          ${t.is_completed ? 'bg-blue-500 border-blue-500' : 'border-neutral-300 dark:border-neutral-600'}`}
        style={{ width: 20, height: 20 }}
      >
        {t.is_completed === 1 && <Check size={12} className="text-white" />}
      </button>
      <div className="flex-1 min-w-0">
        <div className={`text-[14px] ${t.is_completed ? 'line-through text-neutral-400' : ''}`}>{t.content}</div>
        {t.due_date !== today && <div className={`text-[10px] mt-0.5 ${t.due_date < today ? 'text-amber-500' : 'text-neutral-400'}`}>{t.due_date < today ? `顺延自 ${t.due_date}` : t.due_date}</div>}
      </div>
      <button onClick={() => onDeleteTodo(t)} className="text-neutral-300 hover:text-red-400 transition shrink-0">
        <Trash2 size={14} />
      </button>
    </div>
  );

  return (
    <div className="pb-32">
      <header className="px-5 pt-8 pb-4">
        <h1 className="text-[28px] font-bold tracking-tight">待办</h1>
        <p className="text-xs text-neutral-400 mt-1">
          {pendingToday.length} 项未完成 · {doneToday.length} 项已完成
        </p>
      </header>

      <div className="px-5 space-y-6">
        <section>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 tracking-wide">今天</span>
            <span className="text-[10px] text-neutral-400">{today}</span>
          </div>
          <div className="space-y-1.5">
            {pendingToday.length === 0 && doneToday.length === 0 && <p className="text-xs text-neutral-400 py-1">今天还没有待办</p>}
            {[...pendingToday, ...doneToday].map(t => <Row key={t.id} t={t} />)}
          </div>

          <div className="flex gap-2 mt-3">
            <input
              value={draft}
              onChange={e => setDraft(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') submitTodo(); }}
              placeholder="添加今天的待办…"
              className="flex-1 px-4 py-2.5 rounded-2xl apple-glass text-[13px] outline-none focus:ring-2 ring-blue-400"
            />
            <button
              onClick={submitTodo}
              className="px-4 py-2.5 rounded-2xl bg-blue-500 text-white text-[13px] font-medium active:scale-95 transition"
            >
              添加
            </button>
          </div>
        </section>

        {futureDates.length > 0 && (
          <section>
            <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 tracking-wide mb-2">未来日程</div>
            <div className="space-y-4">
              {futureDates.map(date => (
                <div key={date}>
                  <div className="text-[11px] text-neutral-400 mb-1.5">{humanDate(date)} · {date}</div>
                  <div className="space-y-1.5">{todos.filter(t => t.due_date === date).map(t => <Row key={t.id} t={t} />)}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
