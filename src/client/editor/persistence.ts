/**
 * Local projects in IndexedDB (opt-in: nothing is stored until the user saves). Two stores: "meta" for cheap
 * listings and "data" for cues/metadata/settings. Videos are never stored — only the file name, to remind the
 * user which local file to reconnect.
 */
import type { Project, ProjectData, ProjectMeta } from './types';

const DB_NAME = 'subtitle-studio-editor';
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

export function storageSupported(): boolean {
  try { return typeof indexedDB !== 'undefined' && indexedDB !== null; } catch { return false; }
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (!storageSupported()) { reject(new Error('indexedDB unavailable')); return; }
    let request: IDBOpenDBRequest;
    try { request = indexedDB.open(DB_NAME, DB_VERSION); } catch (error) { reject(error); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('data')) db.createObjectStore('data', { keyPath: 'id' });
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); dbPromise = null; };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error('indexedDB open failed'));
    request.onblocked = () => reject(new Error('indexedDB blocked'));
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('transaction aborted'));
  });
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('request failed'));
  });
}

export function newProjectId(): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `p-${random}`;
}

export async function listProjects(): Promise<ProjectMeta[]> {
  const db = await openDb();
  const tx = db.transaction('meta', 'readonly');
  const all = await result(tx.objectStore('meta').getAll() as IDBRequest<ProjectMeta[]>);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadProject(id: string): Promise<Project | null> {
  const db = await openDb();
  const tx = db.transaction(['meta', 'data'], 'readonly');
  const [meta, data] = await Promise.all([
    result(tx.objectStore('meta').get(id) as IDBRequest<ProjectMeta | undefined>),
    result(tx.objectStore('data').get(id) as IDBRequest<ProjectData | undefined>)
  ]);
  if (!meta || !data) return null;
  return { ...meta, cues: data.cues, meta: data.meta, settings: data.settings };
}

export async function saveProject(project: Project): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['meta', 'data'], 'readwrite');
  const { cues, meta, settings, ...info } = project;
  tx.objectStore('meta').put(info satisfies ProjectMeta);
  tx.objectStore('data').put({ id: project.id, cues, meta, settings } satisfies ProjectData);
  await done(tx);
}

export async function renameProject(id: string, name: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction('meta', 'readwrite');
  const store = tx.objectStore('meta');
  const meta = await result(store.get(id) as IDBRequest<ProjectMeta | undefined>);
  if (meta) store.put({ ...meta, name, updatedAt: Date.now() });
  await done(tx);
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['meta', 'data'], 'readwrite');
  tx.objectStore('meta').delete(id);
  tx.objectStore('data').delete(id);
  await done(tx);
}

export async function deleteAllProjects(): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(['meta', 'data'], 'readwrite');
  tx.objectStore('meta').clear();
  tx.objectStore('data').clear();
  await done(tx);
}
