import {
  loadLocalCache,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  subscribeForms,
  subscribeResponses,
  subscribeReceipts,
  saveFormToCloud,
  deleteFormFromCloud,
  submitResponseToCloud,
  recordCompletionReceipt,
  upvoteResponseInCloud,
  deleteResponseFromCloud
} from './firebase.js';

import {
  ACCENT_COLORS,
  SURVEY_CATEGORIES,
  TARGET_ROLES,
  RECURRING_OPTIONS,
  QUESTION_GROUPS,
  QUESTION_TYPES,
  EMOJI_OPTIONS,
  LIKERT_OPTIONS,
  CONFIDENCE_OPTIONS,
  TEMPLATES,
  uid,
  getDefaultCycleLabel,
  createQuestion,
  createFormFromTemplate,
  getTemplateMeta
} from './templates.js';

// ---------------- Global State ----------------
const cache = loadLocalCache();

const state = {
  authUser: null,
  activeShareFormId: null,
  trackedUserParam: '',
  forms: cache.forms || [],
  responses: cache.responses || [],
  receipts: cache.receipts || [],
  loaded: false,
  // Hub filters
  hubTemplateCat: 'all',
  filterCat: 'all',
  searchQuery: '',
  // Builder
  draft: null,
  draftIsNew: true,
  builderPreview: false,
  // Fill state
  fillFormId: null,
  fillAnswers: {},
  fillRespondent: { name: '', group: '' },
  fillSubmittedId: null,
  fillQuizResult: null,
  quizTimerInterval: null,
  quizSecondsLeft: 0,
  mediaRecorders: {},
  // Upvote tracking (local session)
  upvotedIds: new Set(JSON.parse(localStorage.getItem('sz_upvoted_v1') || '[]')),
  // Results
  resultsTab: 'summary', // 'summary' | 'completion' | 'compare' | 'whatsapp' | 'table'
  resultsCycle: 'all',
  compareCycleA: '',
  compareCycleB: '',
  activeCharts: []
};

const viewRoot = document.getElementById('view-root');
const syncBadge = document.getElementById('sync-badge');
const themeToggle = document.getElementById('theme-toggle');

// ---------------- Helpers ----------------
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return ''; }
}

function formatDateTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

function getResponsesFor(formId, cycle = 'all') {
  return state.responses.filter((r) => {
    if (r.formId !== formId) return false;
    if (cycle !== 'all' && (r.cycle || 'Cycle 1') !== cycle) return false;
    return true;
  });
}

function getReceiptsFor(formId, cycle = 'all') {
  return state.receipts.filter((r) => {
    if (r.formId !== formId) return false;
    if (cycle !== 'all' && (r.cycle || 'Cycle 1') !== cycle) return false;
    return true;
  });
}

function getShareUrl(formId) {
  const base = window.location.href.split('#')[0];
  return `${base}#/f/${formId}`;
}

function showToast(msg, kind = 'default') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

function updateSyncBadge(status, label) {
  syncBadge.className = `sync-pill ${status}`;
  syncBadge.querySelector('.sync-label').textContent = label;
}

function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function destroyCharts() {
  state.activeCharts.forEach((c) => { try { c.destroy(); } catch {} });
  state.activeCharts = [];
}

function clearQuizTimer() {
  if (state.quizTimerInterval) {
    clearInterval(state.quizTimerInterval);
    state.quizTimerInterval = null;
  }
}

function formatSeconds(sec) {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseRosterText(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, group] = line.split(',').map((s) => s.trim());
      return { name: name || '', group: group || 'General' };
    })
    .filter((m) => m.name);
}

function rosterToText(roster = []) {
  return (roster || []).map((m) => `${m.name}, ${m.group || 'General'}`).join('\n');
}

// Compute visible questions using Dynamic Branching rules
function getVisibleQuestions(form, answers) {
  const qs = form.questions || [];
  if (!form.settings?.enableBranching) return qs;

  const visible = [];
  let i = 0;
  const visited = new Set();
  while (i < qs.length && !visited.has(i)) {
    visited.add(i);
    const q = qs[i];
    visible.push({ q, originalIndex: i });
    const ans = answers[q.id];
    const rules = q.branchRules || [];
    const matched = rules.find((r) => r.whenValue && String(ans) === String(r.whenValue));
    if (matched && matched.jumpTo) {
      if (matched.jumpTo === '__END__') break;
      const targetIdx = qs.findIndex((item) => item.id === matched.jumpTo);
      if (targetIdx > i) {
        i = targetIdx;
        continue;
      }
    }
    i++;
  }
  return visible;
}

// ---------------- Theme ----------------
function initTheme() {
  const saved = localStorage.getItem('survey_zone_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  updateThemeIcon(saved);
  themeToggle.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', cur);
    localStorage.setItem('survey_zone_theme', cur);
    updateThemeIcon(cur);
  });
}

function updateThemeIcon(theme) {
  themeToggle.innerHTML = `<i data-lucide="${theme === 'dark' ? 'sun' : 'moon'}"></i>`;
  refreshIcons();
}

// ---------------- Share Modal ----------------
const shareModal = document.getElementById('share-modal');
function openShareModal(form) {
  state.activeShareFormId = form.id;
  const url = getShareUrl(form.id);
  document.getElementById('share-modal-title').textContent = `Share "${form.title || 'Untitled'}"`;
  document.getElementById('share-url-input').value = url;
  document.getElementById('share-open-link').setAttribute('href', `#/f/${form.id}`);
  document.getElementById('share-qr-img').src =
    `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
  const trackedInp = document.getElementById('tracked-user-input');
  if (trackedInp) trackedInp.value = '';
  shareModal.classList.remove('hidden');
  refreshIcons();
}

function closeShareModal() {
  shareModal.classList.add('hidden');
}

document.getElementById('close-share-modal').addEventListener('click', closeShareModal);
document.getElementById('done-share-modal').addEventListener('click', closeShareModal);
shareModal.addEventListener('click', (e) => { if (e.target === shareModal) closeShareModal(); });
document.getElementById('copy-share-url').addEventListener('click', async () => {
  const input = document.getElementById('share-url-input');
  try {
    await navigator.clipboard.writeText(input.value);
    showToast('Share link copied to clipboard!', 'success');
  } catch {
    input.select();
    document.execCommand('copy');
    showToast('Share link copied!', 'success');
  }
});

const copyTrackedBtn = document.getElementById('copy-tracked-url');
if (copyTrackedBtn) {
  copyTrackedBtn.addEventListener('click', async () => {
    const val = (document.getElementById('tracked-user-input')?.value || '').trim();
    if (!val || !state.activeShareFormId) {
      showToast('Enter a member Gmail or Name first', 'error');
      return;
    }
    const url = `${getShareUrl(state.activeShareFormId)}?u=${encodeURIComponent(val)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Personalized link copied for ${val}!`, 'success');
    } catch {
      showToast(url);
    }
  });
}

function renderAuthHeader() {
  const slot = document.getElementById('auth-header-slot');
  if (!slot) return;
  if (state.authUser) {
    slot.innerHTML = `
      <button class="auth-pill" id="header-signout-btn" title="Signed in as ${esc(state.authUser.email)} (Click to Sign Out)">
        ${state.authUser.photoURL ? `<img class="auth-avatar" src="${esc(state.authUser.photoURL)}" alt="" />` : '<i data-lucide="user-check" style="width:15px;height:15px;color:var(--success);"></i>'}
        <span>${esc(state.authUser.displayName || state.authUser.email.split('@')[0])}</span>
      </button>
    `;
    document.getElementById('header-signout-btn').addEventListener('click', async () => {
      if (!confirm(`Sign out of ${state.authUser.email}?`)) return;
      await signOutGoogle();
      showToast('Signed out of Google', 'success');
    });
  } else {
    slot.innerHTML = `
      <button class="auth-pill" id="header-signin-btn" title="Sign in with Google">
        <i data-lucide="log-in" style="width:15px;height:15px;color:#4285f4;"></i>
        <span>Google Login</span>
      </button>
    `;
    document.getElementById('header-signin-btn').addEventListener('click', async () => {
      try {
        const u = await signInWithGoogle();
        showToast(`Signed in as ${u.email}`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Google Sign-In cancelled or popup blocked', 'error');
      }
    });
  }
  refreshIcons();
}

// ---------------- Router ----------------
function parseRoute() {
  const fullHash = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = fullHash.split('?');
  const params = new URLSearchParams(queryPart || '');
  state.trackedUserParam = (params.get('u') || '').trim();
  const parts = (pathPart || '').split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'create') return { name: 'create' };
  if (parts[0] === 'build') return { name: 'build', templateId: parts[1] || 'pulse_checkin' };
  if (parts[0] === 'edit' && parts[1]) return { name: 'edit', id: parts[1] };
  if (parts[0] === 'f' && parts[1]) return { name: 'fill', id: parts[1] };
  if (parts[0] === 'results' && parts[1]) return { name: 'results', id: parts[1] };
  return { name: 'home' };
}

function navigate(hash) {
  if (window.location.hash === hash) renderCurrentRoute();
  else window.location.hash = hash;
}

function updateNavHighlight(routeName) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    const r = link.dataset.route;
    const isActive = (r === 'home' && routeName === 'home') ||
      (r === 'create' && ['create', 'build', 'edit'].includes(routeName));
    link.classList.toggle('active', isActive);
  });
}

function renderCurrentRoute() {
  destroyCharts();
  const route = parseRoute();
  if (route.name !== 'fill') clearQuizTimer();
  updateNavHighlight(route.name);

  if (route.name === 'home') {
    renderHome();
  } else if (route.name === 'create') {
    renderTemplateCatalogPage();
  } else if (route.name === 'build') {
    if (!state.draft || !state.draftIsNew || state.draft.templateId !== route.templateId) {
      state.draft = createFormFromTemplate(route.templateId);
      state.draftIsNew = true;
      state.builderPreview = false;
    }
    renderBuilder();
  } else if (route.name === 'edit') {
    const existing = state.forms.find((f) => f.id === route.id);
    if (!existing) {
      viewRoot.innerHTML = renderNotFound('Survey not found', 'It may still be loading from Firebase or was deleted.');
      refreshIcons();
      return;
    }
    if (!state.draft || state.draft.id !== existing.id) {
      state.draft = normalizeForm(JSON.parse(JSON.stringify(existing)));
      state.draftIsNew = false;
      state.builderPreview = false;
    }
    renderBuilder();
  } else if (route.name === 'fill') {
    renderFillView(route.id);
  } else if (route.name === 'results') {
    renderResultsView(route.id);
  }
  refreshIcons();
}

function normalizeForm(f) {
  const tpl = getTemplateMeta(f);
  return {
    ...f,
    templateId: f.templateId || tpl.id,
    category: f.category || tpl.category,
    currentCycle: f.currentCycle || 'Cycle 1',
    cycles: Array.isArray(f.cycles) && f.cycles.length ? f.cycles : [f.currentCycle || 'Cycle 1'],
    settings: {
      anonymous: false,
      requireGoogleLogin: false,
      autoCaptureGoogleSession: true,
      hideIdentityFields: false,
      quizMode: false,
      timerMinutes: 0,
      allowUpvoting: false,
      recurring: 'none',
      showLiveResults: false,
      requireMedia: false,
      enableBranching: false,
      allowMultiple: true,
      thankYouMessage: 'Thank you! Your response has been recorded.',
      ...(f.settings || {})
    },
    audience: {
      targetRole: 'All Members',
      targetGroups: ['All Groups'],
      expectedRoster: [],
      leakProtection: false,
      ...(f.audience || {})
    },
    questions: (f.questions || []).map((q) => ({ branchRules: [], explanation: '', ...q }))
  };
}

function renderNotFound(title, desc) {
  return `
    <div class="empty-state">
      <div class="empty-icon"><i data-lucide="search-x"></i></div>
      <h2>${esc(title)}</h2>
      <p class="muted-text">${esc(desc)}</p>
      <a href="#/" class="btn btn-primary">Back to Survey Zone Hub</a>
    </div>
  `;
}

// =========================================================
// 1. ADMIN HUB DASHBOARD
// =========================================================
function renderHome() {
  const totalForms = state.forms.length;
  const liveForms = state.forms.filter((f) => f.status !== 'closed').length;
  const totalResponses = state.responses.length;

  const visibleTemplates = Object.values(TEMPLATES).filter((t) =>
    state.hubTemplateCat === 'all' || t.category === state.hubTemplateCat
  );

  const filteredForms = state.forms.filter((raw) => {
    const f = normalizeForm(raw);
    const matchesCat = state.filterCat === 'all' || f.category === state.filterCat;
    const q = state.searchQuery.trim().toLowerCase();
    const matchesSearch = !q ||
      (f.title || '').toLowerCase().includes(q) ||
      (f.description || '').toLowerCase().includes(q) ||
      (f.audience?.targetRole || '').toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  viewRoot.innerHTML = `
    <section class="hero-banner">
      <div class="hero-content">
        <div>
          <div class="hero-badge">
            <i data-lucide="cpu"></i>
            <span>Universal Survey Engine &bull; 15 Ready-Made Templates</span>
          </div>
          <h1 class="hero-title">Survey Zone Admin Hub</h1>
          <p class="hero-desc">
            Launch Pulse Check-ins, Live Polls, Anonymous 360° Feedback, Auto-Scored Quizzes, Visiting Logs, or Upvotable Suggestion Boxes in minutes — all powered by one unified engine.
          </p>
          <div style="margin-top:1.1rem;display:flex;gap:0.65rem;flex-wrap:wrap;">
            <button class="btn btn-primary" data-start-tpl="blank" style="background:#fff;color:#312e81;">
              <i data-lucide="file-plus-2"></i> Start from Blank
            </button>
            <a href="#/create" class="btn btn-secondary" style="background:rgba(255,255,255,0.14);border-color:rgba(255,255,255,0.28);color:#fff;">
              <i data-lucide="layout-grid"></i> Browse 15 Templates
            </a>
          </div>
        </div>
        <div class="hero-stats">
          <div class="stat-tile">
            <div class="stat-tile-value">${totalForms}</div>
            <div class="stat-tile-label">Total Surveys</div>
          </div>
          <div class="stat-tile">
            <div class="stat-tile-value">${liveForms}</div>
            <div class="stat-tile-label">Live Active</div>
          </div>
          <div class="stat-tile">
            <div class="stat-tile-value">${totalResponses}</div>
            <div class="stat-tile-label">Responses</div>
          </div>
        </div>
      </div>
    </section>

    <div class="section-head">
      <div>
        <h2 class="section-title">Quick-Launch Templates (4 Categories)</h2>
        <p class="section-sub">Pick a category &amp; template to launch the Universal Builder with smart presets</p>
      </div>
      <a href="#/create" class="btn btn-secondary btn-sm">View Full Catalog <i data-lucide="arrow-right"></i></a>
    </div>

    <div class="cat-tabs">
      <button class="cat-tab ${state.hubTemplateCat === 'all' ? 'active' : ''}" data-hub-cat="all">
        <i data-lucide="layout-grid"></i> All (${Object.keys(TEMPLATES).length})
      </button>
      ${SURVEY_CATEGORIES.map((c) => `
        <button class="cat-tab ${state.hubTemplateCat === c.id ? 'active' : ''}" data-hub-cat="${c.id}" style="--cat-color:${c.color}">
          <i data-lucide="${c.icon}"></i> ${esc(c.name)}
        </button>
      `).join('')}
    </div>

    <div class="type-grid">
      ${visibleTemplates.map((t) => `
        <button class="type-card" data-start-tpl="${t.id}" style="--card-accent:${t.color}">
          <div class="type-card-top">
            <div class="type-icon"><i data-lucide="${t.icon}"></i></div>
            <span class="type-arrow"><i data-lucide="arrow-right"></i></span>
          </div>
          <div class="type-name">${esc(t.name)}</div>
          <div class="type-desc">${esc(t.description)}</div>
          <div class="type-tag">
            <i data-lucide="zap" style="width:12px;height:12px;"></i>
            <span>${esc(t.tag)}</span>
          </div>
        </button>
      `).join('')}
    </div>

    <div class="section-head">
      <div>
        <h2 class="section-title">Your Live &amp; Saved Surveys</h2>
        <p class="section-sub">Manage audience, share QR links, track pending members, and compare cycles</p>
      </div>
    </div>

    <div class="filter-bar">
      <div class="chip-group">
        <button class="chip ${state.filterCat === 'all' ? 'active' : ''}" data-filter-cat="all">All (${state.forms.length})</button>
        ${SURVEY_CATEGORIES.map((c) => {
          const count = state.forms.filter((f) => normalizeForm(f).category === c.id).length;
          return `<button class="chip ${state.filterCat === c.id ? 'active' : ''}" data-filter-cat="${c.id}">${esc(c.name)} (${count})</button>`;
        }).join('')}
      </div>
      <div class="search-wrap">
        <i data-lucide="search"></i>
        <input type="text" class="input" id="hub-search" placeholder="Search surveys or roles..." value="${esc(state.searchQuery)}" />
      </div>
    </div>

    ${filteredForms.length === 0 ? `
      <div class="empty-state">
        <div class="empty-icon"><i data-lucide="folder-plus"></i></div>
        <h3>${state.forms.length === 0 ? 'No surveys launched yet' : 'No matching surveys found'}</h3>
        <p class="muted-text">${state.forms.length === 0 ? 'Select any of the 15 templates above to create and publish your first survey in minutes!' : 'Try clearing your search or category filter.'}</p>
      </div>
    ` : `
      <div class="forms-grid">
        ${filteredForms.map((f) => renderFormCard(normalizeForm(f))).join('')}
      </div>
    `}
  `;

  viewRoot.querySelectorAll('[data-hub-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.hubTemplateCat = btn.dataset.hubCat;
      renderHome();
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-start-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tplId = btn.dataset.startTpl;
      state.draft = createFormFromTemplate(tplId);
      state.draftIsNew = true;
      state.builderPreview = false;
      navigate(`#/build/${tplId}`);
    });
  });

  viewRoot.querySelectorAll('[data-filter-cat]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.filterCat = chip.dataset.filterCat;
      renderHome();
      refreshIcons();
    });
  });

  const searchEl = document.getElementById('hub-search');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderHome();
      refreshIcons();
      const restored = document.getElementById('hub-search');
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });
  }

  bindFormCardActions();
}

function renderFormCard(form) {
  const tpl = getTemplateMeta(form);
  const accent = form.accentColor || tpl.color;
  const resps = getResponsesFor(form.id);
  const isLive = form.status !== 'closed';
  const s = form.settings || {};
  const a = form.audience || {};

  const pills = [];
  if (s.anonymous) pills.push({ icon: 'eye-off', label: 'Anonymous' });
  if (s.quizMode) pills.push({ icon: 'award', label: s.timerMinutes ? `Quiz ${s.timerMinutes}m` : 'Quiz' });
  if (s.allowUpvoting) pills.push({ icon: 'thumbs-up', label: 'Upvoting' });
  if (s.recurring && s.recurring !== 'none') pills.push({ icon: 'repeat', label: `${s.recurring} (${form.currentCycle})` });
  if (s.enableBranching) pills.push({ icon: 'git-branch', label: 'Branching' });
  if (s.requireMedia) pills.push({ icon: 'mic', label: 'Voice/File' });
  if (a.leakProtection) pills.push({ icon: 'shield', label: 'Watermark' });
  if (a.targetRole && a.targetRole !== 'All Members') pills.push({ icon: 'users', label: a.targetRole });

  return `
    <article class="form-card" style="--card-accent:${accent}">
      <div class="form-card-strip"></div>
      <div class="form-card-body">
        <div class="form-card-meta">
          <span class="badge badge-type">
            <i data-lucide="${tpl.icon}" style="width:13px;height:13px;"></i>
            ${esc(tpl.shortName)}
          </span>
          <span class="badge ${isLive ? 'badge-live' : 'badge-closed'}">
            ${isLive ? 'Live' : 'Closed'}
          </span>
        </div>
        <h3 class="form-card-title">${esc(form.title || 'Untitled Survey')}</h3>
        <p class="form-card-desc">${esc(form.description || 'No description added.')}</p>
        ${pills.length ? `
          <div class="feature-pills">
            ${pills.map((p) => `<span class="f-pill"><i data-lucide="${p.icon}"></i> ${esc(p.label)}</span>`).join('')}
          </div>
        ` : ''}
        <div class="form-card-stats">
          <span><i data-lucide="list-checks"></i> ${(form.questions || []).length} Qs</span>
          <span><i data-lucide="users"></i> ${resps.length} Responses</span>
          <span><i data-lucide="clock"></i> ${formatDate(form.updatedAt || form.createdAt)}</span>
        </div>
      </div>
      <div class="form-card-actions">
        <div class="action-group">
          <button class="btn btn-primary btn-sm" data-action="open" data-id="${form.id}">
            <i data-lucide="play"></i> Open
          </button>
          <button class="btn btn-secondary btn-sm" data-action="results" data-id="${form.id}">
            <i data-lucide="bar-chart-2"></i> Analytics
          </button>
        </div>
        <div class="action-group">
          <button class="icon-btn" title="Share Link & QR" data-action="share" data-id="${form.id}"><i data-lucide="share-2"></i></button>
          <button class="icon-btn" title="Edit Builder" data-action="edit" data-id="${form.id}"><i data-lucide="pencil"></i></button>
          <button class="icon-btn" title="Duplicate" data-action="duplicate" data-id="${form.id}"><i data-lucide="copy"></i></button>
          <button class="icon-btn" title="${isLive ? 'Close Survey' : 'Reopen Survey'}" data-action="toggle-status" data-id="${form.id}">
            <i data-lucide="${isLive ? 'pause-circle' : 'play-circle'}"></i>
          </button>
          <button class="icon-btn" title="Delete" data-action="delete" data-id="${form.id}" style="color:var(--danger)">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    </article>
  `;
}

function bindFormCardActions() {
  viewRoot.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const raw = state.forms.find((f) => f.id === id);
      if (!raw) return;
      const form = normalizeForm(raw);

      if (action === 'open') {
        resetFillState(id);
        navigate(`#/f/${id}`);
      } else if (action === 'results') {
        state.resultsTab = 'summary';
        state.resultsCycle = 'all';
        navigate(`#/results/${id}`);
      } else if (action === 'edit') {
        state.draft = JSON.parse(JSON.stringify(form));
        state.draftIsNew = false;
        state.builderPreview = false;
        navigate(`#/edit/${id}`);
      } else if (action === 'share') {
        openShareModal(form);
      } else if (action === 'duplicate') {
        const copy = JSON.parse(JSON.stringify(form));
        copy.id = uid('sz');
        copy.title = `${form.title} (Copy)`;
        copy.createdAt = new Date().toISOString();
        try {
          await saveFormToCloud(copy);
          showToast('Survey duplicated!', 'success');
        } catch {
          showToast('Failed to duplicate', 'error');
        }
      } else if (action === 'toggle-status') {
        const updated = { ...form, status: form.status === 'closed' ? 'live' : 'closed' };
        try {
          await saveFormToCloud(updated);
          showToast(updated.status === 'live' ? 'Survey is now Live' : 'Survey closed', 'success');
        } catch {
          showToast('Could not update status', 'error');
        }
      } else if (action === 'delete') {
        if (!confirm(`Delete "${form.title}" and all its responses?`)) return;
        try {
          await deleteFormFromCloud(id);
          showToast('Survey deleted', 'success');
        } catch {
          showToast('Failed to delete', 'error');
        }
      }
    });
  });
}

// =========================================================
// 2. "+ CREATE NEW SURVEY" 4-CATEGORY TEMPLATE CATALOG
// =========================================================
function renderTemplateCatalogPage() {
  viewRoot.innerHTML = `
    <div class="builder-header">
      <div>
        <h1 class="section-title" style="font-size:1.6rem;">+ Create New Survey</h1>
        <p class="section-sub">Start with a clean Blank canvas or pick from 4 categories &amp; 15 ready-made templates.</p>
      </div>
      <a href="#/" class="btn btn-secondary"><i data-lucide="arrow-left"></i> Back to Hub</a>
    </div>

    <section class="cat-block">
      <div class="type-grid" style="margin-bottom:0;grid-template-columns:1fr;">
        <button class="type-card" data-start-tpl="blank" style="--card-accent:#6366f1;flex-direction:row;align-items:center;justify-content:space-between;padding:1.35rem 1.5rem;background:linear-gradient(90deg, color-mix(in srgb, #6366f1 10%, var(--surface)), color-mix(in srgb, #ec4899 8%, var(--surface)));border:1.5px dashed #6366f1;">
          <div style="display:flex;align-items:center;gap:1rem;">
            <div class="type-icon" style="width:48px;height:48px;background:linear-gradient(135deg,#4f46e5,#ec4899);color:#fff;">
              <i data-lucide="file-plus-2"></i>
            </div>
            <div>
              <div class="type-name" style="font-size:1.08rem;">Start from Blank Canvas</div>
              <div class="type-desc">Build your own survey, poll, or form from zero using all 36 colorful field types &amp; engine toggles.</div>
            </div>
          </div>
          <span class="btn btn-primary btn-sm" style="pointer-events:none;">Create Blank <i data-lucide="arrow-right"></i></span>
        </button>
      </div>
    </section>

    ${SURVEY_CATEGORIES.map((cat) => {
      const items = Object.values(TEMPLATES).filter((t) => t.category === cat.id);
      return `
        <section class="cat-block">
          <div class="cat-block-head">
            <span class="cat-dot" style="--cat-color:${cat.color}"></span>
            <div>
              <h2 class="section-title">${esc(cat.name)}</h2>
              <p class="section-sub">${esc(cat.description)}</p>
            </div>
          </div>
          <div class="type-grid" style="margin-bottom:0;">
            ${items.map((t) => `
              <button class="type-card" data-start-tpl="${t.id}" style="--card-accent:${t.color}">
                <div class="type-card-top">
                  <div class="type-icon"><i data-lucide="${t.icon}"></i></div>
                  <span class="type-arrow"><i data-lucide="arrow-right"></i></span>
                </div>
                <div class="type-name">${esc(t.name)}</div>
                <div class="type-desc">${esc(t.description)}</div>
                <div class="type-tag">
                  <i data-lucide="sparkles" style="width:12px;height:12px;"></i>
                  <span>${esc(t.tag)}</span>
                </div>
              </button>
            `).join('')}
          </div>
        </section>
      `;
    }).join('')}
  `;

  viewRoot.querySelectorAll('[data-start-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tplId = btn.dataset.startTpl;
      state.draft = createFormFromTemplate(tplId);
      state.draftIsNew = true;
      state.builderPreview = false;
      navigate(`#/build/${tplId}`);
    });
  });
}

// =========================================================
// 3. UNIVERSAL SURVEY BUILDER (7 CORE SWITCHES + AUDIENCE + BRANCHING)
// =========================================================
function renderBuilder() {
  const draft = state.draft;
  if (!draft) return;
  const tpl = getTemplateMeta(draft);
  const accent = draft.accentColor || tpl.color;
  const s = draft.settings;
  const a = draft.audience;

  if (state.builderPreview) {
    viewRoot.innerHTML = `
      <div class="builder-header">
        <div>
          <span class="badge badge-type" style="--card-accent:${accent}">Live Preview Mode</span>
          <h2 class="section-title" style="margin-top:0.3rem;">${esc(draft.title || 'Untitled Survey')}</h2>
        </div>
        <div class="action-group">
          <button class="btn btn-secondary" id="exit-preview-btn"><i data-lucide="pencil"></i> Back to Editor</button>
          <button class="btn btn-primary" id="publish-form-btn"><i data-lucide="cloud-upload"></i> ${state.draftIsNew ? 'Publish Live' : 'Save Changes'}</button>
        </div>
      </div>
      ${a.leakProtection ? renderWatermarkOverlay('preview.user@sni.org.in') : ''}
      <div class="fill-shell" style="--form-accent:${accent}">
        ${renderFormFieldsMarkup(draft, {}, true)}
      </div>
    `;
    document.getElementById('exit-preview-btn').addEventListener('click', () => {
      state.builderPreview = false;
      renderBuilder();
      refreshIcons();
    });
    document.getElementById('publish-form-btn').addEventListener('click', handlePublishDraft);
    return;
  }

  viewRoot.innerHTML = `
    <div class="builder-header">
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <a href="#/" class="icon-btn" title="Back to Hub"><i data-lucide="arrow-left"></i></a>
        <div>
          <span class="badge badge-type" style="--card-accent:${accent}">
            <i data-lucide="${tpl.icon}" style="width:13px;height:13px;"></i>
            ${esc(tpl.name)}
          </span>
          <h2 class="section-title" style="margin-top:0.2rem;">${state.draftIsNew ? 'Universal Survey Builder' : 'Edit Survey'}</h2>
        </div>
      </div>
      <div class="action-group">
        <button class="btn btn-secondary" id="toggle-preview-btn"><i data-lucide="eye"></i> Preview</button>
        <button class="btn btn-primary" id="publish-form-btn">
          <i data-lucide="cloud-upload"></i> ${state.draftIsNew ? 'Publish to Firebase' : 'Save Changes'}
        </button>
      </div>
    </div>

    <div class="builder-layout" style="--builder-accent:${accent}">
      <!-- Left: Header + Questions -->
      <div>
        <div class="card builder-hero-card">
          <input type="text" class="builder-title-input" id="draft-title" placeholder="Enter survey title..." value="${esc(draft.title)}" />
          <textarea class="builder-desc-input" id="draft-desc" rows="2" placeholder="Add instructions or context for respondents...">${esc(draft.description)}</textarea>
        </div>

        <div class="question-list">
          ${draft.questions.length === 0 ? `
            <div class="empty-state" style="padding:2rem 1.25rem;">
              <div class="empty-icon"><i data-lucide="sparkles"></i></div>
              <h3>Blank Canvas Ready</h3>
              <p class="muted-text small">Enter a title above, then click any of the 36 colorful field types below to add your first question!</p>
            </div>
          ` : draft.questions.map((q, idx) => renderBuilderQuestionCard(q, idx, draft)).join('')}
        </div>

        <div class="add-q-bar">
          <div class="palette-header">
            <div style="display:flex;align-items:center;gap:0.6rem;">
              <span class="add-q-bar-title" style="margin:0;">Add Question / Media Field</span>
              <span class="palette-count-badge">${QUESTION_TYPES.length} Types</span>
            </div>
            <input type="text" class="input" id="palette-search" placeholder="Filter field types..." style="max-width:210px;padding:0.38rem 0.7rem;font-size:0.82rem;" />
          </div>
          <div id="palette-groups-wrap">
            ${QUESTION_GROUPS.map((grp) => {
              const items = QUESTION_TYPES.filter((qt) => qt.group === grp.id);
              return `
                <div class="palette-group" style="--pg-color:${grp.color}">
                  <div class="palette-group-title">
                    <span class="palette-group-dot"></span>
                    <span>${esc(grp.name)} (${items.length})</span>
                  </div>
                  <div class="add-q-pills">
                    ${items.map((qt) => `
                      <button class="q-pill-color" data-add-q="${qt.id}" data-q-name="${esc(qt.label.toLowerCase())}" style="--pill-color:${qt.color}">
                        <i data-lucide="${qt.icon}"></i>
                        <span>${esc(qt.label)}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- Right: Login/Identity + 7 Core Engine Toggles + Audience & Privacy -->
      <aside class="settings-stack">
        <div class="card" style="border-top:4px solid #4285f4;">
          <label class="field-label" style="color:#2563eb;">Respondent Login &amp; Identity Options</label>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Require Google Sign-In</span>
              <span class="switch-hint">Users must sign in with Google to fill &amp; auto-record verified Gmail</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-google-req" ${s.requireGoogleLogin ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Auto-Capture Signed-In Gmail</span>
              <span class="switch-hint">If already logged into Google here, auto-picks Gmail silently (no prompt)</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-google-auto" ${s.autoCaptureGoogleSession !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Hide Name &amp; Group Fields</span>
              <span class="switch-hint">No Name / No Login form UI — pairs with Personalized Tracked Links (?u=gmail)</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-hide-id" ${s.hideIdentityFields ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
        </div>

        <div class="card">
          <label class="field-label">Core Engine Toggles</label>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Anonymous Mode</span>
              <span class="switch-hint">Unlinks name/email from answers; tracks only "Submitted"</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-anon" ${s.anonymous ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Quiz / Scoring Mode</span>
              <span class="switch-hint">Correct answers, marks, timer &amp; instant explanations</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-quiz" ${s.quizMode ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          ${s.quizMode ? `
            <div style="padding:0.45rem 0 0.65rem;border-bottom:1px solid var(--border);">
              <label class="field-label">Quiz Timer (minutes, 0 = no limit)</label>
              <input type="number" class="input" id="set-timer" min="0" max="180" value="${s.timerMinutes || 0}" />
            </div>
          ` : ''}

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Allow Upvoting / Ranking</span>
              <span class="switch-hint">Let members view &amp; upvote submitted ideas live</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-upvote" ${s.allowUpvoting ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Live Results Display</span>
              <span class="switch-hint">Show real-time charts immediately after submit</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-live-res" ${s.showLiveResults ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Require Voice / File</span>
              <span class="switch-hint">Enforce audio note or photo/PDF attachment</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-media" ${s.requireMedia ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div class="switch-row">
            <div class="switch-info">
              <span class="switch-title">Dynamic Branching (Logic)</span>
              <span class="switch-hint">Jump questions based on answers (If No → Go to Q5)</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-branch" ${s.enableBranching ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <div style="margin-top:0.75rem;">
            <label class="field-label">Recurring Schedule</label>
            <select class="select" id="set-recurring">
              ${RECURRING_OPTIONS.map((o) => `<option value="${o.id}" ${s.recurring === o.id ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
            </select>
            ${s.recurring !== 'none' ? `
              <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.5rem;">
                <span class="small muted-text">Active: <strong>${esc(draft.currentCycle)}</strong></span>
                <button class="btn btn-secondary btn-sm" id="btn-new-cycle">+ New Cycle</button>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="card">
          <label class="field-label">Target Audience &amp; Privacy</label>

          <label class="field-label" style="margin-top:0.5rem;">Target by Role</label>
          <select class="select" id="aud-role">
            ${TARGET_ROLES.map((r) => `<option value="${esc(r)}" ${a.targetRole === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
          </select>

          <label class="field-label" style="margin-top:0.75rem;">Target Groups / Units (comma-separated)</label>
          <input type="text" class="input" id="aud-groups" value="${esc((a.targetGroups || ['All Groups']).join(', '))}" placeholder="All Groups, Unit A, Unit B" />

          <label class="field-label" style="margin-top:0.75rem;">Expected Members Roster (Name, Group — 1 per line)</label>
          <textarea class="textarea" id="aud-roster" rows="3" placeholder="Ravi Kumar, Unit A&#10;Priya, Unit B">${esc(rosterToText(a.expectedRoster))}</textarea>
          <p class="switch-hint" style="margin-top:0.25rem;">Powers the Completion Tracker (Pending Members list)</p>

          <div class="switch-row" style="margin-top:0.5rem;">
            <div class="switch-info">
              <span class="switch-title">Leak Protection Watermark</span>
              <span class="switch-hint">Overlays user email/ID watermark on screen</span>
            </div>
            <label class="switch"><input type="checkbox" id="sw-leak" ${a.leakProtection ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
        </div>

        <div class="card">
          <label class="field-label">Theme &amp; Status</label>
          <div class="color-swatches" style="margin-bottom:0.85rem;">
            ${ACCENT_COLORS.map((c) => `
              <button class="swatch ${accent === c ? 'active' : ''}" data-color="${c}" style="background:${c}"></button>
            `).join('')}
          </div>

          <div class="switch-row">
            <span class="switch-title">Accepting Responses</span>
            <label class="switch"><input type="checkbox" id="sw-live" ${draft.status !== 'closed' ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>
          <div class="switch-row">
            <span class="switch-title">Allow Multiple Submissions</span>
            <label class="switch"><input type="checkbox" id="sw-multi" ${s.allowMultiple !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
          </div>

          <label class="field-label" style="margin-top:0.75rem;">Thank You Message</label>
          <textarea class="textarea" id="set-thanks" rows="2">${esc(s.thankYouMessage || '')}</textarea>
        </div>
      </aside>
    </div>
  `;

  bindBuilderEvents();
}

function renderBuilderQuestionCard(q, idx, draft) {
  const isQuiz = draft.settings.quizMode;
  const hasBranch = draft.settings.enableBranching;
  const hasOptions = ['radio', 'checkbox', 'dropdown', 'multi_tag', 'ranking'].includes(q.type);
  const canBranch = ['radio', 'dropdown', 'yes_no', 'true_false', 'agree_disagree'].includes(q.type);
  const qtMeta = QUESTION_TYPES.find((t) => t.id === q.type) || QUESTION_TYPES[0];
  const branchValues = q.type === 'yes_no' ? ['Yes', 'No']
    : q.type === 'true_false' ? ['True', 'False']
    : q.type === 'agree_disagree' ? ['Agree', 'Disagree']
    : (q.options || []);
  const laterQuestions = draft.questions.slice(idx + 1);

  return `
    <div class="q-card" data-q-idx="${idx}" style="--q-accent:${qtMeta.color}">
      <div class="q-card-top">
        <span class="q-num">Q${idx + 1}</span>
        <input type="text" class="input" data-q-label="${idx}" placeholder="Write your question here..." value="${esc(q.label)}" />
        <select class="select" data-q-type="${idx}">
          ${QUESTION_TYPES.map((qt) => `<option value="${qt.id}" ${q.type === qt.id ? 'selected' : ''}>${esc(qt.label)}</option>`).join('')}
        </select>
      </div>

      ${hasOptions ? `
        <div class="option-list">
          ${(q.options || []).map((opt, oIdx) => `
            <div class="option-row">
              <span class="option-marker ${q.type === 'checkbox' ? 'square' : ''}"></span>
              <input type="text" class="input" data-opt-input="${idx}:${oIdx}" value="${esc(opt)}" placeholder="Option ${oIdx + 1}" />
              ${isQuiz && q.type !== 'checkbox' ? `
                <button class="quiz-correct-btn ${q.correctOption === opt && opt !== '' ? 'is-correct' : ''}" data-set-correct="${idx}:${oIdx}">
                  ${q.correctOption === opt && opt !== '' ? '✓ Correct' : 'Set Answer'}
                </button>
              ` : ''}
              <button class="icon-btn" data-del-opt="${idx}:${oIdx}"><i data-lucide="x"></i></button>
            </div>
          `).join('')}
        </div>
        <button class="btn btn-ghost btn-sm" data-add-opt="${idx}"><i data-lucide="plus"></i> Add Option</button>
      ` : ''}

      ${q.type === 'scale' ? `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:0.5rem;margin-top:0.4rem;">
          <div><label class="field-label">Min</label><input type="number" class="input" data-scale-min="${idx}" value="${q.scaleMin ?? 0}" min="0" max="1" /></div>
          <div><label class="field-label">Max</label><input type="number" class="input" data-scale-max="${idx}" value="${q.scaleMax ?? 10}" min="3" max="10" /></div>
          <div><label class="field-label">Low Label</label><input type="text" class="input" data-scale-minlbl="${idx}" value="${esc(q.scaleMinLabel || '')}" /></div>
          <div><label class="field-label">High Label</label><input type="text" class="input" data-scale-maxlbl="${idx}" value="${esc(q.scaleMaxLabel || '')}" /></div>
        </div>
      ` : ''}

      ${q.type === 'voice_note' ? `<div class="muted-text small">🎙️ Respondent can record an audio voice note directly in browser</div>` : ''}
      ${q.type === 'file_upload' ? `<div class="muted-text small">📎 Respondent can upload a Photo or PDF attachment</div>` : ''}

      ${isQuiz && hasOptions && q.type !== 'checkbox' ? `
        <div style="margin-top:0.65rem;">
          <label class="field-label">Instant Answer Explanation (shown after submit)</label>
          <input type="text" class="input" data-q-exp="${idx}" value="${esc(q.explanation || '')}" placeholder="Explain why the correct answer is right..." />
        </div>
      ` : ''}

      ${hasBranch && canBranch ? `
        <div class="branch-box">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="field-label" style="margin:0;">Dynamic Branching Rules</span>
            <button class="btn btn-ghost btn-sm" data-add-rule="${idx}"><i data-lucide="git-branch"></i> + Add Jump Rule</button>
          </div>
          ${(q.branchRules || []).map((rule, rIdx) => `
            <div class="branch-row">
              <span>If Answer ==</span>
              <select class="select" data-rule-val="${idx}:${rIdx}">
                <option value="">-- pick answer --</option>
                ${branchValues.map((v) => `<option value="${esc(v)}" ${rule.whenValue === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
              </select>
              <span>→ Jump to</span>
              <select class="select" data-rule-jump="${idx}:${rIdx}">
                <option value="">-- next question --</option>
                ${laterQuestions.map((lq, lIdx) => `<option value="${lq.id}" ${rule.jumpTo === lq.id ? 'selected' : ''}>Q${idx + 2 + lIdx}: ${esc((lq.label || 'Untitled').slice(0, 26))}</option>`).join('')}
                <option value="__END__" ${rule.jumpTo === '__END__' ? 'selected' : ''}>End Survey &amp; Submit</option>
              </select>
              <button class="icon-btn" data-del-rule="${idx}:${rIdx}"><i data-lucide="x"></i></button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="q-card-footer">
        <div style="display:flex;align-items:center;gap:1rem;">
          <label class="toggle-label">
            <input type="checkbox" data-q-req="${idx}" ${q.required ? 'checked' : ''} /> Required
          </label>
          ${isQuiz && hasOptions && q.type !== 'checkbox' ? `
            <label class="toggle-label">
              Points: <input type="number" class="input" style="width:66px;padding:0.25rem 0.45rem;" min="1" max="100" data-q-pts="${idx}" value="${q.points || 1}" />
            </label>
          ` : ''}
        </div>
        <div class="action-group">
          <button class="icon-btn" data-move-q="${idx}:up" title="Move Up"><i data-lucide="arrow-up"></i></button>
          <button class="icon-btn" data-move-q="${idx}:down" title="Move Down"><i data-lucide="arrow-down"></i></button>
          <button class="icon-btn" data-dup-q="${idx}" title="Duplicate"><i data-lucide="copy"></i></button>
          <button class="icon-btn" data-del-q="${idx}" title="Delete" style="color:var(--danger)"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    </div>
  `;
}

function bindBuilderEvents() {
  const draft = state.draft;
  const rerender = () => { renderBuilder(); refreshIcons(); };

  document.getElementById('draft-title').addEventListener('input', (e) => { draft.title = e.target.value; });
  document.getElementById('draft-desc').addEventListener('input', (e) => { draft.description = e.target.value; });

  // Login & Identity Options
  document.getElementById('sw-google-req').addEventListener('change', (e) => { draft.settings.requireGoogleLogin = e.target.checked; });
  document.getElementById('sw-google-auto').addEventListener('change', (e) => { draft.settings.autoCaptureGoogleSession = e.target.checked; });
  document.getElementById('sw-hide-id').addEventListener('change', (e) => { draft.settings.hideIdentityFields = e.target.checked; });

  const paletteSearch = document.getElementById('palette-search');
  if (paletteSearch) {
    paletteSearch.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      viewRoot.querySelectorAll('.q-pill-color').forEach((btn) => {
        btn.style.display = (!q || (btn.dataset.qName || '').includes(q)) ? '' : 'none';
      });
    });
  }

  // 7 Core Toggles
  document.getElementById('sw-anon').addEventListener('change', (e) => { draft.settings.anonymous = e.target.checked; });
  document.getElementById('sw-quiz').addEventListener('change', (e) => { draft.settings.quizMode = e.target.checked; rerender(); });
  const timerInp = document.getElementById('set-timer');
  if (timerInp) timerInp.addEventListener('input', (e) => { draft.settings.timerMinutes = Math.max(0, parseInt(e.target.value, 10) || 0); });
  document.getElementById('sw-upvote').addEventListener('change', (e) => { draft.settings.allowUpvoting = e.target.checked; });
  document.getElementById('sw-live-res').addEventListener('change', (e) => { draft.settings.showLiveResults = e.target.checked; });
  document.getElementById('sw-media').addEventListener('change', (e) => { draft.settings.requireMedia = e.target.checked; });
  document.getElementById('sw-branch').addEventListener('change', (e) => { draft.settings.enableBranching = e.target.checked; rerender(); });

  document.getElementById('set-recurring').addEventListener('change', (e) => {
    draft.settings.recurring = e.target.value;
    draft.currentCycle = getDefaultCycleLabel(e.target.value);
    if (!draft.cycles.includes(draft.currentCycle)) draft.cycles.push(draft.currentCycle);
    rerender();
  });

  const newCycleBtn = document.getElementById('btn-new-cycle');
  if (newCycleBtn) {
    newCycleBtn.addEventListener('click', () => {
      const next = prompt('Enter new cycle name (e.g., 2027-01 or Week 2):', `Cycle ${(draft.cycles?.length || 1) + 1}`);
      if (!next || !next.trim()) return;
      draft.currentCycle = next.trim();
      if (!draft.cycles.includes(draft.currentCycle)) draft.cycles.push(draft.currentCycle);
      rerender();
    });
  }

  // Audience & Privacy
  document.getElementById('aud-role').addEventListener('change', (e) => { draft.audience.targetRole = e.target.value; });
  document.getElementById('aud-groups').addEventListener('input', (e) => {
    draft.audience.targetGroups = e.target.value.split(',').map((g) => g.trim()).filter(Boolean);
  });
  document.getElementById('aud-roster').addEventListener('input', (e) => {
    draft.audience.expectedRoster = parseRosterText(e.target.value);
  });
  document.getElementById('sw-leak').addEventListener('change', (e) => { draft.audience.leakProtection = e.target.checked; });

  // Theme & Status
  viewRoot.querySelectorAll('[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => { draft.accentColor = btn.dataset.color; rerender(); });
  });
  document.getElementById('sw-live').addEventListener('change', (e) => { draft.status = e.target.checked ? 'live' : 'closed'; });
  document.getElementById('sw-multi').addEventListener('change', (e) => { draft.settings.allowMultiple = e.target.checked; });
  document.getElementById('set-thanks').addEventListener('input', (e) => { draft.settings.thankYouMessage = e.target.value; });

  // Questions
  viewRoot.querySelectorAll('[data-add-q]').forEach((btn) => {
    btn.addEventListener('click', () => { draft.questions.push(createQuestion(btn.dataset.addQ)); rerender(); });
  });
  viewRoot.querySelectorAll('[data-q-label]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.qLabel].label = e.target.value; });
  });
  viewRoot.querySelectorAll('[data-q-type]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const q = draft.questions[+sel.dataset.qType];
      q.type = e.target.value;
      if (['radio', 'checkbox', 'dropdown', 'multi_tag', 'ranking'].includes(q.type) && (!q.options || !q.options.length)) {
        q.options = ['Option 1', 'Option 2'];
      }
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-q-req]').forEach((chk) => {
    chk.addEventListener('change', (e) => { draft.questions[+chk.dataset.qReq].required = e.target.checked; });
  });
  viewRoot.querySelectorAll('[data-q-pts]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.qPts].points = Math.max(1, parseInt(e.target.value, 10) || 1); });
  });
  viewRoot.querySelectorAll('[data-q-exp]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.qExp].explanation = e.target.value; });
  });

  // Scale
  viewRoot.querySelectorAll('[data-scale-min]').forEach((inp) => { inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMin].scaleMin = parseInt(e.target.value, 10) || 0; }); });
  viewRoot.querySelectorAll('[data-scale-max]').forEach((inp) => { inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMax].scaleMax = parseInt(e.target.value, 10) || 10; }); });
  viewRoot.querySelectorAll('[data-scale-minlbl]').forEach((inp) => { inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMinlbl].scaleMinLabel = e.target.value; }); });
  viewRoot.querySelectorAll('[data-scale-maxlbl]').forEach((inp) => { inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMaxlbl].scaleMaxLabel = e.target.value; }); });

  // Options
  viewRoot.querySelectorAll('[data-opt-input]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const [qi, oi] = inp.dataset.optInput.split(':').map(Number);
      const oldVal = draft.questions[qi].options[oi];
      draft.questions[qi].options[oi] = e.target.value;
      if (draft.questions[qi].correctOption === oldVal) draft.questions[qi].correctOption = e.target.value;
    });
  });
  viewRoot.querySelectorAll('[data-set-correct]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qi, oi] = btn.dataset.setCorrect.split(':').map(Number);
      draft.questions[qi].correctOption = draft.questions[qi].options[oi];
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-add-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = +btn.dataset.addOpt;
      draft.questions[qi].options.push(`Option ${draft.questions[qi].options.length + 1}`);
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-del-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qi, oi] = btn.dataset.delOpt.split(':').map(Number);
      if (draft.questions[qi].options.length <= 1) return;
      draft.questions[qi].options.splice(oi, 1);
      rerender();
    });
  });

  // Branching rules
  viewRoot.querySelectorAll('[data-add-rule]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = +btn.dataset.addRule;
      draft.questions[qi].branchRules = draft.questions[qi].branchRules || [];
      draft.questions[qi].branchRules.push({ whenValue: '', jumpTo: '' });
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-rule-val]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const [qi, ri] = sel.dataset.ruleVal.split(':').map(Number);
      draft.questions[qi].branchRules[ri].whenValue = e.target.value;
    });
  });
  viewRoot.querySelectorAll('[data-rule-jump]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const [qi, ri] = sel.dataset.ruleJump.split(':').map(Number);
      draft.questions[qi].branchRules[ri].jumpTo = e.target.value;
    });
  });
  viewRoot.querySelectorAll('[data-del-rule]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qi, ri] = btn.dataset.delRule.split(':').map(Number);
      draft.questions[qi].branchRules.splice(ri, 1);
      rerender();
    });
  });

  // Move / Dup / Del
  viewRoot.querySelectorAll('[data-move-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qiStr, dir] = btn.dataset.moveQ.split(':');
      const qi = +qiStr;
      const target = dir === 'up' ? qi - 1 : qi + 1;
      if (target < 0 || target >= draft.questions.length) return;
      [draft.questions[qi], draft.questions[target]] = [draft.questions[target], draft.questions[qi]];
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-dup-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = +btn.dataset.dupQ;
      const copy = JSON.parse(JSON.stringify(draft.questions[qi]));
      copy.id = uid('q');
      draft.questions.splice(qi + 1, 0, copy);
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-del-q]').forEach((btn) => {
    btn.addEventListener('click', () => { draft.questions.splice(+btn.dataset.delQ, 1); rerender(); });
  });

  document.getElementById('toggle-preview-btn').addEventListener('click', () => { state.builderPreview = true; rerender(); });
  document.getElementById('publish-form-btn').addEventListener('click', handlePublishDraft);
}

async function handlePublishDraft() {
  const draft = state.draft;
  if (!draft.title.trim()) { showToast('Please enter a survey title', 'error'); return; }
  if (!draft.questions.length) { showToast('Add at least one question', 'error'); return; }
  if (draft.questions.some((q) => !q.label.trim())) { showToast('Fill in all question labels', 'error'); return; }

  try {
    const saved = await saveFormToCloud(draft);
    state.draft = null;
    showToast('Published live to Firebase!', 'success');
    navigate('#/');
    setTimeout(() => openShareModal(saved), 250);
  } catch (err) {
    console.error(err);
    showToast('Failed to publish to Firebase', 'error');
  }
}

// =========================================================
// 4. RESPONDENT FILL / VOTE VIEW (WATERMARK, TIMER, BRANCHING, VOICE/FILE, UPVOTING)
// =========================================================
function resetFillState(formId) {
  clearQuizTimer();
  state.fillFormId = formId;
  state.fillAnswers = {};
  state.fillRespondent = { name: '', group: '' };
  state.fillSubmittedId = null;
  state.fillQuizResult = null;
  state.quizSecondsLeft = 0;
}

function renderWatermarkOverlay(identity) {
  const stamp = `${identity || 'CONFIDENTIAL'} • ${new Date().toLocaleDateString()}`;
  return `
    <div class="watermark-overlay" aria-hidden="true">
      ${Array.from({ length: 15 }).map(() => `<div class="watermark-stamp">${esc(stamp)}</div>`).join('')}
    </div>
  `;
}

function renderFillView(formId) {
  const raw = state.forms.find((f) => f.id === formId);
  if (!raw) {
    viewRoot.innerHTML = renderNotFound('Survey not found', 'This link may be invalid or still syncing from Firebase.');
    return;
  }
  const form = normalizeForm(raw);
  if (state.fillFormId !== form.id) resetFillState(form.id);

  const tpl = getTemplateMeta(form);
  const accent = form.accentColor || tpl.color;
  const s = form.settings;
  const a = form.audience;

  // Start quiz timer if needed
  if (s.quizMode && s.timerMinutes > 0 && state.fillSubmittedId !== form.id && !state.quizTimerInterval && state.quizSecondsLeft === 0) {
    state.quizSecondsLeft = s.timerMinutes * 60;
    state.quizTimerInterval = setInterval(() => {
      state.quizSecondsLeft--;
      const el = document.getElementById('quiz-timer-val');
      const bar = document.getElementById('quiz-timer-bar');
      if (el) el.textContent = formatSeconds(state.quizSecondsLeft);
      if (bar && state.quizSecondsLeft <= 30) bar.classList.add('urgent');
      if (state.quizSecondsLeft <= 0) {
        clearQuizTimer();
        showToast('Time is up! Auto-submitting your quiz...', 'error');
        handleSubmitResponse(form, true);
      }
    }, 1000);
  }

  if (form.status === 'closed') {
    clearQuizTimer();
    viewRoot.innerHTML = `
      <div class="fill-shell">
        <div class="submitted-card" style="border-top-color:var(--danger);">
          <div class="submitted-icon" style="background:var(--danger-soft);color:var(--danger);"><i data-lucide="lock"></i></div>
          <h2>${esc(form.title)}</h2>
          <p class="muted-text" style="margin:0.6rem 0 1.25rem;">This survey is currently closed.</p>
          <a href="#/" class="btn btn-secondary">Back to Survey Zone</a>
        </div>
      </div>
    `;
    return;
  }

  // Submitted screen
  if (state.fillSubmittedId === form.id) {
    clearQuizTimer();
    const resps = getResponsesFor(form.id, form.currentCycle);
    viewRoot.innerHTML = `
      <div class="fill-shell" style="--form-accent:${accent}">
        <div class="submitted-card">
          <div class="submitted-icon"><i data-lucide="check-circle-2"></i></div>
          <h2>${esc(s.thankYouMessage || 'Thank you! Your response has been recorded.')}</h2>
          <p class="muted-text" style="margin-top:0.4rem;">${esc(form.title)} ${s.recurring !== 'none' ? `(${esc(form.currentCycle)})` : ''}</p>

          ${state.fillQuizResult ? `
            <div class="quiz-score-pill">
              <i data-lucide="award"></i>
              <span>Score: ${state.fillQuizResult.earned} / ${state.fillQuizResult.total} (${state.fillQuizResult.pct}%)</span>
            </div>
            <div class="quiz-review-card">
              ${state.fillQuizResult.breakdown.map((item, idx) => `
                <div class="quiz-review-item ${item.isCorrect ? 'correct' : 'wrong'}">
                  <div style="font-weight:700;">${idx + 1}. ${esc(item.label)}</div>
                  <div class="small" style="margin-top:0.25rem;">
                    Your answer: <strong>${esc(item.given || 'Not answered')}</strong> &bull;
                    Correct: <strong>${esc(item.correct)}</strong>
                  </div>
                  ${item.explanation ? `<div class="small muted-text" style="margin-top:0.3rem;">💡 ${esc(item.explanation)}</div>` : ''}
                </div>
              `).join('')}
            </div>
          ` : ''}

          <div style="display:flex;justify-content:center;gap:0.65rem;flex-wrap:wrap;margin-top:1.25rem;">
            ${s.allowMultiple !== false ? `<button class="btn btn-primary" id="submit-another-btn"><i data-lucide="rotate-ccw"></i> Submit Another</button>` : ''}
            <a href="#/results/${form.id}" class="btn btn-secondary"><i data-lucide="bar-chart-2"></i> View Analytics</a>
            <a href="#/" class="btn btn-ghost">Back to Hub</a>
          </div>
        </div>

        ${s.showLiveResults ? `
          <div style="margin-top:1.5rem;">
            <div class="section-head">
              <div>
                <h3 class="section-title">Live Results (${resps.length} responses)</h3>
                <p class="section-sub">Updates automatically in real time</p>
              </div>
            </div>
            ${renderChoiceBarsOnly(form, resps)}
          </div>
        ` : ''}

        ${s.allowUpvoting ? renderUpvoteBoardSection(form, resps) : ''}
      </div>
    `;

    const againBtn = document.getElementById('submit-another-btn');
    if (againBtn) {
      againBtn.addEventListener('click', () => {
        resetFillState(form.id);
        renderFillView(form.id);
        refreshIcons();
      });
    }
    bindUpvoteButtons();
    return;
  }

  // Google Sign-In Gate (when Require Google Login is ticked ON)
  if (s.requireGoogleLogin && !state.authUser) {
    viewRoot.innerHTML = `
      <div class="fill-shell" style="--form-accent:${accent}">
        <div class="google-gate-card">
          <div class="empty-icon" style="margin:0 auto 1rem;background:rgba(66,133,244,0.12);color:#4285f4;">
            <i data-lucide="shield-check"></i>
          </div>
          <span class="badge badge-type" style="--card-accent:${accent}">${esc(tpl.name)}</span>
          <h1 class="fill-title" style="margin-top:0.6rem;">${esc(form.title)}</h1>
          <p class="muted-text" style="max-width:440px;margin:0.5rem auto 1.4rem;">
            Please sign in with your Google account to access and submit this survey. Your verified Gmail will be recorded automatically.
          </p>
          <button class="google-btn" id="gate-google-signin">
            <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>
            <span>Continue with Google</span>
          </button>
        </div>
      </div>
    `;
    document.getElementById('gate-google-signin').addEventListener('click', async () => {
      try {
        const u = await signInWithGoogle();
        showToast(`Signed in as ${u.email}`, 'success');
      } catch (err) {
        console.error(err);
        showToast('Google Sign-In failed or popup blocked', 'error');
      }
    });
    return;
  }

  // Auto-resolve respondent identity from Google session or Personalized Tracked Link (?u=email)
  if (!state.fillRespondent.name) {
    if (state.authUser && (s.requireGoogleLogin || s.autoCaptureGoogleSession !== false)) {
      state.fillRespondent.name = state.authUser.email || state.authUser.displayName || '';
    } else if (state.trackedUserParam) {
      state.fillRespondent.name = state.trackedUserParam;
    }
  }

  const respsForUpvote = s.allowUpvoting ? getResponsesFor(form.id, form.currentCycle) : [];

  viewRoot.innerHTML = `
    ${a.leakProtection ? renderWatermarkOverlay(state.fillRespondent.name || 'CONFIDENTIAL SURVEY') : ''}
    <div class="fill-shell watermark-stage" style="--form-accent:${accent}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem;">
        <a href="#/" class="btn btn-ghost btn-sm"><i data-lucide="arrow-left"></i> Survey Zone</a>
        <div class="action-group">
          <button class="btn btn-secondary btn-sm" id="fill-share-btn"><i data-lucide="share-2"></i> Share</button>
          <a href="#/results/${form.id}" class="btn btn-secondary btn-sm"><i data-lucide="bar-chart-2"></i> Analytics</a>
        </div>
      </div>

      ${s.quizMode && s.timerMinutes > 0 ? `
        <div class="quiz-timer-bar ${state.quizSecondsLeft <= 30 ? 'urgent' : ''}" id="quiz-timer-bar">
          <span style="display:inline-flex;align-items:center;gap:0.45rem;"><i data-lucide="timer"></i> Quiz Timer Active</span>
          <span class="mono" id="quiz-timer-val" style="font-size:1.05rem;">${formatSeconds(state.quizSecondsLeft)}</span>
        </div>
      ` : ''}

      ${renderFormFieldsMarkup(form, state.fillAnswers, false)}

      <div style="display:flex;justify-content:flex-end;gap:0.75rem;margin-top:1.25rem;">
        <button class="btn btn-primary btn-lg" id="submit-response-btn" style="background:${accent};">
          <i data-lucide="send"></i>
          <span>${form.templateId === 'live_poll' ? 'Cast Vote' : (s.quizMode ? 'Submit Quiz' : 'Submit Response')}</span>
        </button>
      </div>

      ${s.allowUpvoting && respsForUpvote.length ? renderUpvoteBoardSection(form, respsForUpvote) : ''}
    </div>
  `;

  document.getElementById('fill-share-btn').addEventListener('click', () => openShareModal(form));
  bindFillInputs(form);
  bindUpvoteButtons();
  document.getElementById('submit-response-btn').addEventListener('click', () => handleSubmitResponse(form, false));
}

function renderFormFieldsMarkup(form, answers, isPreview) {
  const tpl = getTemplateMeta(form);
  const accent = form.accentColor || tpl.color;
  const s = form.settings || {};
  const a = form.audience || {};
  const visibleItems = s.enableBranching
    ? getVisibleQuestions(form, answers)
    : (form.questions || []).map((q, i) => ({ q, originalIndex: i }));

  const groups = (a.targetGroups || ['All Groups']).filter(Boolean);
  const dis = isPreview ? 'disabled' : '';

  return `
    <div class="fill-header-card" style="--form-accent:${accent}">
      <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
        <span class="badge badge-type" style="--card-accent:${accent}">
          <i data-lucide="${tpl.icon}" style="width:13px;height:13px;"></i> ${esc(tpl.name)}
        </span>
        ${a.targetRole && a.targetRole !== 'All Members' ? `<span class="f-pill"><i data-lucide="users"></i> ${esc(a.targetRole)}</span>` : ''}
        ${s.recurring !== 'none' ? `<span class="f-pill"><i data-lucide="repeat"></i> ${esc(form.currentCycle)}</span>` : ''}
        ${s.anonymous ? `<span class="f-pill"><i data-lucide="eye-off"></i> Anonymous Protected</span>` : ''}
        ${a.leakProtection ? `<span class="f-pill"><i data-lucide="shield"></i> Watermark Active</span>` : ''}
      </div>
      <h1 class="fill-title">${esc(form.title || 'Untitled Survey')}</h1>
      ${form.description ? `<p class="fill-desc">${esc(form.description)}</p>` : ''}
    </div>

    <!-- Verified Google Banner (when Google Login is active) -->
    ${!isPreview && state.authUser && (s.requireGoogleLogin || s.autoCaptureGoogleSession !== false) && !s.hideIdentityFields ? `
      <div class="verified-google-strip">
        <div style="display:flex;align-items:center;gap:0.6rem;">
          ${state.authUser.photoURL ? `<img class="auth-avatar" src="${esc(state.authUser.photoURL)}" alt="" />` : '<i data-lucide="check-circle-2" style="color:var(--success);"></i>'}
          <div>
            <div style="font-size:0.84rem;font-weight:700;">Signed in as ${esc(state.authUser.displayName || state.authUser.email)}</div>
            <div class="small muted-text">${esc(state.authUser.email)}</div>
          </div>
        </div>
        <span class="badge badge-live">Verified Gmail ✓</span>
      </div>
    ` : ''}

    <!-- Respondent Identity / Group Strip (hidden when Hide Name & Group Fields is ticked ON) -->
    ${!s.hideIdentityFields ? `
    <div class="fill-q-card">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
        <div>
          <label class="field-label">${s.anonymous ? 'Your Name / Email (Completion Tracking Only)' : 'Your Name / Email'}</label>
          <input type="text" class="input" id="resp-name" value="${esc(state.fillRespondent.name)}" placeholder="e.g., Ravi Kumar or email" ${dis} />
        </div>
        <div>
          <label class="field-label">Group / Unit</label>
          ${groups.length > 1 || (groups.length === 1 && groups[0] !== 'All Groups') ? `
            <select class="select" id="resp-group" ${dis}>
              <option value="">-- Select Group / Unit --</option>
              ${groups.map((g) => `<option value="${esc(g)}" ${state.fillRespondent.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
            </select>
          ` : `
            <input type="text" class="input" id="resp-group" value="${esc(state.fillRespondent.group)}" placeholder="e.g., Unit A / North Zone" ${dis} />
          `}
        </div>
      </div>
      ${s.anonymous ? `<p class="switch-hint" style="margin-top:0.45rem;">🔒 Anonymous Mode ON: Your identity is stored ONLY as a separate "Submitted" checkmark and is never linked to your answers below.</p>` : ''}
    </div>
    ` : ''}

    ${visibleItems.map(({ q, originalIndex }) => {
      const val = answers[q.id];
      if (q.type === 'section_header') {
        return `<div class="section-divider-card"><h3>${esc(q.label || 'Section')}</h3></div>`;
      }
      return `
        <div class="fill-q-card">
          <label class="fill-q-label">
            ${originalIndex + 1}. ${esc(q.label || 'Untitled Question')}
            ${q.required ? '<span class="req-star">*</span>' : ''}
          </label>
          ${renderQuestionInput(q, val, isPreview)}
        </div>
      `;
    }).join('')}

    ${s.requireMedia && !(form.questions || []).some((q) => q.type === 'voice_note' || q.type === 'file_upload') ? `
      <div class="fill-q-card">
        <label class="fill-q-label">Required Attachment (Voice Note or Photo/PDF) <span class="req-star">*</span></label>
        ${renderQuestionInput({ id: '__required_media__', type: 'file_upload' }, answers['__required_media__'], isPreview)}
      </div>
    ` : ''}
  `;
}

function renderQuestionInput(q, val, isPreview) {
  const dis = isPreview ? 'disabled' : '';
  if (q.type === 'short_text' || q.type === 'full_name' || q.type === 'address') {
    const ph = q.type === 'full_name' ? 'Enter full name...' : q.type === 'address' ? 'Street, City, Area...' : 'Type your answer...';
    return `<input type="text" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="${ph}" ${dis} />`;
  }
  if (q.type === 'email') {
    return `<input type="email" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="name@gmail.com" ${dis} />`;
  }
  if (q.type === 'phone') {
    return `<input type="tel" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="+91 98765 43210" ${dis} />`;
  }
  if (q.type === 'number' || q.type === 'duration') {
    return `<input type="number" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="${q.type === 'duration' ? 'Hours / Minutes...' : 'Enter a number...'}" ${dis} />`;
  }
  if (q.type === 'website') {
    return `<input type="url" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="https://example.com" ${dis} />`;
  }
  if (q.type === 'long_text') {
    return `<textarea class="textarea" data-ans="${q.id}" placeholder="Write your response..." ${dis}>${esc(val || '')}</textarea>`;
  }
  if (q.type === 'date') {
    return `<input type="date" class="input" data-ans="${q.id}" value="${esc(val || '')}" ${dis} />`;
  }
  if (q.type === 'time') {
    return `<input type="time" class="input" data-ans="${q.id}" value="${esc(val || '')}" ${dis} />`;
  }
  if (q.type === 'datetime') {
    return `<input type="datetime-local" class="input" data-ans="${q.id}" value="${esc(val || '')}" ${dis} />`;
  }
  if (q.type === 'date_range') {
    const [from, to] = String(val || '|').split('|');
    return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;">
        <div><label class="field-label">From</label><input type="date" class="input" data-daterange-from="${q.id}" value="${esc(from || '')}" ${dis} /></div>
        <div><label class="field-label">To</label><input type="date" class="input" data-daterange-to="${q.id}" value="${esc(to || '')}" ${dis} /></div>
      </div>
    `;
  }
  if (q.type === 'location') {
    return `
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <input type="text" class="input" style="flex:1;" data-ans="${q.id}" value="${esc(val || '')}" placeholder="Enter location or tap GPS..." ${dis} />
        <button type="button" class="btn btn-secondary btn-sm" data-gps-btn="${q.id}" ${dis}><i data-lucide="map-pin"></i> Use GPS</button>
      </div>
    `;
  }
  if (q.type === 'color_pick') {
    return `
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <input type="color" data-ans="${q.id}" value="${esc(val || '#4f46e5')}" style="width:52px;height:40px;border:none;border-radius:8px;cursor:pointer;" ${dis} />
        <span class="mono">${esc(val || '#4f46e5')}</span>
      </div>
    `;
  }
  if (q.type === 'true_false' || q.type === 'agree_disagree') {
    const pair = q.type === 'true_false' ? ['True', 'False'] : ['Agree', 'Disagree'];
    return `
      <div class="yesno-row">
        <button type="button" class="yesno-btn ${val === pair[0] ? 'active' : ''}" data-yesno="${q.id}:${pair[0]}" ${dis}>${pair[0]}</button>
        <button type="button" class="yesno-btn ${val === pair[1] ? 'active' : ''}" data-yesno="${q.id}:${pair[1]}" ${dis}>${pair[1]}</button>
      </div>
    `;
  }
  if (q.type === 'thumbs') {
    return `
      <div class="yesno-row">
        <button type="button" class="yesno-btn ${val === 'Thumbs Up' ? 'active' : ''}" data-yesno="${q.id}:Thumbs Up" ${dis}>👍 Thumbs Up</button>
        <button type="button" class="yesno-btn ${val === 'Thumbs Down' ? 'active' : ''}" data-yesno="${q.id}:Thumbs Down" ${dis}>👎 Thumbs Down</button>
      </div>
    `;
  }
  if (q.type === 'heart_rating') {
    const num = Number(val) || 0;
    return `<div class="star-row">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn heart-btn ${num >= n ? 'active' : ''}" data-star="${q.id}:${n}" ${dis}>♥</button>`).join('')}</div>`;
  }
  if (q.type === 'slider') {
    const num = val !== undefined && val !== '' ? Number(val) : 50;
    return `
      <div>
        <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:0.4rem;">
          <span class="small muted-text">0%</span>
          <span style="color:var(--form-accent,var(--primary));font-size:1.1rem;" id="slider_val_${q.id}">${num}%</span>
          <span class="small muted-text">100%</span>
        </div>
        <input type="range" class="range-slider" min="0" max="100" value="${num}" data-slider="${q.id}" ${dis} />
      </div>
    `;
  }
  if (q.type === 'likert' || q.type === 'confidence') {
    const opts = q.type === 'likert' ? LIKERT_OPTIONS : CONFIDENCE_OPTIONS;
    return `
      <div class="likert-grid">
        ${opts.map((o) => `<button type="button" class="likert-btn ${val === o ? 'active' : ''}" data-yesno="${q.id}:${esc(o)}" ${dis}>${esc(o)}</button>`).join('')}
      </div>
    `;
  }
  if (q.type === 'multi_tag') {
    const arr = Array.isArray(val) ? val : [];
    return `
      <div class="tag-chip-row">
        ${(q.options || []).map((opt) => `<button type="button" class="tag-chip ${arr.includes(opt) ? 'active' : ''}" data-tag-toggle="${q.id}:::${esc(opt)}" ${dis}>${esc(opt)}</button>`).join('')}
      </div>
    `;
  }
  if (q.type === 'ranking') {
    const list = Array.isArray(val) && val.length ? val : [...(q.options || [])];
    return `
      <div>
        ${list.map((item, i) => `
          <div class="rank-item">
            <span><strong>#${i + 1}</strong> ${esc(item)}</span>
            <div class="action-group">
              <button type="button" class="icon-btn" data-rank-move="${q.id}:${i}:up" ${dis}><i data-lucide="arrow-up"></i></button>
              <button type="button" class="icon-btn" data-rank-move="${q.id}:${i}:down" ${dis}><i data-lucide="arrow-down"></i></button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }
  if (q.type === 'signature') {
    return `
      <div>
        <canvas class="sig-canvas" id="sig_${q.id}" data-sig-canvas="${q.id}" width="600" height="150"></canvas>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.4rem;">
          <span class="small muted-text">${val ? 'Signature captured ✓' : 'Draw your signature above'}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-sig-clear="${q.id}" ${dis}>Clear</button>
        </div>
      </div>
    `;
  }
  if (q.type === 'consent_box') {
    return `
      <label class="choice-option ${val === 'Agreed' ? 'selected' : ''}">
        <input type="checkbox" data-consent="${q.id}" ${val === 'Agreed' ? 'checked' : ''} ${dis} />
        <span>Yes, I agree &amp; confirm</span>
      </label>
    `;
  }
  if (q.type === 'dropdown') {
    return `
      <select class="select" data-ans-branch="${q.id}" ${dis}>
        <option value="">-- Select an option --</option>
        ${(q.options || []).map((opt) => `<option value="${esc(opt)}" ${val === opt ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
      </select>
    `;
  }
  if (q.type === 'radio') {
    return (q.options || []).map((opt) => `
      <label class="choice-option ${val === opt ? 'selected' : ''}">
        <input type="radio" name="q_${q.id}" value="${esc(opt)}" data-radio="${q.id}" ${val === opt ? 'checked' : ''} ${dis} />
        <span>${esc(opt)}</span>
      </label>
    `).join('');
  }
  if (q.type === 'checkbox') {
    const arr = Array.isArray(val) ? val : [];
    return (q.options || []).map((opt) => `
      <label class="choice-option ${arr.includes(opt) ? 'selected' : ''}">
        <input type="checkbox" value="${esc(opt)}" data-check="${q.id}" ${arr.includes(opt) ? 'checked' : ''} ${dis} />
        <span>${esc(opt)}</span>
      </label>
    `).join('');
  }
  if (q.type === 'rating') {
    const num = Number(val) || 0;
    return `<div class="star-row">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn ${num >= n ? 'active' : ''}" data-star="${q.id}:${n}" ${dis}>★</button>`).join('')}</div>`;
  }
  if (q.type === 'emoji') {
    return `<div class="emoji-row">${EMOJI_OPTIONS.map((em) => `<button type="button" class="emoji-btn ${String(val) === em.value ? 'active' : ''}" data-emoji="${q.id}:${em.value}" ${dis}><span class="emoji-char">${em.emoji}</span><span class="emoji-lbl">${em.label}</span></button>`).join('')}</div>`;
  }
  if (q.type === 'scale') {
    const min = q.scaleMin ?? 0;
    const max = q.scaleMax ?? 10;
    const nums = [];
    for (let i = min; i <= max; i++) nums.push(i);
    return `
      <div class="scale-row">${nums.map((n) => `<button type="button" class="scale-btn ${String(val) === String(n) ? 'active' : ''}" data-scale="${q.id}:${n}" ${dis}>${n}</button>`).join('')}</div>
      <div class="scale-ends"><span>${esc(q.scaleMinLabel || min)}</span><span>${esc(q.scaleMaxLabel || max)}</span></div>
    `;
  }
  if (q.type === 'yes_no') {
    return `
      <div class="yesno-row">
        <button type="button" class="yesno-btn ${val === 'Yes' ? 'active' : ''}" data-yesno="${q.id}:Yes" ${dis}>Yes</button>
        <button type="button" class="yesno-btn ${val === 'No' ? 'active' : ''}" data-yesno="${q.id}:No" ${dis}>No</button>
      </div>
    `;
  }
  if (q.type === 'voice_note') {
    const isRec = Boolean(state.mediaRecorders[q.id]);
    return `
      <div class="media-box">
        <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
          <button type="button" class="btn ${isRec ? 'btn-danger' : 'btn-secondary'} btn-sm" data-rec-toggle="${q.id}" ${dis}>
            ${isRec ? '<span class="rec-dot"></span> Stop Recording' : '<i data-lucide="mic"></i> Record Voice Note'}
          </button>
          ${val ? `<span class="badge badge-live">Voice Recorded ✓</span>` : `<span class="small muted-text">Tap to record a short voice note</span>`}
        </div>
        ${val ? `<audio controls src="${val}" style="width:100%;margin-top:0.35rem;"></audio>` : ''}
      </div>
    `;
  }
  if (q.type === 'file_upload') {
    const isImg = val && typeof val === 'object' && (val.mime || '').startsWith('image/');
    return `
      <div class="media-box">
        <input type="file" accept="image/*,.pdf,audio/*" data-file-upload="${q.id}" ${dis} />
        <span class="small muted-text">Supports Photo, PDF, or Audio (max 650 KB)</span>
        ${val && typeof val === 'object' ? `
          <div style="margin-top:0.35rem;">
            <span class="badge badge-live">Attached: ${esc(val.name)}</span>
            ${isImg ? `<div style="margin-top:0.4rem;"><img class="file-preview-img" src="${val.dataUrl}" alt="${esc(val.name)}" /></div>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }
  return '';
}

function bindFillInputs(form) {
  const rerender = () => { renderFillView(form.id); refreshIcons(); };

  const nameEl = document.getElementById('resp-name');
  if (nameEl) {
    nameEl.addEventListener('input', (e) => {
      state.fillRespondent.name = e.target.value;
      if (form.audience?.leakProtection) {
        document.querySelectorAll('.watermark-stamp').forEach((st) => {
          st.textContent = `${e.target.value || 'CONFIDENTIAL SURVEY'} • ${new Date().toLocaleDateString()}`;
        });
      }
    });
  }
  const groupEl = document.getElementById('resp-group');
  if (groupEl) {
    groupEl.addEventListener('input', (e) => { state.fillRespondent.group = e.target.value; });
    groupEl.addEventListener('change', (e) => { state.fillRespondent.group = e.target.value; });
  }

  viewRoot.querySelectorAll('[data-ans]').forEach((el) => {
    el.addEventListener('input', (e) => { state.fillAnswers[el.dataset.ans] = e.target.value; });
    el.addEventListener('change', (e) => { state.fillAnswers[el.dataset.ans] = e.target.value; });
  });
  viewRoot.querySelectorAll('[data-ans-branch]').forEach((el) => {
    el.addEventListener('change', (e) => {
      state.fillAnswers[el.dataset.ansBranch] = e.target.value;
      if (form.settings.enableBranching) rerender();
    });
  });
  viewRoot.querySelectorAll('[data-radio]').forEach((el) => {
    el.addEventListener('change', () => { state.fillAnswers[el.dataset.radio] = el.value; rerender(); });
  });
  viewRoot.querySelectorAll('[data-check]').forEach((el) => {
    el.addEventListener('change', () => {
      const qid = el.dataset.check;
      const cur = Array.isArray(state.fillAnswers[qid]) ? [...state.fillAnswers[qid]] : [];
      if (el.checked) { if (!cur.includes(el.value)) cur.push(el.value); }
      else { const idx = cur.indexOf(el.value); if (idx >= 0) cur.splice(idx, 1); }
      state.fillAnswers[qid] = cur;
      rerender();
    });
  });
  viewRoot.querySelectorAll('[data-star]').forEach((btn) => {
    btn.addEventListener('click', () => { const [qid, n] = btn.dataset.star.split(':'); state.fillAnswers[qid] = Number(n); rerender(); });
  });
  viewRoot.querySelectorAll('[data-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => { const [qid, v] = btn.dataset.emoji.split(':'); state.fillAnswers[qid] = v; rerender(); });
  });
  viewRoot.querySelectorAll('[data-scale]').forEach((btn) => {
    btn.addEventListener('click', () => { const [qid, n] = btn.dataset.scale.split(':'); state.fillAnswers[qid] = Number(n); rerender(); });
  });
  viewRoot.querySelectorAll('[data-yesno]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.yesno.indexOf(':');
      const qid = btn.dataset.yesno.slice(0, idx);
      const v = btn.dataset.yesno.slice(idx + 1);
      state.fillAnswers[qid] = v;
      rerender();
    });
  });

  // Slider
  viewRoot.querySelectorAll('[data-slider]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      state.fillAnswers[inp.dataset.slider] = Number(e.target.value);
      const lbl = document.getElementById(`slider_val_${inp.dataset.slider}`);
      if (lbl) lbl.textContent = `${e.target.value}%`;
    });
  });

  // Date range
  viewRoot.querySelectorAll('[data-daterange-from]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const qid = inp.dataset.daterangeFrom;
      const [, to] = String(state.fillAnswers[qid] || '|').split('|');
      state.fillAnswers[qid] = `${e.target.value}|${to || ''}`;
    });
  });
  viewRoot.querySelectorAll('[data-daterange-to]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const qid = inp.dataset.daterangeTo;
      const [from] = String(state.fillAnswers[qid] || '|').split('|');
      state.fillAnswers[qid] = `${from || ''}|${e.target.value}`;
    });
  });

  // GPS Location
  viewRoot.querySelectorAll('[data-gps-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = btn.dataset.gpsBtn;
      if (!navigator.geolocation) { showToast('Geolocation not supported', 'error'); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          state.fillAnswers[qid] = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
          showToast('GPS location captured!', 'success');
          rerender();
        },
        () => showToast('Location permission denied', 'error')
      );
    });
  });

  // Quick Tag Chips
  viewRoot.querySelectorAll('[data-tag-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qid, opt] = btn.dataset.tagToggle.split(':::');
      const cur = Array.isArray(state.fillAnswers[qid]) ? [...state.fillAnswers[qid]] : [];
      const i = cur.indexOf(opt);
      if (i >= 0) cur.splice(i, 1); else cur.push(opt);
      state.fillAnswers[qid] = cur;
      rerender();
    });
  });

  // Priority Ranking
  viewRoot.querySelectorAll('[data-rank-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qid, idxStr, dir] = btn.dataset.rankMove.split(':');
      const q = (form.questions || []).find((item) => item.id === qid);
      const list = Array.isArray(state.fillAnswers[qid]) && state.fillAnswers[qid].length
        ? [...state.fillAnswers[qid]]
        : [...(q?.options || [])];
      const idx = +idxStr;
      const target = dir === 'up' ? idx - 1 : idx + 1;
      if (target < 0 || target >= list.length) return;
      [list[idx], list[target]] = [list[target], list[idx]];
      state.fillAnswers[qid] = list;
      rerender();
    });
  });

  // Consent Checkbox
  viewRoot.querySelectorAll('[data-consent]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      state.fillAnswers[chk.dataset.consent] = e.target.checked ? 'Agreed' : '';
      rerender();
    });
  });

  // Digital Signature Canvas
  viewRoot.querySelectorAll('[data-sig-canvas]').forEach((canvas) => {
    const qid = canvas.dataset.sigCanvas;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    let drawing = false;
    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return {
        x: (pt.clientX - rect.left) * (canvas.width / rect.width),
        y: (pt.clientY - rect.top) * (canvas.height / rect.height)
      };
    };
    const start = (e) => { drawing = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const move = (e) => { if (!drawing) return; e.preventDefault(); const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
    const end = () => { if (!drawing) return; drawing = false; state.fillAnswers[qid] = canvas.toDataURL('image/png'); };
    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);
  });
  viewRoot.querySelectorAll('[data-sig-clear]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qid = btn.dataset.sigClear;
      const c = document.getElementById(`sig_${qid}`);
      if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
      delete state.fillAnswers[qid];
    });
  });

  // Voice Note Recorder
  viewRoot.querySelectorAll('[data-rec-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const qid = btn.dataset.recToggle;
      if (state.mediaRecorders[qid]) {
        state.mediaRecorders[qid].stop();
        delete state.mediaRecorders[qid];
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const rec = new MediaRecorder(stream);
        const chunks = [];
        rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: 'audio/webm' });
          if (blob.size > 650 * 1024) {
            showToast('Voice note too long (>650 KB). Please record a shorter clip.', 'error');
            rerender();
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            state.fillAnswers[qid] = reader.result;
            showToast('Voice note saved!', 'success');
            rerender();
          };
          reader.readAsDataURL(blob);
        };
        state.mediaRecorders[qid] = rec;
        rec.start();
        rerender();
      } catch {
        showToast('Microphone permission denied or unavailable', 'error');
      }
    });
  });

  // File upload
  viewRoot.querySelectorAll('[data-file-upload]').forEach((inp) => {
    inp.addEventListener('change', (e) => {
      const qid = inp.dataset.fileUpload;
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 650 * 1024) {
        showToast('File must be under 650 KB for cloud sync', 'error');
        inp.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        state.fillAnswers[qid] = { name: file.name, mime: file.type, dataUrl: reader.result };
        showToast(`Attached ${file.name}`, 'success');
        rerender();
      };
      reader.readAsDataURL(file);
    });
  });
}

async function handleSubmitResponse(form, isAutoTimeout = false) {
  const s = form.settings;
  const visible = s.enableBranching
    ? getVisibleQuestions(form, state.fillAnswers).map((v) => v.q)
    : (form.questions || []);

  if (!isAutoTimeout) {
    for (const q of visible) {
      if (!q.required) continue;
      const val = state.fillAnswers[q.id];
      const empty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
      if (empty) { showToast(`Please answer: "${q.label}"`, 'error'); return; }
    }
    if (s.requireMedia) {
      const hasAnyMedia = Object.keys(state.fillAnswers).some((k) => {
        const v = state.fillAnswers[k];
        return (typeof v === 'string' && v.startsWith('data:audio')) || (v && typeof v === 'object' && v.dataUrl);
      });
      if (!hasAnyMedia) { showToast('A Voice Note or Photo/PDF attachment is required', 'error'); return; }
    }
  }

  // Auto-score quiz
  let quizResult = null;
  if (s.quizMode) {
    let earned = 0;
    let total = 0;
    const breakdown = [];
    for (const q of form.questions || []) {
      if (q.correctOption) {
        const pts = Number(q.points) || 1;
        total += pts;
        const given = state.fillAnswers[q.id];
        const isCorrect = given === q.correctOption;
        if (isCorrect) earned += pts;
        breakdown.push({ label: q.label, given, correct: q.correctOption, isCorrect, explanation: q.explanation || '' });
      }
    }
    if (total > 0) quizResult = { earned, total, pct: Math.round((earned / total) * 100), breakdown };
  }

  const resolvedIdentity = state.fillRespondent.name.trim()
    || (state.authUser && (s.requireGoogleLogin || s.autoCaptureGoogleSession !== false) ? state.authUser.email : '')
    || state.trackedUserParam
    || '';

  const resp = {
    id: uid('resp'),
    formId: form.id,
    cycle: form.currentCycle || 'Cycle 1',
    // If Anonymous Mode is ON, strip respondent name/email from the response document!
    respondentName: s.anonymous ? 'Anonymous' : (resolvedIdentity || 'Guest'),
    respondentEmail: s.anonymous ? '' : (state.authUser?.email || (resolvedIdentity.includes('@') ? resolvedIdentity : '')),
    respondentGroup: s.anonymous ? 'Hidden' : (state.fillRespondent.group || 'General'),
    answers: { ...state.fillAnswers },
    quizScore: quizResult,
    upvotes: 0,
    submittedAt: new Date().toISOString()
  };

  try {
    await submitResponseToCloud(resp);
    // Record separate completion receipt so Completion Tracker knows who submitted even in Anonymous Mode
    if (resolvedIdentity) {
      await recordCompletionReceipt({
        id: uid('rcpt'),
        formId: form.id,
        cycle: form.currentCycle || 'Cycle 1',
        name: resolvedIdentity,
        group: state.fillRespondent.group || 'General',
        submittedAt: new Date().toISOString()
      });
    }
    clearQuizTimer();
    state.fillSubmittedId = form.id;
    state.fillQuizResult = quizResult;
    showToast('Response submitted!', 'success');
    renderFillView(form.id);
    refreshIcons();
  } catch (err) {
    console.error(err);
    showToast('Could not submit response. Check connection.', 'error');
  }
}

function renderUpvoteBoardSection(form, resps) {
  const sorted = [...resps].sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  const textQs = (form.questions || []).filter((q) => ['short_text', 'long_text', 'dropdown'].includes(q.type));

  return `
    <div style="margin-top:1.75rem;">
      <div class="section-head">
        <div>
          <h3 class="section-title">Community Idea Board (Upvote &amp; Rank)</h3>
          <p class="section-sub">Vote for the best submitted ideas — ranked live</p>
        </div>
      </div>
      <div class="upvote-grid">
        ${sorted.map((r) => {
          const voted = state.upvotedIds.has(r.id);
          const headline = textQs[1] ? r.answers?.[textQs[1].id] : (textQs[0] ? r.answers?.[textQs[0].id] : 'Idea');
          const detail = textQs[2] ? r.answers?.[textQs[2].id] : (textQs[1] ? r.answers?.[textQs[1].id] : '');
          const cat = textQs[0] && textQs.length > 1 ? r.answers?.[textQs[0].id] : '';
          return `
            <div class="idea-card">
              <button class="upvote-btn ${voted ? 'voted' : ''}" data-upvote-id="${r.id}">
                <i data-lucide="chevron-up" style="width:18px;height:18px;"></i>
                <span>${r.upvotes || 0}</span>
              </button>
              <div style="flex:1;">
                ${cat ? `<span class="f-pill" style="margin-bottom:0.35rem;">${esc(cat)}</span>` : ''}
                <div style="font-weight:700;font-size:0.98rem;">${esc(headline || 'Submitted Idea')}</div>
                ${detail && detail !== headline ? `<p class="muted-text small" style="margin-top:0.25rem;">${esc(detail)}</p>` : ''}
                <div class="small muted-text" style="margin-top:0.4rem;">${formatDateTime(r.submittedAt)}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function bindUpvoteButtons() {
  viewRoot.querySelectorAll('[data-upvote-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.upvoteId;
      const already = state.upvotedIds.has(id);
      const delta = already ? -1 : 1;
      try {
        await upvoteResponseInCloud(id, delta);
        if (already) state.upvotedIds.delete(id);
        else state.upvotedIds.add(id);
        localStorage.setItem('sz_upvoted_v1', JSON.stringify([...state.upvotedIds]));
        showToast(already ? 'Upvote removed' : 'Upvoted!', 'success');
      } catch {
        showToast('Could not save vote', 'error');
      }
    });
  });
}

function renderChoiceBarsOnly(form, resps) {
  const total = resps.length;
  return (form.questions || [])
    .filter((q) => ['radio', 'checkbox', 'dropdown', 'yes_no'].includes(q.type))
    .map((q) => {
      const opts = q.type === 'yes_no' ? ['Yes', 'No'] : (q.options || []);
      const counts = {};
      opts.forEach((o) => { counts[o] = 0; });
      resps.forEach((r) => {
        const a = r.answers?.[q.id];
        if (Array.isArray(a)) a.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
        else if (a !== undefined && a !== '') counts[a] = (counts[a] || 0) + 1;
      });
      return `
        <div class="result-q-card">
          <h4 style="margin-bottom:0.85rem;">${esc(q.label)}</h4>
          ${opts.map((o) => {
            const c = counts[o] || 0;
            const pct = total ? Math.round((c / total) * 100) : 0;
            return `<div class="bar-row"><div class="bar-head"><span>${esc(o)}</span><span>${c} (${pct}%)</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
          }).join('')}
        </div>
      `;
    }).join('');
}

// =========================================================
// 5. UNIFIED ANALYTICS DASHBOARD (SUMMARY, COMPLETION TRACKER, COMPARISON, WHATSAPP SUMMARY, TABLE)
// =========================================================
function renderResultsView(formId) {
  const raw = state.forms.find((f) => f.id === formId);
  if (!raw) {
    viewRoot.innerHTML = renderNotFound('Survey not found', 'Could not load analytics.');
    return;
  }
  const form = normalizeForm(raw);
  const tpl = getTemplateMeta(form);
  const accent = form.accentColor || tpl.color;
  const allResps = getResponsesFor(form.id, 'all');
  const resps = getResponsesFor(form.id, state.resultsCycle);
  const cycles = [...new Set([...(form.cycles || []), ...allResps.map((r) => r.cycle || 'Cycle 1')])];

  viewRoot.innerHTML = `
    <div class="builder-header" style="--form-accent:${accent}">
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <a href="#/" class="icon-btn" title="Back to Hub"><i data-lucide="arrow-left"></i></a>
        <div>
          <span class="badge badge-type" style="--card-accent:${accent}">${esc(tpl.name)} Analytics</span>
          <h1 class="section-title" style="font-size:1.45rem;margin-top:0.2rem;">${esc(form.title)}</h1>
        </div>
      </div>
      <div class="action-group" style="flex-wrap:wrap;">
        ${cycles.length > 1 ? `
          <select class="select" id="res-cycle-filter" style="width:auto;padding:0.4rem 0.75rem;">
            <option value="all" ${state.resultsCycle === 'all' ? 'selected' : ''}>All Cycles (${allResps.length})</option>
            ${cycles.map((c) => `<option value="${esc(c)}" ${state.resultsCycle === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        ` : ''}
        <button class="btn btn-secondary btn-sm" id="res-share-btn"><i data-lucide="share-2"></i> Share</button>
        <a href="#/f/${form.id}" class="btn btn-secondary btn-sm"><i data-lucide="external-link"></i> Open Form</a>
        <a href="#/edit/${form.id}" class="btn btn-secondary btn-sm"><i data-lucide="pencil"></i> Edit</a>
        <button class="btn btn-primary btn-sm" id="export-csv-btn"><i data-lucide="download"></i> Export CSV</button>
      </div>
    </div>

    <div class="results-stats">
      <div class="metric-card">
        <div class="metric-label">Responses</div>
        <div class="metric-val">${resps.length}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Target Audience</div>
        <div class="metric-val" style="font-size:1.1rem;">${esc(form.audience.targetRole)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Active Cycle</div>
        <div class="metric-val" style="font-size:1.1rem;">${esc(form.currentCycle)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Latest Activity</div>
        <div class="metric-val" style="font-size:1rem;">${resps[0] ? formatDateTime(resps[0].submittedAt) : 'None yet'}</div>
      </div>
    </div>

    <div class="chip-group" style="margin-bottom:1.25rem;">
      <button class="chip ${state.resultsTab === 'summary' ? 'active' : ''}" data-res-tab="summary">Summary &amp; Charts</button>
      <button class="chip ${state.resultsTab === 'completion' ? 'active' : ''}" data-res-tab="completion">Completion Tracker</button>
      <button class="chip ${state.resultsTab === 'compare' ? 'active' : ''}" data-res-tab="compare">Comparison View</button>
      <button class="chip ${state.resultsTab === 'whatsapp' ? 'active' : ''}" data-res-tab="whatsapp">One-Click Summary</button>
      <button class="chip ${state.resultsTab === 'table' ? 'active' : ''}" data-res-tab="table">All Responses (${resps.length})</button>
    </div>

    <div id="results-tab-content">
      ${renderActiveResultsTab(form, resps, allResps, cycles, accent)}
    </div>
  `;

  const cycleSel = document.getElementById('res-cycle-filter');
  if (cycleSel) {
    cycleSel.addEventListener('change', (e) => {
      state.resultsCycle = e.target.value;
      renderResultsView(form.id);
      refreshIcons();
    });
  }

  document.getElementById('res-share-btn').addEventListener('click', () => openShareModal(form));
  document.getElementById('export-csv-btn').addEventListener('click', () => exportCSV(form, resps));

  viewRoot.querySelectorAll('[data-res-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.resultsTab = btn.dataset.resTab;
      renderResultsView(form.id);
      refreshIcons();
    });
  });

  // Bind tab-specific handlers
  bindUpvoteButtons();

  const copySummaryBtn = document.getElementById('copy-wa-summary');
  if (copySummaryBtn) {
    copySummaryBtn.addEventListener('click', async () => {
      const text = document.getElementById('wa-summary-text').textContent;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied for WhatsApp / Google Chat!', 'success');
      } catch {
        showToast('Select and copy the text box above', 'error');
      }
    });
  }

  const cmpA = document.getElementById('cmp-cycle-a');
  const cmpB = document.getElementById('cmp-cycle-b');
  if (cmpA && cmpB) {
    cmpA.addEventListener('change', (e) => { state.compareCycleA = e.target.value; renderResultsView(form.id); refreshIcons(); });
    cmpB.addEventListener('change', (e) => { state.compareCycleB = e.target.value; renderResultsView(form.id); refreshIcons(); });
  }

  viewRoot.querySelectorAll('[data-del-resp]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this response?')) return;
      try { await deleteResponseFromCloud(btn.dataset.delResp); showToast('Response deleted', 'success'); }
      catch { showToast('Failed to delete', 'error'); }
    });
  });

  if (resps.length > 0 && state.resultsTab === 'summary') {
    mountResultCharts(form, resps, accent);
  }
}

function renderActiveResultsTab(form, resps, allResps, cycles, accent) {
  if (state.resultsTab === 'completion') return renderCompletionTracker(form, accent);
  if (state.resultsTab === 'compare') return renderComparisonView(form, allResps, cycles, accent);
  if (state.resultsTab === 'whatsapp') return renderWhatsAppSummary(form, resps);
  if (state.resultsTab === 'table') return resps.length ? renderResultsTable(form, resps) : renderEmptyResponses(form);

  if (!resps.length) return renderEmptyResponses(form);
  return `
    ${form.settings.allowUpvoting ? renderUpvoteBoardSection(form, resps) : ''}
    <div style="margin-top:${form.settings.allowUpvoting ? '1.5rem' : '0'};">
      ${renderResultsSummary(form, resps, accent)}
    </div>
  `;
}

function renderEmptyResponses() {
  return `
    <div class="empty-state">
      <div class="empty-icon"><i data-lucide="inbox"></i></div>
      <h3>Waiting for responses</h3>
      <p class="muted-text">Share this survey link with your members — responses appear here in real time.</p>
    </div>
  `;
}

// --- Completion Tracker ---
function getCompletionStats(form) {
  const roster = form.audience?.expectedRoster || [];
  const resps = getResponsesFor(form.id, state.resultsCycle);
  const receipts = getReceiptsFor(form.id, state.resultsCycle);

  const submittedNames = new Set([
    ...receipts.map((r) => (r.name || '').trim().toLowerCase()),
    ...resps.filter((r) => r.respondentName && r.respondentName !== 'Anonymous' && r.respondentName !== 'Guest')
      .map((r) => r.respondentName.trim().toLowerCase())
  ]);

  const completed = roster.filter((m) => submittedNames.has(m.name.trim().toLowerCase()));
  const pending = roster.filter((m) => !submittedNames.has(m.name.trim().toLowerCase()));

  // Group breakdown
  const byGroup = {};
  roster.forEach((m) => {
    const g = m.group || 'General';
    if (!byGroup[g]) byGroup[g] = { total: 0, done: 0, pending: [] };
    byGroup[g].total++;
    if (submittedNames.has(m.name.trim().toLowerCase())) byGroup[g].done++;
    else byGroup[g].pending.push(m.name);
  });

  return { roster, completed, pending, byGroup, totalResponses: resps.length };
}

function renderCompletionTracker(form, accent) {
  const { roster, completed, pending, byGroup, totalResponses } = getCompletionStats(form);
  const pct = roster.length ? Math.round((completed.length / roster.length) * 100) : 0;

  if (!roster.length) {
    return `
      <div class="card">
        <h3>Completion Tracker</h3>
        <p class="muted-text" style="margin:0.5rem 0 1rem;">
          You have <strong>${totalResponses}</strong> total responses so far. To track <strong>Pending Members</strong> by Group/Unit, add an Expected Members Roster in the Builder's <em>Target Audience &amp; Privacy</em> panel.
        </p>
        <a href="#/edit/${form.id}" class="btn btn-primary btn-sm"><i data-lucide="users"></i> Add Expected Roster</a>
      </div>
    `;
  }

  return `
    <div class="result-q-card" style="--form-accent:${accent}">
      <div class="bar-head">
        <strong>Overall Completion (${completed.length} / ${roster.length} members)</strong>
        <strong>${pct}%</strong>
      </div>
      <div class="bar-track" style="height:14px;"><div class="bar-fill" style="width:${pct}%"></div></div>
    </div>

    <div class="result-q-card" style="--form-accent:${accent}">
      <h4 style="margin-bottom:0.85rem;">Group / Unit Breakdown</h4>
      ${Object.entries(byGroup).map(([grp, info]) => {
        const gPct = info.total ? Math.round((info.done / info.total) * 100) : 0;
        return `
          <div class="bar-row">
            <div class="bar-head">
              <span>${esc(grp)}</span>
              <span>${info.done}/${info.total} (${gPct}%)</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${gPct}%"></div></div>
          </div>
        `;
      }).join('')}
    </div>

    <div class="compare-grid">
      <div class="card">
        <h4 style="color:var(--warning);">Pending Members (${pending.length})</h4>
        <div class="member-pill-list">
          ${pending.length ? pending.map((m) => `<span class="member-pill pending">${esc(m.name)} (${esc(m.group)})</span>`).join('') : '<span class="muted-text small">Everyone has completed! 🎉</span>'}
        </div>
      </div>
      <div class="card">
        <h4 style="color:var(--success);">Completed Members (${completed.length})</h4>
        <div class="member-pill-list">
          ${completed.length ? completed.map((m) => `<span class="member-pill done">✓ ${esc(m.name)} (${esc(m.group)})</span>`).join('') : '<span class="muted-text small">No roster matches yet</span>'}
        </div>
      </div>
    </div>
  `;
}

// --- Longitudinal Comparison View ---
function renderComparisonView(form, allResps, cycles, accent) {
  const cycleA = state.compareCycleA || cycles[0] || 'Cycle 1';
  const cycleB = state.compareCycleB || cycles[cycles.length - 1] || cycleA;
  const listA = allResps.filter((r) => (r.cycle || 'Cycle 1') === cycleA);
  const listB = allResps.filter((r) => (r.cycle || 'Cycle 1') === cycleB);

  const numericQs = (form.questions || []).filter((q) => ['rating', 'emoji', 'scale'].includes(q.type));

  return `
    <div class="card" style="margin-bottom:1rem;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;">
        <div>
          <h3>Longitudinal Comparison</h3>
          <p class="muted-text small">Compare previous cycle results side-by-side with current cycle results</p>
        </div>
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <select class="select" id="cmp-cycle-a" style="width:auto;">
            ${cycles.map((c) => `<option value="${esc(c)}" ${cycleA === c ? 'selected' : ''}>Cycle A: ${esc(c)}</option>`).join('')}
          </select>
          <span class="muted-text">vs</span>
          <select class="select" id="cmp-cycle-b" style="width:auto;">
            ${cycles.map((c) => `<option value="${esc(c)}" ${cycleB === c ? 'selected' : ''}>Cycle B: ${esc(c)}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <div class="compare-grid" style="margin-bottom:1rem;">
      <div class="metric-card">
        <div class="metric-label">${esc(cycleA)} Responses</div>
        <div class="metric-val">${listA.length}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">${esc(cycleB)} Responses</div>
        <div class="metric-val">${listB.length}
          ${listB.length !== listA.length ? `<span class="delta-badge ${listB.length > listA.length ? 'up' : 'down'}" style="margin-left:0.5rem;">${listB.length > listA.length ? '+' : ''}${listB.length - listA.length}</span>` : ''}
        </div>
      </div>
    </div>

    ${numericQs.length === 0 ? `
      <div class="card"><p class="muted-text">Add Rating, Emoji, or Scale questions to see numeric trend deltas across cycles.</p></div>
    ` : numericQs.map((q) => {
      const avgOf = (arr) => {
        const nums = arr.map((r) => Number(r.answers?.[q.id])).filter((n) => !Number.isNaN(n) && n > 0);
        return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
      };
      const aVal = avgOf(listA);
      const bVal = avgOf(listB);
      const diff = (aVal !== null && bVal !== null) ? +(bVal - aVal).toFixed(2) : null;
      return `
        <div class="result-q-card" style="--form-accent:${accent}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
            <h4>${esc(q.label)}</h4>
            ${diff !== null ? `<span class="delta-badge ${diff > 0 ? 'up' : (diff < 0 ? 'down' : 'flat')}">${diff > 0 ? '+' : ''}${diff}</span>` : ''}
          </div>
          <div class="compare-grid">
            <div class="metric-card"><div class="metric-label">${esc(cycleA)} Avg</div><div class="metric-val">${aVal !== null ? aVal.toFixed(2) : '—'}</div></div>
            <div class="metric-card"><div class="metric-label">${esc(cycleB)} Avg</div><div class="metric-val">${bVal !== null ? bVal.toFixed(2) : '—'}</div></div>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

// --- One-Click WhatsApp / Google Chat Summary ---
function renderWhatsAppSummary(form, resps) {
  const { roster, completed, pending } = getCompletionStats(form);
  const lines = [
    `📊 *${form.title}*`,
    `Cycle: ${form.currentCycle || 'Current'} | Audience: ${form.audience.targetRole}`,
    `✅ Total Responses: ${resps.length}${roster.length ? ` / ${roster.length} (${Math.round((completed.length / roster.length) * 100)}%)` : ''}`,
    ``
  ];

  (form.questions || []).slice(0, 6).forEach((q, idx) => {
    const vals = resps.map((r) => r.answers?.[q.id]).filter((v) => v !== undefined && v !== null && v !== '');
    if (['rating', 'emoji', 'scale'].includes(q.type) && vals.length) {
      const avg = (vals.map(Number).reduce((a, b) => a + b, 0) / vals.length).toFixed(1);
      lines.push(`${idx + 1}. ${q.label}: *Avg ${avg}*`);
    } else if (['radio', 'yes_no', 'dropdown'].includes(q.type) && vals.length) {
      const counts = {};
      vals.forEach((v) => { counts[v] = (counts[v] || 0) + 1; });
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      lines.push(`${idx + 1}. ${q.label}: *${top[0]}* (${Math.round((top[1] / vals.length) * 100)}%)`);
    }
  });

  if (pending.length) {
    lines.push(``, `⏳ *Pending Members (${pending.length}):*`);
    pending.forEach((m) => lines.push(`• ${m.name} (${m.group})`));
  }

  lines.push(``, `🔗 Fill Survey: ${getShareUrl(form.id)}`);

  return `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem;flex-wrap:wrap;gap:0.6rem;">
        <div>
          <h3>One-Click Summary (WhatsApp / Google Chat)</h3>
          <p class="muted-text small">Copy-ready update with highlights, pending members, and direct link</p>
        </div>
        <button class="btn btn-primary" id="copy-wa-summary"><i data-lucide="copy"></i> Copy Summary</button>
      </div>
      <pre class="summary-pre" id="wa-summary-text">${esc(lines.join('\n'))}</pre>
    </div>
  `;
}

// --- Summary Charts ---
function renderResultsSummary(form, resps, accent) {
  return (form.questions || []).map((q, idx) => {
    const vals = resps.map((r) => r.answers?.[q.id]).filter((v) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length));

    if (['radio', 'checkbox', 'dropdown', 'yes_no'].includes(q.type)) {
      const opts = q.type === 'yes_no' ? ['Yes', 'No'] : (q.options || []);
      const counts = {};
      opts.forEach((o) => { counts[o] = 0; });
      vals.forEach((v) => {
        if (Array.isArray(v)) v.forEach((item) => { counts[item] = (counts[item] || 0) + 1; });
        else counts[v] = (counts[v] || 0) + 1;
      });
      return `
        <div class="result-q-card" style="--form-accent:${accent}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.9rem;">
            <h4>${idx + 1}. ${esc(q.label)}</h4>
            <span class="muted-text small">${vals.length} answers</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 200px;gap:1.25rem;align-items:center;">
            <div>
              ${opts.map((o) => {
                const c = counts[o] || 0;
                const pct = vals.length ? Math.round((c / vals.length) * 100) : 0;
                return `<div class="bar-row"><div class="bar-head"><span>${esc(o)} ${q.correctOption === o ? '✓' : ''}</span><span>${c} (${pct}%)</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
              }).join('')}
            </div>
            <div style="max-width:190px;margin:0 auto;"><canvas id="chart_${q.id}"></canvas></div>
          </div>
        </div>
      `;
    }

    if (['rating', 'emoji', 'scale'].includes(q.type)) {
      const nums = vals.map(Number).filter((n) => !Number.isNaN(n));
      const avg = nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : '—';
      let extra = '';
      if (q.type === 'scale' && (q.scaleMax ?? 10) === 10 && nums.length) {
        const nps = Math.round(((nums.filter((n) => n >= 9).length - nums.filter((n) => n <= 6).length) / nums.length) * 100);
        extra = `<span class="badge badge-live" style="margin-left:0.6rem;">NPS: ${nps > 0 ? '+' + nps : nps}</span>`;
      }
      return `
        <div class="result-q-card" style="--form-accent:${accent}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.8rem;">
            <h4>${idx + 1}. ${esc(q.label)}</h4>
            <div><strong>Avg: ${avg}</strong>${extra}</div>
          </div>
          <div style="height:165px;"><canvas id="chart_${q.id}"></canvas></div>
        </div>
      `;
    }

    if (q.type === 'voice_note') {
      return `
        <div class="result-q-card">
          <h4>${idx + 1}. ${esc(q.label)} (${vals.length} voice notes)</h4>
          <div class="text-resp-list" style="margin-top:0.65rem;">
            ${resps.filter((r) => r.answers?.[q.id]).map((r) => `
              <div class="text-resp-item" style="flex-direction:column;gap:0.4rem;">
                <div class="small muted-text">${esc(r.respondentName)} &bull; ${formatDateTime(r.submittedAt)}</div>
                <audio controls src="${r.answers[q.id]}" style="width:100%;"></audio>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    if (q.type === 'file_upload') {
      return `
        <div class="result-q-card">
          <h4>${idx + 1}. ${esc(q.label)} (${vals.length} files)</h4>
          <div class="text-resp-list" style="margin-top:0.65rem;">
            ${resps.filter((r) => r.answers?.[q.id]?.dataUrl).map((r) => {
              const f = r.answers[q.id];
              return `
                <div class="text-resp-item">
                  <a href="${f.dataUrl}" download="${esc(f.name)}" class="btn btn-secondary btn-sm">📎 ${esc(f.name)}</a>
                  <span class="muted-text small">${esc(r.respondentName)} &bull; ${formatDateTime(r.submittedAt)}</span>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div class="result-q-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem;">
          <h4>${idx + 1}. ${esc(q.label)}</h4>
          <span class="muted-text small">${vals.length} responses</span>
        </div>
        <div class="text-resp-list">
          ${resps.filter((r) => r.answers?.[q.id]).map((r) => `
            <div class="text-resp-item">
              <span>${esc(r.answers[q.id])}</span>
              <span class="muted-text small" style="white-space:nowrap;">${formatDateTime(r.submittedAt)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function mountResultCharts(form, resps, accent) {
  if (!window.Chart) return;
  const palette = [accent, '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6'];

  (form.questions || []).forEach((q) => {
    const canvas = document.getElementById(`chart_${q.id}`);
    if (!canvas) return;

    if (['radio', 'checkbox', 'dropdown', 'yes_no'].includes(q.type)) {
      const opts = q.type === 'yes_no' ? ['Yes', 'No'] : (q.options || []);
      const counts = opts.map((o) => resps.filter((r) => {
        const a = r.answers?.[q.id];
        return Array.isArray(a) ? a.includes(o) : a === o;
      }).length);
      state.activeCharts.push(new window.Chart(canvas, {
        type: 'doughnut',
        data: { labels: opts, datasets: [{ data: counts, backgroundColor: palette.slice(0, opts.length), borderWidth: 0 }] },
        options: { responsive: true, plugins: { legend: { display: false } }, cutout: '62%' }
      }));
    } else if (['rating', 'emoji', 'scale'].includes(q.type)) {
      const min = q.type === 'scale' ? (q.scaleMin ?? 0) : 1;
      const max = q.type === 'scale' ? (q.scaleMax ?? 10) : 5;
      const labels = [];
      const counts = [];
      for (let i = min; i <= max; i++) {
        labels.push(q.type === 'emoji' ? (EMOJI_OPTIONS[i - 1]?.emoji || String(i)) : String(i));
        counts.push(resps.filter((r) => Number(r.answers?.[q.id]) === i).length);
      }
      state.activeCharts.push(new window.Chart(canvas, {
        type: 'bar',
        data: { labels, datasets: [{ data: counts, backgroundColor: accent, borderRadius: 6 }] },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } }
        }
      }));
    }
  });
}

function renderResultsTable(form, resps) {
  const qs = form.questions || [];
  return `
    <div class="table-wrap">
      <table class="resp-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Submitted</th>
            <th>Cycle</th>
            <th>Respondent</th>
            ${form.settings.quizMode ? '<th>Score</th>' : ''}
            ${form.settings.allowUpvoting ? '<th>Upvotes</th>' : ''}
            ${qs.map((q) => `<th>${esc(q.label)}</th>`).join('')}
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${resps.map((r, i) => `
            <tr>
              <td>${resps.length - i}</td>
              <td style="white-space:nowrap;">${formatDateTime(r.submittedAt)}</td>
              <td>${esc(r.cycle || 'Cycle 1')}</td>
              <td>${esc(r.respondentName || 'Guest')}</td>
              ${form.settings.quizMode ? `<td><strong>${r.quizScore ? `${r.quizScore.earned}/${r.quizScore.total}` : '—'}</strong></td>` : ''}
              ${form.settings.allowUpvoting ? `<td>▲ ${r.upvotes || 0}</td>` : ''}
              ${qs.map((q) => {
                const v = r.answers?.[q.id];
                let txt = Array.isArray(v) ? v.join(', ') : (v ?? '');
                if (v && typeof v === 'object' && v.name) txt = `📎 ${v.name}`;
                if (typeof txt === 'string' && txt.startsWith('data:audio')) txt = '🎙️ Voice Note';
                return `<td>${esc(txt)}</td>`;
              }).join('')}
              <td>
                <button class="icon-btn" data-del-resp="${r.id}" title="Delete" style="color:var(--danger)"><i data-lucide="trash-2"></i></button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function exportCSV(form, resps) {
  const qs = form.questions || [];
  const headers = ['Submitted At', 'Cycle', 'Respondent', 'Group', ...(form.settings.quizMode ? ['Score'] : []), ...qs.map((q) => q.label)];
  const rows = resps.map((r) => [
    r.submittedAt || '',
    r.cycle || 'Cycle 1',
    r.respondentName || '',
    r.respondentGroup || '',
    ...(form.settings.quizMode ? [r.quizScore ? `${r.quizScore.earned}/${r.quizScore.total}` : ''] : []),
    ...qs.map((q) => {
      const v = r.answers?.[q.id];
      if (v && typeof v === 'object' && v.name) return v.name;
      if (typeof v === 'string' && v.startsWith('data:audio')) return '[Voice Note]';
      return Array.isArray(v) ? v.join('; ') : (v ?? '');
    })
  ]);
  const csvCell = (val) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(csvCell).join(','), ...rows.map((row) => row.map(csvCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(form.title || 'survey').replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_responses.csv`;
  a.click();
  showToast('CSV exported!', 'success');
}

// ---------------- Bootstrap ----------------
initTheme();
renderAuthHeader();
window.addEventListener('hashchange', renderCurrentRoute);

subscribeAuth((user) => {
  state.authUser = user;
  renderAuthHeader();
  if (parseRoute().name === 'fill') renderCurrentRoute();
});

subscribeForms(
  (forms) => {
    state.forms = forms;
    state.loaded = true;
    const route = parseRoute();
    if (['home', 'results'].includes(route.name) || (route.name === 'fill' && state.fillSubmittedId)) {
      renderCurrentRoute();
    } else if (route.name === 'fill' && !viewRoot.querySelector('.fill-header-card')) {
      renderCurrentRoute();
    } else if (route.name === 'edit' && !state.draft) {
      renderCurrentRoute();
    }
  },
  (status, label) => updateSyncBadge(status, label)
);

subscribeResponses(
  (responses) => {
    state.responses = responses;
    const route = parseRoute();
    if (route.name === 'home' || route.name === 'results' || (route.name === 'fill' && state.fillSubmittedId)) {
      renderCurrentRoute();
    }
  },
  (status, label) => updateSyncBadge(status, label)
);

subscribeReceipts((receipts) => {
  state.receipts = receipts;
  if (parseRoute().name === 'results' && ['completion', 'whatsapp'].includes(state.resultsTab)) {
    renderCurrentRoute();
  }
});

renderCurrentRoute();
