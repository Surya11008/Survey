import {
  loadLocalCache,
  subscribeForms,
  subscribeResponses,
  saveFormToCloud,
  deleteFormFromCloud,
  submitResponseToCloud,
  deleteResponseFromCloud
} from './firebase.js';

import {
  ACCENT_COLORS,
  FORM_TYPES,
  QUESTION_TYPES,
  EMOJI_OPTIONS,
  uid,
  createQuestion,
  createFormFromTemplate
} from './templates.js';

// ---------------- Global App State ----------------
const cache = loadLocalCache();

const state = {
  forms: cache.forms || [],
  responses: cache.responses || [],
  loaded: false,
  filterType: 'all',
  searchQuery: '',
  // Builder draft
  draft: null,
  draftIsNew: true,
  builderPreview: false,
  // Fill state
  fillAnswers: {},
  fillSubmittedId: null,
  fillQuizResult: null,
  // Results state
  resultsTab: 'summary', // 'summary' | 'table'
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
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

function formatDateTime(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  } catch {
    return '';
  }
}

function getResponsesFor(formId) {
  return state.responses.filter((r) => r.formId === formId);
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
  state.activeCharts.forEach((c) => {
    try { c.destroy(); } catch {}
  });
  state.activeCharts = [];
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
  const url = getShareUrl(form.id);
  document.getElementById('share-modal-title').textContent = `Share "${form.title || 'Untitled'}"`;
  document.getElementById('share-url-input').value = url;
  document.getElementById('share-open-link').setAttribute('href', `#/f/${form.id}`);
  document.getElementById('share-qr-img').src =
    `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
  shareModal.classList.remove('hidden');
  refreshIcons();
}

function closeShareModal() {
  shareModal.classList.add('hidden');
}

document.getElementById('close-share-modal').addEventListener('click', closeShareModal);
document.getElementById('done-share-modal').addEventListener('click', closeShareModal);
shareModal.addEventListener('click', (e) => {
  if (e.target === shareModal) closeShareModal();
});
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

// ---------------- Router ----------------
function parseRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  if (parts[0] === 'create') return { name: 'create' };
  if (parts[0] === 'build') return { name: 'build', type: parts[1] || 'survey' };
  if (parts[0] === 'edit' && parts[1]) return { name: 'edit', id: parts[1] };
  if (parts[0] === 'f' && parts[1]) return { name: 'fill', id: parts[1] };
  if (parts[0] === 'results' && parts[1]) return { name: 'results', id: parts[1] };
  return { name: 'home' };
}

function navigate(hash) {
  if (window.location.hash === hash) {
    renderCurrentRoute();
  } else {
    window.location.hash = hash;
  }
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
  updateNavHighlight(route.name);

  if (route.name === 'home') {
    renderHome();
  } else if (route.name === 'create') {
    renderTypePickerPage();
  } else if (route.name === 'build') {
    if (!state.draft || !state.draftIsNew || state.draft.type !== route.type) {
      state.draft = createFormFromTemplate(route.type);
      state.draftIsNew = true;
      state.builderPreview = false;
    }
    renderBuilder();
  } else if (route.name === 'edit') {
    const existing = state.forms.find((f) => f.id === route.id);
    if (!existing) {
      viewRoot.innerHTML = renderNotFound('Form not found', 'It may still be loading from Firebase or was deleted.');
      refreshIcons();
      return;
    }
    if (!state.draft || state.draft.id !== existing.id) {
      state.draft = JSON.parse(JSON.stringify(existing));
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
// 1. HOME / SURVEY ZONE HUB
// =========================================================
function renderHome() {
  const totalForms = state.forms.length;
  const liveForms = state.forms.filter((f) => f.status !== 'closed').length;
  const totalResponses = state.responses.length;

  const filtered = state.forms.filter((f) => {
    const matchesType = state.filterType === 'all' || f.type === state.filterType;
    const q = state.searchQuery.trim().toLowerCase();
    const matchesSearch = !q ||
      (f.title || '').toLowerCase().includes(q) ||
      (f.description || '').toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  viewRoot.innerHTML = `
    <section class="hero-banner">
      <div class="hero-content">
        <div>
          <div class="hero-badge">
            <i data-lucide="sparkles"></i>
            <span>Interactive Survey &amp; Feedback Platform</span>
          </div>
          <h1 class="hero-title">Welcome to Survey Zone</h1>
          <p class="hero-desc">
            Pick any format below — build custom Surveys, Live Polls, Feedback Forms, Event RSVPs, Quizzes, or Suggestion Boxes and collect real-time responses instantly.
          </p>
        </div>
        <div class="hero-stats">
          <div class="stat-tile">
            <div class="stat-tile-value">${totalForms}</div>
            <div class="stat-tile-label">Total Forms</div>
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
        <h2 class="section-title">Choose What You Want to Build</h2>
        <p class="section-sub">Select a template to launch the builder right away</p>
      </div>
    </div>

    <div class="type-grid">
      ${Object.values(FORM_TYPES).map((t) => `
        <button class="type-card" data-start-type="${t.id}" style="--card-accent:${t.color}">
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
        <h2 class="section-title">Your Survey Zone Library</h2>
        <p class="section-sub">All live &amp; saved surveys, polls, and feedback forms synced with Firebase</p>
      </div>
    </div>

    <div class="filter-bar">
      <div class="chip-group">
        <button class="chip ${state.filterType === 'all' ? 'active' : ''}" data-filter="all">All (${state.forms.length})</button>
        ${Object.values(FORM_TYPES).map((t) => {
          const count = state.forms.filter((f) => f.type === t.id).length;
          return `<button class="chip ${state.filterType === t.id ? 'active' : ''}" data-filter="${t.id}">${esc(t.shortName)} (${count})</button>`;
        }).join('')}
      </div>
      <div class="search-wrap">
        <i data-lucide="search"></i>
        <input type="text" class="input" id="hub-search" placeholder="Search forms..." value="${esc(state.searchQuery)}" />
      </div>
    </div>

    ${filtered.length === 0 ? `
      <div class="empty-state">
        <div class="empty-icon"><i data-lucide="folder-plus"></i></div>
        <h3>${state.forms.length === 0 ? 'No forms created yet' : 'No matching forms found'}</h3>
        <p class="muted-text">${state.forms.length === 0 ? 'Click any category card above to build your first Survey, Poll, or Feedback form!' : 'Try clearing your search or switching the category filter.'}</p>
        ${state.forms.length === 0 ? `<button class="btn btn-primary" data-start-type="survey"><i data-lucide="plus"></i> Create First Survey</button>` : ''}
      </div>
    ` : `
      <div class="forms-grid">
        ${filtered.map((f) => renderFormCard(f)).join('')}
      </div>
    `}
  `;

  // Bind events
  viewRoot.querySelectorAll('[data-start-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.startType;
      state.draft = createFormFromTemplate(type);
      state.draftIsNew = true;
      state.builderPreview = false;
      navigate(`#/build/${type}`);
    });
  });

  viewRoot.querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.filterType = chip.dataset.filter;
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

  // Card action bindings
  viewRoot.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const form = state.forms.find((f) => f.id === id);
      if (!form) return;

      if (action === 'open') {
        state.fillAnswers = {};
        state.fillSubmittedId = null;
        state.fillQuizResult = null;
        navigate(`#/f/${id}`);
      } else if (action === 'results') {
        state.resultsTab = 'summary';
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
          showToast('Form duplicated!', 'success');
        } catch {
          showToast('Failed to duplicate form', 'error');
        }
      } else if (action === 'toggle-status') {
        const updated = { ...form, status: form.status === 'closed' ? 'live' : 'closed' };
        try {
          await saveFormToCloud(updated);
          showToast(updated.status === 'live' ? 'Form is now Live' : 'Form closed to new responses', 'success');
        } catch {
          showToast('Could not update status', 'error');
        }
      } else if (action === 'delete') {
        if (!confirm(`Delete "${form.title}" and all its responses? This cannot be undone.`)) return;
        try {
          await deleteFormFromCloud(id);
          showToast('Form deleted', 'success');
        } catch {
          showToast('Failed to delete form', 'error');
        }
      }
    });
  });
}

function renderFormCard(form) {
  const meta = FORM_TYPES[form.type] || FORM_TYPES.survey;
  const accent = form.accentColor || meta.color;
  const resps = getResponsesFor(form.id);
  const isLive = form.status !== 'closed';

  return `
    <article class="form-card" style="--card-accent:${accent}">
      <div class="form-card-strip"></div>
      <div class="form-card-body">
        <div class="form-card-meta">
          <span class="badge badge-type">
            <i data-lucide="${meta.icon}" style="width:13px;height:13px;"></i>
            ${esc(meta.shortName)}
          </span>
          <span class="badge ${isLive ? 'badge-live' : 'badge-closed'}">
            ${isLive ? 'Live' : 'Closed'}
          </span>
        </div>
        <h3 class="form-card-title">${esc(form.title || 'Untitled Form')}</h3>
        <p class="form-card-desc">${esc(form.description || 'No description added.')}</p>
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
            <i data-lucide="bar-chart-2"></i> Results
          </button>
        </div>
        <div class="action-group">
          <button class="icon-btn" title="Share Link & QR" data-action="share" data-id="${form.id}"><i data-lucide="share-2"></i></button>
          <button class="icon-btn" title="Edit Builder" data-action="edit" data-id="${form.id}"><i data-lucide="pencil"></i></button>
          <button class="icon-btn" title="Duplicate" data-action="duplicate" data-id="${form.id}"><i data-lucide="copy"></i></button>
          <button class="icon-btn" title="${isLive ? 'Close Form' : 'Reopen Form'}" data-action="toggle-status" data-id="${form.id}">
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

// =========================================================
// 2. CREATE TYPE PICKER PAGE
// =========================================================
function renderTypePickerPage() {
  viewRoot.innerHTML = `
    <div class="builder-header">
      <div>
        <h1 class="section-title" style="font-size:1.55rem;">Create Something New</h1>
        <p class="section-sub">Choose a Survey Zone template below, or customize every question freely in the builder.</p>
      </div>
      <a href="#/" class="btn btn-secondary"><i data-lucide="arrow-left"></i> Back to Hub</a>
    </div>

    <div class="type-grid" style="grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));">
      ${Object.values(FORM_TYPES).map((t) => `
        <button class="type-card" data-start-type="${t.id}" style="--card-accent:${t.color}; padding:1.45rem;">
          <div class="type-card-top">
            <div class="type-icon" style="width:48px;height:48px;"><i data-lucide="${t.icon}"></i></div>
            <span class="type-arrow"><i data-lucide="arrow-right"></i></span>
          </div>
          <div class="type-name" style="font-size:1.1rem;">${esc(t.name)}</div>
          <div class="type-desc" style="font-size:0.88rem;">${esc(t.description)}</div>
          <div class="type-tag">
            <i data-lucide="sparkles" style="width:13px;height:13px;"></i>
            <span>Start with ${esc(t.shortName)} Builder</span>
          </div>
        </button>
      `).join('')}
    </div>
  `;

  viewRoot.querySelectorAll('[data-start-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.startType;
      state.draft = createFormFromTemplate(type);
      state.draftIsNew = true;
      state.builderPreview = false;
      navigate(`#/build/${type}`);
    });
  });
}

// =========================================================
// 3. VISUAL FORM BUILDER
// =========================================================
function renderBuilder() {
  const draft = state.draft;
  if (!draft) return;
  const meta = FORM_TYPES[draft.type] || FORM_TYPES.survey;
  const accent = draft.accentColor || meta.color;

  if (state.builderPreview) {
    viewRoot.innerHTML = `
      <div class="builder-header">
        <div>
          <span class="badge badge-type" style="--card-accent:${accent}">Live Preview Mode</span>
          <h2 class="section-title" style="margin-top:0.3rem;">${esc(draft.title || 'Untitled Form')}</h2>
        </div>
        <div class="action-group">
          <button class="btn btn-secondary" id="exit-preview-btn"><i data-lucide="pencil"></i> Back to Editor</button>
          <button class="btn btn-primary" id="publish-form-btn"><i data-lucide="cloud-upload"></i> ${state.draftIsNew ? 'Publish Live' : 'Save Changes'}</button>
        </div>
      </div>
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
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <span class="badge badge-type" style="--card-accent:${accent}">
              <i data-lucide="${meta.icon}" style="width:13px;height:13px;"></i>
              ${esc(meta.name)}
            </span>
          </div>
          <h2 class="section-title" style="margin-top:0.2rem;">${state.draftIsNew ? 'Build New Form' : 'Edit Form'}</h2>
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
      <!-- Left: Title + Questions -->
      <div>
        <div class="card builder-hero-card">
          <input type="text" class="builder-title-input" id="draft-title" placeholder="Enter form title..." value="${esc(draft.title)}" />
          <textarea class="builder-desc-input" id="draft-desc" rows="2" placeholder="Add a short description or instructions for respondents...">${esc(draft.description)}</textarea>
        </div>

        <div class="question-list" id="builder-q-list">
          ${draft.questions.map((q, idx) => renderBuilderQuestionCard(q, idx, draft.type === 'quiz')).join('')}
        </div>

        <div class="add-q-bar">
          <div class="add-q-bar-title">Add a Question / Field</div>
          <div class="add-q-pills">
            ${QUESTION_TYPES.map((qt) => `
              <button class="q-pill" data-add-q="${qt.id}">
                <i data-lucide="${qt.icon}"></i>
                <span>${esc(qt.label)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- Right: Settings Panel -->
      <aside class="settings-stack">
        <div class="card">
          <label class="field-label">Form Category</label>
          <select class="select" id="draft-type-select">
            ${Object.values(FORM_TYPES).map((t) => `
              <option value="${t.id}" ${draft.type === t.id ? 'selected' : ''}>${esc(t.name)}</option>
            `).join('')}
          </select>

          <label class="field-label" style="margin-top:1rem;">Accent Theme Color</label>
          <div class="color-swatches">
            ${ACCENT_COLORS.map((c) => `
              <button class="swatch ${accent === c ? 'active' : ''}" data-color="${c}" style="background:${c}" aria-label="${c}"></button>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <label class="field-label">Behavior &amp; Settings</label>
          <div class="setting-row">
            <span class="small">Accepting Responses</span>
            <input type="checkbox" id="set-live" ${draft.status !== 'closed' ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span class="small">Show Live Results After Submit</span>
            <input type="checkbox" id="set-live-results" ${draft.settings?.showLiveResults ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span class="small">Allow Multiple Submissions</span>
            <input type="checkbox" id="set-allow-multi" ${draft.settings?.allowMultiple !== false ? 'checked' : ''} />
          </div>
          <div class="setting-row">
            <span class="small">Anonymous Mode Badge</span>
            <input type="checkbox" id="set-anon" ${draft.settings?.anonymous ? 'checked' : ''} />
          </div>

          <label class="field-label" style="margin-top:0.9rem;">Thank You Message</label>
          <textarea class="textarea" id="set-thanks" rows="2" placeholder="Shown after submission">${esc(draft.settings?.thankYouMessage || '')}</textarea>
        </div>
      </aside>
    </div>
  `;

  bindBuilderEvents();
}

function renderBuilderQuestionCard(q, idx, isQuiz) {
  const hasOptions = ['radio', 'checkbox', 'dropdown'].includes(q.type);
  const isScale = q.type === 'scale';

  return `
    <div class="q-card" data-q-idx="${idx}">
      <div class="q-card-top">
        <span class="q-num">${idx + 1}</span>
        <input type="text" class="input" data-q-label="${idx}" placeholder="Write your question here..." value="${esc(q.label)}" />
        <select class="select" data-q-type="${idx}">
          ${QUESTION_TYPES.map((qt) => `
            <option value="${qt.id}" ${q.type === qt.id ? 'selected' : ''}>${esc(qt.label)}</option>
          `).join('')}
        </select>
      </div>

      ${hasOptions ? `
        <div class="option-list">
          ${(q.options || []).map((opt, oIdx) => `
            <div class="option-row">
              <span class="option-marker ${q.type === 'checkbox' ? 'square' : ''}"></span>
              <input type="text" class="input" data-opt-input="${idx}:${oIdx}" value="${esc(opt)}" placeholder="Option ${oIdx + 1}" />
              ${isQuiz && q.type !== 'checkbox' ? `
                <button class="quiz-correct-btn ${q.correctOption === opt && opt !== '' ? 'is-correct' : ''}" data-set-correct="${idx}:${oIdx}" title="Mark as correct answer">
                  ${q.correctOption === opt && opt !== '' ? '✓ Correct' : 'Mark Answer'}
                </button>
              ` : ''}
              <button class="icon-btn" data-del-opt="${idx}:${oIdx}" title="Remove option"><i data-lucide="x"></i></button>
            </div>
          `).join('')}
        </div>
        <button class="btn btn-ghost btn-sm" data-add-opt="${idx}">
          <i data-lucide="plus"></i> Add Option
        </button>
      ` : ''}

      ${isScale ? `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:0.5rem;margin-top:0.4rem;">
          <div>
            <label class="field-label">Min</label>
            <input type="number" class="input" data-scale-min="${idx}" value="${q.scaleMin ?? 0}" min="0" max="1" />
          </div>
          <div>
            <label class="field-label">Max</label>
            <input type="number" class="input" data-scale-max="${idx}" value="${q.scaleMax ?? 10}" min="3" max="10" />
          </div>
          <div>
            <label class="field-label">Low Label</label>
            <input type="text" class="input" data-scale-minlbl="${idx}" value="${esc(q.scaleMinLabel || '')}" placeholder="Low" />
          </div>
          <div>
            <label class="field-label">High Label</label>
            <input type="text" class="input" data-scale-maxlbl="${idx}" value="${esc(q.scaleMaxLabel || '')}" placeholder="High" />
          </div>
        </div>
      ` : ''}

      ${q.type === 'rating' ? `<div class="muted-text small">★★★★★ 5-Star Interactive Rating</div>` : ''}
      ${q.type === 'emoji' ? `<div class="muted-text small">😡 😕 😐 🙂 🤩 Emoji Mood Selector</div>` : ''}
      ${q.type === 'yes_no' ? `<div class="muted-text small">Quick Yes / No Buttons</div>` : ''}
      ${q.type === 'date' ? `<div class="muted-text small">Date Picker Input</div>` : ''}

      <div class="q-card-footer">
        <div style="display:flex;align-items:center;gap:1rem;">
          <label class="toggle-label">
            <input type="checkbox" data-q-req="${idx}" ${q.required ? 'checked' : ''} />
            Required
          </label>
          ${isQuiz && hasOptions && q.type !== 'checkbox' ? `
            <label class="toggle-label">
              Points:
              <input type="number" class="input" style="width:68px;padding:0.25rem 0.45rem;" min="1" max="100" data-q-pts="${idx}" value="${q.points || 1}" />
            </label>
          ` : ''}
        </div>
        <div class="action-group">
          <button class="icon-btn" data-move-q="${idx}:up" title="Move Up"><i data-lucide="arrow-up"></i></button>
          <button class="icon-btn" data-move-q="${idx}:down" title="Move Down"><i data-lucide="arrow-down"></i></button>
          <button class="icon-btn" data-dup-q="${idx}" title="Duplicate Question"><i data-lucide="copy"></i></button>
          <button class="icon-btn" data-del-q="${idx}" title="Delete Question" style="color:var(--danger)"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    </div>
  `;
}

function bindBuilderEvents() {
  const draft = state.draft;

  document.getElementById('draft-title').addEventListener('input', (e) => { draft.title = e.target.value; });
  document.getElementById('draft-desc').addEventListener('input', (e) => { draft.description = e.target.value; });

  document.getElementById('draft-type-select').addEventListener('change', (e) => {
    draft.type = e.target.value;
    renderBuilder();
    refreshIcons();
  });

  viewRoot.querySelectorAll('[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.accentColor = btn.dataset.color;
      renderBuilder();
      refreshIcons();
    });
  });

  document.getElementById('set-live').addEventListener('change', (e) => {
    draft.status = e.target.checked ? 'live' : 'closed';
  });
  document.getElementById('set-live-results').addEventListener('change', (e) => {
    draft.settings.showLiveResults = e.target.checked;
  });
  document.getElementById('set-allow-multi').addEventListener('change', (e) => {
    draft.settings.allowMultiple = e.target.checked;
  });
  document.getElementById('set-anon').addEventListener('change', (e) => {
    draft.settings.anonymous = e.target.checked;
  });
  document.getElementById('set-thanks').addEventListener('input', (e) => {
    draft.settings.thankYouMessage = e.target.value;
  });

  // Add question
  viewRoot.querySelectorAll('[data-add-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.questions.push(createQuestion(btn.dataset.addQ));
      renderBuilder();
      refreshIcons();
    });
  });

  // Question inputs
  viewRoot.querySelectorAll('[data-q-label]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      draft.questions[+inp.dataset.qLabel].label = e.target.value;
    });
  });

  viewRoot.querySelectorAll('[data-q-type]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const idx = +sel.dataset.qType;
      const newType = e.target.value;
      const q = draft.questions[idx];
      q.type = newType;
      if (['radio', 'checkbox', 'dropdown'].includes(newType) && (!q.options || q.options.length === 0)) {
        q.options = ['Option 1', 'Option 2'];
      }
      renderBuilder();
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-q-req]').forEach((chk) => {
    chk.addEventListener('change', (e) => {
      draft.questions[+chk.dataset.qReq].required = e.target.checked;
    });
  });

  viewRoot.querySelectorAll('[data-q-pts]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      draft.questions[+inp.dataset.qPts].points = Math.max(1, parseInt(e.target.value, 10) || 1);
    });
  });

  // Scale inputs
  viewRoot.querySelectorAll('[data-scale-min]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMin].scaleMin = parseInt(e.target.value, 10) || 0; });
  });
  viewRoot.querySelectorAll('[data-scale-max]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMax].scaleMax = parseInt(e.target.value, 10) || 10; });
  });
  viewRoot.querySelectorAll('[data-scale-minlbl]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMinlbl].scaleMinLabel = e.target.value; });
  });
  viewRoot.querySelectorAll('[data-scale-maxlbl]').forEach((inp) => {
    inp.addEventListener('input', (e) => { draft.questions[+inp.dataset.scaleMaxlbl].scaleMaxLabel = e.target.value; });
  });

  // Option edits
  viewRoot.querySelectorAll('[data-opt-input]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const [qi, oi] = inp.dataset.optInput.split(':').map(Number);
      const oldVal = draft.questions[qi].options[oi];
      draft.questions[qi].options[oi] = e.target.value;
      if (draft.questions[qi].correctOption === oldVal) {
        draft.questions[qi].correctOption = e.target.value;
      }
    });
  });

  viewRoot.querySelectorAll('[data-set-correct]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qi, oi] = btn.dataset.setCorrect.split(':').map(Number);
      draft.questions[qi].correctOption = draft.questions[qi].options[oi];
      renderBuilder();
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-add-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = +btn.dataset.addOpt;
      draft.questions[qi].options.push(`Option ${draft.questions[qi].options.length + 1}`);
      renderBuilder();
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-del-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qi, oi] = btn.dataset.delOpt.split(':').map(Number);
      if (draft.questions[qi].options.length <= 1) return;
      draft.questions[qi].options.splice(oi, 1);
      renderBuilder();
      refreshIcons();
    });
  });

  // Move / Dup / Delete question
  viewRoot.querySelectorAll('[data-move-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qiStr, dir] = btn.dataset.moveQ.split(':');
      const qi = +qiStr;
      const target = dir === 'up' ? qi - 1 : qi + 1;
      if (target < 0 || target >= draft.questions.length) return;
      [draft.questions[qi], draft.questions[target]] = [draft.questions[target], draft.questions[qi]];
      renderBuilder();
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-dup-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = +btn.dataset.dupQ;
      const copy = JSON.parse(JSON.stringify(draft.questions[qi]));
      copy.id = uid('q');
      draft.questions.splice(qi + 1, 0, copy);
      renderBuilder();
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-del-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const qi = +btn.dataset.delQ;
      draft.questions.splice(qi, 1);
      renderBuilder();
      refreshIcons();
    });
  });

  document.getElementById('toggle-preview-btn').addEventListener('click', () => {
    state.builderPreview = true;
    renderBuilder();
    refreshIcons();
  });

  document.getElementById('publish-form-btn').addEventListener('click', handlePublishDraft);
}

async function handlePublishDraft() {
  const draft = state.draft;
  if (!draft.title.trim()) {
    showToast('Please enter a title for your form', 'error');
    return;
  }
  if (!draft.questions || draft.questions.length === 0) {
    showToast('Add at least one question before publishing', 'error');
    return;
  }
  const unnamed = draft.questions.find((q) => !q.label.trim());
  if (unnamed) {
    showToast('Please fill in all question labels', 'error');
    return;
  }

  try {
    const saved = await saveFormToCloud(draft);
    state.draft = null;
    showToast('Published live to Firebase!', 'success');
    navigate('#/');
    setTimeout(() => openShareModal(saved), 250);
  } catch (err) {
    console.error(err);
    showToast('Failed to save to Firebase. Check your connection.', 'error');
  }
}

// =========================================================
// 4. RESPONDENT FILL / VOTE VIEW
// =========================================================
function renderFillView(formId) {
  const form = state.forms.find((f) => f.id === formId);
  if (!form) {
    viewRoot.innerHTML = renderNotFound('Form not found', 'This survey link may be invalid or still syncing.');
    return;
  }

  const meta = FORM_TYPES[form.type] || FORM_TYPES.survey;
  const accent = form.accentColor || meta.color;

  if (form.status === 'closed') {
    viewRoot.innerHTML = `
      <div class="fill-shell">
        <div class="submitted-card" style="border-top-color:var(--danger);">
          <div class="submitted-icon" style="background:var(--danger-soft);color:var(--danger);">
            <i data-lucide="lock"></i>
          </div>
          <h2>${esc(form.title)}</h2>
          <p class="muted-text" style="margin:0.6rem 0 1.25rem;">This form is currently closed and no longer accepting responses.</p>
          <a href="#/" class="btn btn-secondary">Back to Survey Zone</a>
        </div>
      </div>
    `;
    return;
  }

  // Already submitted screen
  if (state.fillSubmittedId === form.id) {
    const resps = getResponsesFor(form.id);
    viewRoot.innerHTML = `
      <div class="fill-shell" style="--form-accent:${accent}">
        <div class="submitted-card">
          <div class="submitted-icon"><i data-lucide="check-circle-2"></i></div>
          <h2>${esc(form.settings?.thankYouMessage || 'Thank you! Your response has been recorded.')}</h2>
          <p class="muted-text" style="margin-top:0.4rem;">${esc(form.title)}</p>

          ${state.fillQuizResult ? `
            <div class="quiz-score-pill">
              <i data-lucide="award"></i>
              <span>Score: ${state.fillQuizResult.earned} / ${state.fillQuizResult.total} (${state.fillQuizResult.pct}%)</span>
            </div>
          ` : ''}

          <div style="display:flex;justify-content:center;gap:0.65rem;flex-wrap:wrap;margin-top:1.25rem;">
            ${form.settings?.allowMultiple !== false ? `
              <button class="btn btn-primary" id="submit-another-btn"><i data-lucide="rotate-ccw"></i> Submit Another</button>
            ` : ''}
            <a href="#/results/${form.id}" class="btn btn-secondary"><i data-lucide="bar-chart-2"></i> View Results</a>
            <a href="#/" class="btn btn-ghost">Back to Hub</a>
          </div>
        </div>

        ${form.settings?.showLiveResults ? `
          <div style="margin-top:1.5rem;">
            <div class="section-head">
              <div>
                <h3 class="section-title">Live Results (${resps.length} total votes)</h3>
                <p class="section-sub">Updates automatically in real time</p>
              </div>
            </div>
            ${renderChoiceBarsOnly(form, resps)}
          </div>
        ` : ''}
      </div>
    `;

    const againBtn = document.getElementById('submit-another-btn');
    if (againBtn) {
      againBtn.addEventListener('click', () => {
        state.fillAnswers = {};
        state.fillSubmittedId = null;
        state.fillQuizResult = null;
        renderFillView(form.id);
        refreshIcons();
      });
    }
    return;
  }

  viewRoot.innerHTML = `
    <div class="fill-shell" style="--form-accent:${accent}">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem;">
        <a href="#/" class="btn btn-ghost btn-sm"><i data-lucide="arrow-left"></i> Survey Zone</a>
        <div class="action-group">
          <button class="btn btn-secondary btn-sm" id="fill-share-btn"><i data-lucide="share-2"></i> Share</button>
          <a href="#/results/${form.id}" class="btn btn-secondary btn-sm"><i data-lucide="bar-chart-2"></i> Results</a>
        </div>
      </div>

      ${renderFormFieldsMarkup(form, state.fillAnswers, false)}

      <div style="display:flex;justify-content:flex-end;gap:0.75rem;margin-top:1.25rem;">
        <button class="btn btn-primary btn-lg" id="submit-response-btn" style="background:${accent};">
          <i data-lucide="send"></i>
          <span>${form.type === 'poll' ? 'Cast Vote' : 'Submit Response'}</span>
        </button>
      </div>
    </div>
  `;

  document.getElementById('fill-share-btn').addEventListener('click', () => openShareModal(form));
  bindFillInputs(form);
  document.getElementById('submit-response-btn').addEventListener('click', () => handleSubmitResponse(form));
}

function renderFormFieldsMarkup(form, answers, isPreview) {
  const meta = FORM_TYPES[form.type] || FORM_TYPES.survey;
  const accent = form.accentColor || meta.color;

  return `
    <div class="fill-header-card" style="--form-accent:${accent}">
      <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
        <span class="badge badge-type" style="--card-accent:${accent}">
          <i data-lucide="${meta.icon}" style="width:13px;height:13px;"></i>
          ${esc(meta.name)}
        </span>
        ${form.settings?.anonymous ? `<span class="badge" style="background:var(--surface-2);color:var(--text-secondary);">Anonymous Friendly</span>` : ''}
      </div>
      <h1 class="fill-title">${esc(form.title || 'Untitled Form')}</h1>
      ${form.description ? `<p class="fill-desc">${esc(form.description)}</p>` : ''}
    </div>

    ${(form.questions || []).map((q, idx) => {
      const val = answers[q.id];
      return `
        <div class="fill-q-card">
          <label class="fill-q-label">
            ${idx + 1}. ${esc(q.label || 'Untitled Question')}
            ${q.required ? '<span class="req-star">*</span>' : ''}
          </label>
          ${renderQuestionInput(q, val, isPreview)}
        </div>
      `;
    }).join('')}
  `;
}

function renderQuestionInput(q, val, isPreview) {
  const dis = isPreview ? 'disabled' : '';
  if (q.type === 'short_text') {
    return `<input type="text" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="Type your answer..." ${dis} />`;
  }
  if (q.type === 'long_text') {
    return `<textarea class="textarea" data-ans="${q.id}" placeholder="Write your response..." ${dis}>${esc(val || '')}</textarea>`;
  }
  if (q.type === 'date') {
    return `<input type="date" class="input" data-ans="${q.id}" value="${esc(val || '')}" ${dis} />`;
  }
  if (q.type === 'dropdown') {
    return `
      <select class="select" data-ans="${q.id}" ${dis}>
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
    return `
      <div class="star-row">
        ${[1, 2, 3, 4, 5].map((n) => `
          <button type="button" class="star-btn ${num >= n ? 'active' : ''}" data-star="${q.id}:${n}" ${dis}>★</button>
        `).join('')}
      </div>
    `;
  }
  if (q.type === 'emoji') {
    return `
      <div class="emoji-row">
        ${EMOJI_OPTIONS.map((em) => `
          <button type="button" class="emoji-btn ${String(val) === em.value ? 'active' : ''}" data-emoji="${q.id}:${em.value}" ${dis}>
            <span class="emoji-char">${em.emoji}</span>
            <span class="emoji-lbl">${em.label}</span>
          </button>
        `).join('')}
      </div>
    `;
  }
  if (q.type === 'scale') {
    const min = q.scaleMin ?? 0;
    const max = q.scaleMax ?? 10;
    const nums = [];
    for (let i = min; i <= max; i++) nums.push(i);
    return `
      <div class="scale-row">
        ${nums.map((n) => `
          <button type="button" class="scale-btn ${String(val) === String(n) ? 'active' : ''}" data-scale="${q.id}:${n}" ${dis}>${n}</button>
        `).join('')}
      </div>
      <div class="scale-ends">
        <span>${esc(q.scaleMinLabel || min)}</span>
        <span>${esc(q.scaleMaxLabel || max)}</span>
      </div>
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
  return '';
}

function bindFillInputs(form) {
  viewRoot.querySelectorAll('[data-ans]').forEach((el) => {
    el.addEventListener('input', (e) => { state.fillAnswers[el.dataset.ans] = e.target.value; });
    el.addEventListener('change', (e) => { state.fillAnswers[el.dataset.ans] = e.target.value; });
  });

  viewRoot.querySelectorAll('[data-radio]').forEach((el) => {
    el.addEventListener('change', () => {
      state.fillAnswers[el.dataset.radio] = el.value;
      renderFillView(form.id);
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-check]').forEach((el) => {
    el.addEventListener('change', () => {
      const qid = el.dataset.check;
      const cur = Array.isArray(state.fillAnswers[qid]) ? [...state.fillAnswers[qid]] : [];
      if (el.checked) {
        if (!cur.includes(el.value)) cur.push(el.value);
      } else {
        const idx = cur.indexOf(el.value);
        if (idx >= 0) cur.splice(idx, 1);
      }
      state.fillAnswers[qid] = cur;
      renderFillView(form.id);
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-star]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qid, n] = btn.dataset.star.split(':');
      state.fillAnswers[qid] = Number(n);
      renderFillView(form.id);
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-emoji]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qid, v] = btn.dataset.emoji.split(':');
      state.fillAnswers[qid] = v;
      renderFillView(form.id);
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-scale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qid, n] = btn.dataset.scale.split(':');
      state.fillAnswers[qid] = Number(n);
      renderFillView(form.id);
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-yesno]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [qid, v] = btn.dataset.yesno.split(':');
      state.fillAnswers[qid] = v;
      renderFillView(form.id);
      refreshIcons();
    });
  });
}

async function handleSubmitResponse(form) {
  // Validate required
  for (const q of form.questions || []) {
    if (!q.required) continue;
    const val = state.fillAnswers[q.id];
    const empty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
    if (empty) {
      showToast(`Please answer: "${q.label}"`, 'error');
      return;
    }
  }

  // Score if quiz
  let quizResult = null;
  if (form.type === 'quiz') {
    let earned = 0;
    let total = 0;
    for (const q of form.questions || []) {
      if (q.correctOption) {
        const pts = Number(q.points) || 1;
        total += pts;
        if (state.fillAnswers[q.id] === q.correctOption) earned += pts;
      }
    }
    if (total > 0) {
      quizResult = { earned, total, pct: Math.round((earned / total) * 100) };
    }
  }

  const resp = {
    id: uid('resp'),
    formId: form.id,
    answers: { ...state.fillAnswers },
    quizScore: quizResult,
    submittedAt: new Date().toISOString()
  };

  try {
    await submitResponseToCloud(resp);
    state.fillSubmittedId = form.id;
    state.fillQuizResult = quizResult;
    showToast('Response submitted!', 'success');
    renderFillView(form.id);
    refreshIcons();
  } catch (err) {
    console.error(err);
    showToast('Could not submit response. Try again.', 'error');
  }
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
            return `
              <div class="bar-row">
                <div class="bar-head">
                  <span>${esc(o)}</span>
                  <span>${c} (${pct}%)</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }).join('');
}

// =========================================================
// 5. LIVE RESULTS & ANALYTICS DASHBOARD
// =========================================================
function renderResultsView(formId) {
  const form = state.forms.find((f) => f.id === formId);
  if (!form) {
    viewRoot.innerHTML = renderNotFound('Form not found', 'Could not load results for this form.');
    return;
  }

  const meta = FORM_TYPES[form.type] || FORM_TYPES.survey;
  const accent = form.accentColor || meta.color;
  const resps = getResponsesFor(form.id);

  viewRoot.innerHTML = `
    <div class="builder-header" style="--form-accent:${accent}">
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <a href="#/" class="icon-btn" title="Back to Hub"><i data-lucide="arrow-left"></i></a>
        <div>
          <span class="badge badge-type" style="--card-accent:${accent}">${esc(meta.name)} Results</span>
          <h1 class="section-title" style="font-size:1.45rem;margin-top:0.2rem;">${esc(form.title)}</h1>
        </div>
      </div>
      <div class="action-group">
        <button class="btn btn-secondary btn-sm" id="res-share-btn"><i data-lucide="share-2"></i> Share</button>
        <a href="#/f/${form.id}" class="btn btn-secondary btn-sm"><i data-lucide="external-link"></i> Open Form</a>
        <a href="#/edit/${form.id}" class="btn btn-secondary btn-sm"><i data-lucide="pencil"></i> Edit</a>
        <button class="btn btn-primary btn-sm" id="export-csv-btn"><i data-lucide="download"></i> Export CSV</button>
      </div>
    </div>

    <div class="results-stats">
      <div class="metric-card">
        <div class="metric-label">Total Responses</div>
        <div class="metric-val">${resps.length}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Questions</div>
        <div class="metric-val">${(form.questions || []).length}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Status</div>
        <div class="metric-val" style="font-size:1.25rem;color:${form.status === 'closed' ? 'var(--danger)' : 'var(--success)'};">
          ${form.status === 'closed' ? 'Closed' : 'Live & Syncing'}
        </div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Latest Response</div>
        <div class="metric-val" style="font-size:1.05rem;">${resps[0] ? formatDateTime(resps[0].submittedAt) : 'None yet'}</div>
      </div>
    </div>

    <div class="chip-group" style="margin-bottom:1.15rem;">
      <button class="chip ${state.resultsTab === 'summary' ? 'active' : ''}" data-res-tab="summary">Summary &amp; Charts</button>
      <button class="chip ${state.resultsTab === 'table' ? 'active' : ''}" data-res-tab="table">Individual Responses (${resps.length})</button>
    </div>

    ${resps.length === 0 ? `
      <div class="empty-state">
        <div class="empty-icon"><i data-lucide="inbox"></i></div>
        <h3>Waiting for responses</h3>
        <p class="muted-text">Share this link with your audience — responses will appear here live as they come in!</p>
        <button class="btn btn-primary" id="empty-share-btn"><i data-lucide="share-2"></i> Share Form Link</button>
      </div>
    ` : (state.resultsTab === 'summary' ? renderResultsSummary(form, resps, accent) : renderResultsTable(form, resps))}
  `;

  document.getElementById('res-share-btn').addEventListener('click', () => openShareModal(form));
  const emptyShare = document.getElementById('empty-share-btn');
  if (emptyShare) emptyShare.addEventListener('click', () => openShareModal(form));
  document.getElementById('export-csv-btn').addEventListener('click', () => exportCSV(form, resps));

  viewRoot.querySelectorAll('[data-res-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.resultsTab = btn.dataset.resTab;
      renderResultsView(form.id);
      refreshIcons();
    });
  });

  viewRoot.querySelectorAll('[data-del-resp]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this individual response?')) return;
      try {
        await deleteResponseFromCloud(btn.dataset.delResp);
        showToast('Response deleted', 'success');
      } catch {
        showToast('Failed to delete response', 'error');
      }
    });
  });

  if (resps.length > 0 && state.resultsTab === 'summary') {
    mountResultCharts(form, resps, accent);
  }
}

function renderResultsSummary(form, resps, accent) {
  return (form.questions || []).map((q, idx) => {
    const vals = resps
      .map((r) => r.answers?.[q.id])
      .filter((v) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0));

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
          <div style="display:grid;grid-template-columns:1fr 220px;gap:1.25rem;align-items:center;">
            <div>
              ${opts.map((o) => {
                const c = counts[o] || 0;
                const pct = vals.length ? Math.round((c / vals.length) * 100) : 0;
                return `
                  <div class="bar-row">
                    <div class="bar-head">
                      <span>${esc(o)} ${q.correctOption === o ? '✓' : ''}</span>
                      <span>${c} (${pct}%)</span>
                    </div>
                    <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
            <div style="max-width:200px;margin:0 auto;">
              <canvas id="chart_${q.id}"></canvas>
            </div>
          </div>
        </div>
      `;
    }

    if (['rating', 'emoji', 'scale'].includes(q.type)) {
      const nums = vals.map(Number).filter((n) => !Number.isNaN(n));
      const avg = nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2) : '—';
      let extra = '';
      if (q.type === 'scale' && (q.scaleMax ?? 10) === 10 && nums.length > 0) {
        const promoters = nums.filter((n) => n >= 9).length;
        const detractors = nums.filter((n) => n <= 6).length;
        const nps = Math.round(((promoters - detractors) / nums.length) * 100);
        extra = `<span class="badge badge-live" style="margin-left:0.6rem;">NPS: ${nps > 0 ? '+' + nps : nps}</span>`;
      }
      return `
        <div class="result-q-card" style="--form-accent:${accent}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.8rem;">
            <h4>${idx + 1}. ${esc(q.label)}</h4>
            <div>
              <strong>Avg: ${avg}</strong>${extra}
            </div>
          </div>
          <div style="height:170px;">
            <canvas id="chart_${q.id}"></canvas>
          </div>
        </div>
      `;
    }

    // Text / Date answers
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
      const counts = opts.map((o) => {
        let c = 0;
        resps.forEach((r) => {
          const a = r.answers?.[q.id];
          if (Array.isArray(a) && a.includes(o)) c++;
          else if (a === o) c++;
        });
        return c;
      });
      const chart = new window.Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: opts,
          datasets: [{ data: counts, backgroundColor: palette.slice(0, opts.length), borderWidth: 0 }]
        },
        options: {
          responsive: true,
          plugins: { legend: { display: false } },
          cutout: '62%'
        }
      });
      state.activeCharts.push(chart);
    } else if (['rating', 'emoji', 'scale'].includes(q.type)) {
      const min = q.type === 'scale' ? (q.scaleMin ?? 0) : 1;
      const max = q.type === 'scale' ? (q.scaleMax ?? 10) : 5;
      const labels = [];
      const counts = [];
      for (let i = min; i <= max; i++) {
        labels.push(q.type === 'emoji' ? (EMOJI_OPTIONS[i - 1]?.emoji || String(i)) : String(i));
        counts.push(resps.filter((r) => Number(r.answers?.[q.id]) === i).length);
      }
      const chart = new window.Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{ data: counts, backgroundColor: accent, borderRadius: 6 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0 } },
            x: { grid: { display: false } }
          }
        }
      });
      state.activeCharts.push(chart);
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
            ${form.type === 'quiz' ? '<th>Score</th>' : ''}
            ${qs.map((q) => `<th>${esc(q.label)}</th>`).join('')}
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${resps.map((r, i) => `
            <tr>
              <td>${resps.length - i}</td>
              <td style="white-space:nowrap;">${formatDateTime(r.submittedAt)}</td>
              ${form.type === 'quiz' ? `<td><strong>${r.quizScore ? `${r.quizScore.earned}/${r.quizScore.total}` : '—'}</strong></td>` : ''}
              ${qs.map((q) => {
                const v = r.answers?.[q.id];
                const txt = Array.isArray(v) ? v.join(', ') : (v ?? '');
                return `<td>${esc(txt)}</td>`;
              }).join('')}
              <td>
                <button class="icon-btn" data-del-resp="${r.id}" title="Delete response" style="color:var(--danger)">
                  <i data-lucide="trash-2"></i>
                </button>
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
  const headers = ['Submitted At', ...(form.type === 'quiz' ? ['Quiz Score'] : []), ...qs.map((q) => q.label)];
  const rows = resps.map((r) => [
    r.submittedAt || '',
    ...(form.type === 'quiz' ? [r.quizScore ? `${r.quizScore.earned}/${r.quizScore.total}` : ''] : []),
    ...qs.map((q) => {
      const v = r.answers?.[q.id];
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
window.addEventListener('hashchange', renderCurrentRoute);

subscribeForms(
  (forms) => {
    state.forms = forms;
    state.loaded = true;
    const route = parseRoute();
    // Avoid clobbering active typing in builder or fill view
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

renderCurrentRoute();
