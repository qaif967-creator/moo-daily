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
  Bold, CheckSquare, ImagePlus, Heading2, List, Undo2, Columns2,
} from 'lucide-react';
import { ResizableImage } from './ResizableImage';
import { ImageRow, newImageRowNode } from './ImageRow';
import { FontSize, FontFamily } from './textStyleExt';
import { storage } from '../../lib/storage';

interface Props {
  diaryId: string;
  initialContent: string;
  legacySplitRows?: string;
  onChange: (jsonStr: string) => void;
}

/** 外部（格式抽屉）可调用的编辑器动作 */
export interface DiaryEditorHandle {
  toggleBold: () => void;
  toggleUnderline: () => void;
  insertDivider: () => void;
  insertTimestamp: () => void;
  toggleItalic: () => void;
  toggleStrike: () => void;
  toggleHighlight: () => void;
  setColor: (color: string) => void;
}

/** 把旧版独立双栏数据（split_rows）转成正文里的 imageRow 节点，插在正文末尾 */
function migrateLegacyRows(content: string, legacyRows?: string) {
  const doc = JSON.parse(content || '{"type":"doc","content":[]}');
  if (!legacyRows) return doc;
  let rows: any[] = [];
  try {
    const parsed = JSON.parse(legacyRows);
    if (Array.isArray(parsed)) rows = parsed;
  } catch {
    return doc;
  }
  if (!rows.length) return doc;
  const hasMigrated = Array.isArray(doc.content) && doc.content.some(
    (n: any) => n?.type === 'imageRow' && n?.attrs?.migratedFrom,
  );
  if (hasMigrated) return doc;
  const nodes = rows.filter(r => r && typeof r === 'object').map((r, i) => ({
    type: 'imageRow',
    attrs: {
      // 打标记：迁移后的内容一旦落盘，下次打开就不会重复追加
      migratedFrom: typeof r.id === 'string' && r.id ? r.id : `legacy-${i}`,
      slots: [r.left, r.right].map((s: any) => {
        if (!s || typeof s !== 'object') return { type: 'empty', content: '' };
        if (s.type === 'image' && typeof s.content === 'string') return { type: 'image', content: s.content };
        if (s.type === 'text') return { type: 'text', content: typeof s.content === 'string' ? s.content : '' };
        return { type: 'empty', content: '' };
      }),
    },
  }));
  doc.content = [...(Array.isArray(doc.content) ? doc.content : []), ...nodes];
  return doc;
}

export const DiaryEditor = React.forwardRef<DiaryEditorHandle, Props>(({ diaryId, initialContent, legacySplitRows, onChange }, ref) => {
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
      ImageRow,
    ],
    content: migrateLegacyRows(initialContent, legacySplitRows),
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

  // 让图文行节点能拿到当前日记 id，用于把选中的图片存进正确的目录
  useEffect(() => {
    if (editor) (editor.storage as any).imageRow.diaryId = diaryId;
  }, [editor, diaryId]);

  // 暴露给格式抽屉的动作：编辑器未就绪时静默忽略
  React.useImperativeHandle(ref, () => ({
    toggleBold: () => { editor?.chain().focus().toggleBold().run(); },
    toggleUnderline: () => { editor?.chain().focus().toggleUnderline().run(); },
    insertDivider: () => { editor?.chain().focus().setHorizontalRule().run(); },
    insertTimestamp: () => {
      if (!editor) return;
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
      editor.chain().focus().insertContent(stamp).run();
    },
    toggleItalic: () => { editor?.chain().focus().toggleItalic().run(); },
    toggleStrike: () => { editor?.chain().focus().toggleStrike().run(); },
    toggleHighlight: () => { editor?.chain().focus().toggleHighlight({ color: '#fef08a' }).run(); },
    setColor: (color: string) => { editor?.chain().focus().setColor(color).run(); },
  }), [editor]);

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

  if (!editor) return null;

  const btn = (active: boolean) => `toolbar-btn ${active ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : ''}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-1 z-10 flex items-center gap-1 p-1.5 rounded-2xl apple-glass overflow-x-auto no-scrollbar">
        <button onClick={() => editor.chain().focus().insertContent(newImageRowNode()).run()}
          className={`${btn(false)} !text-[#eb6f92] shrink-0 flex items-center gap-1 px-2`} title="在光标处插入图文行">
          <Columns2 size={17} /> <span className="text-[11px] whitespace-nowrap">图文行</span>
        </button>
        <button onClick={() => fileInputRef.current?.click()} className={`${btn(false)} !text-[#eb6f92] shrink-0`} title="在光标处插入图片"><ImagePlus size={17} /></button>

        <div className="w-px h-5 bg-black/10 dark:bg-white/15 mx-0.5 shrink-0" />

        <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} className={btn(editor.isActive('heading', { level: 2 }))} title="标题"><Heading2 size={17} /></button>
        <button onClick={() => editor.chain().focus().toggleBold().run()} className={btn(editor.isActive('bold'))} title="加粗"><Bold size={17} /></button>
        <button onClick={() => editor.chain().focus().toggleBulletList().run()} className={btn(editor.isActive('bulletList'))} title="列表"><List size={17} /></button>
        <button onClick={() => editor.chain().focus().toggleTaskList().run()} className={btn(editor.isActive('taskList'))} title="待办"><CheckSquare size={17} /></button>

        <div className="w-px h-5 bg-black/10 dark:bg-white/15 mx-0.5 shrink-0" />

        <button onClick={() => editor.chain().focus().undo().run()} className={btn(false)} title="撤销"><Undo2 size={17} /></button>

        <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleImageUpload} />
      </div>

      <EditorContent editor={editor} />
    </div>
  );
});

DiaryEditor.displayName = 'DiaryEditor';
