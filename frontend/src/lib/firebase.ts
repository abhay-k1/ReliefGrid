import { getApp, getApps, initializeApp } from "firebase/app";
import { doc, getFirestore, onSnapshot, setDoc } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyB33S7uU0iYlx6U3Oo_NDyknBVK36T_Ypo",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "relief-grid.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "relief-grid",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "relief-grid.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "900850197361",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:900850197361:web:e2124d1197c2fde7faccd0",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-Q1LYQB4CRT",
};

export function getFirebaseApp() {
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

export function getDb() {
  return getFirestore(getFirebaseApp());
}

export async function syncLiveStateToFirebase(payload: unknown): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const db = getDb();
    await setDoc(
      doc(db, "reliefgrid", "live_state"),
      {
        updatedAt: new Date().toISOString(),
        state: JSON.parse(JSON.stringify(payload)),
      },
      { merge: true }
    );
  } catch {
    // Offline or Firestore rules not yet enabled; localStorage remains active
  }
}

export function subscribeLiveStateFromFirebase<T>(
  onRemoteState: (state: T) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  try {
    const db = getDb();
    return onSnapshot(
      doc(db, "reliefgrid", "live_state"),
      (snap) => {
        const data = snap.data() as { state?: T } | undefined;
        if (data?.state) {
          onRemoteState(data.state);
        }
      },
      () => {
        // Ignore transient offline/permission listener errors
      }
    );
  } catch {
    return () => {};
  }
}
