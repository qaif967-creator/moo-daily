import { v4 as uuidv4 } from 'uuid';

export interface Diary {
  id: string;              // UUID v4
  diary_date: string;      // 'YYYY-MM-DD'
  title: string;
  content: string;         // Tiptap JSON string
  diary_book_id: string;
  mood?: string;
  weather?: string;
  tags?: string;           // JSON 数组字符串，如 '["工作","生活"]'
  split_rows?: string;     // JSON 数组字符串：双槽图文混排行（见 parseSplitRows）
  bg_preset?: number;      // 正文背景色卡索引 0-3
  font_preset?: string;    // 正文字体：system | sans | serif
  created_at: number;
  updated_at: number;
  deleted: number;         // 0 | 1
}

/** 双槽混排：每一行左右两格，每格可独立放图片或写文字 */
export type SlotType = 'text' | 'image' | 'empty';
export interface SplitSlot {
  type: SlotType;
  content?: string;        // text: 纯文本；image: storage 引用路径（images/{diaryId}/{uuid}.ext 或 idb://）
}
export interface SplitRow {
  id: string;
  left: SplitSlot;
  right: SplitSlot;
}

export function parseSplitRows(raw?: string | null): SplitRow[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r): r is SplitRow => !!r && typeof r === 'object' && !!r.left && !!r.right)
      .map(r => ({
        id: typeof r.id === 'string' && r.id ? r.id : uuidv4(),
        left: normalizeSlot(r.left),
        right: normalizeSlot(r.right),
      }));
    } catch {
    return [];
    }
}

function normalizeSlot(s: any): SplitSlot {
  if (!s || typeof s !== 'object') return { type: 'empty' };
  if (s.type === 'image' && typeof s.content === 'string' && s.content) {
    return { type: 'image', content: s.content };
  }
  if (s.type === 'text') {
    return { type: 'text', content: typeof s.content === 'string' ? s.content : '' };
  }
  return { type: 'empty' };
}

export function parseTags(tags?: string | null): string[] {
  if (!tags) return [];
  try {
    const arr = JSON.parse(tags);
    if (Array.isArray(arr)) return arr.filter((t): t is string => typeof t === 'string' && !!t.trim());
    return [];
  } catch {
    return tags.split(/[,，]/).map(s => s.trim()).filter(Boolean);
  }
}

export function stringifyTags(tags: string[]): string {
  return JSON.stringify(Array.from(new Set(tags.map(t => t.trim()).filter(Boolean))));
}

export interface TodoItem {
  id: string;              // UUID v4
  diary_id?: string | null;
  content: string;
  is_completed: number;    // 0 | 1
  due_date: string;        // 'YYYY-MM-DD'
  carry_over: number;      // 0 | 1
  created_at: number;
  updated_at: number;
  deleted: number;
}

/** 纪念日（纪念航线） */
export interface Anniversary {
  id: string;
  title: string;
  ann_date: string;        // 'YYYY-MM-DD'
  pinned: number;          // 0 | 1，是否置顶到磁带卡
  sort_order: number;
  created_at: number;
  deleted: number;
}

export interface IStorageAdapter {
  init(): Promise<void>;
  saveDiary(diary: Partial<Diary> & { diary_date: string }): Promise<Diary>;
  getDiaries(): Promise<Diary[]>;
  saveTodo(todo: Partial<TodoItem> & { content: string; due_date: string }): Promise<TodoItem>;
  getTodos(): Promise<TodoItem[]>;
  saveImage(diaryId: string, file: File): Promise<string>;
  resolveImageUrl(ref: string): Promise<string>;
  saveAnniversary(a: Partial<Anniversary> & { title: string; ann_date: string }): Promise<Anniversary>;
  getAnniversaries(): Promise<Anniversary[]>;
}

export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const IDB_SCHEME = 'idb://';
const blobUrlCache = new Map<string, string>();

function inferExt(file: File): string {
  const fromName = file.name.includes('.') ? file.name.split('.').pop()?.toLowerCase() : '';
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/heic': 'heic',
    'image/svg+xml': 'svg',
  };
  return map[file.type] || 'png';
}

function inferMime(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    heic: 'image/heic',
  };
  return map[ext] || 'image/png';
}

class BrowserStorageAdapter implements IStorageAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('MooDailyDB', 2);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('diaries')) db.createObjectStore('diaries', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('todos')) db.createObjectStore('todos', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'path' });
          if (!db.objectStoreNames.contains('anniversaries')) db.createObjectStore('anniversaries', { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbPromise;
  }

  async init() { await this.getDB(); }

  async saveDiary(input: Partial<Diary> & { diary_date: string }): Promise<Diary> {
    const db = await this.getDB();
    const now = Date.now();
    const existing = input.id
      ? await new Promise<Diary | undefined>((res, rej) => {
          const req = db.transaction('diaries').objectStore('diaries').get(input.id!);
          req.onsuccess = () => res(req.result as Diary | undefined);
          req.onerror = () => rej(req.error);
        })
      : undefined;

    const diary: Diary = {
      id: input.id || uuidv4(),
      diary_date: input.diary_date ?? existing?.diary_date ?? '',
      title: input.title ?? existing?.title ?? '',
      content: input.content ?? existing?.content ?? '{"type":"doc","content":[]}',
      diary_book_id: input.diary_book_id ?? existing?.diary_book_id ?? 'default',
      mood: input.mood !== undefined ? input.mood : existing?.mood,
      weather: input.weather !== undefined ? input.weather : existing?.weather,
      tags: input.tags !== undefined ? input.tags : existing?.tags,
      split_rows: input.split_rows !== undefined ? input.split_rows : existing?.split_rows,
      bg_preset: input.bg_preset !== undefined ? input.bg_preset : existing?.bg_preset,
      font_preset: input.font_preset !== undefined ? input.font_preset : existing?.font_preset,
      created_at: existing?.created_at || input.created_at || now,
      updated_at: now,
      deleted: input.deleted ?? existing?.deleted ?? 0,
    };
    return new Promise((res, rej) => {
      const tx = db.transaction('diaries', 'readwrite');
      tx.objectStore('diaries').put(diary);
      tx.oncomplete = () => res(diary);
      tx.onerror = () => rej(tx.error);
    });
  }

  async getDiaries(): Promise<Diary[]> {
    const db = await this.getDB();
    return new Promise((res, rej) => {
      const req = db.transaction('diaries').objectStore('diaries').getAll();
      req.onsuccess = () => res((req.result as Diary[]).filter(d => d.deleted === 0));
      req.onerror = () => rej(req.error);
    });
  }

  async saveTodo(input: Partial<TodoItem> & { content: string; due_date: string }): Promise<TodoItem> {
    const db = await this.getDB();
    const now = Date.now();
    const todo: TodoItem = {
      id: input.id || uuidv4(),
      diary_id: input.diary_id ?? null,
      content: input.content,
      is_completed: input.is_completed ?? 0,
      due_date: input.due_date,
      carry_over: input.carry_over ?? 1,
      created_at: input.created_at || now,
      updated_at: now,
      deleted: input.deleted ?? 0,
    };
    return new Promise((res, rej) => {
      const tx = db.transaction('todos', 'readwrite');
      tx.objectStore('todos').put(todo);
      tx.oncomplete = () => res(todo);
      tx.onerror = () => rej(tx.error);
    });
  }

  async getTodos(): Promise<TodoItem[]> {
    const db = await this.getDB();
    return new Promise((res, rej) => {
      const req = db.transaction('todos').objectStore('todos').getAll();
      req.onsuccess = () => res((req.result as TodoItem[]).filter(t => t.deleted === 0));
      req.onerror = () => rej(req.error);
    });
  }

  async saveImage(diaryId: string, file: File): Promise<string> {
    const db = await this.getDB();
    const ext = inferExt(file);
    const mime = file.type || inferMime(ext);
    const relPath = `images/${diaryId}/${uuidv4()}.${ext}`;
    const buffer = await file.arrayBuffer();
    // 同时存 ArrayBuffer 和 mime，兼容所有移动/桌面浏览器 WebView
    await new Promise<void>((res, rej) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').put({ path: relPath, buffer, type: mime });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    const url = URL.createObjectURL(new Blob([buffer], { type: mime }));
    blobUrlCache.set(relPath, url);
    return IDB_SCHEME + relPath;
  }

  async resolveImageUrl(ref: string): Promise<string> {
    if (!ref) return '';
    if (!ref.startsWith(IDB_SCHEME)) return ref;
    const relPath = ref.slice(IDB_SCHEME.length);
    const cached = blobUrlCache.get(relPath);
    if (cached) return cached;

    const db = await this.getDB();
    const record = await new Promise<any>((res, rej) => {
      const req = db.transaction('images').objectStore('images').get(relPath);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    if (!record) return '';
    let blob: Blob | null = null;
    if (record.buffer) {
      blob = new Blob([record.buffer], { type: record.type || inferMime(relPath) });
    } else if (record.blob instanceof Blob) {
      blob = record.blob;
    }
    if (!blob) return '';
    const url = URL.createObjectURL(blob);
    blobUrlCache.set(relPath, url);
    return url;
  }

  async saveAnniversary(input: Partial<Anniversary> & { title: string; ann_date: string }): Promise<Anniversary> {
    const db = await this.getDB();
    const now = Date.now();
    const existing = input.id
      ? await new Promise<Anniversary | undefined>((res, rej) => {
          const req = db.transaction('anniversaries').objectStore('anniversaries').get(input.id!);
          req.onsuccess = () => res(req.result as Anniversary | undefined);
          req.onerror = () => rej(req.error);
        })
      : undefined;
    const item: Anniversary = {
      id: input.id || uuidv4(),
      title: input.title,
      ann_date: input.ann_date,
      pinned: input.pinned !== undefined ? input.pinned : existing?.pinned ?? 0,
      sort_order: input.sort_order !== undefined ? input.sort_order : existing?.sort_order ?? now,
      created_at: existing?.created_at || input.created_at || now,
      deleted: input.deleted ?? existing?.deleted ?? 0,
    };
    return new Promise((res, rej) => {
      const tx = db.transaction('anniversaries', 'readwrite');
      tx.objectStore('anniversaries').put(item);
      tx.oncomplete = () => res(item);
      tx.onerror = () => rej(tx.error);
    });
  }

  async getAnniversaries(): Promise<Anniversary[]> {
    const db = await this.getDB();
    return new Promise((res, rej) => {
      const req = db.transaction('anniversaries').objectStore('anniversaries').getAll();
      req.onsuccess = () => res((req.result as Anniversary[]).filter(a => a.deleted === 0));
      req.onerror = () => rej(req.error);
    });
  }
}

class TauriStorageAdapter implements IStorageAdapter {
  private db: any = null;

  async init() {
    const Database = (await import('@tauri-apps/plugin-sql')).default;
    this.db = await Database.load('sqlite:app.db');
    await this.db.execute(`
      CREATE TABLE IF NOT EXISTS diaries (
        id TEXT PRIMARY KEY,
        diary_date TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        diary_book_id TEXT NOT NULL,
        mood TEXT,
        weather TEXT,
        tags TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted INTEGER DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_diaries_date ON diaries(diary_date);
      CREATE TABLE IF NOT EXISTS todos (
        id TEXT PRIMARY KEY,
        diary_id TEXT,
        content TEXT NOT NULL,
        is_completed INTEGER DEFAULT 0,
        due_date TEXT NOT NULL,
        carry_over INTEGER DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS anniversaries (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        ann_date TEXT NOT NULL,
        pinned INTEGER DEFAULT 0,
        sort_order INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL,
        deleted INTEGER DEFAULT 0
      );
    `);
    // 老库迁移：逐列 ALTER，已存在则忽略
    for (const col of ['tags TEXT', 'split_rows TEXT', 'bg_preset INTEGER', 'font_preset TEXT']) {
      try {
        await this.db.execute(`ALTER TABLE diaries ADD COLUMN ${col}`);
      } catch {
        /* 列已存在 */
      }
    }
  }

  async saveDiary(input: Partial<Diary> & { diary_date: string }): Promise<Diary> {
    const now = Date.now();
    let existing: Diary | undefined;
    if (input.id) {
      const rows = (await this.db.select('SELECT * FROM diaries WHERE id = $1', [input.id])) as Diary[];
      existing = rows[0];
    }

    const d: Diary = {
      id: input.id || uuidv4(),
      diary_date: input.diary_date ?? existing?.diary_date ?? '',
      title: input.title ?? existing?.title ?? '',
      content: input.content ?? existing?.content ?? '{"type":"doc","content":[]}',
      diary_book_id: input.diary_book_id ?? existing?.diary_book_id ?? 'default',
      mood: input.mood !== undefined ? input.mood : existing?.mood,
      weather: input.weather !== undefined ? input.weather : existing?.weather,
      tags: input.tags !== undefined ? input.tags : existing?.tags,
      split_rows: input.split_rows !== undefined ? input.split_rows : existing?.split_rows,
      bg_preset: input.bg_preset !== undefined ? input.bg_preset : existing?.bg_preset,
      font_preset: input.font_preset !== undefined ? input.font_preset : existing?.font_preset,
      created_at: existing?.created_at || input.created_at || now,
      updated_at: now,
      deleted: input.deleted ?? existing?.deleted ?? 0,
    };
    await this.db.execute(
      `INSERT OR REPLACE INTO diaries (id, diary_date, title, content, diary_book_id, mood, weather, tags, split_rows, bg_preset, font_preset, created_at, updated_at, deleted)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [d.id, d.diary_date, d.title, d.content, d.diary_book_id, d.mood ?? null, d.weather ?? null,
       d.tags ?? null, d.split_rows ?? null, d.bg_preset ?? null, d.font_preset ?? null,
       d.created_at, d.updated_at, d.deleted]
    );
    return d;
  }

  async getDiaries(): Promise<Diary[]> {
    return await this.db.select('SELECT * FROM diaries WHERE deleted = 0 ORDER BY diary_date DESC, created_at DESC');
  }

  async saveTodo(input: Partial<TodoItem> & { content: string; due_date: string }): Promise<TodoItem> {
    const now = Date.now();
    const t: TodoItem = {
      id: input.id || uuidv4(),
      diary_id: input.diary_id ?? null,
      content: input.content,
      is_completed: input.is_completed ?? 0,
      due_date: input.due_date,
      carry_over: input.carry_over ?? 1,
      created_at: input.created_at || now,
      updated_at: now,
      deleted: input.deleted ?? 0,
    };
    await this.db.execute(
      `INSERT OR REPLACE INTO todos (id, diary_id, content, is_completed, due_date, carry_over, created_at, updated_at, deleted)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [t.id, t.diary_id, t.content, t.is_completed, t.due_date, t.carry_over, t.created_at, t.updated_at, t.deleted]
    );
    return t;
  }

  async getTodos(): Promise<TodoItem[]> {
    return await this.db.select('SELECT * FROM todos WHERE deleted = 0 ORDER BY due_date ASC');
  }

  async saveImage(diaryId: string, file: File): Promise<string> {
    const { writeFile, mkdir, BaseDirectory } = await import('@tauri-apps/plugin-fs');
    const ext = inferExt(file);
    const mime = file.type || inferMime(ext);
    const relDir = `images/${diaryId}`;
    const relPath = `${relDir}/${uuidv4()}.${ext}`;

    await mkdir(relDir, { baseDir: BaseDirectory.AppData, recursive: true });
    const bytes = new Uint8Array(await file.arrayBuffer());
    await writeFile(relPath, bytes, { baseDir: BaseDirectory.AppData });

    // 写入缓存，插入后秒显示，同时避免 Android WebView assetProtocol 偶发加载失败
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    blobUrlCache.set(relPath, url);
    return relPath;
  }

  async resolveImageUrl(ref: string): Promise<string> {
    if (!ref) return '';
    if (/^(https?|data|blob|asset):/.test(ref)) return ref;
    const cached = blobUrlCache.get(ref);
    if (cached) return cached;

    try {
      // 优先直接用 plugin-fs 读字节生成 Blob URL（Windows + Android WebView 最稳，不依赖 assetProtocol）
      const { readFile, BaseDirectory } = await import('@tauri-apps/plugin-fs');
      const bytes = await readFile(ref, { baseDir: BaseDirectory.AppData });
      const url = URL.createObjectURL(new Blob([bytes], { type: inferMime(ref) }));
      blobUrlCache.set(ref, url);
      return url;
    } catch {
      // 兜底：走 assetProtocol
      const { appDataDir, join } = await import('@tauri-apps/api/path');
      const { convertFileSrc } = await import('@tauri-apps/api/core');
      return convertFileSrc(await join(await appDataDir(), ref));
    }
  }

  async saveAnniversary(input: Partial<Anniversary> & { title: string; ann_date: string }): Promise<Anniversary> {
    const now = Date.now();
    let existing: Anniversary | undefined;
    if (input.id) {
      const rows = (await this.db.select('SELECT * FROM anniversaries WHERE id = $1', [input.id])) as Anniversary[];
      existing = rows[0];
    }
    const a: Anniversary = {
      id: input.id || uuidv4(),
      title: input.title,
      ann_date: input.ann_date,
      pinned: input.pinned !== undefined ? input.pinned : existing?.pinned ?? 0,
      sort_order: input.sort_order !== undefined ? input.sort_order : existing?.sort_order ?? now,
      created_at: existing?.created_at || input.created_at || now,
      deleted: input.deleted ?? existing?.deleted ?? 0,
    };
    await this.db.execute(
      `INSERT OR REPLACE INTO anniversaries (id, title, ann_date, pinned, sort_order, created_at, deleted)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [a.id, a.title, a.ann_date, a.pinned, a.sort_order, a.created_at, a.deleted]
    );
    return a;
  }

  async getAnniversaries(): Promise<Anniversary[]> {
    return await this.db.select('SELECT * FROM anniversaries WHERE deleted = 0 ORDER BY pinned DESC, sort_order ASC');
  }
}

export const storage: IStorageAdapter = isTauri()
  ? new TauriStorageAdapter()
  : new BrowserStorageAdapter();
