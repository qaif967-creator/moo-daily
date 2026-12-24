import { Sun, Cloud, CloudRain, Snowflake, Smile, Meh, Frown } from 'lucide-react';

export const pad2 = (n: number) => String(n).padStart(2, '0');

export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function humanDate(dateStr: string): string {
  const t = todayStr();
  if (dateStr === t) return '今天';
  const d = new Date(dateStr + 'T00:00:00');
  const diff = Math.round((new Date(t + 'T00:00:00').getTime() - d.getTime()) / 86400000);
  if (diff === 1) return '昨天';
  if (diff === 2) return '前天';
  const wd = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${wd}`;
}

/** 从 Tiptap JSON 里抽纯文本做摘要（content 是 JSON 不是 HTML，正则剥离无效） */
export function diaristText(content: string): string {
  try {
    const doc = JSON.parse(content);
    const buf: string[] = [];
    const walk = (node: any) => {
      if (!node) return;
      if (node.type === 'text' && node.text) buf.push(node.text);
      if (node.type === 'resizableImage') buf.push('[图片]');
      if (node.type === 'imageRow' && Array.isArray(node.attrs?.slots)) {
        for (const slot of node.attrs.slots) {
          if (slot?.type === 'image') buf.push('[图片]');
          if (slot?.type === 'text' && slot.content) buf.push(slot.content);
        }
      }
      if (Array.isArray(node.content)) node.content.forEach(walk);
    };
    walk(doc);
    return buf.join(' ').replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

export function countImages(content: string): number {
  try {
    const doc = JSON.parse(content);
    let count = 0;
    const walk = (node: any) => {
      if (!node) return;
      if (node.type === 'resizableImage') count += 1;
      if (node.type === 'imageRow' && Array.isArray(node.attrs?.slots)) {
        count += node.attrs.slots.filter((s: any) => s?.type === 'image' && s.content).length;
      }
      if (Array.isArray(node.content)) node.content.forEach(walk);
    };
    walk(doc);
    return count;
  } catch {
    return 0;
  }
}

export const WEATHERS = [
  { key: 'sunny', label: '晴', Icon: Sun },
  { key: 'cloudy', label: '阴', Icon: Cloud },
  { key: 'rainy', label: '雨', Icon: CloudRain },
  { key: 'snowy', label: '雪', Icon: Snowflake },
];

export const MOODS = [
  { key: 'happy', label: '喵开心', Icon: Smile, color: 'text-rose-400' },
  { key: 'calm', label: '喵乖巧', Icon: Meh, color: 'text-amber-400' },
  { key: 'sad', label: '喵委屈', Icon: Frown, color: 'text-indigo-400' },
];

export const weatherOf = (key?: string) => WEATHERS.find(w => w.key === key);
export const moodOf = (key?: string) => MOODS.find(m => m.key === key);

/** 常用标签快捷建议 */
export const TAG_SUGGESTIONS = ['工作', '生活', '学习', '运动', '旅行', '读书', '电影', '心情'];
