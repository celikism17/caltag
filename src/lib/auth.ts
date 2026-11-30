import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut as fbSignOut, updateProfile as fbUpdateProfile, type User,
} from 'firebase/auth';
import { flushQueue, getState, pullAndMerge, resetAllLocalData, setState } from './store';
import { auth, isCloudEnabled } from './firebase';
import { ensureAccount, fetchSubscription } from './cloud';
import { getLang, t } from '../i18n';

async function loadAccount(user: User) {
  const [trialStartedAt, subscription] = await Promise.all([
    ensureAccount(user.uid, user.displayName || (user.email ?? '').split('@')[0]),
    fetchSubscription(user.uid),
  ]);
  setState({ cloud: { userId: user.uid, email: user.email ?? '', trialStartedAt, subscription } });
}

let initialized = false;
export function initAuth(onReady: () => void) {
  if (initialized) return;
  initialized = true;
  if (!auth) {
    onReady();
    return;
  }
  let readyCalled = false;
  const ready = () => {
    if (!readyCalled) {
      readyCalled = true;
      onReady();
    }
  };
  onAuthStateChanged(auth, async (user) => {
    try {
      if (user && getState().cloud?.userId !== user.uid) {
        await loadAccount(user);
        await pullAndMerge();
      } else if (!user && getState().cloud) {
        setState({ cloud: null });
      }
    } catch (e) {
      console.warn('[Caltag] Account load failed', (e as Error).message);
    } finally {
      ready();
    }
  });
}

export async function refreshSubscription() {
  const user = auth?.currentUser;
  if (user) await loadAccount(user);
}

function requireAuth() {
  if (!auth) throw new Error(t('au.notConfigured'));
  return auth;
}

/** Firebase error codes → translated messages */
export function authErrorKey(code: string | undefined): Parameters<typeof t>[0] | null {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'au.invalid';
    case 'auth/email-already-in-use':
      return 'au.exists';
    case 'auth/weak-password':
      return 'au.pwShort';
    case 'auth/too-many-requests':
      return 'au.rate';
    default:
      return null;
  }
}

export async function signUp(email: string, password: string, name: string) {
  const a = requireAuth();
  a.languageCode = getLang();
  const cred = await createUserWithEmailAndPassword(a, email, password);
  if (name) await fbUpdateProfile(cred.user, { displayName: name });
  // Verification e-mail is sent but not required to use the app
  void sendEmailVerification(cred.user).catch(() => undefined);
  return { needsConfirmation: false };
}

export async function signIn(email: string, password: string) {
  await signInWithEmailAndPassword(requireAuth(), email, password);
}

export async function sendPasswordReset(email: string) {
  const a = requireAuth();
  a.languageCode = getLang();
  await sendPasswordResetEmail(a, email);
}

export async function signOut() {
  if (!auth) return;
  await flushQueue();
  await fbSignOut(auth);
  // Shared devices must not show the previous user's data
  resetAllLocalData();
  setState({ cloud: null });
}

export { isCloudEnabled };
