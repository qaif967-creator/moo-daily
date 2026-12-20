import React, { useRef, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import {
  Bold, Italic, Underline as UnderlineIcon, Highlighter, CheckSquare, ImagePlus,
  AlignLeft, AlignCenter, AlignRight, Heading2, Heading3, Quote, Minus,
  List, ListOrdered, Undo2, Redo2, Strikethrough, Sparkles,
} from 'lucide-react';
import { ResizableImage } from './ResizableImage';
import { FontSize, FontFamily } from './textStyleExt';
import { storage } from '../../lib/storage';

interface Props {
  diaryId: string;
  initialContent: string;
  onChange: (jsonStr: string) => void;
}

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '30px', '36px'];
const FONT_FAMILIES = [
  { label: '苹方 / 系统', value: '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif' },
  { label: '宋体', value: '"Songti SC", "SimSun", serif' },
  { label: '楷体', value: '"Kaiti SC", "KaiTi", serif' },
  { label: '黑体', value: '"Heiti SC", "SimHei", sans-serif' },
  { label: '等宽', value: '"SF Mono", Menlo, Consolas, monospace' },
];
const COLORS = ['#4a3f3b', '#9c8c86', '#eb6f92', '#f4a261', '#6ab09a', '#7c9ed9', '#a88bd1', '#e88fb4'];

export const DiaryEditor: React.FC<Props> = ({ diaryId, initialContent, onChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  // 卸载时也要能拿到最新内容，用于把未落盘的改动刷出去
  const editorInstanceRef = useRef<any>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      FontSize,
      FontFamily,
      ResizableImage,
    ],
    content: JSON.parse(initialContent || '{"type":"doc","content":[]}'),
    onUpdate: ({ editor }) => {
      // 防抖自动保存，避免每次按键都写库
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        onChangeRef.current(JSON.stringify(editor.getJSON()));
      }, 600);
    },
    editorProps: {
      attributes: {
        class: 'focus:outline-none',
      },
    },
    // 依赖数组留空：切换日记已由外层 key={diary.id} 负责重新挂载
    // initialContent 只在组件挂载时生效一次，后续自动保存不会触发重建
  }, []);

  editorInstanceRef.current = editor;

  // 卸载前把未落盘的改动立刻刷出去（不能只是 clearTimeout，否则最后 600ms 的输入会丢）
  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      const inst = editorInstanceRef.current;
      if (inst) {
        try {
          onChangeRef.current(JSON.stringify(inst.getJSON()));
        } catch {
          // 编辑器已销毁时取 JSON 可能抛错，忽略即可
        }
      }
    };
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !editor) return;
    for (const file of files) {
      try {
        if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|heic|svg)$/i.test(file.name)) {
          continue;
        }
        const ref = await storage.saveImage(diaryId, file);
        editor.chain().focus().insertContent({
          type: 'resizableImage',
          attrs: { src: ref, width: 360, align: 'center', alt: '' },
        }).run();
      } catch (err) {
        console.error('图片保存失败:', err);
        window.alert(`图片保存失败：${err instanceof Error ? err.message : String(err)}`);
      }
    }
    e.target.value = '';
  };

  // 一键自动排版：连续多张图片自动排成精致双列拼图，单张图片自动居中/柔和缩放
  const handleAutoLayout = () => {
    if (!editor) return;
    const { state, view } = editor;
    const nodes: { node: any; pos: number }[] = [];
    state.doc.forEach((child, offset) => {
      nodes.push({ node: child, pos: offset });
    });
    const tr = state.tr;
    let i = 0;
    let changed = false;
    while (i < nodes.length) {
      if (nodes[i].node.type.name === 'resizableImage') {
        let j = i;
        while (j < nodes.length && nodes[j].node.type.name === 'resizableImage') j++;
        const runLen = j - i;
        if (runLen >= 2) {
          for (let k = i; k < j; k++) {
            tr.setNodeMarkup(nodes[k].pos, undefined, {
              ...nodes[k].node.attrs,
              align: 'half',
            });
            changed = true;
          }
        } else {
          tr.setNodeMarkup(nodes[i].pos, undefined, {
            ...nodes[i].node.attrs,
            align: 'center',
            width: 320,
          });
          changed = true;
        }
        i = j;
      } else {
        i++;
      }
    }
    if (changed) view.dispatch(tr);
  };

  if (!editor) return null;

  const btn = (active: boolean) => `toolbar-btn ${active ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : ''}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-1 z-10 flex flex-wrap items-center gap-0.5 p-1.5 rounded-2xl apple-glass">
        {/* 标题 / 引用 / 分割线 */}
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn(editor.isActive('heading', { level: 2 }))} title="大标题"><Heading2 size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} className={btn(editor.isActive('heading', { level: 3 }))} title="小标题"><Heading3 size={16} /></button>

        <div className="w-px h-4 bg-black/10 dark:bg-white/15 mx-0.5" />

        {/* 基础格式 */}
        <button onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive('bold'))} title="粗体 (Ctrl+B)"><Bold size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleItalic().run()} className={btn(editor.isActive('italic'))} title="斜体 (Ctrl+I)"><Italic size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleUnderline().run()} className={btn(editor.isActive('underline'))} title="下划线 (Ctrl+U)"><UnderlineIcon size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleStrike().run()} className={btn(editor.isActive('strike'))} title="删除线"><Strikethrough size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleHighlight({ color: '#fef08a' }).run()} className={btn(editor.isActive('highlight'))} title="高亮"><Highlighter size={16} /></button>

        <div className="w-px h-4 bg-black/10 dark:bg-white/15 mx-0.5" />

        {/* 列表 / 待办 / 引用 / 分割线 */}
        <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive('bulletList'))} title="无序列表"><List size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleOrderedList().run()} className={btn(editor.isActive('orderedList'))} title="有序列表"><ListOrdered size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleTaskList().run()} className={btn(editor.isActive('taskList'))} title="待办复选框"><CheckSquare size={16} /></button>
        <button onClick={() => editor.chain().focus().toggleBlockquote().run()} className={btn(editor.isActive('blockquote'))} title="引用"><Quote size={16} /></button>
        <button onClick={() => editor.chain().focus().setHorizontalRule().run()} className="toolbar-btn" title="分割线"><Minus size={16} /></button>

        <div className="w-px h-4 bg-black/10 dark:bg-white/15 mx-0.5" />

        {/* 对齐 */}
        <button onClick={() => editor.chain().focus().setTextAlign('left').run()} className={btn(editor.isActive({ textAlign: 'left' }))} title="左对齐"><AlignLeft size={16} /></button>
        <button onClick={() => editor.chain().focus().setTextAlign('center').run()} className={btn(editor.isActive({ textAlign: 'center' }))} title="居中"><AlignCenter size={16} /></button>
        <button onClick={() => editor.chain().focus().setTextAlign('right').run()} className={btn(editor.isActive({ textAlign: 'right' }))} title="右对齐"><AlignRight size={16} /></button>

        <div className="w-px h-4 bg-black/10 dark:bg-white/15 mx-0.5" />

        {/* 字号 */}
        <select
          onChange={(ev) => {
            const v = ev.target.value;
            if (v) editor.chain().focus().setFontSize(v).run();
            else editor.chain().focus().unsetFontSize().run();
            ev.target.value = '';
          }}
          defaultValue=""
          title="字号"
          className="text-xs bg-transparent outline-none rounded-lg px-1 py-1 text-neutral-500 dark:text-neutral-300 cursor-pointer"
        >
          <option value="">字号</option>
          {FONT_SIZES.map(s => <option key={s} value={s}>{s.replace('px', '')}</option>)}
        </select>

        {/* 字体 */}
        <select
          onChange={(ev) => {
            const v = ev.target.value;
            if (v) editor.chain().focus().setFontFamily(v).run();
            else editor.chain().focus().unsetFontFamily().run();
            ev.target.value = '';
          }}
          defaultValue=""
          title="字体"
          className="text-xs bg-transparent outline-none rounded-lg px-1 py-1 text-neutral-500 dark:text-neutral-300 cursor-pointer max-w-[74px]"
        >
          <option value="">字体</option>
          {FONT_FAMILIES.map(f => <option key={f.label} value={f.value}>{f.label}</option>)}
        </select>

        {/* 颜色 */}
        <div className="flex items-center gap-0.5">
          {COLORS.slice(0, 6).map(c => (
            <button
              key={c}
              onClick={() => editor.chain().focus().setColor(c).run()}
              title={`文字颜色 ${c}`}
              className="w-4 h-4 rounded-full border border-black/10 dark:border-white/20 active:scale-90 transition-transform"
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <div className="w-px h-4 bg-black/10 dark:bg-white/15 mx-0.5" />

        <button onClick={() => fileInputRef.current?.click()} className="toolbar-btn !text-[#eb6f92]" title="插入图片"><ImagePlus size={16} /></button>
        <button onClick={handleAutoLayout} className="toolbar-btn !text-[#e09f5c] flex items-center gap-1 text-[11px] px-2" title="一键自动排版"><Sparkles size={14} />排版</button>

        <div className="flex-1" />
        <button onClick={() => editor.chain().focus().undo().run()} className="toolbar-btn" title="撤销"><Undo2 size={16} /></button>
        <button onClick={() => editor.chain().focus().redo().run()} className="toolbar-btn" title="重做"><Redo2 size={16} /></button>

        <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />
      </div>

      <EditorContent editor={editor} />
    </div>
  );
};
