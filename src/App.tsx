import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CalendarDays, ListTodo, Clock, Plus } from 'lucide-react';
import { storage, Diary, TodoItem } from './lib/storage';
import { TimelineView } from './components/TimelineView';
import { CalendarView } from './components/CalendarView';
import { TodoView } from './components/TodoView';
import { EditorPage } from './components/EditorPage';
import { diaristText, countImages, todayStr } from './lib/ui';

/** Hash 路由：#timeline / #calendar / #todo */
type Tab = 'timeline' | 'calendar' | 'todo';

export default function App() {
  const [tab, setTab] = useState<Tab>('timeline');
  const [diaries, setDiaries] = useState<Diary[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [editingDiary, setEditingDiary] = useState<Diary | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [ready, setReady] = useState(false);

  const [selectedDate, setSelectedDate] = useState<string>(todayStr());

  const changeTab = useCallback((next: Tab) => {
    setTab(next);
    try {
      window.location.hash = next;
    } catch {
      // ignore
    }
  }, []);

  const today = todayStr();

  const loadData = useCallback(async () => {
    await storage.init();
    const [d, t] = await Promise.all([storage.getDiaries(), storage.getTodos()]);
    setDiaries(d);
    setTodos(t);
    setReady(true);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const readHash = () => {
      const h = window.location.hash.replace('#', '') as Tab;
      if (h === 'timeline' || h === 'calendar' || h === 'todo') setTab(h);
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    return () => window.removeEventListener('hashchange', readHash);
  }, []);

  const diariesOn = useCallback((date: string) => diaries.filter(d => d.diary_date === date), [diaries]);

  const openEditorForDate = useCallback(async (date: string) => {
    const existing = diariesOn(date)[0];
    if (existing) {
      setEditingDiary(existing);
    } else {
      const created = await storage.saveDiary({ diary_date: date, title: '' });
      setEditingDiary(created);
      setDiaries(prev => [...prev, created]);
    }
    setShowEditor(true);
  }, [diariesOn]);

  const openDiary = useCallback((d: Diary) => {
    setEditingDiary(d);
    setShowEditor(true);
  }, []);

  const editingDiaryRef = useRef<Diary | null>(null);
  editingDiaryRef.current = editingDiary;

  const handleSaveDiary = useCallback(async (jsonStr: string) => {
    const current = editingDiaryRef.current;
    if (!current) return;
    const updated = await storage.saveDiary({ ...current, content: jsonStr });
    editingDiaryRef.current = updated;
    // 正文自动保存只更新列表缓存，不 setEditingDiary，避免打字时触发编辑器所在页面重渲染闪烁
    setDiaries(prev => prev.map(d => d.id === updated.id ? updated : d));
  }, []);

  const handlePatchDiary = useCallback(async (patch: Partial<Diary>) => {
    const current = editingDiaryRef.current;
    if (!current) return;
    const updated = await storage.saveDiary({ ...current, ...patch });
    editingDiaryRef.current = updated;
    setEditingDiary(updated);
    setDiaries(prev => prev.map(d => d.id === updated.id ? updated : d));
  }, []);

  /** 关闭编辑器：空日记直接丢弃，避免时间轴堆一堆「（无标题）」 */
  const closeEditor = async () => {
    const d = editingDiaryRef.current;
    setShowEditor(false);
    setEditingDiary(null);
    if (!d) return;
    const emptyText = diaristText(d.content).replace(/\[图片\]/g, '').trim();
    const noImage = countImages(d.content) === 0;
    if (!d.title.trim() && !emptyText && noImage) {
      await storage.saveDiary({ ...d, deleted: 1 });
      setDiaries(prev => prev.filter(x => x.id !== d.id));
    }
  };

  const handleAddTodo = async (date: string, text: string) => {
    if (!text) return;
    const t = await storage.saveTodo({ content: text, due_date: date });
    setTodos(prev => [...prev, t]);
  };

  const handleToggleTodo = async (todo: TodoItem) => {
    const updated = await storage.saveTodo({ ...todo, is_completed: todo.is_completed ? 0 : 1 });
    setTodos(prev => prev.map(t => t.id === updated.id ? updated : t));
  };

  const handleDeleteTodo = async (todo: TodoItem) => {
    await storage.saveTodo({ ...todo, deleted: 1 });
    setTodos(prev => prev.filter(t => t.id !== todo.id));
  };

  const TAB_META = [
    { key: 'timeline' as Tab, Icon: Clock, label: '时间轴' },
    { key: 'calendar' as Tab, Icon: CalendarDays, label: '日历' },
    { key: 'todo' as Tab, Icon: ListTodo, label: '待办' },
  ];

  return (
    <div className="min-h-screen max-w-lg mx-auto relative">
      {tab === 'timeline' && (
        <TimelineView
          diaries={diaries}
          ready={ready}
          today={today}
          onCreate={openEditorForDate}
          onOpenDiary={openDiary}
        />
      )}
      {tab === 'calendar' && (
        <CalendarView
          diaries={diaries}
          todos={todos}
          today={today}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onCreateDiary={openEditorForDate}
          onOpenDiary={openDiary}
          onToggleTodo={handleToggleTodo}
          onDeleteTodo={handleDeleteTodo}
          onAddTodo={handleAddTodo}
        />
      )}
      {tab === 'todo' && (
        <TodoView
          todos={todos}
          today={today}
          onToggleTodo={handleToggleTodo}
          onDeleteTodo={handleDeleteTodo}
          onAddTodo={handleAddTodo}
        />
      )}

      {/* 悬浮新建 */}
      {!showEditor && (
        <button
          onClick={() => openEditorForDate(tab === 'calendar' ? selectedDate : today)}
          className="fixed bottom-[92px] right-1/2 translate-x-[calc(min(50vw,256px)-28px)] z-40 w-14 h-14 rounded-full bg-blue-500 text-white shadow-xl shadow-blue-500/30 flex items-center justify-center active:scale-90 transition-transform"
          title="写日记"
        >
          <Plus size={26} strokeWidth={2.4} />
        </button>
      )}

      {/* 底部液态玻璃导航 */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
        <div className="max-w-lg mx-auto px-4 pb-4">
          <div className="pointer-events-auto rounded-[26px] apple-glass shadow-[0_8px_32px_rgba(0,0,0,0.12)]">
            <div className="flex items-center justify-around py-2">
              {TAB_META.map(({ key, Icon, label }) => {
                const active = tab === key;
                return (
                  <button
                    key={key}
                    onClick={() => changeTab(key)}
                    className={`flex flex-col items-center gap-0.5 px-5 py-1 rounded-2xl transition-all duration-200
                      ${active ? 'text-blue-500 scale-105' : 'text-neutral-400 active:scale-95'}`}
                  >
                    <Icon size={21} strokeWidth={active ? 2.4 : 1.9} />
                    <span className="text-[10px] font-medium">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      {showEditor && editingDiary && (
        <EditorPage
          diary={editingDiary}
          onClose={closeEditor}
          onSave={handleSaveDiary}
          onPatch={handlePatchDiary}
        />
      )}
    </div>
  );
}
