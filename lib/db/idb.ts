'use client';

import type { Expense } from '@/lib/calculations';
import type { RecurringExpense } from '@/lib/recurring-utils';

export const DB_NAME = 'family-budget';
export const DB_VERSION = 1;

export const STORES = {
  expenses: 'expenses',
  categories: 'categories',
  settings: 'settings',
  recurring: 'recurring_expenses',
} as const;

export type StoreName = (typeof STORES)[keyof typeof STORES];

export interface CategoryRecord {
  name: string;
  created_at: string;
}

export interface SettingsRecord {
  key: string;
  value: string;
  updated_at: string;
}

const DEFAULT_CATEGORIES = [
  'Groceries',
  'Dining',
  'Transportation',
  'Entertainment',
  'Shopping',
  'Health',
  'Utilities',
  'Other',
];

const DEFAULT_SETTINGS: Array<{ key: string; value: string }> = [
  { key: 'family_members', value: JSON.stringify(['You', 'Partner']) },
  { key: 'default_ratio', value: JSON.stringify({ You: 50, Partner: 50 }) },
];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('IndexedDB is only available in the browser'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      const now = new Date().toISOString();

      if (!db.objectStoreNames.contains(STORES.expenses)) {
        const store = db.createObjectStore(STORES.expenses, { keyPath: 'id' });
        store.createIndex('created_at', 'created_at');
      }
      if (!db.objectStoreNames.contains(STORES.categories)) {
        const store = db.createObjectStore(STORES.categories, {
          keyPath: 'name',
        });
        for (const name of DEFAULT_CATEGORIES) {
          store.put({ name, created_at: now });
        }
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        const store = db.createObjectStore(STORES.settings, { keyPath: 'key' });
        for (const s of DEFAULT_SETTINGS) {
          store.put({ ...s, updated_at: now });
        }
      }
      if (!db.objectStoreNames.contains(STORES.recurring)) {
        db.createObjectStore(STORES.recurring, { keyPath: 'id' });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    req.onblocked = () =>
      reject(new Error('IndexedDB open blocked by another tab'));
  });

  // If the first open fails, don't cache the rejection — let the next call retry.
  dbPromise.catch(() => {
    dbPromise = null;
  });

  return dbPromise;
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

function reqDone<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

export async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  const tx = db.transaction(store, 'readonly');
  return reqDone(tx.objectStore(store).getAll() as IDBRequest<T[]>);
}

export async function getOne<T>(
  store: StoreName,
  key: IDBValidKey,
): Promise<T | undefined> {
  const db = await openDb();
  const tx = db.transaction(store, 'readonly');
  return reqDone(tx.objectStore(store).get(key) as IDBRequest<T | undefined>);
}

export async function put<T>(store: StoreName, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value as any);
  await txDone(tx);
}

export async function putMany<T>(store: StoreName, values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const v of values) os.put(v as any);
  await txDone(tx);
}

export async function del(
  store: StoreName,
  key: IDBValidKey,
): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await txDone(tx);
}

export async function clearStore(store: StoreName): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).clear();
  await txDone(tx);
}

export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  // Fallback (very old browsers)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Export / import ------------------------------------------------------------

export interface ExportPayload {
  version: 1;
  exported_at: string;
  expenses: Expense[];
  categories: CategoryRecord[];
  settings: SettingsRecord[];
  recurring_expenses: RecurringExpense[];
}

export async function exportAll(): Promise<ExportPayload> {
  const [expenses, categories, settings, recurring] = await Promise.all([
    getAll<Expense>(STORES.expenses),
    getAll<CategoryRecord>(STORES.categories),
    getAll<SettingsRecord>(STORES.settings),
    getAll<RecurringExpense>(STORES.recurring),
  ]);
  return {
    version: 1,
    exported_at: new Date().toISOString(),
    expenses,
    categories,
    settings,
    recurring_expenses: recurring,
  };
}

export async function importAll(payload: ExportPayload): Promise<void> {
  if (!payload || payload.version !== 1) {
    throw new Error('Unsupported or invalid export file');
  }
  const db = await openDb();
  const tx = db.transaction(
    [STORES.expenses, STORES.categories, STORES.settings, STORES.recurring],
    'readwrite',
  );

  tx.objectStore(STORES.expenses).clear();
  tx.objectStore(STORES.categories).clear();
  tx.objectStore(STORES.settings).clear();
  tx.objectStore(STORES.recurring).clear();

  for (const e of payload.expenses ?? []) tx.objectStore(STORES.expenses).put(e);
  for (const c of payload.categories ?? [])
    tx.objectStore(STORES.categories).put(c);
  for (const s of payload.settings ?? [])
    tx.objectStore(STORES.settings).put(s);
  for (const r of payload.recurring_expenses ?? [])
    tx.objectStore(STORES.recurring).put(r);

  await txDone(tx);
}
