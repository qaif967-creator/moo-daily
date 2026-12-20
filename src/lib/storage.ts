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
  created_at: number;
  updated_at: number;
  deleted: number;         // 0 | 1
}

/** 把 tags 字段安全解析成数组（脏数据一律兜底成空数组） */
export function parseTags(tags?: string | null): string[] {
  if (!tags) return [];
  try {
    const arr = JSON.parse(tags);
    if (Array.isArray(arr)) return arr.filter((t): t is string => typeof t === 'string' && !!t.trim());
    return [];
  } catch {
    // 兼容早期可能写的逗号分隔格式
    return tags.split(',').map(s => s.trim()).filter(Boolean);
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

export interface IStorageAdapter {
  init(): Promise<void>;
  saveDiary(diary: Partial<Diary> & { diary_date: string }): Promise<Diary>;
  getDiaries(): Promise<Diary[]>;
  saveTodo(todo: Partial<TodoItem> & { content: string; due_date: string }): Promise<TodoItem>;
  getTodos(): Promise<TodoItem[]>;
  /** 保存图片，返回可写入正文的“持久化引用”（相对路径或 idb:// 路径） */
  saveImage(diaryId: string, file: File): Promise<string>;
  /** 把持久化引用解析成当前环境可直接用于 <img src> 的 URL */
  resolveImageUrl(ref: string): Promise<string>;
}

export const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** 浏览器端：图片以 Blob 存 IndexedDB，正文只存 idb://images/... 引用 */
const IDB_SCHEME = 'idb://';
const blobUrlCache = new Map<string, string>();

class BrowserStorageAdapter implements IStorageAdapter {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private getDB(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('MooAltDB', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('diaries')) db.createObjectStore('diaries', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('todos')) db.createObjectStore('todos', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('images')) db.createObjectStore('images', { keyPath: 'path' });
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
    // 读取已有记录，保证局部 patch（比如只改 mood）不会把别的字段冲掉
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
    const ext = file.name.split('.').pop() || 'png';
    const relPath = `images/${diaryId}/${uuidv4()}.${ext}`;
    await new Promise<void>((res, rej) => {
      const tx = db.transaction('images', 'readwrite');
      tx.objectStore('images').put({ path: relPath, blob: file });
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    // 返回持久化引用，而不是 blob: URL —— blob URL 刷新即失效
    return IDB_SCHEME + relPath;
  }

  async resolveImageUrl(ref: string): Promise<string> {
    if (!ref) return '';
    if (!ref.startsWith(IDB_SCHEME)) return ref; // 已是 http/data/blob
    const relPath = ref.slice(IDB_SCHEME.length);
    const cached = blobUrlCache.get(relPath);
    if (cached) return cached;

    const db = await this.getDB();
    const blob = await new Promise<Blob | undefined>((res, rej) => {
      const req = db.transaction('images').objectStore('images').get(relPath);
      req.onsuccess = () => res((req.result?.blob as Blob) || undefined);
      req.onerror = () => rej(req.error);
    });
    if (!blob) return '';
    const url = URL.createObjectURL(blob);
    blobUrlCache.set(relPath, url);
    return url;
  }
}

class TauriStorageAdapter implements IStorageAdapter {
  private db: any = null;

  async init() {
    const Database = (await import('@tauri-apps/plugin-sql')).default;
    this.db = await Database.load('sqlite:app.db');
    // SQLite 自动加列，不报错就行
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
    `);
    // 老库补列：SQLite 没有 ADD COLUMN IF NOT EXISTS，只能靠 catch 兜
    try {
      await this.db.execute('ALTER TABLE diaries ADD COLUMN tags TEXT');
    } catch {
      /* 列已存在，忽略 */
    }
  }

  async saveDiary(input: Partial<Diary> & { diary_date: string }): Promise<Diary> {
    const now = Date.now();
    // 已有记录 → 读出合并，避免局部 patch 把其他字段写成空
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
      created_at: existing?.created_at || input.created_at || now,
      updated_at: now,
      deleted: input.deleted ?? existing?.deleted ?? 0,
    };
    await this.db.execute(
      `INSERT OR REPLACE INTO diaries (id, diary_date, title, content, diary_book_id, mood, weather, tags, created_at, updated_at, deleted)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [d.id, d.diary_date, d.title, d.content, d.diary_book_id, d.mood ?? null, d.weather ?? null,
       d.tags ?? null, d.created_at, d.updated_at, d.deleted]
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

    const ext = file.name.split('.').pop() || 'png';
    const relDir = `images/${diaryId}`;
    const relPath = `${relDir}/${uuidv4()}.${ext}`;

    await mkdir(relDir, { baseDir: BaseDirectory.AppData, recursive: true });
    const bytes = new Uint8Array(await file.arrayBuffer());
    await writeFile(relPath, bytes, { baseDir: BaseDirectory.AppData });

    // 正文只存相对路径，不存绝对路径（换机器/换安装目录也不会挂）
    return relPath;
  }

  async resolveImageUrl(ref: string): Promise<string> {
    if (!ref) return '';
    if (/^(https?|data|blob|asset):/.test(ref)) return ref;
    const { appDataDir, join } = await import('@tauri-apps/api/path');
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    return convertFileSrc(await join(await appDataDir(), ref));
  }
}

export const storage: IStorageAdapter = isTauri()
  ? new TauriStorageAdapter()
  : new BrowserStorageAdapter();
