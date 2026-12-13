import type { QueueItem } from './types'

/** Coada offline în IndexedDB. Dacă IndexedDB e indisponibil, cade pe memorie (se pierde la reîncărcare). */
const DB_NAME = 'pulsestage-staff'
const STORE = 'queue'

let dbPromise: Promise<IDBDatabase> | null = null
const memory = new Map<string, QueueItem>()

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB indisponibil'))
        return
      }
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('IndexedDB'))
    })
  }
  return dbPromise
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = op(tx.objectStore(STORE))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB'))
  })
}

const byCreated = (a: QueueItem, b: QueueItem) => a.createdAt - b.createdAt

export async function listQueue(): Promise<QueueItem[]> {
  try {
    return (await run<QueueItem[]>('readonly', (s) => s.getAll())).sort(byCreated)
  } catch {
    return [...memory.values()].sort(byCreated)
  }
}

export async function putQueue(item: QueueItem): Promise<void> {
  try {
    await run('readwrite', (s) => s.put(item))
  } catch {
    memory.set(item.id, item)
  }
}

export async function deleteQueue(id: string): Promise<void> {
  try {
    await run('readwrite', (s) => s.delete(id))
  } catch {
    memory.delete(id)
  }
}
