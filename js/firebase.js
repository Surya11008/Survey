// Firebase Real-time Connection for Survey Zone (preserves existing sni-org-in connection)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  getDocs,
  writeBatch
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

// Stored under survey_attendance_data/survey_zone/... so existing firestore.rules work seamlessly
const FORMS_COL = collection(db, 'survey_attendance_data', 'survey_zone', 'forms');
const RESPONSES_COL = collection(db, 'survey_attendance_data', 'survey_zone', 'responses');

const LOCAL_FORMS_KEY = 'survey_zone_forms_cache_v1';
const LOCAL_RESPS_KEY = 'survey_zone_responses_cache_v1';

export function loadLocalCache() {
  try {
    return {
      forms: JSON.parse(localStorage.getItem(LOCAL_FORMS_KEY) || '[]'),
      responses: JSON.parse(localStorage.getItem(LOCAL_RESPS_KEY) || '[]')
    };
  } catch {
    return { forms: [], responses: [] };
  }
}

function saveLocalForms(forms) {
  try { localStorage.setItem(LOCAL_FORMS_KEY, JSON.stringify(forms)); } catch {}
}

function saveLocalResponses(responses) {
  try { localStorage.setItem(LOCAL_RESPS_KEY, JSON.stringify(responses)); } catch {}
}

export function subscribeForms(onData, onStatus) {
  const q = query(FORMS_COL, orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const forms = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      saveLocalForms(forms);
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
      saveLocalResponses(responses);
      onData(responses);
    },
    (err) => {
      console.error('Responses sync error:', err);
      onStatus?.('error', 'Offline Cache');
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
  // Also clean up associated responses
  try {
    const q = query(RESPONSES_COL, where('formId', '==', formId));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err) {
    console.warn('Could not clean responses for deleted form:', err);
  }
}

export async function submitResponseToCloud(response) {
  const payload = {
    ...response,
    submittedAt: response.submittedAt || new Date().toISOString()
  };
  await setDoc(doc(RESPONSES_COL, payload.id), payload);
  return payload;
}

export async function deleteResponseFromCloud(responseId) {
  await deleteDoc(doc(RESPONSES_COL, responseId));
}
