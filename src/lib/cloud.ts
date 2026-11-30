import {
  collection, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch, type Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import type { SubStatus } from './subscription';

/**
 * Firestore layout
 *   users/{uid}                      { display_name, trial_started_at }   (trial start is set by the server clock, immutable)
 *   users/{uid}/records/{key}        { collection, id, data, deleted, updated_at }
 *   subscriptions/{uid}              { status, active_until }            (written only by the backend / RevenueCat)
 *   community_posts/{postId}         { user_id, author, text, hidden, created_at }
 *   community_reports/{postId_uid}   { post_id, reporter_id, created_at }
 */

export interface RecordRow {
  collection: string;
  id: string;
  data: unknown | null;
  deleted: boolean;
  updated_at: string;
}

const BATCH_LIMIT = 450;

/** Firestore document ids may not contain "/"; keys stay readable and unique per collection. */
export function recordKey(collectionName: string, id: string): string {
  return `${collectionName}~${id.replace(/\//g, '%2F')}`;
}

/** Firestore stores plain JSON; strip `undefined` and other non-JSON values. */
function plain<T>(v: T): T {
  return v === undefined ? (null as T) : (JSON.parse(JSON.stringify(v)) as T);
}

function requireDb() {
  if (!db) throw new Error('Cloud is not configured');
  return db;
}

export async function upsertRecords(uid: string, rows: RecordRow[]): Promise<void> {
  const fs = requireDb();
  for (let i = 0; i < rows.length; i += BATCH_LIMIT) {
    const batch = writeBatch(fs);
    for (const r of rows.slice(i, i + BATCH_LIMIT)) {
      batch.set(doc(fs, 'users', uid, 'records', recordKey(r.collection, r.id)), {
        collection: r.collection,
        id: r.id,
        data: plain(r.data),
        deleted: r.deleted,
        updated_at: r.updated_at,
      });
    }
    await batch.commit();
  }
}

export async function fetchAllRecords(uid: string): Promise<RecordRow[]> {
  const fs = requireDb();
  const snap = await getDocs(collection(fs, 'users', uid, 'records'));
  return snap.docs.map((d) => d.data() as RecordRow);
}

export async function deleteAllRecords(uid: string): Promise<void> {
  const fs = requireDb();
  const snap = await getDocs(collection(fs, 'users', uid, 'records'));
  for (let i = 0; i < snap.docs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(fs);
    snap.docs.slice(i, i + BATCH_LIMIT).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/** Reads the account doc; creates it on first sign-in so the trial starts from the server clock. */
export async function ensureAccount(uid: string, displayName: string): Promise<string> {
  const fs = requireDb();
  const ref = doc(fs, 'users', uid);
  let snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { display_name: displayName.slice(0, 60), trial_started_at: serverTimestamp() });
    snap = await getDoc(ref);
  }
  const ts = snap.data()?.trial_started_at as Timestamp | undefined;
  return (ts ? ts.toDate() : new Date()).toISOString();
}

export async function fetchSubscription(uid: string): Promise<{ status: SubStatus; current_period_end: string | null } | null> {
  const fs = requireDb();
  try {
    const snap = await getDoc(doc(fs, 'subscriptions', uid));
    if (!snap.exists()) return null;
    const d = snap.data() as { status?: SubStatus; active_until?: Timestamp | null };
    return { status: d.status ?? 'none', current_period_end: d.active_until ? d.active_until.toDate().toISOString() : null };
  } catch {
    return null;
  }
}
