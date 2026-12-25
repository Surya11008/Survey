// Module B: Drag-and-Drop Survey Builder (No-Code Admin Studio)
import {
  ACCENT_COLORS,
  QUESTION_PALETTE_GROUPS,
  QUESTION_TYPES,
  createQuestion,
  uid
} from './templates.js';
import { DIRECTORY, REUSABLE_QUESTION_BANK } from './directory.js';
import { generateAISurvey, improveQuestionWording } from './ai.js';

export function renderBuilderView(ctx) {
  const { viewRoot, state, esc, refreshIcons, saveSurvey, openGenericModal, showToast } = ctx;
  const draft = state.draft;
  if (!draft) return;

  const s = draft.settings;
  const accent = draft.accentColor || '#4f46e5';

  viewRoot.innerHTML = `
    <div class="section-head">
      <div>
        <h1 class="section-title" style="font-size:1.45rem;">${state.draftIsNew ? 'No-Code Survey Studio' : 'Edit Survey'}</h1>
        <p class="section-sub">Drag &amp; drop questions, configure branching logic, RBAC security, and quiz/voting engines</p>
      </div>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button class="btn btn-gold btn-sm" id="open-ai-gen-btn"><i data-lucide="sparkles"></i> AI Generate</button>
        <button class="btn btn-secondary btn-sm" id="open-qbank-btn"><i data-lucide="library"></i> Question Bank</button>
        <button class="btn btn-secondary btn-sm" id="save-draft-survey-btn"><i data-lucide="save"></i> Save Draft</button>
        <button class="btn btn-secondary btn-sm" id="preview-survey-btn"><i data-lucide="eye"></i> Preview</button>
        <button class="btn btn-primary" id="publish-survey-btn"><i data-lucide="cloud-upload"></i> ${state.draftIsNew ? 'Publish Survey' : 'Save &amp; Publish'}</button>
      </div>
    </div>

    <div class="builder-layout" style="--builder-accent:${accent}">
      <!-- Left Canvas -->
      <div>
        <div class="card" style="border-top:5px solid ${accent};margin-bottom:1rem;">
          <div class="grid-2" style="margin-bottom:0.65rem;">
            <div>
              <label class="field-label">Survey Title (English)</label>
              <input type="text" class="input" id="b-title" value="${esc(draft.title)}" placeholder="e.g., Q1 Unit Feedback & Care Pulse" />
            </div>
            <div>
              <label class="field-label">Survey Title (Telugu — Optional)</label>
              <input type="text" class="input" id="b-title-te" value="${esc(draft.titleTe || '')}" placeholder="ఉదా: Q1 యూనిట్ ఫీడ్‌బ్యాక్" />
            </div>
          </div>
          <div class="grid-2">
            <div>
              <label class="field-label">Description / Briefing</label>
              <textarea class="textarea" id="b-desc" rows="2" placeholder="Explain purpose, anonymity, or instructions...">${esc(draft.description)}</textarea>
            </div>
            <div>
              <label class="field-label">Custom Short Link Slug</label>
              <input type="text" class="input mono" id="b-slug" value="${esc(draft.slug || '')}" placeholder="q1-pulse-check" />
              <div class="small muted-text" style="margin-top:0.25rem;">Link: s.sni.org.in/#/s/${esc(draft.slug || draft.id)}</div>
            </div>
          </div>
        </div>

        <!-- Draggable Question List -->
        <div id="builder-q-list">
          ${draft.questions.length === 0 ? `
            <div class="card" style="text-align:center;padding:2.2rem 1rem;border-style:dashed;margin-bottom:1rem;">
              <h3>Blank Canvas Ready</h3>
              <p class="muted-text small" style="margin-top:0.35rem;">Click any of the 25 Core &amp; Special field types below or load from the Question Bank.</p>
            </div>
          ` : draft.questions.map((q, idx) => renderQuestionEditorCard(q, idx, draft, esc)).join('')}
        </div>

        <!-- Grouped Tool Palette (Core 1-15, Special 16-25, Layout) -->
        <div class="card" style="margin-top:1rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.85rem;">
            <div>
              <h3 style="font-size:0.95rem;">Tool Palette — Add Question / Interactive Input</h3>
              <p class="small muted-text">25 Core &amp; Special input types + Section &amp; Media embeds</p>
            </div>
            <input type="text" class="input" id="palette-filter" placeholder="Search input type..." style="max-width:210px;padding:0.38rem 0.7rem;" />
          </div>
          ${QUESTION_PALETTE_GROUPS.map((grp) => {
            const items = QUESTION_TYPES.filter((qt) => qt.group === grp.id);
            return `
              <div style="margin-bottom:0.85rem;">
                <div class="field-label" style="color:${grp.color};">${esc(grp.name)}</div>
                <div style="display:flex;flex-wrap:wrap;gap:0.42rem;">
                  ${items.map((qt) => `
                    <button class="q-pill-color" data-add-q="${qt.id}" data-q-search="${esc(qt.label.toLowerCase())}" style="--pill-color:${qt.color}">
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

      <!-- Right Studio Settings Accordions -->
      <aside class="settings-stack">
        <!-- 1. Security & Privacy -->
        <details class="acc-card" open>
          <summary><span>🔒 Security, RBAC &amp; Privacy</span><i data-lucide="chevron-down" style="width:16px;"></i></summary>
          <div class="acc-body">
            <div class="switch-row">
              <div><span class="switch-title">True Anonymous Mode</span><span class="switch-hint">Verifies login, strips User ID before storing answers</span></div>
              <label class="switch"><input type="checkbox" id="sw-anon" ${s.isAnonymous ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">One-Response-Per-User Lock</span><span class="switch-hint">Blocks duplicate votes via submissions_log</span></div>
              <label class="switch"><input type="checkbox" id="sw-one-resp" ${s.oneResponsePerUser ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Dynamic Email SVG Watermark</span><span class="switch-hint">Anti-leak diagonal user email + timestamp</span></div>
              <label class="switch"><input type="checkbox" id="sw-watermark" ${s.watermark ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Require Google OAuth Sign-In</span><span class="switch-hint">Gate shared links behind Google Login</span></div>
              <label class="switch"><input type="checkbox" id="sw-google" ${s.requireGoogleLogin ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>

            <label class="field-label" style="margin-top:0.75rem;">Target Units (Unit-Level RBAC)</label>
            <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.7rem;">
              ${DIRECTORY.units.map((u) => {
                const active = (draft.targetUnits || []).includes(u.id);
                return `<button type="button" class="chip ${active ? 'active' : ''}" data-toggle-unit="${u.id}">${esc(u.id)}: ${esc(u.name.split(' ')[0])}</button>`;
              }).join('')}
            </div>

            <div class="grid-2">
              <div>
                <label class="field-label">Schedule Start Date</label>
                <input type="date" class="input" id="set-starts" value="${esc(s.startsAt || '')}" />
              </div>
              <div>
                <label class="field-label">Closing Date</label>
                <input type="date" class="input" id="set-closes" value="${esc(s.closesAt || '')}" />
              </div>
            </div>
            <div style="margin-top:0.55rem;">
              <label class="field-label">Meeting PIN / Passcode (Optional)</label>
              <input type="text" class="input mono" id="set-pin" value="${esc(s.passcode || '')}" placeholder="Optional PIN" />
            </div>
            <div class="switch-row" style="margin-top:0.45rem;">
              <div><span class="switch-title">Publish to Public Marketplace</span><span class="switch-hint">Share publicly so others can take or clone</span></div>
              <label class="switch"><input type="checkbox" id="sw-public" ${s.isPublic ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Allow Response Editing</span><span class="switch-hint">Managers/Admins can edit responses in Analytics</span></div>
              <label class="switch"><input type="checkbox" id="sw-edit-resp" ${s.allowResponseEdit !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Issue Completion Certificate</span><span class="switch-hint">Generate printable certificate after submission</span></div>
              <label class="switch"><input type="checkbox" id="sw-cert" ${s.issueCertificate ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
          </div>
        </details>

        <!-- 2. Flow, Logic & UX -->
        <details class="acc-card" open>
          <summary><span>⚡ Flow, Logic &amp; Validation</span><i data-lucide="chevron-down" style="width:16px;"></i></summary>
          <div class="acc-body">
            <label class="field-label">Display Mode</label>
            <select class="select" id="set-display-mode" style="margin-bottom:0.6rem;">
              <option value="classic" ${s.displayMode === 'classic' ? 'selected' : ''}>Classic All-in-One Scroll</option>
              <option value="wizard" ${s.displayMode === 'wizard' ? 'selected' : ''}>Multi-Page Wizard Stepper</option>
              <option value="conversational" ${s.displayMode === 'conversational' ? 'selected' : ''}>One-Question-at-a-Time Mode</option>
            </select>

            <div class="switch-row">
              <div><span class="switch-title">Conditional Branching &amp; Skip Logic</span><span class="switch-hint">Show/jump questions based on prior answers</span></div>
              <label class="switch"><input type="checkbox" id="sw-branch" ${s.enableBranching ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Confirmation Review Screen</span><span class="switch-hint">Preview summary before final submit</span></div>
              <label class="switch"><input type="checkbox" id="sw-review" ${s.enableConfirmReview ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Shuffle Questions / Options</span><span class="switch-hint">Randomize order to reduce bias</span></div>
              <label class="switch"><input type="checkbox" id="sw-shuffle" ${s.shuffleQuestions ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Profanity &amp; Spam Filter</span><span class="switch-hint">Auto-block abusive or spam text</span></div>
              <label class="switch"><input type="checkbox" id="sw-profanity" ${s.profanityFilter !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
          </div>
        </details>

        <!-- 3. Voting, Quiz & Distribution -->
        <details class="acc-card">
          <summary><span>🏆 Quiz, Voting &amp; Quota Engine</span><i data-lucide="chevron-down" style="width:16px;"></i></summary>
          <div class="acc-body">
            <div class="switch-row">
              <div><span class="switch-title">Quiz / Scoring Mode</span><span class="switch-hint">Auto-grade, explanations, leaderboard &amp; certificate</span></div>
              <label class="switch"><input type="checkbox" id="sw-quiz" ${s.quizMode ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            ${s.quizMode ? `
              <div style="margin:0.5rem 0;">
                <label class="field-label">Timer (Minutes, 0 = none)</label>
                <input type="number" class="input" id="set-timer" min="0" max="120" value="${s.timerMinutes || 0}" />
              </div>
            ` : ''}
            <div class="switch-row">
              <div><span class="switch-title">Live Poll Ticker &amp; Quorum</span><span class="switch-hint">Real-time vote bars + minimum participation %</span></div>
              <label class="switch"><input type="checkbox" id="sw-live-res" ${s.showLiveResults ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Weighted Voting (Role Weight)</span><span class="switch-hint">Apply role weight (Leader 1.5–2x, Member 1x)</span></div>
              <label class="switch"><input type="checkbox" id="sw-weighted" ${s.weightedVoting ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Peer Upvoting / Idea Board</span><span class="switch-hint">Let members upvote peer suggestions</span></div>
              <label class="switch"><input type="checkbox" id="sw-upvote" ${s.allowUpvoting ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>
            <div class="switch-row">
              <div><span class="switch-title">Kiosk Auto-Reset Mode</span><span class="switch-hint">Auto-restarts form after submit for shared tablets</span></div>
              <label class="switch"><input type="checkbox" id="sw-kiosk" ${s.kioskMode ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>

            <div class="grid-2" style="margin-top:0.65rem;">
              <div>
                <label class="field-label">Quorum Target (%)</label>
                <input type="number" class="input" id="set-quorum" min="10" max="100" value="${s.quorumTarget || 60}" />
              </div>
              <div>
                <label class="field-label">Quota Cap (0 = ∞)</label>
                <input type="number" class="input" id="set-quota" min="0" value="${s.quotaCap || 0}" />
              </div>
            </div>

            <label class="field-label" style="margin-top:0.7rem;">Recurring Schedule</label>
            <select class="select" id="set-recurring">
              <option value="none" ${s.recurring === 'none' ? 'selected' : ''}>One-Time</option>
              <option value="weekly" ${s.recurring === 'weekly' ? 'selected' : ''}>Weekly Pulse</option>
              <option value="monthly" ${s.recurring === 'monthly' ? 'selected' : ''}>Monthly Cycle</option>
            </select>
          </div>
        </details>

        <!-- 4. Branding & Custom Thank You -->
        <details class="acc-card">
          <summary><span>🎨 Branding &amp; Thank You Screen</span><i data-lucide="chevron-down" style="width:16px;"></i></summary>
          <div class="acc-body">
            <label class="field-label">Accent Color</label>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.8rem;">
              ${ACCENT_COLORS.map((c) => `<button type="button" class="icon-btn" data-accent="${c}" style="background:${c};border-color:${accent === c ? 'var(--text)' : 'transparent'};border-width:2px;"></button>`).join('')}
            </div>
            <label class="field-label">Custom Thank You Message</label>
            <textarea class="textarea" id="set-thanks" rows="2">${esc(s.thankYouMessage || '')}</textarea>
          </div>
        </details>
      </aside>
    </div>
  `;

  bindBuilderHandlers(ctx);
  refreshIcons();
}

function renderQuestionEditorCard(q, idx, draft, esc) {
  const qt = QUESTION_TYPES.find((t) => t.id === q.type) || QUESTION_TYPES[0];
  const hasOpts = ['radio', 'checkbox', 'searchable_dropdown', 'ranking', 'point_allocator', 'image_choice', 'tag_selector'].includes(q.type);
  const canBranch = ['radio', 'searchable_dropdown', 'yes_no_maybe'].includes(q.type);
  const branchVals = q.type === 'yes_no_maybe' ? ['Yes', 'No', 'Maybe'] : (q.options || []);
  const laterQs = draft.questions.slice(idx + 1);

  return `
    <div class="q-card" draggable="true" data-drag-idx="${idx}" style="--q-accent:${qt.color}">
      <div style="display:grid;grid-template-columns:auto 1fr 195px;gap:0.6rem;align-items:center;margin-bottom:0.7rem;">
        <span class="badge badge-neutral" style="cursor:grab;" title="Drag to reorder">⋮⋮ Q${idx + 1}</span>
        <input type="text" class="input" data-q-label="${idx}" value="${esc(q.label)}" placeholder="Question text (supports {{q_id}} answer piping)..." />
        <select class="select" data-q-type="${idx}">
          ${QUESTION_TYPES.map((t) => `<option value="${t.id}" ${q.type === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
        </select>
      </div>

      ${hasOpts ? `
        <div style="display:flex;flex-direction:column;gap:0.4rem;margin-bottom:0.55rem;">
          ${(q.options || []).map((opt, oi) => `
            <div style="display:flex;gap:0.45rem;align-items:center;">
              <span class="small muted-text" style="width:20px;">${oi + 1}.</span>
              <input type="text" class="input" data-opt="${idx}:${oi}" value="${esc(opt)}" />
              ${draft.settings.quizMode && q.type === 'radio' ? `
                <button type="button" class="btn btn-sm ${q.correctOption === opt && opt ? 'btn-primary' : 'btn-secondary'}" data-set-correct="${idx}:${oi}">
                  ${q.correctOption === opt && opt ? '✓ Correct' : 'Answer'}
                </button>
              ` : ''}
              <button type="button" class="icon-btn" data-del-opt="${idx}:${oi}"><i data-lucide="x"></i></button>
            </div>
          `).join('')}
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-add-opt="${idx}"><i data-lucide="plus"></i> Add Option</button>
      ` : ''}

      ${q.type === 'matrix' ? `
        <div class="grid-2" style="margin-top:0.4rem;">
          <div>
            <label class="field-label">Matrix Rows (comma-separated)</label>
            <input type="text" class="input" data-matrix-rows="${idx}" value="${esc((q.rows || []).join(', '))}" />
          </div>
          <div>
            <label class="field-label">Matrix Columns (comma-separated)</label>
            <input type="text" class="input" data-matrix-cols="${idx}" value="${esc((q.columns || []).join(', '))}" />
          </div>
        </div>
      ` : ''}

      ${q.type === 'dynamic_table' ? `
        <div style="margin-top:0.4rem;">
          <label class="field-label">Table Columns (comma-separated)</label>
          <input type="text" class="input" data-matrix-cols="${idx}" value="${esc((q.columns || ['Col 1', 'Col 2']).join(', '))}" />
        </div>
      ` : ''}

      ${q.type === 'media_embed' ? `
        <div style="margin-top:0.4rem;">
          <label class="field-label">YouTube Embed URL or Image URL</label>
          <input type="url" class="input" data-media-url="${idx}" value="${esc(q.mediaUrl || '')}" placeholder="https://www.youtube.com/embed/... or image URL" />
        </div>
      ` : ''}

      ${['short_text', 'long_text'].includes(q.type) ? `
        <div class="grid-2" style="margin-top:0.5rem;">
          <div>
            <label class="field-label">Regex Validation (Optional)</label>
            <select class="select" data-q-regex="${idx}">
              <option value="" ${!q.regexPattern ? 'selected' : ''}>None</option>
              <option value="^[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}$" ${q.regexPattern?.includes('@') ? 'selected' : ''}>Email Format</option>
              <option value="^[0-9+\\-\\s]{10,15}$" ${q.regexPattern?.includes('10,15') ? 'selected' : ''}>Phone Number (10-15 digits)</option>
              <option value="^[A-Z]{2,4}-[0-9]{3,6}$" ${q.regexPattern?.includes('A-Z') ? 'selected' : ''}>Member ID (e.g., SNI-1042)</option>
            </select>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;">
            <div><label class="field-label">Min Chars</label><input type="number" class="input" data-q-minc="${idx}" value="${q.minChars || 0}" min="0" /></div>
            <div><label class="field-label">Max Chars</label><input type="number" class="input" data-q-maxc="${idx}" value="${q.maxChars || 0}" min="0" /></div>
          </div>
        </div>
      ` : ''}

      ${draft.settings.quizMode && q.type === 'radio' ? `
        <div style="margin-top:0.55rem;">
          <label class="field-label">Instant Explanation (shown after submit)</label>
          <input type="text" class="input" data-q-exp="${idx}" value="${esc(q.explanation || '')}" placeholder="Why is this the best answer?" />
        </div>
      ` : ''}

      ${draft.settings.enableBranching && canBranch ? `
        <div style="margin-top:0.65rem;padding:0.65rem;border-radius:10px;background:var(--surface-2);border:1px dashed var(--border-strong);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="field-label" style="margin:0;">Conditional Branching / Skip Logic</span>
            <button type="button" class="btn btn-ghost btn-sm" data-add-rule="${idx}">+ Add Jump Rule</button>
          </div>
          ${(q.branchRules || []).map((r, ri) => `
            <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:0.45rem;margin-top:0.45rem;">
              <select class="select" data-rule-val="${idx}:${ri}">
                <option value="">If Answer == ...</option>
                ${branchVals.map((v) => `<option value="${esc(v)}" ${r.whenValue === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
              </select>
              <select class="select" data-rule-jump="${idx}:${ri}">
                <option value="">→ Jump to ...</option>
                ${laterQs.map((lq, li) => `<option value="${lq.id}" ${r.jumpTo === lq.id ? 'selected' : ''}>Q${idx + 2 + li}: ${esc((lq.label || 'Untitled').slice(0, 22))}</option>`).join('')}
                <option value="__END__" ${r.jumpTo === '__END__' ? 'selected' : ''}>End Survey</option>
              </select>
              <button type="button" class="icon-btn" data-del-rule="${idx}:${ri}"><i data-lucide="x"></i></button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:0.75rem;padding-top:0.65rem;border-top:1px solid var(--border);flex-wrap:wrap;gap:0.5rem;">
        <div style="display:flex;align-items:center;gap:0.85rem;">
          <label class="small" style="display:inline-flex;align-items:center;gap:0.4rem;font-weight:600;cursor:pointer;">
            <input type="checkbox" data-q-req="${idx}" ${q.required ? 'checked' : ''} /> Required
          </label>
          <span class="mono muted-text" style="font-size:0.72rem;">Pipe ID: {{${q.id}}}</span>
        </div>
        <div style="display:flex;gap:0.35rem;">
          <button type="button" class="btn btn-ghost btn-sm" data-ai-improve="${idx}" title="AI Question Improver" style="color:var(--gold);"><i data-lucide="sparkles"></i> Improve</button>
          <button type="button" class="icon-btn" data-move-q="${idx}:up" title="Move Up"><i data-lucide="arrow-up"></i></button>
          <button type="button" class="icon-btn" data-move-q="${idx}:down" title="Move Down"><i data-lucide="arrow-down"></i></button>
          <button type="button" class="icon-btn" data-dup-q="${idx}" title="Clone Question"><i data-lucide="copy"></i></button>
          <button type="button" class="icon-btn" data-del-q="${idx}" title="Delete" style="color:var(--danger);"><i data-lucide="trash-2"></i></button>
        </div>
      </div>
    </div>
  `;
}

function bindBuilderHandlers(ctx) {
  const { viewRoot, state, saveSurvey, openGenericModal, showToast, navigate } = ctx;
  const draft = state.draft;
  const rerender = () => renderBuilderView(ctx);

  document.getElementById('b-title').addEventListener('input', (e) => { draft.title = e.target.value; });
  document.getElementById('b-title-te').addEventListener('input', (e) => { draft.titleTe = e.target.value; });
  document.getElementById('b-desc').addEventListener('input', (e) => { draft.description = e.target.value; });
  document.getElementById('b-slug').addEventListener('input', (e) => { draft.slug = e.target.value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, ''); });

  // Settings bindings
  const bindChk = (id, path, shouldRerender = false) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', (e) => { draft.settings[path] = e.target.checked; if (shouldRerender) rerender(); });
  };
  bindChk('sw-anon', 'isAnonymous');
  bindChk('sw-one-resp', 'oneResponsePerUser');
  bindChk('sw-watermark', 'watermark');
  bindChk('sw-google', 'requireGoogleLogin');
  bindChk('sw-branch', 'enableBranching', true);
  bindChk('sw-review', 'enableConfirmReview');
  bindChk('sw-shuffle', 'shuffleQuestions');
  bindChk('sw-profanity', 'profanityFilter');
  bindChk('sw-quiz', 'quizMode', true);
  bindChk('sw-live-res', 'showLiveResults');
  bindChk('sw-weighted', 'weightedVoting');
  bindChk('sw-upvote', 'allowUpvoting');
  bindChk('sw-kiosk', 'kioskMode');
  bindChk('sw-public', 'isPublic');
  bindChk('sw-edit-resp', 'allowResponseEdit');
  bindChk('sw-cert', 'issueCertificate');

  document.getElementById('set-pin').addEventListener('input', (e) => { draft.settings.passcode = e.target.value.trim(); });
  document.getElementById('set-starts').addEventListener('change', (e) => { draft.settings.startsAt = e.target.value; });
  document.getElementById('set-closes').addEventListener('change', (e) => { draft.settings.closesAt = e.target.value; });
  document.getElementById('set-display-mode').addEventListener('change', (e) => { draft.settings.displayMode = e.target.value; });
  document.getElementById('set-quorum').addEventListener('input', (e) => { draft.settings.quorumTarget = parseInt(e.target.value, 10) || 60; });
  document.getElementById('set-quota').addEventListener('input', (e) => { draft.settings.quotaCap = parseInt(e.target.value, 10) || 0; });
  document.getElementById('set-recurring').addEventListener('change', (e) => { draft.settings.recurring = e.target.value; });
  document.getElementById('set-thanks').addEventListener('input', (e) => { draft.settings.thankYouMessage = e.target.value; });
  const timerEl = document.getElementById('set-timer');
  if (timerEl) timerEl.addEventListener('input', (e) => { draft.settings.timerMinutes = parseInt(e.target.value, 10) || 0; });

  viewRoot.querySelectorAll('[data-toggle-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uidVal = btn.dataset.toggleUnit;
      const arr = new Set(draft.targetUnits || []);
      if (arr.has(uidVal)) arr.delete(uidVal); else arr.add(uidVal);
      draft.targetUnits = [...arr];
      rerender();
    });
  });

  viewRoot.querySelectorAll('[data-accent]').forEach((btn) => {
    btn.addEventListener('click', () => { draft.accentColor = btn.dataset.accent; rerender(); });
  });

  // Palette filter & add
  document.getElementById('palette-filter').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    viewRoot.querySelectorAll('[data-q-search]').forEach((b) => {
      b.style.display = (!q || b.dataset.qSearch.includes(q)) ? '' : 'none';
    });
  });
  viewRoot.querySelectorAll('[data-add-q]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.questions.push(createQuestion(btn.dataset.addQ));
      rerender();
    });
  });

  // AI Survey Generator Modal
  document.getElementById('open-ai-gen-btn').addEventListener('click', () => {
    openGenericModal(
      '✨ AI Survey Generator',
      'Enter any topic and let AI craft tailored questions across multiple input types',
      `<div style="display:flex;flex-direction:column;gap:0.85rem;">
        <div><label class="field-label">Survey Topic / Theme</label><input type="text" class="input" id="ai-topic-inp" placeholder="e.g., Annual Youth Conference Feedback, Employee Wellness, Product Launch" /></div>
        <div class="grid-2">
          <div>
            <label class="field-label">Survey Goal</label>
            <select class="select" id="ai-goal-sel">
              <option value="feedback">Comprehensive Feedback &amp; Ratings</option>
              <option value="poll">Quick Live Poll</option>
              <option value="quiz">Auto-Scored Quiz / Assessment</option>
              <option value="anonymous">Anonymous Culture Check</option>
            </select>
          </div>
          <div>
            <label class="field-label">Number of Questions</label>
            <input type="number" class="input" id="ai-count-inp" min="3" max="10" value="6" />
          </div>
        </div>
        <button class="btn btn-gold" id="run-ai-gen-btn"><i data-lucide="sparkles"></i> Generate Survey Now</button>
      </div>`,
      () => {
        document.getElementById('run-ai-gen-btn').addEventListener('click', () => {
          const topic = document.getElementById('ai-topic-inp').value.trim();
          if (!topic) { showToast('Please enter a topic first', 'error'); return; }
          const goal = document.getElementById('ai-goal-sel').value;
          const cnt = document.getElementById('ai-count-inp').value;
          state.draft = generateAISurvey(topic, goal, cnt, state.currentUser.id);
          state.draftIsNew = true;
          document.getElementById('generic-modal').classList.add('hidden');
          showToast(`AI generated "${state.draft.title}"!`, 'success');
          rerender();
        });
      }
    );
  });

  // AI Question Improver
  viewRoot.querySelectorAll('[data-ai-improve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = +btn.dataset.aiImprove;
      const q = draft.questions[idx];
      q.label = improveQuestionWording(q.label, q.type);
      showToast('✨ Question wording improved by AI!', 'success');
      rerender();
    });
  });

  // Save as Draft
  document.getElementById('save-draft-survey-btn').addEventListener('click', async () => {
    if (!draft.title.trim()) { showToast('Enter a title to save draft', 'error'); return; }
    draft.status = 'draft';
    await saveSurvey(draft, false);
    showToast('Saved as Draft!', 'success');
  });

  // Reusable Question Bank Modal
  document.getElementById('open-qbank-btn').addEventListener('click', () => {
    openGenericModal(
      'Reusable Question Bank',
      'Click any vetted organizational question to insert it into your survey',
      REUSABLE_QUESTION_BANK.map((q, i) => `
        <div class="card" style="margin-bottom:0.65rem;display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
          <div>
            <div style="font-weight:700;font-size:0.9rem;">${q.label}</div>
            <span class="badge badge-neutral">${q.type}</span>
          </div>
          <button class="btn btn-primary btn-sm" data-insert-bank="${i}">+ Insert</button>
        </div>
      `).join(''),
      () => {
        document.querySelectorAll('[data-insert-bank]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const item = REUSABLE_QUESTION_BANK[+btn.dataset.insertBank];
            draft.questions.push(createQuestion(item.type, item));
            showToast('Question inserted from bank!', 'success');
            rerender();
          });
        });
      }
    );
  });

  // Drag-and-Drop Reordering
  let dragFromIdx = null;
  viewRoot.querySelectorAll('[data-drag-idx]').forEach((card) => {
    card.addEventListener('dragstart', () => { dragFromIdx = +card.dataset.dragIdx; card.classList.add('dragging'); });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); });
    card.addEventListener('dragover', (e) => e.preventDefault());
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      const toIdx = +card.dataset.dragIdx;
      if (dragFromIdx === null || dragFromIdx === toIdx) return;
      const [moved] = draft.questions.splice(dragFromIdx, 1);
      draft.questions.splice(toIdx, 0, moved);
      rerender();
    });
  });

  // Question field edits
  viewRoot.querySelectorAll('[data-q-label]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.qLabel].label = e.target.value; }));
  viewRoot.querySelectorAll('[data-q-type]').forEach((el) => el.addEventListener('change', (e) => {
    const q = draft.questions[+el.dataset.qType];
    q.type = e.target.value;
    if (['radio', 'checkbox', 'searchable_dropdown', 'ranking', 'point_allocator', 'image_choice', 'tag_selector'].includes(q.type) && !q.options?.length) {
      q.options = ['Option 1', 'Option 2', 'Option 3'];
    }
    rerender();
  }));
  viewRoot.querySelectorAll('[data-q-req]').forEach((el) => el.addEventListener('change', (e) => { draft.questions[+el.dataset.qReq].required = e.target.checked; }));
  viewRoot.querySelectorAll('[data-q-regex]').forEach((el) => el.addEventListener('change', (e) => { draft.questions[+el.dataset.qRegex].regexPattern = e.target.value; }));
  viewRoot.querySelectorAll('[data-q-minc]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.qMinc].minChars = parseInt(e.target.value, 10) || 0; }));
  viewRoot.querySelectorAll('[data-q-maxc]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.qMaxc].maxChars = parseInt(e.target.value, 10) || 0; }));
  viewRoot.querySelectorAll('[data-q-exp]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.qExp].explanation = e.target.value; }));
  viewRoot.querySelectorAll('[data-media-url]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.mediaUrl].mediaUrl = e.target.value; }));
  viewRoot.querySelectorAll('[data-matrix-rows]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.matrixRows].rows = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); }));
  viewRoot.querySelectorAll('[data-matrix-cols]').forEach((el) => el.addEventListener('input', (e) => { draft.questions[+el.dataset.matrixCols].columns = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); }));

  // Options
  viewRoot.querySelectorAll('[data-opt]').forEach((el) => el.addEventListener('input', (e) => {
    const [qi, oi] = el.dataset.opt.split(':').map(Number);
    draft.questions[qi].options[oi] = e.target.value;
  }));
  viewRoot.querySelectorAll('[data-add-opt]').forEach((el) => el.addEventListener('click', () => {
    const q = draft.questions[+el.dataset.addOpt];
    q.options.push(`Option ${q.options.length + 1}`);
    rerender();
  }));
  viewRoot.querySelectorAll('[data-del-opt]').forEach((el) => el.addEventListener('click', () => {
    const [qi, oi] = el.dataset.delOpt.split(':').map(Number);
    if (draft.questions[qi].options.length > 1) { draft.questions[qi].options.splice(oi, 1); rerender(); }
  }));
  viewRoot.querySelectorAll('[data-set-correct]').forEach((el) => el.addEventListener('click', () => {
    const [qi, oi] = el.dataset.setCorrect.split(':').map(Number);
    draft.questions[qi].correctOption = draft.questions[qi].options[oi];
    rerender();
  }));

  // Branching rules
  viewRoot.querySelectorAll('[data-add-rule]').forEach((el) => el.addEventListener('click', () => {
    const q = draft.questions[+el.dataset.addRule];
    q.branchRules = q.branchRules || [];
    q.branchRules.push({ whenValue: '', jumpTo: '' });
    rerender();
  }));
  viewRoot.querySelectorAll('[data-rule-val]').forEach((el) => el.addEventListener('change', (e) => {
    const [qi, ri] = el.dataset.ruleVal.split(':').map(Number);
    draft.questions[qi].branchRules[ri].whenValue = e.target.value;
  }));
  viewRoot.querySelectorAll('[data-rule-jump]').forEach((el) => el.addEventListener('change', (e) => {
    const [qi, ri] = el.dataset.ruleJump.split(':').map(Number);
    draft.questions[qi].branchRules[ri].jumpTo = e.target.value;
  }));
  viewRoot.querySelectorAll('[data-del-rule]').forEach((el) => el.addEventListener('click', () => {
    const [qi, ri] = el.dataset.delRule.split(':').map(Number);
    draft.questions[qi].branchRules.splice(ri, 1);
    rerender();
  }));

  // Move/Clone/Delete
  viewRoot.querySelectorAll('[data-move-q]').forEach((el) => el.addEventListener('click', () => {
    const [qiStr, dir] = el.dataset.moveQ.split(':');
    const qi = +qiStr;
    const t = dir === 'up' ? qi - 1 : qi + 1;
    if (t < 0 || t >= draft.questions.length) return;
    [draft.questions[qi], draft.questions[t]] = [draft.questions[t], draft.questions[qi]];
    rerender();
  }));
  viewRoot.querySelectorAll('[data-dup-q]').forEach((el) => el.addEventListener('click', () => {
    const qi = +el.dataset.dupQ;
    const copy = JSON.parse(JSON.stringify(draft.questions[qi]));
    copy.id = uid('q');
    draft.questions.splice(qi + 1, 0, copy);
    rerender();
  }));
  viewRoot.querySelectorAll('[data-del-q]').forEach((el) => el.addEventListener('click', () => {
    draft.questions.splice(+el.dataset.delQ, 1);
    rerender();
  }));

  document.getElementById('preview-survey-btn').addEventListener('click', async () => {
    if (!draft.title.trim()) { showToast('Enter a title first', 'error'); return; }
    await saveSurvey(draft, false);
    navigate(`#/take/${draft.id}`);
  });

  document.getElementById('publish-survey-btn').addEventListener('click', async () => {
    if (!draft.title.trim()) { showToast('Please enter a Survey Title', 'error'); return; }
    if (!draft.questions.length) { showToast('Add at least 1 question before publishing', 'error'); return; }
    draft.status = 'live';
    await saveSurvey(draft, true);
  });
}
