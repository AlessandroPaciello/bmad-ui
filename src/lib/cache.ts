// Cache dei blob per SHA in IndexedDB: un blob git è immutabile, quindi la chiave basta.
const DB = 'bmad-ui'
const STORE = 'blobs'
const memory = new Map<string, string>()

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => resolve(null)
  })
}

let dbPromise: Promise<IDBDatabase | null> | null = null
const db = () => (dbPromise ??= open())

export async function getMany(keys: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const missing: string[] = []
  for (const k of keys) {
    const v = memory.get(k)
    if (v !== undefined) out.set(k, v)
    else missing.push(k)
  }
  const d = await db()
  if (!d || !missing.length) return out
  await new Promise<void>((resolve) => {
    const tx = d.transaction(STORE, 'readonly')
    const st = tx.objectStore(STORE)
    for (const k of missing) {
      const r = st.get(k)
      r.onsuccess = () => {
        if (typeof r.result === 'string') {
          out.set(k, r.result)
          memory.set(k, r.result)
        }
      }
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
  return out
}

export async function putMany(entries: [string, string][]): Promise<void> {
  for (const [k, v] of entries) memory.set(k, v)
  const d = await db()
  if (!d || !entries.length) return
  await new Promise<void>((resolve) => {
    const tx = d.transaction(STORE, 'readwrite')
    const st = tx.objectStore(STORE)
    for (const [k, v] of entries) st.put(v, k)
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}

export async function clearCache(): Promise<void> {
  memory.clear()
  const d = await db()
  if (!d) return
  await new Promise<void>((resolve) => {
    const tx = d.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => resolve()
  })
}
