// SPDX-License-Identifier: GPL-3.0-or-later
//
// The performance logs (perf-log.ts) kept in this browser: IndexedDB, a database of their own so the saved flights'
// database (flight-store.ts) is not touched. The newest KEEP_VISITS visits are kept; an hour of flying is about 200 KB.
// Every call is guarded: a private window or blocked storage means no log is kept, never an error in the sim.

import type { PerfVisit } from './perf-log';

const DB = 'owfpv-perf';
const VISITS = 'visits';
export const KEEP_VISITS = 30;

let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
    opening ??= new Promise((resolve) => {
        try {
            const req = indexedDB.open(DB, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(VISITS)) db.createObjectStore(VISITS, { keyPath: 'id' });
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
            req.onblocked = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
    return opening;
}

function done(t: IDBTransaction): Promise<boolean> {
    return new Promise((resolve) => {
        t.oncomplete = () => resolve(true);
        t.onerror = () => resolve(false);
        t.onabort = () => resolve(false);
    });
}

function result<T>(r: IDBRequest<T>): Promise<T | null> {
    return new Promise((resolve) => {
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => resolve(null);
    });
}

/** Save (or replace: the same visit is saved again as it goes on) a visit's log, then drop the oldest beyond KEEP_VISITS. */
export async function putPerfVisit(v: PerfVisit): Promise<boolean> {
    const db = await open();
    if (!db) return false;
    try {
        const t = db.transaction(VISITS, 'readwrite');
        const store = t.objectStore(VISITS);
        store.put(v);
        // the oldest dropped in the same transaction, from the request's own callback (it stays open there)
        const keys = store.getAllKeys();
        keys.onsuccess = () => {
            const all = (keys.result as number[]).sort((a, b) => a - b);
            for (const k of all.slice(0, Math.max(0, all.length - KEEP_VISITS))) store.delete(k);
        };
        return await done(t);
    } catch {
        return false;
    }
}

/** Every kept visit, newest first. */
export async function listPerfVisits(): Promise<PerfVisit[]> {
    const db = await open();
    if (!db) return [];
    try {
        const all = await result(db.transaction(VISITS).objectStore(VISITS).getAll() as IDBRequest<PerfVisit[]>);
        return (all ?? []).sort((a, b) => b.id - a.id);
    } catch {
        return [];
    }
}

export async function clearPerfVisits(): Promise<boolean> {
    const db = await open();
    if (!db) return false;
    try {
        const t = db.transaction(VISITS, 'readwrite');
        t.objectStore(VISITS).clear();
        return await done(t);
    } catch {
        return false;
    }
}
