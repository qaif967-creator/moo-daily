import React, { useState } from 'react';
import {
  Italic, Underline as UnderlineIcon, Strikethrough, Highlighter,
  Minus, Clock, Mic, Palette, Type,
} from 'lucide-react';
import { DiaryEditorHandle } from './DiaryEditor';

const TEXT_COLORS = ['#4a3f3b', '#eb6f92', '#f4a261', '#6ab09a', '#7c9ed9', '#a88bd1'];

export type FontPreset = 'system' | 'sans' | 'serif';
export type DrawerTab = 'text' | 'bg' | 'voice';

interface Props {
  open: boolean;
  editorRef: React.RefObject<DiaryEditorHandle>;
  bgPreset: number;
  fontPreset: FontPreset;
  onBgPreset: (n: number) => void;
  onFontPreset: (f: FontPreset) => void;
}

const BG_PRESETS = [
  { label: '暖白', light: '#fcfaf8' },
  { label: '奶油', light: 'linear-gradient(180deg,#fffaf5,#f9eee4)' },
  { label: '鼠尾草', light: 'linear-gradient(180deg,#f4f7f4,#e7efe8)' },
  { label: '樱粉', light: 'linear-gradient(180deg,#fdf2f4,#f8e5ea)' },
];

const FONT_PRESETS: { key: FontPreset; label: string; className: string }[] = [
  { key: 'system', label: '系统字体', className: '' },
  { key: 'sans', label: '思源黑体', className: 'font-preset-sans' },
  { key: 'serif', label: '思源宋体', className: 'font-preset-serif' },
];

export const FormatDrawer: React.FC<Props> = ({ open, editorRef, bgPreset, fontPreset, onBgPreset, onFontPreset }) => {
  const [tab, setTab] = useState<DrawerTab>('text');
  const act = (fn: (h: DiaryEditorHandle) => void) => {
    const h = editorRef.current;
    if (h) fn(h);
  };

  const iconBtn = 'flex-1 h-9 rounded-[11px] bg-[var(--bg-soft)] text-[var(--text-main)] flex items-center justify-center active:scale-90 transition';

  return (
    <div className={`collapse-wrap ${open ? 'open' : ''}`}>
      <div className="pt-2.5 border-t border-[var(--glass-border)]">
        <div className="flex gap-1.5 bg-[var(--bg-soft)] p-[3px] rounded-xl mb-2.5">
          {([['text', '文字', Type], ['bg', '背景', Palette], ['voice', '录音', Mic]] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 py-1.5 rounded-[9px] text-[12px] transition ${tab === key ? 'bg-[var(--bg-card)] font-semibold text-[var(--text-main)] shadow-sm' : 'text-[var(--text-sub)]'}`}
            >
              <span className="inline-flex items-center gap-1"><Icon size={12} /> {label}</span>
            </button>
          ))}
        </div>

        {tab === 'text' && (
          <div>
            <div className="flex gap-1.5">
              <button type="button" className={iconBtn} title="斜体" onClick={() => act(h => h.toggleItalic())}><Italic size={16} /></button>
              <button type="button" className={iconBtn} title="下划线" onClick={() => act(h => h.toggleUnderline())}><UnderlineIcon size={16} /></button>
              <button type="button" className={iconBtn} title="删除线" onClick={() => act(h => h.toggleStrike())}><Strikethrough size={16} /></button>
              <button type="button" className={iconBtn} title="高亮" onClick={() => act(h => h.toggleHighlight())}><Highlighter size={16} /></button>
              <button type="button" className={iconBtn} title="分割线" onClick={() => act(h => h.insertDivider())}><Minus size={17} /></button>
              <button type="button" className={iconBtn} title="插入精确到秒的时间" onClick={() => act(h => h.insertTimestamp())}><Clock size={16} /></button>
            </div>
            <div className="flex items-center gap-1.5 mt-2.5">
              {TEXT_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  title={`文字颜色 ${c}`}
                  onClick={() => act(h => h.setColor(c))}
                  className="w-6 h-6 rounded-full border border-black/10 dark:border-white/20 active:scale-90 transition"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex gap-1.5 mt-2.5">
              {FONT_PRESETS.map(f => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => onFontPreset(f.key)}
                  className={`flex-1 py-1.5 rounded-full text-[11px] border transition ${fontPreset === f.key ? 'border-[var(--accent)] text-[var(--text-main)] font-semibold' : 'border-[var(--glass-border)] text-[var(--text-sub)]'} ${f.className}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'bg' && (
          <div className="grid grid-cols-4 gap-2">
            {BG_PRESETS.map((b, i) => (
              <button
                key={b.label}
                type="button"
                title={b.label}
                onClick={() => onBgPreset(i)}
                className={`h-11 rounded-xl border-[1.5px] transition active:scale-95 ${bgPreset === i ? 'border-[var(--accent)] shadow-[0_0_0_2px_var(--accent-soft)]' : 'border-[var(--glass-border)]'}`}
                style={{ background: b.light }}
              >
                <span className="text-[10px] text-[#8f8882]">{b.label}</span>
              </button>
            ))}
          </div>
        )}

        {tab === 'voice' && (
          <div className="flex flex-col items-center justify-center py-4 gap-2 text-[var(--text-sub)]">
            <Mic size={22} className="opacity-70" />
            <span className="text-[12px]">录音面板（即将上线）</span>
          </div>
        )}
      </div>
    </div>
  );
};
