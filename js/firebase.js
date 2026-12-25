// Firebase Real-time Connection + Google Authentication for Survey Zone (sni-org-in)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  getDocs,
  writeBatch,
  increment
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyB0ZL4r72-G6XCapKvjA-cbOWJbjC9dNuI",
  authDomain: "sni-org-in.firebaseapp.com",
  projectId: "sni-org-in",
  storageBucket: "sni-org-in.firebasestorage.app",
  messagingSenderId: "717850324141",
  appId: "1:717850324141:web:17280789950030ea386a24",
  measurementId: "G-L3XR047S9Q"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogle() {
  await signOut(auth);
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, (user) => {
    callback(user ? {
      uid: user.uid,
      email: user.email || '',
      displayName: user.displayName || '',
      photoURL: user.photoURL || ''
    } : null);
  });
}

// All stored under survey_attendance_data/survey_zone/... so existing firestore.rules allow read/write seamlessly
const FORMS_COL = collection(db, 'survey_attendance_data', 'survey_zone', 'forms');
const RESPONSES_COL = collection(db, 'survey_attendance_data', 'survey_zone', 'responses');
const RECEIPTS_COL = collection(db, 'survey_attendance_data', 'survey_zone', 'receipts');

const LOCAL_FORMS_KEY = 'survey_zone_forms_cache_v2';
const LOCAL_RESPS_KEY = 'survey_zone_responses_cache_v2';
const LOCAL_RECEIPTS_KEY = 'survey_zone_receipts_cache_v2';

export function loadLocalCache() {
  try {
    return {
      forms: JSON.parse(localStorage.getItem(LOCAL_FORMS_KEY) || '[]'),
      responses: JSON.parse(localStorage.getItem(LOCAL_RESPS_KEY) || '[]'),
      receipts: JSON.parse(localStorage.getItem(LOCAL_RECEIPTS_KEY) || '[]')
    };
  } catch {
    return { forms: [], responses: [], receipts: [] };
  }
}

function saveCache(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
}

export function subscribeForms(onData, onStatus) {
  const q = query(FORMS_COL, orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const forms = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      saveCache(LOCAL_FORMS_KEY, forms);
      onData(forms);
      onStatus?.('synced', 'Firebase Live');
    },
    (err) => {
      console.error('Forms sync error:', err);
      onStatus?.('error', 'Offline Cache');
    }
  );
}

export function subscribeResponses(onData, onStatus) {
  const q = query(RESPONSES_COL, orderBy('submittedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const responses = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      saveCache(LOCAL_RESPS_KEY, responses);
      onData(responses);
    },
    (err) => {
      console.error('Responses sync error:', err);
      onStatus?.('error', 'Offline Cache');
    }
  );
}

export function subscribeReceipts(onData) {
  const q = query(RECEIPTS_COL, orderBy('submittedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const receipts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      saveCache(LOCAL_RECEIPTS_KEY, receipts);
      onData(receipts);
    },
    (err) => {
      console.error('Receipts sync error:', err);
    }
  );
}

export async function saveFormToCloud(form) {
  const now = new Date().toISOString();
  const payload = {
    ...form,
    createdAt: form.createdAt || now,
    updatedAt: now
  };
  await setDoc(doc(FORMS_COL, payload.id), payload);
  return payload;
}

export async function deleteFormFromCloud(formId) {
  await deleteDoc(doc(FORMS_COL, formId));
  for (const col of [RESPONSES_COL, RECEIPTS_COL]) {
    try {
      const q = query(col, where('formId', '==', formId));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      console.warn('Cleanup warning:', err);
    }
  }
}

export async function submitResponseToCloud(response) {
  const payload = {
    upvotes: 0,
    ...response,
    submittedAt: response.submittedAt || new Date().toISOString()
  };
  await setDoc(doc(RESPONSES_COL, payload.id), payload);
  return payload;
}

export async function recordCompletionReceipt(receipt) {
  const payload = {
    ...receipt,
    submittedAt: receipt.submittedAt || new Date().toISOString()
  };
  await setDoc(doc(RECEIPTS_COL, payload.id), payload);
  return payload;
}

export async function upvoteResponseInCloud(responseId, delta = 1) {
  await updateDoc(doc(RESPONSES_COL, responseId), {
    upvotes: increment(delta)
  });
}

export async function deleteResponseFromCloud(responseId) {
  await deleteDoc(doc(RESPONSES_COL, responseId));
}
