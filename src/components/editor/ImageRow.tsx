import React, { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import {
  ImagePlus, Type, X, Columns2, Square, Trash2, GripVertical,
  ArrowUp, ArrowDown, Maximize2,
} from 'lucide-react';
import { storage } from '../../lib/storage';

interface Slot {
  type: 'empty' | 'image' | 'text';
  content: string;
}

const DEFAULT_SLOTS: Slot[] = [
  { type: 'empty', content: '' },
  { type: 'empty', content: '' },
];

function normalizeSlot(raw: any): Slot {
  if (!raw || typeof raw !== 'object') return { type: 'empty', content: '' };
  if (raw.type === 'image' && typeof raw.content === 'string' && raw.content) {
    return { type: 'image', content: raw.content };
  }
  if (raw.type === 'text') {
    return { type: 'text', content: typeof raw.content === 'string' ? raw.content : '' };
  }
  return { type: 'empty', content: '' };
}

const SlotView: React.FC<{
  slot: Slot;
  onPickImage: () => void;
  onPickText: () => void;
  onClear: () => void;
  onText: (text: string) => void;
}> = ({ slot, onPickImage, onPickText, onClear, onText }) => {
  const [src, setSrc] = useState('');
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const lastSrcRef = useRef('');

  useEffect(() => {
    if (slot.type === 'text') setDraft(slot.content || '');
  }, [slot.type, slot.content]);

  useEffect(() => {
    if (slot.type !== 'image' || !slot.content) {
      setSrc('');
      return;
    }
    if (lastSrcRef.current === slot.content && src) return;
    lastSrcRef.current = slot.content;
    let alive = true;
    setLoading(true);
    Promise.resolve(storage.resolveImageUrl(slot.content))
      .then((url) => { if (alive) setSrc(url || ''); })
      .catch(() => { if (alive) setSrc(''); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [slot.type, slot.content]);

  if (slot.type === 'image') {
    return (
      <div className="relative h-full min-h-[104px] rounded-[18px] overflow-hidden bg-[var(--bg-soft)] border border-[var(--glass-border)]">
        {src ? (
          <img
            src={src}
            alt=""
            draggable={false}
            onClick={() => setFullscreen(true)}
            className="w-full h-full object-cover min-h-[104px] max-h-[260px] cursor-zoom-in"
          />
        ) : (
          <div className="h-full min-h-[104px] flex items-center justify-center text-[11px] text-[var(--text-sub)]">
            {loading ? '图片加载中…' : '图片加载失败'}
          </div>
        )}
        <button
          type="button"
          title="点这里换一张图片"
          onClick={onPickImage}
          className="absolute bottom-1.5 left-1.5 h-8 px-2.5 rounded-full bg-black/55 text-white text-[10px] active:scale-95 transition"
        >
          换图
        </button>
        <button
          type="button"
          title="清空这一格"
          onClick={onClear}
          className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/55 text-white text-[16px] leading-none flex items-center justify-center active:scale-90 transition"
        >
          ×
        </button>
        {fullscreen && src && (
          <div
            onClick={(e) => { e.stopPropagation(); setFullscreen(false); }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 backdrop-blur-md p-6 cursor-zoom-out"
          >
            <img src={src} alt="" className="max-w-full max-h-full rounded-2xl object-contain" />
          </div>
        )}
      </div>
    );
  }

  if (slot.type === 'text') {
    return (
      <div className="relative h-full min-h-[104px] rounded-[18px] bg-[var(--bg-card)] border border-[var(--glass-border)]">
        <textarea
          value={draft}
          onChange={(e) => { setDraft(e.target.value); onText(e.target.value); }}
          placeholder="写点什么…"
          className="w-full h-full min-h-[104px] max-h-[260px] bg-transparent outline-none resize-none text-[13.5px] leading-[1.65] text-[var(--text-main)] placeholder:text-[var(--text-sub)] p-2.5 pr-9"
        />
        <button
          type="button"
          title="清空这一格"
          onClick={onClear}
          className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-[var(--bg-soft)] text-[var(--text-sub)] text-[16px] leading-none flex items-center justify-center active:scale-90 transition"
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <div className="h-full min-h-[104px] rounded-[18px] border border-dashed border-[var(--glass-border)] bg-[var(--bg-soft)] flex flex-col items-center justify-center gap-2 p-2">
      <button
        type="button"
        onClick={onPickImage}
        className="h-8 px-3 rounded-full bg-[var(--bg-card)] border border-[var(--glass-border)] text-[11px] text-[var(--text-main)] inline-flex items-center gap-1 active:scale-95 transition"
      >
        <ImagePlus size={12} /> 放图片
      </button>
      <button
        type="button"
        onClick={onPickText}
        className="h-8 px-3 rounded-full bg-[var(--bg-card)] border border-[var(--glass-border)] text-[11px] text-[var(--text-main)] inline-flex items-center gap-1 active:scale-95 transition"
      >
        <Type size={12} /> 写文字
      </button>
    </div>
  );
};

const ImageRowView: React.FC<NodeViewProps> = ({
  node, updateAttributes, deleteNode, selected, editor, getPos,
}) => {
  const attrs = node.attrs as { slots: Slot[]; migratedFrom?: string };
  const slots: Slot[] = Array.isArray(attrs.slots) && attrs.slots.length
    ? attrs.slots.map(normalizeSlot)
    : DEFAULT_SLOTS.map(normalizeSlot);
  const fileRef = useRef<HTMLInputElement>(null);
  const pendingSlot = useRef<number | null>(null);
  const diaryId = (editor.storage as any).imageRow?.diaryId || '';

  const setSlot = (index: number, next: Slot) => {
    const copy = slots.map(normalizeSlot);
    copy[index] = next;
    updateAttributes({ slots: copy, migratedFrom: attrs.migratedFrom });
  };

  const pickImage = (index: number) => {
    pendingSlot.current = index;
    fileRef.current?.click();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const index = pendingSlot.current;
    pendingSlot.current = null;
    if (!file || index === null) return;
    try {
      if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|heic|svg)$/i.test(file.name)) return;
      const ref = await storage.saveImage(diaryId, file);
      setSlot(index, { type: 'image', content: ref });
    } catch (err) {
      console.error('图片保存失败:', err);
      window.alert(`图片保存失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const moveNode = (direction: -1 | 1) => {
    if (typeof getPos !== 'function') return;
    const pos = getPos();
    if (typeof pos !== 'number') return;
    const { state, view } = editor;
    const $pos = state.doc.resolve(pos);
    const index = $pos.index($pos.depth);
    const parent = $pos.parent;
    if (direction === -1 && index > 0) {
      const prev = parent.child(index - 1);
      const prevPos = pos - prev.nodeSize;
      const tr = state.tr;
      tr.delete(pos, pos + node.nodeSize);
      tr.insert(prevPos, node);
      view.dispatch(tr);
      editor.commands.setNodeSelection(prevPos);
    } else if (direction === 1 && index < parent.childCount - 1) {
      const nextNode = parent.child(index + 1);
      const end = pos + node.nodeSize + nextNode.nodeSize;
      const tr = state.tr;
      tr.insert(end, node);
      tr.delete(pos, pos + node.nodeSize);
      view.dispatch(tr);
      editor.commands.setNodeSelection(pos + nextNode.nodeSize);
    }
  };

  const toggleColumn = () => {
    const copy = slots.map(normalizeSlot);
    updateAttributes({
      slots: copy.length === 2 ? [copy[0]] : [copy[0] || { type: 'empty', content: '' }, { type: 'empty', content: '' }],
      migratedFrom: attrs.migratedFrom,
    });
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`select-none my-3 rounded-[22px] p-2 border ${selected ? 'border-[var(--accent)]' : 'border-[var(--glass-border)]'}`}
      contentEditable={false}
    >
      <div className="flex items-center justify-between px-1 pb-1.5">
        <div className="flex items-center gap-1">
          <span
            data-drag-handle
            draggable
            title="按住拖动到任意位置"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-sub)] cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={15} />
          </span>
          <span className="text-[10px] text-[var(--text-sub)]">图文行 · 可拖动</span>
        </div>
        <div className="flex items-center gap-0.5">
          <button type="button" title={slots.length === 2 ? '改成单栏' : '改成双栏'} onClick={toggleColumn}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-sub)] active:scale-90 transition">
            {slots.length === 2 ? <Square size={14} /> : <Columns2 size={14} />}
          </button>
          <button type="button" title="上移" onClick={() => moveNode(-1)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-sub)] active:scale-90 transition">
            <ArrowUp size={14} />
          </button>
          <button type="button" title="下移" onClick={() => moveNode(1)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-sub)] active:scale-90 transition">
            <ArrowDown size={14} />
          </button>
          <button type="button" title="删除整行" onClick={() => deleteNode()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-rose-400 active:scale-90 transition">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className={`grid gap-2 ${slots.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {slots.map((slot, i) => (
          <SlotView
            key={i}
            slot={slot}
            onPickImage={() => pickImage(i)}
            onPickText={() => setSlot(i, { type: 'text', content: '' })}
            onClear={() => setSlot(i, { type: 'empty', content: '' })}
            onText={(text) => setSlot(i, { type: 'text', content: text })}
          />
        ))}
      </div>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </NodeViewWrapper>
  );
};

export const ImageRow = Node.create({
  name: 'imageRow',
  group: 'block',
  atom: true,
  draggable: true,

  addStorage() {
    return { diaryId: '' };
  },

  addAttributes() {
    return {
      slots: {
        default: DEFAULT_SLOTS,
      },
      migratedFrom: {
        default: undefined,
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-image-row]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-image-row': '1' })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ImageRowView);
  },
});

export function newImageRowNode() {
  return {
    type: 'imageRow',
    attrs: {
      slots: DEFAULT_SLOTS.map(normalizeSlot),
    },
  };
}
