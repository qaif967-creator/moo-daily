import React, { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper, NodeViewProps } from '@tiptap/react';
import {
  AlignLeft, AlignCenter, AlignRight, Maximize2, Trash2, GripVertical,
} from 'lucide-react';
import { storage } from '../../lib/storage';

type ImageAlign = 'center' | 'left' | 'right';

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

  // 图文混排：左 / 居中 / 右，并排拼图已改由 imageRow 负责
  const wrapperClass =
    align === 'left'
      ? 'float-left mr-3.5 mb-2.5 mt-1 clear-none'
      : align === 'right'
        ? 'float-right ml-3.5 mb-2.5 mt-1 clear-none'
        : 'block mx-auto my-4 clear-both';

  const containerStyle: React.CSSProperties = {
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
          className="absolute -top-2 -left-2 z-20 w-8 h-8 rounded-full apple-glass flex items-center justify-center text-[#9c8c86] cursor-grab active:cursor-grabbing"
        >
          <GripVertical size={15} />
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
              className="w-full h-auto block rounded-[20px] select-none cursor-pointer"
            />
          ) : (
            <div className="w-full h-36 rounded-[20px] bg-[#fff0f3] dark:bg-white/10 flex items-center justify-center text-xs text-[#9c8c86] px-3 text-center">
              {loadFailed ? '图片加载失败，请重试插入' : src ? '图片加载中…' : '图片缺失'}
            </div>
          )}

          {/* 右下角缩放手柄（触屏常驻可见） */}
          <div
            draggable={false}
            onMouseDown={handleResizeStart}
            onPointerDown={handleResizeStart}
            title="按住缩放"
            className="absolute bottom-2 right-2 z-20 w-8 h-8 rounded-full bg-white/95 border-2 border-[#f28ba8] shadow cursor-nwse-resize flex items-center justify-center"
          >
            <div className="w-2.5 h-2.5 rounded-full bg-[#f28ba8]" />
          </div>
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

        {/* 图片正下方的操作条：触屏常驻可见，热区加大 */}
        {(
          <div
            onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
            className={`mt-1.5 mx-auto flex flex-wrap items-center justify-center gap-0.5 px-2 py-1 rounded-2xl apple-glass shadow-lg ${selected ? 'ring-1 ring-[#f28ba8]/40' : ''}`}
          >
            <button
              type="button"
              title="左环绕图文"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'left', width: 170 }); }}
              className={`w-8 h-8 flex items-center justify-center rounded-xl transition ${align === 'left' ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><AlignLeft size={14} /></button>
            <button
              type="button"
              title="居中大图"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'center', width: 340 }); }}
              className={`w-8 h-8 flex items-center justify-center rounded-xl transition ${(!align || align === 'center') ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><AlignCenter size={14} /></button>
            <button
              type="button"
              title="右环绕图文"
              onClick={(e) => { e.stopPropagation(); updateAttributes({ align: 'right', width: 170 }); }}
              className={`w-8 h-8 flex items-center justify-center rounded-xl transition ${align === 'right' ? 'bg-[#f28ba8]/20 text-[#eb6f92]' : 'text-[#9c8c86]'}`}
            ><AlignRight size={14} /></button>
            <div className="w-px h-3.5 bg-[#f4aeba]/40 mx-0.5" />
            <button
              type="button"
              title="全屏看图"
              onClick={(e) => { e.stopPropagation(); setIsFullscreen(true); }}
              className="w-8 h-8 flex items-center justify-center rounded-xl text-[#9c8c86]"
            ><Maximize2 size={14} /></button>
            <button
              type="button"
              title="删除"
              onClick={(e) => { e.stopPropagation(); deleteNode(); }}
              className="w-8 h-8 flex items-center justify-center rounded-xl text-rose-400"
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
