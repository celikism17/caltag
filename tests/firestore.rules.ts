import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const DAY = 86400000;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-caltag',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

/** Seeds data bypassing rules (like the Admin SDK would). */
async function seed(path: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), path), data); });
}
const daysAgo = (n: number) => Timestamp.fromMillis(Date.now() - n * DAY);
const record = { collection: 'entries', id: 'e1', data: { food_name: 'Apple' }, deleted: false, updated_at: new Date().toISOString() };

describe('account document', () => {
  it('owner creates it with the server time as trial start', async () => {
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/alice'), { display_name: 'Alice', trial_started_at: serverTimestamp() }));
  });
  it('cannot backdate or postdate the trial start', async () => {
    const db = env.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db, 'users/alice'), { display_name: 'Alice', trial_started_at: Timestamp.fromMillis(Date.now() + 365 * DAY) }));
  });
  it('cannot change the trial start later, but can change the name', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(100) });
    const db = env.authenticatedContext('alice').firestore();
    await assertFails(updateDoc(doc(db, 'users/alice'), { trial_started_at: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db, 'users/alice'), { display_name: 'Ali' }));
  });
  it('nobody else can read it; anonymous users cannot either', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(1) });
    await assertFails(getDoc(doc(env.authenticatedContext('bob').firestore(), 'users/alice')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice')));
  });
});

describe('diary records & the 90-day rule', () => {
  it('writes are allowed during the free period', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(89) });
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/alice/records/entries~e1'), record));
    await assertSucceeds(getDoc(doc(db, 'users/alice/records/entries~e1')));
  });
  it('writes are blocked after 90 days without a subscription', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(91) });
    const db = env.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db, 'users/alice/records/entries~e1'), record));
  });
  it('writes are allowed again with an active paid period', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(200) });
    await seed('subscriptions/alice', { status: 'active', active_until: Timestamp.fromMillis(Date.now() + 20 * DAY) });
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/alice/records/entries~e1'), record));
  });
  it('an expired paid period does not grant access', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(200) });
    await seed('subscriptions/alice', { status: 'canceled', active_until: daysAgo(1) });
    const db = env.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db, 'users/alice/records/entries~e1'), record));
  });
  it('users can always read and delete their own data, even after the trial', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(200) });
    await seed('users/alice/records/entries~e1', record);
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(getDoc(doc(db, 'users/alice/records/entries~e1')));
    await assertSucceeds(deleteDoc(doc(db, 'users/alice/records/entries~e1')));
  });
  it('other users cannot read or write someone else’s records', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(1) });
    await seed('users/bob', { display_name: 'Bob', trial_started_at: daysAgo(1) });
    await seed('users/alice/records/entries~e1', record);
    const bob = env.authenticatedContext('bob').firestore();
    await assertFails(getDoc(doc(bob, 'users/alice/records/entries~e1')));
    await assertFails(setDoc(doc(bob, 'users/alice/records/entries~e2'), record));
    await assertFails(deleteDoc(doc(bob, 'users/alice/records/entries~e1')));
  });
  it('rejects unknown collections and extra fields', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(1) });
    const db = env.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db, 'users/alice/records/x~1'), { ...record, collection: 'hacks' }));
    await assertFails(setDoc(doc(db, 'users/alice/records/entries~e1'), { ...record, admin: true }));
  });
});

describe('subscriptions', () => {
  it('clients can read their own but never write (no self-granted premium)', async () => {
    await seed('subscriptions/alice', { status: 'active', active_until: Timestamp.fromMillis(Date.now() + DAY) });
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(getDoc(doc(db, 'subscriptions/alice')));
    await assertFails(setDoc(doc(db, 'subscriptions/alice'), { status: 'active', active_until: Timestamp.fromMillis(Date.now() + 999 * DAY) }));
    await assertFails(getDoc(doc(env.authenticatedContext('bob').firestore(), 'subscriptions/alice')));
  });
});

describe('community', () => {
  const post = (uid: string) => ({ user_id: uid, author: 'Alice', text: 'Lost 2 kg!', hidden: false, created_at: serverTimestamp() });
  it('signed-in users with access can post as themselves only', async () => {
    await seed('users/alice', { display_name: 'Alice', trial_started_at: daysAgo(1) });
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(db, 'community_posts/p1'), post('alice')));
    await assertFails(setDoc(doc(db, 'community_posts/p2'), post('bob')));
    await assertFails(setDoc(doc(db, 'community_posts/p3'), { ...post('alice'), hidden: true }));
    await assertFails(setDoc(doc(db, 'community_posts/p4'), { ...post('alice'), text: 'x'.repeat(1001) }));
  });
  it('only the author can delete; anonymous users cannot read', async () => {
    await seed('community_posts/p1', { user_id: 'alice', author: 'Alice', text: 'Hi', hidden: false, created_at: daysAgo(0) });
    await assertFails(deleteDoc(doc(env.authenticatedContext('bob').firestore(), 'community_posts/p1')));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'community_posts/p1')));
    await assertSucceeds(deleteDoc(doc(env.authenticatedContext('alice').firestore(), 'community_posts/p1')));
  });
  it('one report per user per post, under their own name', async () => {
    const db = env.authenticatedContext('bob').firestore();
    await assertSucceeds(setDoc(doc(db, 'community_reports/p1_bob'), { post_id: 'p1', reporter_id: 'bob', created_at: serverTimestamp() }));
    await assertFails(setDoc(doc(db, 'community_reports/p1_carol'), { post_id: 'p1', reporter_id: 'carol', created_at: serverTimestamp() }));
    await assertFails(getDoc(doc(db, 'community_reports/p1_bob')));
  });
});
