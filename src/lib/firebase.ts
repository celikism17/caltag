import { initializeApp, type FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore, type Firestore } from 'firebase/firestore';

/**
 * Firebase is configured through VITE_FIREBASE_* variables (see .env.example).
 * These web-config values are public identifiers; security is enforced by firestore.rules.
 * Without them the app runs in local-only mode (data stays on the device).
 */
const env = import.meta.env;
const config = {
  apiKey: (env.VITE_FIREBASE_API_KEY as string | undefined)?.trim(),
  authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim(),
  projectId: (env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim(),
  storageBucket: (env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim(),
  messagingSenderId: (env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim(),
  appId: (env.VITE_FIREBASE_APP_ID as string | undefined)?.trim(),
};

export const isCloudEnabled = Boolean(config.apiKey && config.projectId && config.appId);

let app: FirebaseApp | null = null;
export let auth: Auth | null = null;
export let db: Firestore | null = null;

if (isCloudEnabled) {
  app = initializeApp(config);
  // Email/password only: no popup/redirect resolver, so no external Google script is loaded
  // (lighter, and works inside the iOS/Android app shell).
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  // Firestore rejects `undefined` field values; ignore them instead of throwing.
  db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  // Local development / automated tests against the Firebase Emulator Suite
  if (env.VITE_FIREBASE_EMULATOR === '1') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}
