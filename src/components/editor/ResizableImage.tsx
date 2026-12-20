import React, { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import {
  AlignLeft, AlignCenter, AlignRight, Columns2, Maximize2, Trash2,
  GripVertical, ArrowUp, ArrowDown,
} from 'lucide-react';
import { storage } from '../../lib/storage';

type ImageAlign = 'center' | 'left' | 'right' | 'half';

const ResizableImageView: React.FC<NodeViewProps> = ({
  node, updateAttributes, deleteNode, selected, editor, getPos,
}) => {
  const { src, alt, width, align } = node.attrs as {
    src: string | null;
    alt: string;
    width: number;
    align: ImageAlign;
  };
  const imgRef = useRef<HTMLImageElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resolvedSrc, setResolvedSrc] = useState<string>('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [resizingWidth, setResizingWidth] = useState<number | null>(null);
  const lastSrcRef = useRef<string>('');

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
        if (url) setResolvedSrc(url);
        else { setResolvedSrc(''); setLoadFailed(true); }
      })
      .catch(() => {
        if (!alive) return;
        setResolvedSrc('');
        setLoadFailed(true);
      });
    return () => { alive = false; };
  }, [src]);

  const selectThisNode = () => {
    if (typeof getPos === 'function') {
      const pos = getPos();
      if (typeof pos === 'number') editor.commands.setNodeSelection(pos);
    }
  };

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

  const handleResizeStart = (e: React.MouseEvent | React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    selectThisNode();
    const startX = e.clientX;
    const startWidth = imgRef.current?.offsetWidth || width || 300;
    let latestWidth = startWidth;

    const onMove = (ev: MouseEvent | PointerEvent) => {
      ev.preventDefault();
      latestWidth = Math.round(Math.max(110, Math.min(720, startWidth + (ev.clientX - startX))));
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

  // 图文混排与并排拼图样式
  const wrapperClass =
    align === 'left'
      ? 'float-left mr-3.5 mb-2.5 mt-1 clear-none'
      : align === 'right'
        ? 'float-right ml-3.5 mb-2.5 mt-1 clear-none'
        : align === 'half'
          ? 'inline-block align-top mr-2.5 mb-3 mt-1'
          : 'block mx-auto my-4 clear-both';

  const containerStyle: React.CSSProperties =
    align === 'half'
      ? { width: 'calc(50% - 6px)', maxWidth: '100%' }
      : {
          width: displayWidth ? `${displayWidth}px` : '100%',
          maxWidth: align === 'left' || align === 'right' ? '58%' : '100%',
        };

  return (
    <NodeViewWrapper
      as="div"
      className={`select-none ${wrapperClass}`}
      style={containerStyle}
      contentEditable={false}
    >
      <div className="relative group flex flex-col w-full">
        {/* 左上角拖拽排序手柄 */}
        <div
          data-drag-handle
          draggable={true}
          title="按住拖动到任意位置"
          className={`absolute -top-2 -left-2 z-20 w-7 h-7 rounded-full apple-glass flex items-center justify-center text-[#9c8c86] cursor-grab active:cursor-grabbing transition-opacity
            ${selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
        >
          <GripVertical size={14} />
        </div>

        <div
          onClick={selectThisNode}
          className={`relative rounded-[20px] overflow-hidden shadow-sm border border-[#f4aeba]/25 transition-shadow
            ${selected ? 'ring-2 ring-[#f28ba8] shadow-md' : ''}`}
        >
          {resolvedSrc && !loadFailed ? (
            <img
              ref={imgRef}
              src={resolvedSrc}
              alt={alt || ''}
              draggable={false}
              className={`w-full block rounded-[20px] select-none cursor-pointer ${align === 'half' ? 'aspect-square object-cover' : 'h-auto'}`}
            />
          ) : (
            <div className="w-full h-36 rounded-[20px] bg-[#fff0f3] dark:bg-white/10 flex items-center justify-center text-xs text-[#9c8c86] px-3 text-center">
              {loadFailed ? '图片加载失败，请重试插入' : src ? '图片加载中…' : '图片缺失'}
            </div>
          )}

          {/* 右下角缩放手柄（非半宽并排模式显示） */}
          {align !== 'half' && (
            <div
              draggable={false}
              onMouseDown={handleResizeStart}
              onPointerDown={handleResizeStart}
              title="按住缩放"
              className={`absolute bottom-2 right-2 z-20 w-6 h-6 rounded-full bg-white/95 border-2 border-[#f28ba8] shadow cursor-nwse-resize flex items-center justify-center transition-opacity
                ${selected || resizingWidth !== null ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
            >
              <div className="w-2 h-2 rounded-full bg-[#f28ba8]" />
            </div>
          )}
        </div>

        {/* 图片备注 */}
        <input
          type="text"
          value={alt || ''}
          onMouseDown={(e) => e.stopPropagation()}
          onChange={(e) => updateAttributes({ alt: e.target.value })}
          placeholder="写一句小备注…"
          className="mt-1.5 text-center text-[11px] text-[#9c8c86] bg-transparent outline-none focus:text-[#4a3f3b] dark:focus:text-[#f7ede8]"
        />

        {/* 选中时显示在图片正下方的清爽操作条，绝不挡顶部或被裁切 */}
        {selected && (
          <div
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
            className="mt-1.5 mx-auto flex flex-wrap items-center justify-center gap-0.5 px-2 py-1 rounded-2xl apple-glass shadow-lg animate-[popIn_.16s_ease-out]"
          >
            <button
              type="button"
              title="左环绕图文"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'left', width: 170 }); }}
              className={`p-1.5 rounded-xl transition ${align === 'left' ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><AlignLeft size={14} /></button>
            <button
              type="button"
              title="居中大图"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'center', width: 340 }); }}
              className={`p-1.5 rounded-xl transition ${(!align || align === 'center') ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><AlignCenter size={14} /></button>
            <button
              type="button"
              title="右环绕图文"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'right', width: 170 }); }}
              className={`p-1.5 rounded-xl transition ${align === 'right' ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><AlignRight size={14} /></button>
            <button
              type="button"
              title="半宽并排拼图"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'half' }); }}
              className={`p-1.5 rounded-xl transition ${align === 'half' ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><Columns2 size={14} /></button>
            <div className="w-px h-3.5 bg-[#f4aeba]/40 mx-0.5" />
            <button
              type="button"
              title="上移"
              onClick={(e) => { e.stopPropagation(); moveNode(-1); }}
              className="p-1.5 rounded-xl text-[#9c8c86] hover:bg-[#f28ba8]/15"
            ><ArrowUp size={14} /></button>
            <button
              type="button"
              title="下移"
              onClick={(e) => { e.stopPropagation(); moveNode(1); }}
              className="p-1.5 rounded-xl text-[#9c8c86] hover:bg-[#f28ba8]/15"
            ><ArrowDown size={14} /></button>
            <div className="w-px h-3.5 bg-[#f4aeba]/40 mx-0.5" />
            <button
              type="button"
              title="全屏看图"
              onClick={(e) => { e.stopPropagation(); setIsFullscreen(true); }}
              className="p-1.5 rounded-xl text-[#9c8c86] hover:bg-[#f28ba8]/15"
            ><Maximize2 size={14} /></button>
            <button
              type="button"
              title="删除"
              onClick={(e) => { e.stopPropagation(); deleteNode(); }}
              className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-400/15"
            ><Trash2 size={14} /></button>
          </div>
        )}
      </div>

      {isFullscreen && (
        <div
          onClick={() => setIsFullscreen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-6 cursor-zoom-out"
        >
          <img src={resolvedSrc} alt={alt || ''} className="max-w-full max-h-full rounded-3xl shadow-2xl object-contain" />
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
      width: { default: 320 },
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
