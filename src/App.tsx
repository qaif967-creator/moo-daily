import React, { useState, useEffect, useCallback, useRef } from 'react';
import { BookOpen, Clock, Plus } from 'lucide-react';
import { storage, Diary, TodoItem, Anniversary } from './lib/storage';
import { DiaryHomeView } from './components/DiaryHomeView';
import { AnniversaryView } from './components/AnniversaryView';
import { EditorPage } from './components/EditorPage';
import { diaristText, countImages, todayStr } from './lib/ui';

type Tab = 'diary' | 'anniversary';

export default function App() {
  const [tab, setTab] = useState<Tab>('diary');
  const [diaries, setDiaries] = useState<Diary[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [anniversaries, setAnniversaries] = useState<Anniversary[]>([]);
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
    const [d, t, a] = await Promise.all([storage.getDiaries(), storage.getTodos(), storage.getAnniversaries()]);
    setDiaries(d);
    setTodos(t);
    setAnniversaries(a);
    setReady(true);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const readHash = () => {
      const h = window.location.hash.replace('#', '') as Tab;
      if (h === 'diary' || h === 'anniversary') setTab(h);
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
    try { window.history.pushState({ editor: true }, ''); } catch {}
    setShowEditor(true);
  }, [diariesOn]);

  const openDiary = useCallback((d: Diary) => {
    setEditingDiary(d);
    try { window.history.pushState({ editor: true }, ''); } catch {}
    setShowEditor(true);
  }, []);

  const editingDiaryRef = useRef<Diary | null>(null);
  editingDiaryRef.current = editingDiary;

  const handleSaveDiary = useCallback(async (jsonStr: string) => {
    const current = editingDiaryRef.current;
    if (!current) return;
    const updated = await storage.saveDiary({ ...current, content: jsonStr });
    editingDiaryRef.current = updated;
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

  const closeEditor = async () => {
    const d = editingDiaryRef.current;
    setShowEditor(false);
    setEditingDiary(null);
    if (!d) return;
    const emptyText = diaristText(d.content).replace(/\[图片\]/g, '').trim();
    const noImage = countImages(d.content) === 0;
    if (!d.title.trim() && !emptyText && noImage) {
      try {
        await storage.saveDiary({ ...d, deleted: 1 });
        setDiaries(prev => prev.filter(x => x.id !== d.id));
      } catch {
        // ignore cleanup error
      }
    }
  };

  const handleAddTodo = async (date: string, text: string, diaryId?: string | null) => {
    if (!text) return;
    const t = await storage.saveTodo({ content: text, due_date: date, diary_id: diaryId ?? null });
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

  const handleAddAnniversary = async (title: string, date: string) => {
    const a = await storage.saveAnniversary({ title, ann_date: date });
    setAnniversaries(prev => [...prev, a]);
  };

  const handleTogglePin = async (a: Anniversary) => {
    const updated = await storage.saveAnniversary({ ...a, pinned: a.pinned === 1 ? 0 : 1 });
    setAnniversaries(prev => prev.map(x => x.id === updated.id ? updated : x));
  };

  const handleDeleteAnniversary = async (a: Anniversary) => {
    if (!window.confirm(`删除纪念日「${a.title}」？`)) return;
    await storage.saveAnniversary({ ...a, deleted: 1 });
    setAnniversaries(prev => prev.filter(x => x.id !== a.id));
  };

  useEffect(() => {
    const onPop = () => {
      if (showEditor) closeEditor();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  });

  const TAB_META = [
    { key: 'diary' as Tab, Icon: BookOpen, label: '日记' },
    { key: 'anniversary' as Tab, Icon: Clock, label: '纪念航线' },
  ];

  return (
    <div className="min-h-screen max-w-lg mx-auto relative">
      {tab === 'diary' && (
        <DiaryHomeView
          diaries={diaries}
          ready={ready}
          today={today}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          onCreate={openEditorForDate}
          onOpenDiary={openDiary}
        />
      )}
      {tab === 'anniversary' && (
        <AnniversaryView
          anniversaries={anniversaries}
          today={today}
          onAdd={handleAddAnniversary}
          onTogglePin={handleTogglePin}
          onDelete={handleDeleteAnniversary}
        />
      )}

      {/* 小猫耳朵悬浮新建按钮 */}
      {!showEditor && tab === 'diary' && (
        <button
          onClick={() => openEditorForDate(selectedDate)}
          style={{ bottom: 'calc(var(--safe-bottom) + 92px)' }}
          className="fixed right-1/2 translate-x-[calc(min(50vw,256px)-24px)] z-40 w-14 h-14 rounded-full bg-gradient-to-br from-[#f9a8c0] to-[#eb6f92] text-white shadow-xl shadow-[#eb6f92]/30 flex items-center justify-center active:scale-90 transition-transform"
          title="写日记"
        >
          <span className="absolute -top-2 left-2.5 w-3.5 h-3.5 bg-[#f79cb8] rounded-tl-[8px] rounded-tr-[4px] -rotate-12 -z-10" />
          <span className="absolute -top-2 right-2.5 w-3.5 h-3.5 bg-[#f79cb8] rounded-tr-[8px] rounded-tl-[4px] rotate-12 -z-10" />
          <Plus size={26} strokeWidth={2.4} />
        </button>
      )}

      {/* 底部双 Tab 液态玻璃导航（日记 / 纪念航线） */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
        <div className="max-w-lg mx-auto px-4 safe-bottom">
          <div className="pointer-events-auto rounded-[26px] apple-glass">
            <div className="flex items-center justify-around py-2">
              {TAB_META.map(({ key, Icon, label }) => {
                const active = tab === key;
                return (
                  <button
                    key={key}
                    onClick={() => changeTab(key)}
                    className={`relative flex items-center gap-2 px-7 py-2 rounded-2xl transition-all duration-200
                      ${active ? 'text-[#eb6f92] bg-[#f28ba8]/15 scale-105' : 'text-[#a89892] active:scale-95'}`}
                  >
                    {active && (
                      <>
                        <span className="absolute -top-1.5 left-3 w-2.5 h-2.5 bg-[#f28ba8]/40 rounded-tl-md -rotate-12" />
                        <span className="absolute -top-1.5 right-3 w-2.5 h-2.5 bg-[#f28ba8]/40 rounded-tr-md rotate-12" />
                      </>
                    )}
                    <Icon size={20} strokeWidth={active ? 2.4 : 1.9} />
                    <span className="text-[12px] font-semibold">{label}</span>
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
          todos={todos}
          today={today}
          onClose={closeEditor}
          onSave={handleSaveDiary}
          onPatch={handlePatchDiary}
          onAddTodo={handleAddTodo}
          onToggleTodo={handleToggleTodo}
          onDeleteTodo={handleDeleteTodo}
        />
      )}
    </div>
  );
}
