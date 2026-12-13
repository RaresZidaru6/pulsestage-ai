/**
 * IndexedDB minimal (fără dependențe). Două magazine: `snapshot` (ultima stare publică) și
 * `queue` (cereri în așteptare). Nimic din cache-ul SW nu trece pe aici.
 */
const DB_NAME = 'pulsestage-offline'
const DB_VERSION = 1

export const STORE_SNAPSHOT = 'snapshot'
export const STORE_QUEUE = 'queue'

type StoreName = typeof STORE_SNAPSHOT | typeof STORE_QUEUE

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('indexeddb indisponibil'))
        return
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_SNAPSHOT)) db.createObjectStore(STORE_SNAPSHOT, { keyPath: 'key' })
        if (!db.objectStoreNames.contains(STORE_QUEUE)) db.createObjectStore(STORE_QUEUE, { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('indexeddb eșuat'))
    }).catch((err: unknown) => {
      dbPromise = null
      throw err
    })
  }
  return dbPromise
}

function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode)
        const req = fn(tx.objectStore(store))
        tx.oncomplete = () => resolve(req.result)
        tx.onerror = () => reject(tx.error ?? new Error('tranzacție eșuată'))
        tx.onabort = () => reject(tx.error ?? new Error('tranzacție anulată'))
      }),
  )
}

export const idbGet = <T>(store: StoreName, key: string): Promise<T | undefined> =>
  run<T | undefined>(store, 'readonly', (s) => s.get(key) as IDBRequest<T | undefined>)

export const idbPut = <T extends object>(store: StoreName, value: T): Promise<unknown> =>
  run(store, 'readwrite', (s) => s.put(value))

export const idbDelete = (store: StoreName, key: string): Promise<unknown> =>
  run(store, 'readwrite', (s) => s.delete(key))

export const idbGetAll = <T>(store: StoreName): Promise<T[]> =>
  run<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>)
