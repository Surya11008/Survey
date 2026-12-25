// Firebase Real-time Sync + Google OAuth 2.0 + Offline Queue + Google Apps Script Webhook (sni-org-in)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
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

export async function loginWithEmail(email, password) {
  const res = await signInWithEmailAndPassword(auth, email, password);
  return res.user;
}

export async function registerWithEmail(name, email, password, role = 'Respondent') {
  const res = await createUserWithEmailAndPassword(auth, email, password);
  if (name) await updateProfile(res.user, { displayName: name });
  await saveUserToCloud({
    id: res.user.uid,
    name: name || email.split('@')[0],
    email,
    role,
    unitId: 'U1',
    groupId: 'G1',
    createdAt: new Date().toISOString()
  });
  return res.user;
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

// Collections under survey_attendance_data/survey_portal/... (allowed by existing firestore.rules)
const SURVEYS_COL = collection(db, 'survey_attendance_data', 'survey_portal', 'surveys');
const RESPONSES_COL = collection(db, 'survey_attendance_data', 'survey_portal', 'responses');
const SUBMISSIONS_COL = collection(db, 'survey_attendance_data', 'survey_portal', 'submissions_log');
const CARE_COL = collection(db, 'survey_attendance_data', 'survey_portal', 'care_tasks');
const AUDIT_COL = collection(db, 'survey_attendance_data', 'survey_portal', 'audit_log');
const USERS_COL = collection(db, 'survey_attendance_data', 'survey_portal', 'users');

const KEYS = {
  surveys: 'sz_portal_surveys_v3',
  responses: 'sz_portal_responses_v3',
  submissions: 'sz_portal_submissions_v3',
  careTasks: 'sz_portal_care_v3',
  audit: 'sz_portal_audit_v3',
  offlineQueue: 'sz_portal_offline_queue_v3',
  integrations: 'sz_portal_integrations_v3'
};

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

function writeLS(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

export function loadLocalPortalState() {
  return {
    surveys: readLS(KEYS.surveys, []),
    responses: readLS(KEYS.responses, []),
    submissions: readLS(KEYS.submissions, []),
    careTasks: readLS(KEYS.careTasks, []),
    auditLog: readLS(KEYS.audit, []),
    offlineQueue: readLS(KEYS.offlineQueue, []),
    integrations: readLS(KEYS.integrations, {
      webhookUrl: '',
      sheetsId: '',
      autoSyncSheets: false,
      directoryEndpoint: ''
    })
  };
}

export function saveIntegrationsConfig(cfg) {
  writeLS(KEYS.integrations, cfg);
}

export function getOfflineQueue() {
  return readLS(KEYS.offlineQueue, []);
}

export function enqueueOfflineItem(item) {
  const q = getOfflineQueue();
  q.push({ ...item, queuedAt: new Date().toISOString() });
  writeLS(KEYS.offlineQueue, q);
  return q;
}

export async function flushOfflineQueue() {
  const q = getOfflineQueue();
  if (!q.length) return { flushed: 0, remaining: 0 };
  const remaining = [];
  let flushed = 0;
  for (const item of q) {
    try {
      if (item.kind === 'response') await setDoc(doc(RESPONSES_COL, item.payload.id), item.payload);
      if (item.kind === 'submission') await setDoc(doc(SUBMISSIONS_COL, item.payload.id), item.payload);
      flushed++;
    } catch {
      remaining.push(item);
    }
  }
  writeLS(KEYS.offlineQueue, remaining);
  return { flushed, remaining: remaining.length };
}

export function subscribePortalData(callbacks) {
  const unsubs = [];

  unsubs.push(onSnapshot(
    query(SURVEYS_COL, orderBy('updatedAt', 'desc')),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      writeLS(KEYS.surveys, list);
      callbacks.onSurveys?.(list);
      callbacks.onStatus?.('synced', 'Firebase Live');
    },
    () => callbacks.onStatus?.('error', 'Local Mode')
  ));

  unsubs.push(onSnapshot(
    query(RESPONSES_COL, orderBy('submittedAt', 'desc')),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      writeLS(KEYS.responses, list);
      callbacks.onResponses?.(list);
    },
    () => {}
  ));

  unsubs.push(onSnapshot(
    query(SUBMISSIONS_COL, orderBy('submittedAt', 'desc')),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      writeLS(KEYS.submissions, list);
      callbacks.onSubmissions?.(list);
    },
    () => {}
  ));

  unsubs.push(onSnapshot(
    query(CARE_COL, orderBy('createdAt', 'desc')),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      writeLS(KEYS.careTasks, list);
      callbacks.onCareTasks?.(list);
    },
    () => {}
  ));

  unsubs.push(onSnapshot(
    query(AUDIT_COL, orderBy('timestamp', 'desc')),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      writeLS(KEYS.audit, list);
      callbacks.onAudit?.(list);
    },
    () => {}
  ));

  unsubs.push(onSnapshot(
    USERS_COL,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      callbacks.onUsers?.(list);
    },
    () => {}
  ));

  return () => unsubs.forEach((u) => { try { u(); } catch {} });
}

export async function saveUserToCloud(user) {
  await setDoc(doc(USERS_COL, user.id), user, { merge: true });
  return user;
}

export async function updateResponseInCloud(responseId, patch) {
  await updateDoc(doc(RESPONSES_COL, responseId), { ...patch, updatedAt: new Date().toISOString() });
}

export async function deleteResponseFromCloud(responseId) {
  await deleteDoc(doc(RESPONSES_COL, responseId));
}

export async function saveSurveyToCloud(survey) {
  const now = new Date().toISOString();
  const payload = { ...survey, createdAt: survey.createdAt || now, updatedAt: now };
  await setDoc(doc(SURVEYS_COL, payload.id), payload);
  return payload;
}

export async function deleteSurveyFromCloud(surveyId) {
  await deleteDoc(doc(SURVEYS_COL, surveyId));
  for (const col of [RESPONSES_COL, SUBMISSIONS_COL]) {
    try {
      const snap = await getDocs(query(col, where('surveyId', '==', surveyId)));
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch {}
  }
}

export async function submitResponseToCloud(response, submissionLog = null) {
  const payload = { upvotes: 0, ...response, submittedAt: response.submittedAt || new Date().toISOString() };
  try {
    await setDoc(doc(RESPONSES_COL, payload.id), payload);
    if (submissionLog) {
      await setDoc(doc(SUBMISSIONS_COL, submissionLog.id), submissionLog);
    }
    // Fire Google Apps Script webhook if configured
    const cfg = loadLocalPortalState().integrations;
    if (cfg?.webhookUrl && cfg.autoSyncSheets) {
      sendWebhookPayload(cfg.webhookUrl, { event: 'survey_response', response: payload }).catch(() => {});
    }
    return { queued: false, payload };
  } catch (err) {
    enqueueOfflineItem({ kind: 'response', payload });
    if (submissionLog) enqueueOfflineItem({ kind: 'submission', payload: submissionLog });
    return { queued: true, payload };
  }
}

export async function upvoteResponseInCloud(responseId, delta = 1) {
  await updateDoc(doc(RESPONSES_COL, responseId), { upvotes: increment(delta) });
}

export async function saveCareTaskToCloud(task) {
  const payload = { ...task, createdAt: task.createdAt || new Date().toISOString() };
  await setDoc(doc(CARE_COL, payload.id), payload);
  return payload;
}

export async function logAuditEvent(action, actor, target = '') {
  const entry = {
    id: `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    action,
    actor,
    target,
    timestamp: new Date().toISOString()
  };
  try { await setDoc(doc(AUDIT_COL, entry.id), entry); } catch {}
  return entry;
}

export async function sendWebhookPayload(url, data) {
  const res = await fetch(url, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res;
}
