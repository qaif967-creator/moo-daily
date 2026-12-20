import React, { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import {
  AlignLeft, AlignCenter, AlignRight, Maximize2, Trash2, GripVertical, ArrowUp, ArrowDown,
} from 'lucide-react';
import { storage } from '../../lib/storage';

const ResizableImageView: React.FC<NodeViewProps> = ({
  node, updateAttributes, deleteNode, selected, editor, getPos,
}) => {
  const { src, alt, width, align } = node.attrs;
  const imgRef = useRef<HTMLImageElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [resizingWidth, setResizingWidth] = useState<number | null>(null);
  const lastSrcRef = useRef<string>('');

  // 只在 src 真正变化时解析一次，避免重渲染闪烁
  useEffect(() => {
    if (!src) {
      setResolvedSrc('');
      return;
    }
    if (lastSrcRef.current === src && resolvedSrc) return;
    lastSrcRef.current = src;
    setLoadFailed(false);
    let alive = true;
    Promise.resolve(storage.resolveImageUrl(src))
      .then((url) => {
        if (!alive) return;
        if (url) {
          setResolvedSrc(url);
        } else {
          setResolvedSrc('');
          setLoadFailed(true);
        }
      })
      .catch(() => {
        if (!alive) return;
        setResolvedSrc('');
        setLoadFailed(true);
      });
    return () => { alive = false; };
  }, [src]);

  // 选中当前图片节点
  const selectThisNode = () => {
    if (typeof getPos === 'function') {
      const pos = getPos();
      if (typeof pos === 'number') {
        editor.commands.setNodeSelection(pos);
      }
    }
  };

  // 上移/下移图片块（触屏/鼠标兜底，比拖拽更精准）
  const moveNode = (direction: -1 | 1) => {
    if (typeof getPos !== 'function') return;
    const pos = getPos();
    if (typeof pos !== 'number') return;
    const { state, view } = editor;
    const { doc, tr } = state;
    const $pos = doc.resolve(pos);
    const index = $pos.index($pos.depth);
    const parent = $pos.parent;

    if (direction === -1 && index > 0) {
      const prevNode = parent.child(index - 1);
      const prevPos = pos - prevNode.nodeSize;
      tr.delete(pos, pos + node.nodeSize);
      tr.insert(prevPos, node);
      view.dispatch(tr);
      editor.commands.setNodeSelection(prevPos);
    } else if (direction === 1 && index < parent.childCount - 1) {
      const nextNode = parent.child(index + 1);
      const nextEnd = pos + node.nodeSize + nextNode.nodeSize;
      tr.insert(nextEnd, node);
      tr.delete(pos, pos + node.nodeSize);
      view.dispatch(tr);
      editor.commands.setNodeSelection(pos + nextNode.nodeSize);
    }
  };

  // 右下角拖拽缩放：阻止 mousedown 和 pointerdown 冒泡，防止被 ProseMirror 劫持
  const handleResizeStart = (e: React.MouseEvent | React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectThisNode();
    const startX = e.clientX;
    const startWidth = imgRef.current?.offsetWidth || width || 320;
    let latestWidth = startWidth;

    const onMove = (ev: MouseEvent | PointerEvent) => {
      ev.preventDefault();
      latestWidth = Math.round(Math.max(120, Math.min(760, startWidth + (ev.clientX - startX))));
      setResizingWidth(latestWidth);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      setResizingWidth(null);
      updateAttributes({ width: latestWidth });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const displayWidth = resizingWidth ?? width;
  const alignClass =
    align === 'left' ? 'mr-auto' : align === 'right' ? 'ml-auto' : 'mx-auto';

  return (
    <NodeViewWrapper className="my-4 select-none" contentEditable={false}>
      <div
        className={`relative group flex flex-col ${alignClass}`}
        style={{ width: displayWidth ? `${displayWidth}px` : 'auto', maxWidth: '100%' }}
      >
        {/* 左上角拖拽手柄：必须 draggable={true} 才能触发 ProseMirror 拖拽排序 */}
        <div
          data-drag-handle
          draggable={true}
          title="按住拖动调整位置"
          className={`absolute -top-2.5 -left-2.5 z-20 w-7 h-7 rounded-full apple-glass shadow flex items-center justify-center text-neutral-500 dark:text-neutral-300 cursor-grab active:cursor-grabbing transition-opacity
            ${selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
        >
          <GripVertical size={14} />
        </div>

        {/* 悬浮操作条：用 onMouseDown preventDefault 防止点击时编辑器失焦导致工具条消失 */}
        <div
          onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
          className={`absolute -top-11 left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 px-2 py-1 rounded-full apple-glass shadow-lg transition-opacity
            ${selected ? 'opacity-100 pointer-events-auto' : 'opacity-0 group-hover:opacity-100 pointer-events-auto'}`}
        >
          <button
            type="button"
            title="左对齐"
            onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'left' }); }}
            className={`p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 ${align === 'left' ? 'text-blue-500 bg-blue-500/10' : ''}`}
          ><AlignLeft size={14} /></button>
          <button
            type="button"
            title="居中对齐"
            onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'center' }); }}
            className={`p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 ${(!align || align === 'center') ? 'text-blue-500 bg-blue-500/10' : ''}`}
          ><AlignCenter size={14} /></button>
          <button
            type="button"
            title="右对齐"
            onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'right' }); }}
            className={`p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 ${align === 'right' ? 'text-blue-500 bg-blue-500/10' : ''}`}
          ><AlignRight size={14} /></button>
          <div className="w-px h-3.5 bg-black/15 dark:bg-white/15 mx-0.5" />
          <button
            type="button"
            title="上移一段"
            onClick={(e) => { e.stopPropagation(); moveNode(-1); }}
            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
          ><ArrowUp size={14} /></button>
          <button
            type="button"
            title="下移一段"
            onClick={(e) => { e.stopPropagation(); moveNode(1); }}
            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
          ><ArrowDown size={14} /></button>
          <div className="w-px h-3.5 bg-black/15 dark:bg-white/15 mx-0.5" />
          <button
            type="button"
            title="全屏预览"
            onClick={(e) => { e.stopPropagation(); setIsFullscreen(true); }}
            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
          ><Maximize2 size={14} /></button>
          <button
            type="button"
            title="删除图片"
            onClick={(e) => { e.stopPropagation(); deleteNode(); }}
            className="p-1.5 rounded-full text-red-500 hover:bg-red-500/10"
          ><Trash2 size={14} /></button>
        </div>

        <div
          onClick={selectThisNode}
          className={`relative rounded-2xl overflow-hidden ${selected ? 'ring-2 ring-blue-500/80' : ''}`}
        >
          {resolvedSrc && !loadFailed ? (
            <img
              ref={imgRef}
              src={resolvedSrc}
              alt={alt || ''}
              draggable={false}
              onError={() => setLoadFailed(true)}
              onDoubleClick={(e) => { e.stopPropagation(); e.preventDefault(); setIsFullscreen(true); }}
              className="w-full h-auto block cursor-pointer rounded-2xl select-none"
            />
          ) : (
            <div className="w-full h-40 rounded-2xl bg-black/5 dark:bg-white/10 flex items-center justify-center text-xs text-neutral-400 px-3 text-center">
              {loadFailed ? '图片加载失败，请重试插入' : src ? '图片加载中…' : '图片缺失'}
            </div>
          )}

          {/* 右下角缩放手柄 */}
          <div
            draggable={false}
            onMouseDown={handleResizeStart}
            onPointerDown={handleResizeStart}
            title="按住拖拽缩放大小"
            className={`absolute bottom-2 right-2 z-20 w-6 h-6 rounded-full bg-white/95 dark:bg-neutral-800/95 border-2 border-blue-500 shadow-md cursor-nwse-resize flex items-center justify-center transition-opacity
              ${selected || resizingWidth !== null ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
          >
            <div className="w-2 h-2 rounded-full bg-blue-500" />
          </div>
        </div>

        <input
          type="text"
          value={alt || ''}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => updateAttributes({ alt: e.target.value })}
          placeholder="添加图片备注..."
          className="mt-1.5 text-center text-xs text-neutral-400 bg-transparent outline-none focus:text-neutral-600 dark:focus:text-neutral-200"
        />
      </div>

      {isFullscreen && (
        <div
          onClick={() => setIsFullscreen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-6 cursor-zoom-out"
        >
          <img src={resolvedSrc} alt={alt || ''} className="max-w-full max-h-full rounded-2xl shadow-2xl object-contain" />
        </div>
      )}
    </NodeViewWrapper>
  );
};

export const ResizableImage = Node.create({
  name: 'resizableImage',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: '' },
      width: { default: 360 },
      align: { default: 'center' },
    };
  },

  parseHTML() {
    return [{ tag: 'img[src]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', mergeAttributes(HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageView);
  },
});
