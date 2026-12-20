import React, { useEffect, useState } from 'react';
import { Tag as TagIcon } from 'lucide-react';
import { parseTags, stringifyTags, Diary } from '../lib/storage';
import { WEATHERS, MOODS } from '../lib/ui';
import { DiaryEditor } from './editor/DiaryEditor';

interface Props {
  diary: Diary;
  onClose: () => void;
  onSave: (jsonStr: string) => void;
  onPatch: (patch: Partial<Diary>) => void;
}

export const EditorPage: React.FC<Props> = ({
  diary, onClose, onSave, onPatch,
}) => {
  const [tagDraft, setTagDraft] = useState(() => parseTags(diary.tags).join(', '));

  useEffect(() => {
    setTagDraft(parseTags(diary.tags).join(', '));
  }, [diary.id]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)] animate-[slideUp_.28s_ease-out]">
      <div className="flex items-center gap-2 px-4 pt-4 pb-2">
        <div className="text-[11px] text-neutral-400 tabular-nums w-20 shrink-0">{diary.diary_date}</div>
        <div className="flex-1" />
        <button
          onClick={onClose}
          className="px-3.5 py-1.5 rounded-full apple-glass text-[12px] font-medium active:scale-95 transition"
        >
          完成
        </button>
      </div>

      <div className="px-5 pb-1">
        <input
          value={diary.title}
          onChange={e => onPatch({ title: e.target.value })}
          placeholder="标题"
          className="w-full text-[24px] font-bold bg-transparent outline-none placeholder:text-neutral-300 dark:placeholder:text-neutral-600"
        />
        <div className="flex items-center gap-3 mt-2.5 mb-1 flex-wrap">
          <div className="flex items-center gap-1">
            {WEATHERS.map(({ key, Icon, label }) => (
              <button
                key={key}
                title={label}
                onClick={() => onPatch({ weather: diary.weather === key ? undefined : key })}
                className={`p-1.5 rounded-xl transition active:scale-90
                  ${diary.weather === key ? 'bg-blue-500/15 text-blue-500' : 'text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10'}`}
              >
                <Icon size={15} />
              </button>
            ))}
          </div>
          <div className="w-px h-4 bg-black/10 dark:bg-white/15" />
          <div className="flex items-center gap-1">
            {MOODS.map(({ key, Icon, label, color }) => (
              <button
                key={key}
                title={label}
                onClick={() => onPatch({ mood: diary.mood === key ? undefined : key })}
                className={`p-1.5 rounded-xl transition active:scale-90
                  ${diary.mood === key ? `bg-blue-500/15 ${color}` : 'text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10'}`}
              >
                <Icon size={15} />
              </button>
            ))}
          </div>
          <div className="w-px h-4 bg-black/10 dark:bg-white/15" />
          <div className="flex items-center gap-1.5 flex-1 min-w-[120px]">
            <TagIcon size={13} className="text-neutral-400 shrink-0" />
            <input
              value={tagDraft}
              onChange={e => {
                const val = e.target.value;
                setTagDraft(val);
                const raw = val.split(/[,，]/).map(s => s.trim()).filter(Boolean);
                onPatch({ tags: stringifyTags(raw) });
              }}
              placeholder="标签（逗号分隔）…"
              className="flex-1 text-[12px] bg-transparent outline-none placeholder:text-neutral-300 dark:placeholder:text-neutral-600"
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-10">
        <DiaryEditor
          key={diary.id}
          diaryId={diary.id}
          initialContent={diary.content}
          onChange={onSave}
        />
      </div>
    </div>
  );
};
