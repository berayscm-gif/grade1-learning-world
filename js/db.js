const DB_NAME = 'grade1-learning-world';
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('attempts', { keyPath: 'attempt_id' });
        req.result.createObjectStore('kv', { keyPath: 'key' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function run(store, mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

export const saveAttempt = (a) => run('attempts', 'readwrite', s => s.put(a));
export const listAttempts = () => run('attempts', 'readonly', s => s.getAll());
export async function kvGet(key) {
  const r = await run('kv', 'readonly', s => s.get(key));
  return r?.value;
}
export const kvSet = (key, value) => run('kv', 'readwrite', s => s.put({ key, value }));

export async function exportAll() {
  const attempts = await listAttempts();
  const kv = await run('kv', 'readonly', s => s.getAll());
  return { app: DB_NAME, version: 1, exported_at: new Date().toISOString(), attempts, kv };
}

export async function importAll(data) {
  const db = await open();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['attempts', 'kv'], 'readwrite');
    for (const a of data.attempts || []) tx.objectStore('attempts').put(a);
    for (const k of data.kv || []) tx.objectStore('kv').put(k);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAll() {
  const db = await open();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['attempts', 'kv'], 'readwrite');
    tx.objectStore('attempts').clear();
    tx.objectStore('kv').clear();
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}