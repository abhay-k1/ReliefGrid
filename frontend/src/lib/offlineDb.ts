const DB_NAME = "reliefgrid_pwa";
const DB_VERSION = 1;
const STORE_NAME = "pending_reports";

export interface OfflineQueueItem {
  idempotencyKey: string;
  channel: string;
  mediaKind: string;
  zoneCode: string;
  rawText: string;
  createdAt: string;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "idempotencyKey" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putPendingReportIdb(item: OfflineQueueItem): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllPendingReportsIdb(): Promise<OfflineQueueItem[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return [];
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as OfflineQueueItem[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function clearPendingReportsIdb(): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
