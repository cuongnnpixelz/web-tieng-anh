import type { Draft } from "./sync-contract";

const databaseName = "reading-session-drafts";
const store = "drafts";
let database: Promise<IDBDatabase> | undefined;

function open() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        database = undefined;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = undefined;
    throw error;
  });
  return database;
}

export const draftKey = (actor: string, session: string) =>
  actor + "/" + session;
export class DraftOwnershipError extends Error {}

export async function readDraft(key: string): Promise<Draft | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function acquireDraft(
  key: string,
  owner: string,
  epoch: number,
  initial: Draft,
) {
  return transact<Draft>(key, (stored, objectStore) => {
    if (stored && stored.epoch > epoch) throw new DraftOwnershipError();
    const draft = { ...(stored ?? initial), owner, epoch };
    objectStore.put(draft, key);
    return draft;
  });
}

export async function saveDraft(key: string, draft: Draft) {
  return transact(key, (stored, objectStore) => {
    if (stored?.owner !== draft.owner || stored.epoch !== draft.epoch)
      throw new DraftOwnershipError();
    objectStore.put(draft, key);
  });
}

async function transact<T>(
  key: string,
  update: (draft: Draft | undefined, storage: IDBObjectStore) => T,
) {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    const storage = transaction.objectStore(store);
    const read = storage.get(key);
    let value: T;
    let failure: unknown;
    read.onsuccess = () => {
      try {
        value = update(read.result, storage);
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(value);
    transaction.onabort = () =>
      reject(
        failure ?? transaction.error ?? new Error("Bản nháp chưa được lưu."),
      );
  });
}
