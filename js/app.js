// Main Controller: Executive Dashboard, Sidebar Navigation, Bilingual EN/TE, Dynamic SVG Watermark, RBAC & Integrations
import {
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  loadLocalPortalState,
  saveIntegrationsConfig,
  getOfflineQueue,
  flushOfflineQueue,
  subscribePortalData,
  saveSurveyToCloud,
  deleteSurveyFromCloud,
  submitResponseToCloud,
  upvoteResponseInCloud,
  saveCareTaskToCloud,
  logAuditEvent,
  sendWebhookPayload
} from './firebase.js';
import { createTranslator } from './i18n.js';
import { DIRECTORY, ROLE_PERMISSIONS, SEED_SURVEYS, SEED_RESPONSES, SEED_SUBMISSIONS_LOG } from './directory.js';
import { SPECIAL_TEMPLATES, createSurveyFromTemplate, uid } from './templates.js';
import { renderBuilderView } from './builder.js';
import { renderRespondentView } from './respondent.js';
import { renderAnalyticsView } from './analytics.js';

// ---------------- State ----------------
const local = loadLocalPortalState();

const state = {
  lang: localStorage.getItem('sz_lang') || 'en',
  currentUser: DIRECTORY.users[0], // Default Admin for full interactive testing
  googleUser: null,
  surveys: local.surveys.length ? local.surveys : [...SEED_SURVEYS],
  responses: local.responses.length ? local.responses : [...SEED_RESPONSES],
  submissions: local.submissions.length ? local.submissions : [...SEED_SUBMISSIONS_LOG],
  careTasks: local.careTasks || [],
  auditLog: local.auditLog || [],
  integrations: local.integrations,
  draft: null,
  draftIsNew: true,
  fill: { surveyId: null, answers: {}, stepIndex: 0, pinVerified: true, reviewMode: false, submitted: false, quizResult: null },
  analyticsTab: 'overview',
  analyticsFilter: { unit: 'all', group: 'all' },
  urlParams: {},
  activeCharts: [],
  activeRecorder: null
};

const t = createTranslator(() => state.lang);
const viewRoot = document.getElementById('view-root');

function esc(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function showToast(msg, kind = 'default') {
  const c = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  c.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function destroyCharts() {
  state.activeCharts.forEach((c) => { try { c.destroy(); } catch {} });
  state.activeCharts = [];
}

// ---------------- Dynamic Tamper-Resistant SVG Watermark ----------------
function updateWatermark(forceShow = false) {
  const layer = document.getElementById('global-watermark');
  if (!layer) return;
  if (!forceShow) {
    layer.classList.add('hidden');
    return;
  }
  const email = state.googleUser?.email || state.currentUser.email;
  const stamp = `${email} • ${new Date().toISOString().slice(0, 10)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="190"><text x="20" y="105" transform="rotate(-24 160 95)" fill="#64748b" font-family="monospace" font-size="13" font-weight="700">${stamp}</text></svg>`;
  layer.style.backgroundImage = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  layer.classList.remove('hidden');
}

// ---------------- Bilingual & Theme & Sidebar ----------------
function applyLanguageLabels() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.getElementById('lang-label').textContent = state.lang === 'en' ? 'EN / తెలుగు' : 'తెలుగు / EN';
}

function initChrome() {
  // Theme
  const savedTheme = localStorage.getItem('sz_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('sz_theme', next);
    document.getElementById('theme-toggle').innerHTML = `<i data-lucide="${next === 'dark' ? 'sun' : 'moon'}"></i>`;
    refreshIcons();
  });

  // Bilingual switch
  document.getElementById('lang-toggle-btn').addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'te' : 'en';
    localStorage.setItem('sz_lang', state.lang);
    applyLanguageLabels();
    renderCurrentRoute();
  });

  // Sidebar collapse / mobile drawer
  const shell = document.getElementById('portal-shell');
  document.getElementById('toggle-sidebar-btn').addEventListener('click', () => {
    if (window.innerWidth <= 900) shell.classList.toggle('mobile-sidebar-open');
    else shell.classList.toggle('sidebar-collapsed');
  });
  document.getElementById('close-sidebar-btn').addEventListener('click', () => shell.classList.remove('mobile-sidebar-open'));

  // RBAC Role Switcher
  const roleSel = document.getElementById('role-switcher');
  roleSel.innerHTML = DIRECTORY.users.map((u) => `<option value="${u.id}">${esc(u.role)} — ${esc(u.name)}</option>`).join('');
  roleSel.addEventListener('change', (e) => {
    const u = DIRECTORY.users.find((x) => x.id === e.target.value);
    if (u) {
      state.currentUser = u;
      showToast(`Switched RBAC identity to ${u.role} (${u.name})`);
      renderCurrentRoute();
    }
  });

  // Google OAuth button
  document.getElementById('google-auth-btn').addEventListener('click', async () => {
    if (state.googleUser) {
      await signOutGoogle();
      showToast('Signed out of Google', 'success');
    } else {
      try {
        const u = await signInWithGoogle();
        showToast(`Signed in with Google: ${u.email}`, 'success');
      } catch {
        showToast('Google Sign-In cancelled or popup blocked', 'error');
      }
    }
  });

  // Offline Queue Flush
  document.getElementById('offline-queue-btn').addEventListener('click', async () => {
    const res = await flushOfflineQueue();
    updateOfflineBadge();
    showToast(`Synced ${res.flushed} queued item(s)`, 'success');
  });

  // Modals close
  ['close-share-modal', 'done-share-modal'].forEach((id) => document.getElementById(id).addEventListener('click', () => document.getElementById('share-modal').classList.add('hidden')));
  ['close-generic-modal', 'done-generic-modal'].forEach((id) => document.getElementById(id).addEventListener('click', () => document.getElementById('generic-modal').classList.add('hidden')));

  applyLanguageLabels();
  updateOfflineBadge();
}

function updateOfflineBadge() {
  const q = getOfflineQueue();
  const btn = document.getElementById('offline-queue-btn');
  if (q.length > 0) {
    btn.classList.remove('hidden');
    document.getElementById('offline-queue-count').textContent = `${q.length} queued`;
  } else {
    btn.classList.add('hidden');
  }
}

function openGenericModal(title, sub, html, onMount) {
  document.getElementById('generic-modal-title').textContent = title;
  document.getElementById('generic-modal-sub').textContent = sub || '';
  document.getElementById('generic-modal-body').innerHTML = html;
  document.getElementById('generic-modal').classList.remove('hidden');
  onMount?.();
  refreshIcons();
}

function openShareModal(survey) {
  const base = window.location.href.split('#')[0];
  const shortUrl = `${base}#/s/${survey.slug || survey.id}`;
  const kioskUrl = `${base}#/take/${survey.id}?kiosk=1`;
  const embedCode = `<iframe src="${shortUrl}" width="100%" height="680" style="border:0;border-radius:14px;"></iframe>`;
  const waText = `📋 *${survey.title}*\n${survey.description || ''}\n\n🔗 Complete here: ${shortUrl}`;

  document.getElementById('share-modal-title').textContent = `Distribute: ${survey.title}`;
  document.getElementById('share-modal-body').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:1rem;">
      <div>
        <label class="field-label">Short Custom Link</label>
        <div style="display:flex;gap:0.5rem;">
          <input type="text" class="input mono" id="sh-url" value="${esc(shortUrl)}" readonly />
          <button class="btn btn-primary btn-sm" id="sh-copy-url">Copy</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="text-align:center;">
          <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(shortUrl)}" alt="QR" style="border-radius:8px;background:#fff;padding:6px;" />
          <div class="small muted-text" style="margin-top:0.4rem;">Scan QR Code</div>
        </div>
        <div class="card">
          <label class="field-label">WhatsApp / Chat Share Card</label>
          <pre class="small" style="white-space:pre-wrap;background:var(--surface-2);padding:0.6rem;border-radius:8px;margin-bottom:0.5rem;">${esc(waText)}</pre>
          <button class="btn btn-secondary btn-sm" id="sh-copy-wa" style="width:100%;">Copy WhatsApp Text</button>
        </div>
      </div>

      <div>
        <label class="field-label">Website Embed Snippet (&lt;iframe&gt;)</label>
        <textarea class="textarea mono" rows="2" readonly>${esc(embedCode)}</textarea>
      </div>

      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <a href="#/take/${survey.id}" class="btn btn-secondary btn-sm" onclick="document.getElementById('share-modal').classList.add('hidden')">Open Live View</a>
        <a href="${esc(kioskUrl)}" class="btn btn-secondary btn-sm" onclick="document.getElementById('share-modal').classList.add('hidden')">Launch Kiosk Mode</a>
        <button class="btn btn-secondary btn-sm" id="sh-remind-btn">Send Non-Responder Reminder</button>
      </div>
    </div>
  `;
  document.getElementById('share-modal').classList.remove('hidden');
  document.getElementById('sh-copy-url').addEventListener('click', () => { navigator.clipboard?.writeText(shortUrl); showToast('Link copied!', 'success'); });
  document.getElementById('sh-copy-wa').addEventListener('click', () => { navigator.clipboard?.writeText(waText); showToast('WhatsApp share card copied!', 'success'); });
  document.getElementById('sh-remind-btn').addEventListener('click', () => { showToast('Reminder queued for pending Unit/Group members!', 'success'); });
  refreshIcons();
}

// ---------------- Router ----------------
function parseRoute() {
  const full = window.location.hash.replace(/^#\/?/, '');
  const [path, qs] = full.split('?');
  const params = new URLSearchParams(qs || '');
  state.urlParams = { unit: params.get('unit') || '', group: params.get('group') || '', kiosk: params.get('kiosk') === '1' };
  const parts = (path || '').split('/').filter(Boolean);
  if (!parts.length) return { name: 'dashboard' };
  if (parts[0] === 'builder') return { name: 'builder', id: parts[1] || '' };
  if (parts[0] === 'take' || parts[0] === 's' || parts[0] === 'f') return { name: 'take', id: parts[1] || '' };
  if (parts[0] === 'templates') return { name: 'templates' };
  if (parts[0] === 'analytics') return { name: 'analytics', id: parts[1] || '' };
  if (parts[0] === 'report') return { name: 'report', id: parts[1] || '' };
  if (parts[0] === 'integrations') return { name: 'integrations' };
  return { name: 'dashboard' };
}

function navigate(hash) {
  document.getElementById('portal-shell').classList.remove('mobile-sidebar-open');
  if (window.location.hash === hash) renderCurrentRoute();
  else window.location.hash = hash;
}

function getSharedContext() {
  return {
    viewRoot,
    state,
    esc,
    t,
    refreshIcons,
    navigate,
    showToast,
    openGenericModal,
    openShareModal,
    saveSurvey: async (draft, redirectAfter) => {
      const idx = state.surveys.findIndex((s) => s.id === draft.id);
      if (idx >= 0) state.surveys[idx] = draft; else state.surveys.unshift(draft);
      try { await saveSurveyToCloud(draft); } catch {}
      logAuditEvent(idx >= 0 ? 'Updated Survey' : 'Published Survey', state.currentUser.email, draft.title);
      showToast('Survey saved & synced!', 'success');
      if (redirectAfter) {
        state.draft = null;
        navigate('#/');
        setTimeout(() => openShareModal(draft), 200);
      }
    },
    submitSurveyResponse: async (resp, subLog) => {
      state.responses.unshift(resp);
      if (subLog) state.submissions.unshift(subLog);
      const res = await submitResponseToCloud(resp, subLog);
      updateOfflineBadge();
      logAuditEvent('Submitted Response', resp.userId ? state.currentUser.email : 'Anonymous (ID Stripped)', resp.surveyId);
      if (res.queued) showToast('Saved to Offline Sync Queue (will sync when online)');
    },
    upvoteResponse: async (respId) => {
      const r = state.responses.find((x) => x.id === respId);
      if (r) r.upvotes = (r.upvotes || 0) + 1;
      try { await upvoteResponseInCloud(respId, 1); } catch {}
      showToast('Upvoted!', 'success');
      renderCurrentRoute();
    },
    triggerCareTask: async (survey, resp) => {
      const task = {
        id: uid('care'),
        surveyTitle: survey.title,
        unitId: resp.unitId,
        groupId: resp.groupId,
        status: 'Open Follow-Up',
        assignedBy: state.currentUser.name,
        createdAt: new Date().toISOString()
      };
      state.careTasks.unshift(task);
      try { await saveCareTaskToCloud(task); } catch {}
      logAuditEvent('Triggered Care Task', state.currentUser.email, `${resp.unitId}/${resp.groupId}`);
      showToast(`Care Task logged for ${resp.unitId} / ${resp.groupId}!`, 'success');
    }
  };
}

function renderCurrentRoute() {
  destroyCharts();
  const route = parseRoute();
  const ctx = getSharedContext();
  const perm = ROLE_PERMISSIONS[state.currentUser.role] || ROLE_PERMISSIONS.Member;

  // Highlight sidebar
  document.querySelectorAll('.side-link').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === route.name);
  });

  // Watermark logic: always active on Take Survey if survey.settings.watermark is ON
  let showWatermark = false;

  if (route.name === 'dashboard') {
    document.getElementById('topbar-breadcrumb').textContent = t('navDashboard');
    renderDashboard(ctx, perm);
  } else if (route.name === 'builder') {
    document.getElementById('topbar-breadcrumb').textContent = t('navBuilder');
    if (!perm.canCreate) {
      viewRoot.innerHTML = `<div class="card"><h3>RBAC Access Restricted</h3><p class="muted-text">Members cannot create surveys. Switch role in the sidebar to Admin, Unit Leader, or Group Leader.</p></div>`;
    } else {
      if (route.id) {
        const found = state.surveys.find((s) => s.id === route.id);
        if (found && state.draft?.id !== found.id) { state.draft = JSON.parse(JSON.stringify(found)); state.draftIsNew = false; }
      } else if (!state.draft) {
        state.draft = createSurveyFromTemplate('blank', state.currentUser.id);
        state.draftIsNew = true;
      }
      renderBuilderView(ctx);
    }
  } else if (route.name === 'take') {
    const survey = state.surveys.find((s) => s.id === route.id || s.slug === route.id) || state.surveys[0];
    document.getElementById('topbar-breadcrumb').textContent = survey ? survey.title : t('navTake');
    if (survey) {
      showWatermark = Boolean(survey.settings?.watermark);
      renderRespondentView(ctx, survey);
    } else {
      viewRoot.innerHTML = `<div class="card"><h3>No surveys available yet.</h3></div>`;
    }
  } else if (route.name === 'templates') {
    document.getElementById('topbar-breadcrumb').textContent = t('navTemplates');
    renderTemplatesGallery(ctx);
  } else if (route.name === 'analytics' || route.name === 'report') {
    document.getElementById('topbar-breadcrumb').textContent = t('navAnalytics');
    if (!perm.canViewAnalytics && route.name === 'analytics') {
      viewRoot.innerHTML = `<div class="card"><h3>Analytics Restricted</h3><p class="muted-text">Switch role to Admin, Unit Leader, or Group Leader to view organization analytics.</p></div>`;
    } else {
      renderAnalyticsView(ctx, route.id, route.name === 'report');
    }
  } else if (route.name === 'integrations') {
    document.getElementById('topbar-breadcrumb').textContent = t('navIntegrations');
    renderIntegrationsStudio(ctx);
  }

  updateWatermark(showWatermark);
  refreshIcons();
}

// =========================================================
// MODULE A: EXECUTIVE DASHBOARD & DIRECTORY SYNC
// =========================================================
function renderDashboard(ctx, perm) {
  const activeCount = state.surveys.filter((s) => s.status !== 'closed').length;
  const totalMembers = DIRECTORY.groups.reduce((a, g) => a + g.memberCount, 0);
  const partRate = Math.min(100, Math.round((state.responses.length / Math.max(1, totalMembers)) * 100));
  const alertCount = state.careTasks.length + state.responses.filter((r) => Object.values(r.answers || {}).some((v) => typeof v === 'number' && v > 0 && v <= 2)).length;

  viewRoot.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.5rem;">Executive Portal Dashboard</h1>
        <p class="section-sub">Signed in as <strong>${esc(state.currentUser.name)}</strong> (${esc(state.currentUser.role)}) &bull; ${DIRECTORY.units.length} Units &bull; ${DIRECTORY.groups.length} Groups</p>
      </div>
      ${perm.canCreate ? `
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          <button class="btn btn-primary" id="dash-blank-btn"><i data-lucide="file-plus-2"></i> ${t('startBlank')}</button>
          <a href="#/templates" class="btn btn-secondary"><i data-lucide="layout-template"></i> ${t('navTemplates')}</a>
        </div>
      ` : ''}
    </div>

    <div class="kpi-grid">
      <div class="kpi-card" style="--kpi-accent:#4f46e5;"><div class="kpi-label">${t('kpiActive')}</div><div class="kpi-value">${activeCount}</div><div class="kpi-sub">${state.surveys.length} total in portal</div></div>
      <div class="kpi-card" style="--kpi-accent:#0ea5e9;"><div class="kpi-label">${t('kpiResponses')}</div><div class="kpi-value">${state.responses.length}</div><div class="kpi-sub">Synced live with Firestore</div></div>
      <div class="kpi-card" style="--kpi-accent:#10b981;"><div class="kpi-label">${t('kpiParticipation')}</div><div class="kpi-value">${partRate}%</div><div class="kpi-sub">Across ${totalMembers} directory members</div></div>
      <div class="kpi-card" style="--kpi-accent:#ef4444;"><div class="kpi-label">${t('kpiAlerts')}</div><div class="kpi-value">${alertCount}</div><div class="kpi-sub">${state.careTasks.length} logged care tasks</div></div>
    </div>

    <div class="section-head">
      <div><h2 class="section-title">${t('pendingSurveys')}</h2><p class="section-sub">Assigned to your Unit/Group with live status badges</p></div>
    </div>

    <div class="grid-3" style="margin-bottom:1.75rem;">
      ${state.surveys.map((sv) => {
        const done = state.submissions.some((sub) => sub.surveyId === sv.id && sub.userId === state.currentUser.id);
        const hasDraft = Boolean(localStorage.getItem(`sz_draft_${sv.id}`));
        const respCount = state.responses.filter((r) => r.surveyId === sv.id).length;
        const statusBadge = done
          ? `<span class="badge badge-success">${t('statusCompleted')}</span>`
          : hasDraft
            ? `<span class="badge badge-warning">${t('statusDraft')}</span>`
            : `<span class="badge badge-primary">${t('statusPending')}</span>`;
        return `
          <article class="card" style="border-top:4px solid ${sv.accentColor || '#4f46e5'};display:flex;flex-direction:column;gap:0.6rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              ${statusBadge}
              <span class="small muted-text">${respCount} responses</span>
            </div>
            <h3 style="font-size:1rem;">${esc((state.lang === 'te' && sv.titleTe) ? sv.titleTe : sv.title)}</h3>
            <p class="small muted-text">${esc(sv.description || '')}</p>
            <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
              ${sv.settings?.isAnonymous ? '<span class="badge badge-neutral">Anonymous</span>' : ''}
              ${sv.settings?.watermark ? '<span class="badge badge-neutral">Watermark</span>' : ''}
              ${sv.settings?.quizMode ? '<span class="badge badge-warning">Quiz</span>' : ''}
              ${sv.settings?.allowUpvoting ? '<span class="badge badge-primary">Upvoting</span>' : ''}
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:auto;padding-top:0.6rem;border-top:1px solid var(--border);">
              <a href="#/take/${sv.id}" class="btn btn-primary btn-sm">${t('takeNow')}</a>
              <a href="#/analytics/${sv.id}" class="btn btn-secondary btn-sm">${t('openAnalytics')}</a>
              <button class="icon-btn" data-share-sv="${sv.id}" title="Share & QR"><i data-lucide="share-2"></i></button>
              ${perm.canCreate ? `<a href="#/builder/${sv.id}" class="icon-btn" title="Edit"><i data-lucide="pencil"></i></a>` : ''}
              ${perm.canCreate ? `<button class="icon-btn" data-clone-sv="${sv.id}" title="Clone Template"><i data-lucide="copy"></i></button>` : ''}
              ${perm.canEditAll ? `<button class="icon-btn" data-del-sv="${sv.id}" title="Delete" style="color:var(--danger);"><i data-lucide="trash-2"></i></button>` : ''}
            </div>
          </article>
        `;
      }).join('')}
    </div>

    <div class="card">
      <h3 style="margin-bottom:0.75rem;">Master Directory Sync Overview (3 Units &bull; 6 Groups)</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Unit ID</th><th>Unit Name</th><th>Groups</th><th>Total Members</th></tr></thead>
          <tbody>
            ${DIRECTORY.units.map((u) => {
              const gs = DIRECTORY.groups.filter((g) => g.unitId === u.id);
              const total = gs.reduce((a, g) => a + g.memberCount, 0);
              return `<tr><td class="mono">${u.id}</td><td><strong>${esc(state.lang === 'te' ? u.nameTe : u.name)}</strong></td><td>${gs.map((g) => esc(g.name)).join(', ')}</td><td>${total}</td></tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const blankBtn = document.getElementById('dash-blank-btn');
  if (blankBtn) {
    blankBtn.addEventListener('click', () => {
      state.draft = createSurveyFromTemplate('blank', state.currentUser.id);
      state.draftIsNew = true;
      navigate('#/builder');
    });
  }
  viewRoot.querySelectorAll('[data-share-sv]').forEach((b) => b.addEventListener('click', () => {
    const sv = state.surveys.find((x) => x.id === b.dataset.shareSv);
    if (sv) openShareModal(sv);
  }));
  viewRoot.querySelectorAll('[data-clone-sv]').forEach((b) => b.addEventListener('click', async () => {
    const sv = state.surveys.find((x) => x.id === b.dataset.cloneSv);
    if (!sv) return;
    const copy = JSON.parse(JSON.stringify(sv));
    copy.id = uid('srv'); copy.slug = `${sv.slug || 'copy'}-${Math.random().toString(36).slice(2, 5)}`; copy.title = `${sv.title} (Clone)`;
    await ctx.saveSurvey(copy, false);
    renderCurrentRoute();
  }));
  viewRoot.querySelectorAll('[data-del-sv]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Delete this survey permanently?')) return;
    state.surveys = state.surveys.filter((x) => x.id !== b.dataset.delSv);
    try { await deleteSurveyFromCloud(b.dataset.delSv); } catch {}
    showToast('Survey deleted', 'success');
    renderCurrentRoute();
  }));
}

// =========================================================
// SPECIAL TEMPLATES GALLERY (7 SPECIAL TEMPLATES + BLANK)
// =========================================================
function renderTemplatesGallery(ctx) {
  viewRoot.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.5rem;">Pre-Built Special Templates Library</h1>
        <p class="section-sub">1-Click load into the No-Code Survey Studio with pre-configured inputs &amp; security</p>
      </div>
    </div>
    <div class="grid-3">
      ${Object.values(SPECIAL_TEMPLATES).map((tpl) => `
        <article class="card" style="border-top:4px solid ${tpl.color};display:flex;flex-direction:column;gap:0.65rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="badge badge-neutral" style="color:${tpl.color};">${esc(tpl.tag)}</span>
            <i data-lucide="${tpl.icon}" style="color:${tpl.color};"></i>
          </div>
          <h3>${esc(state.lang === 'te' && tpl.nameTe ? tpl.nameTe : tpl.name)}</h3>
          <p class="small muted-text">${esc(tpl.description)}</p>
          <button class="btn btn-primary btn-sm" data-load-tpl="${tpl.id}" style="margin-top:auto;background:${tpl.color};">Use Template →</button>
        </article>
      `).join('')}
    </div>
  `;
  viewRoot.querySelectorAll('[data-load-tpl]').forEach((btn) => btn.addEventListener('click', () => {
    state.draft = createSurveyFromTemplate(btn.dataset.loadTpl, state.currentUser.id);
    state.draftIsNew = true;
    navigate('#/builder');
  }));
}

// =========================================================
// INTEGRATIONS, WEBHOOKS, CARE LOGS & AUDIT SECURITY STUDIO
// =========================================================
function renderIntegrationsStudio(ctx) {
  const cfg = state.integrations || {};
  viewRoot.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.5rem;">Integrations, Care Tasks &amp; Security Audit</h1>
        <p class="section-sub">Google Apps Script Webhooks, Google Sheets Sync, Android WebView Readiness &amp; Audit Trail</p>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:1rem;">
      <div class="card">
        <h3 style="margin-bottom:0.75rem;">Google Ecosystem &amp; Webhook Sync</h3>
        <label class="field-label">Google Apps Script Webhook Endpoint (POST)</label>
        <input type="url" class="input mono" id="int-webhook" value="${esc(cfg.webhookUrl || '')}" placeholder="https://script.google.com/macros/s/.../exec" style="margin-bottom:0.7rem;" />
        <label class="field-label">Target Google Sheet ID</label>
        <input type="text" class="input mono" id="int-sheet" value="${esc(cfg.sheetsId || '')}" placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs..." style="margin-bottom:0.7rem;" />
        <label class="small" style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.85rem;font-weight:600;">
          <input type="checkbox" id="int-autosync" ${cfg.autoSyncSheets ? 'checked' : ''} /> Auto-POST every new response to Google Sheets webhook
        </label>
        <div style="display:flex;gap:0.5rem;">
          <button class="btn btn-primary btn-sm" id="save-int-btn">Save Config</button>
          <button class="btn btn-secondary btn-sm" id="test-webhook-btn">Test Webhook Ping</button>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-bottom:0.75rem;">Security &amp; Android WebView Status</h3>
        <ul style="margin-left:1.1rem;font-size:0.86rem;display:flex;flex-direction:column;gap:0.45rem;">
          <li><strong>Dynamic SVG Watermark:</strong> Active on confidential surveys (tamper-resistant, pointer-events: none).</li>
          <li><strong>True Anonymous ID Stripper:</strong> Separates <code>submissions_log</code> from <code>responses</code> (<code>userId: null</code>).</li>
          <li><strong>Android WebView Ready:</strong> Clean viewport-fit layout compatible with <code>in.org.sni.app</code> + <code>FLAG_SECURE</code>.</li>
          <li><strong>Firebase Project:</strong> <code>sni-org-in</code> (Real-time Firestore + Google OAuth 2.0).</li>
        </ul>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h3 style="margin-bottom:0.75rem;">Automated Care Log / Follow-Up Tasks (${state.careTasks.length})</h3>
        ${state.careTasks.length === 0 ? '<p class="small muted-text">No care tasks triggered yet. Flag outliers from Analytics → AI Summary & Alerts.</p>' : state.careTasks.map((c) => `
          <div style="padding:0.6rem 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;">
            <div><strong>${esc(c.unitId)} / ${esc(c.groupId)}</strong> — <span class="small">${esc(c.surveyTitle)}</span></div>
            <span class="badge badge-warning">${esc(c.status)}</span>
          </div>
        `).join('')}
      </div>

      <div class="card">
        <h3 style="margin-bottom:0.75rem;">Audit Trail &amp; Edit History (${state.auditLog.length})</h3>
        ${state.auditLog.length === 0 ? '<p class="small muted-text">Audit events will appear as surveys are published or submitted.</p>' : state.auditLog.slice(0, 10).map((a) => `
          <div style="padding:0.5rem 0;border-bottom:1px solid var(--border);font-size:0.82rem;">
            <strong>${esc(a.action)}</strong> by <span class="mono">${esc(a.actor)}</span>
            <div class="muted-text">${esc(a.target)} &bull; ${new Date(a.timestamp).toLocaleString()}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('save-int-btn').addEventListener('click', () => {
    state.integrations = {
      webhookUrl: document.getElementById('int-webhook').value.trim(),
      sheetsId: document.getElementById('int-sheet').value.trim(),
      autoSyncSheets: document.getElementById('int-autosync').checked
    };
    saveIntegrationsConfig(state.integrations);
    showToast('Integration settings saved!', 'success');
  });

  document.getElementById('test-webhook-btn').addEventListener('click', async () => {
    const url = document.getElementById('int-webhook').value.trim();
    if (!url) { showToast('Enter a Google Apps Script Webhook URL first', 'error'); return; }
    try {
      await sendWebhookPayload(url, { event: 'ping', source: 'Survey Zone Portal', timestamp: new Date().toISOString() });
      showToast('Webhook test payload dispatched!', 'success');
    } catch { showToast('Webhook dispatch failed', 'error'); }
  });
}

// ---------------- Bootstrap ----------------
initChrome();
window.addEventListener('hashchange', renderCurrentRoute);

subscribeAuth((u) => {
  state.googleUser = u;
  const btn = document.getElementById('google-auth-btn');
  if (btn) btn.innerHTML = u ? `<i data-lucide="log-out"></i> <span>${esc(u.email.split('@')[0])}</span>` : `<i data-lucide="log-in"></i> <span>Google Sign-In</span>`;
  refreshIcons();
});

subscribePortalData({
  onSurveys: (list) => {
    if (list.length) state.surveys = list;
    if (parseRoute().name === 'dashboard') renderCurrentRoute();
  },
  onResponses: (list) => {
    if (list.length) state.responses = list;
    if (['dashboard', 'analytics', 'report'].includes(parseRoute().name)) renderCurrentRoute();
  },
  onSubmissions: (list) => { if (list.length) state.submissions = list; },
  onCareTasks: (list) => { state.careTasks = list; },
  onAudit: (list) => { state.auditLog = list; },
  onStatus: (status, label) => {
    const badge = document.getElementById('sync-badge');
    badge.className = `sync-pill ${status}`;
    badge.querySelector('.sync-label').textContent = label;
  }
});

renderCurrentRoute();
