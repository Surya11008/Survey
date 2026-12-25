// Module C: Live Respondent Experience, All 25 Interactive Inputs, Quiz, Voting, & Upvoting Engine
import { EMOJI_RATINGS, uid } from './templates.js';
import { DIRECTORY, PROFANITY_LIST } from './directory.js';

function applyPiping(text, answers) {
  return String(text || '').replace(/\{\{([^}]+)\}\}/g, (_, qid) => {
    const val = answers[qid.trim()];
    if (val === undefined || val === null || val === '') return '___';
    return Array.isArray(val) ? val.join(', ') : String(val);
  });
}

function getVisibleQuestions(survey, answers) {
  const qs = survey.questions || [];
  if (!survey.settings?.enableBranching) return qs.map((q, i) => ({ q, idx: i }));
  const visible = [];
  let i = 0;
  const seen = new Set();
  while (i < qs.length && !seen.has(i)) {
    seen.add(i);
    const q = qs[i];
    visible.push({ q, idx: i });
    const ans = answers[q.id];
    const match = (q.branchRules || []).find((r) => r.whenValue && String(ans) === String(r.whenValue));
    if (match?.jumpTo) {
      if (match.jumpTo === '__END__') break;
      const target = qs.findIndex((item) => item.id === match.jumpTo);
      if (target > i) { i = target; continue; }
    }
    i++;
  }
  return visible;
}

export function renderRespondentView(ctx, survey) {
  const { viewRoot, state, esc, t, refreshIcons, submitSurveyResponse, upvoteResponse, openShareModal, openGenericModal, showToast, navigate } = ctx;
  const s = survey.settings || {};
  const accent = survey.accentColor || '#4f46e5';
  const user = state.currentUser;
  const responses = state.responses.filter((r) => r.surveyId === survey.id);
  const submissions = state.submissions.filter((sub) => sub.surveyId === survey.id);

  // Initialize fill session for this survey
  if (state.fill.surveyId !== survey.id) {
    const savedDraft = JSON.parse(localStorage.getItem(`sz_draft_${survey.id}`) || 'null');
    state.fill = {
      surveyId: survey.id,
      answers: savedDraft?.answers || {},
      stepIndex: 0,
      pinVerified: !s.passcode,
      reviewMode: false,
      submitted: false,
      quizResult: null,
      unitId: state.urlParams.unit || user.unitId || 'U1',
      groupId: state.urlParams.group || user.groupId || 'G1'
    };
  }

  // Schedule Start, Expiry & Quota Checks
  const isNotStarted = s.startsAt && new Date(s.startsAt) > new Date(new Date().toDateString());
  const isExpired = s.closesAt && new Date(s.closesAt) < new Date(new Date().toDateString());
  const isQuotaFull = s.quotaCap > 0 && responses.length >= s.quotaCap;
  const alreadySubmitted = s.oneResponsePerUser && submissions.some((sub) => sub.userId === user.id);

  if (survey.status === 'closed' || isNotStarted || isExpired || isQuotaFull) {
    viewRoot.innerHTML = `
      <div class="fill-shell">
        <div class="card" style="text-align:center;padding:2.5rem 1.5rem;border-top:5px solid var(--danger);">
          <h2>${esc(survey.title)}</h2>
          <p class="muted-text" style="margin:0.65rem 0 1.25rem;">
            ${isNotStarted ? `This survey is scheduled to open on ${s.startsAt}.` : isQuotaFull ? `Response quota (${s.quotaCap}) has been reached.` : isExpired ? `This survey closed on ${s.closesAt}.` : 'This survey is currently closed.'}
          </p>
          <a href="#/" class="btn btn-primary">Return to Dashboard</a>
        </div>
      </div>
    `;
    return;
  }

  if (alreadySubmitted && !state.fill.submitted) {
    viewRoot.innerHTML = `
      <div class="fill-shell">
        <div class="card" style="text-align:center;padding:2.5rem 1.5rem;border-top:5px solid var(--success);">
          <span class="badge badge-success" style="margin-bottom:0.75rem;">One-Response-Per-User Lock Active</span>
          <h2>You have already submitted this survey</h2>
          <p class="muted-text" style="margin:0.5rem 0 1.25rem;">Duplicate submissions are prevented while keeping your answers anonymous.</p>
          <div style="display:flex;justify-content:center;gap:0.5rem;">
            <a href="#/analytics/${survey.id}" class="btn btn-secondary">View Results</a>
            <a href="#/" class="btn btn-primary">Back to Dashboard</a>
          </div>
        </div>
      </div>
    `;
    return;
  }

  // PIN / Passcode Gate
  if (s.passcode && !state.fill.pinVerified) {
    viewRoot.innerHTML = `
      <div class="fill-shell">
        <div class="card" style="max-width:440px;margin:2rem auto;text-align:center;border-top:5px solid ${accent};">
          <h3>Meeting PIN / Passcode Required</h3>
          <p class="muted-text small" style="margin:0.4rem 0 1rem;">Enter the passcode shared by your Unit/Group Leader to unlock "${esc(survey.title)}".</p>
          <input type="password" class="input mono" id="pin-gate-input" placeholder="Enter PIN..." style="text-align:center;font-size:1.1rem;" />
          <button class="btn btn-primary" id="pin-unlock-btn" style="width:100%;margin-top:0.85rem;">Unlock Survey</button>
        </div>
      </div>
    `;
    document.getElementById('pin-unlock-btn').addEventListener('click', () => {
      if (document.getElementById('pin-gate-input').value.trim() === s.passcode) {
        state.fill.pinVerified = true;
        renderRespondentView(ctx, survey);
      } else {
        showToast('Incorrect PIN / Passcode', 'error');
      }
    });
    return;
  }

  // Submitted Thank-You, Quiz Score, Certificate, Live Poll Ticker, Quorum & Upvote Board
  if (state.fill.submitted) {
    const totalExpected = DIRECTORY.groups.reduce((a, g) => a + g.memberCount, 0);
    const quorumPct = Math.min(100, Math.round((responses.length / Math.max(1, totalExpected)) * 100));
    const sortedLeaders = responses.filter((r) => r.score).sort((a, b) => b.score.pct - a.score.pct).slice(0, 5);

    viewRoot.innerHTML = `
      <div class="fill-shell" style="--form-accent:${accent}">
        <div class="card" style="text-align:center;padding:2rem;border-top:6px solid var(--success);">
          <span class="badge badge-success" style="margin-bottom:0.65rem;">Recorded Successfully</span>
          <h2>${esc(s.thankYouMessage || 'Thank you! Your response has been recorded.')}</h2>
          <p class="muted-text small" style="margin-top:0.4rem;">${esc(survey.title)}</p>

          ${(state.fill.quizResult || s.issueCertificate) ? `
            <div style="margin:1.1rem 0;">
              ${state.fill.quizResult ? `<div class="badge badge-primary" style="font-size:1.1rem;padding:0.5rem 1.2rem;">Score: ${state.fill.quizResult.earned} / ${state.fill.quizResult.total} (${state.fill.quizResult.pct}%)</div>` : ''}
              <div style="margin-top:0.75rem;">
                <button class="btn btn-gold btn-sm" id="open-cert-btn"><i data-lucide="award"></i> Download Completion Certificate</button>
              </div>
              ${state.fill.quizResult ? `
                <div style="text-align:left;margin-top:1rem;display:flex;flex-direction:column;gap:0.55rem;">
                  ${state.fill.quizResult.breakdown.map((b, i) => `
                    <div class="card" style="padding:0.75rem;border-left:4px solid ${b.isCorrect ? 'var(--success)' : 'var(--danger)'};">
                      <div style="font-weight:700;font-size:0.88rem;">${i + 1}. ${esc(b.label)}</div>
                      <div class="small">Your answer: <strong>${esc(b.given || '—')}</strong> &bull; Correct: <strong>${esc(b.correct)}</strong></div>
                      ${b.explanation ? `<div class="small muted-text" style="margin-top:0.25rem;">💡 ${esc(b.explanation)}</div>` : ''}
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          ` : ''}

          <div style="display:flex;justify-content:center;gap:0.6rem;flex-wrap:wrap;margin-top:1.25rem;">
            ${!s.oneResponsePerUser || s.kioskMode ? `<button class="btn btn-primary" id="fill-again-btn">Submit Another</button>` : ''}
            <a href="#/analytics/${survey.id}" class="btn btn-secondary">Analytics &amp; Charts</a>
            <a href="#/" class="btn btn-ghost">Dashboard</a>
          </div>
        </div>

        ${s.showLiveResults ? `
          <div class="card" style="margin-top:1rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.6rem;">
              <h3>Live Poll Ticker &amp; Quorum Tracker</h3>
              <span class="badge ${quorumPct >= (s.quorumTarget || 60) ? 'badge-success' : 'badge-warning'}">
                Quorum: ${quorumPct}% / ${s.quorumTarget || 60}% target
              </span>
            </div>
            <div class="bar-track" style="margin-bottom:1rem;"><div class="bar-fill" style="width:${quorumPct}%"></div></div>
            ${renderLiveChoiceBars(survey, responses, esc)}
          </div>
        ` : ''}

        ${s.quizMode && sortedLeaders.length ? `
          <div class="card" style="margin-top:1rem;">
            <h3 style="margin-bottom:0.75rem;">🏆 Quiz Leaderboard</h3>
            ${sortedLeaders.map((r, i) => `
              <div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--border);">
                <span><strong>#${i + 1}</strong> ${esc(r.respondentName)}</span>
                <span class="badge badge-primary">${r.score.earned}/${r.score.total} (${r.score.pct}%)</span>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${s.allowUpvoting ? renderPeerUpvoteBoard(survey, responses, state, esc) : ''}
      </div>
    `;

    const certBtn = document.getElementById('open-cert-btn');
    if (certBtn) {
      certBtn.addEventListener('click', () => {
        openGenericModal(
          'Completion Certificate',
          'Print or save as PDF for your training record',
          `<div class="cert-card">
            <div class="badge badge-primary" style="margin-bottom:0.75rem;">OFFICIAL COMPLETION BADGE</div>
            <h2 style="font-size:1.5rem;">${esc(user.name)}</h2>
            <p class="muted-text" style="margin:0.5rem 0;">Successfully completed <strong>${esc(survey.title)}</strong></p>
            <div style="font-size:1.25rem;font-weight:800;color:var(--gold);margin:0.75rem 0;">${state.fill.quizResult ? `Score: ${state.fill.quizResult.pct}%` : 'Verified Completion ✓'}</div>
            <div class="small muted-text">Issued on ${new Date().toLocaleDateString()} &bull; s.sni.org.in</div>
            <button class="btn btn-primary btn-sm no-print" style="margin-top:1rem;" onclick="window.print()">Print / Save PDF</button>
          </div>`
        );
      });
    }
    const againBtn = document.getElementById('fill-again-btn');
    if (againBtn) {
      againBtn.addEventListener('click', () => {
        state.fill.submitted = false;
        state.fill.answers = {};
        state.fill.stepIndex = 0;
        state.fill.reviewMode = false;
        renderRespondentView(ctx, survey);
      });
    }
    bindUpvoteHandlers(viewRoot, upvoteResponse);
    refreshIcons();
    return;
  }

  // Visible questions (with branching)
  const visible = getVisibleQuestions(survey, state.fill.answers);
  const answeredCount = visible.filter(({ q }) => !['section_header', 'media_embed'].includes(q.type) && hasAnswer(state.fill.answers[q.id])).length;
  const totalAnswerable = Math.max(1, visible.filter(({ q }) => !['section_header', 'media_embed'].includes(q.type)).length);
  const progressPct = Math.round((answeredCount / totalAnswerable) * 100);

  // Determine which questions to show based on Display Mode (classic / wizard / conversational)
  let displayList = visible;
  let totalSteps = 1;
  if (s.displayMode === 'conversational') {
    totalSteps = Math.max(1, visible.length);
    state.fill.stepIndex = Math.min(state.fill.stepIndex, totalSteps - 1);
    displayList = visible.slice(state.fill.stepIndex, state.fill.stepIndex + 1);
  } else if (s.displayMode === 'wizard') {
    const perPage = 2;
    totalSteps = Math.max(1, Math.ceil(visible.length / perPage));
    state.fill.stepIndex = Math.min(state.fill.stepIndex, totalSteps - 1);
    displayList = visible.slice(state.fill.stepIndex * perPage, (state.fill.stepIndex + 1) * perPage);
  }

  // Confirmation Review Screen
  if (state.fill.reviewMode) {
    viewRoot.innerHTML = `
      <div class="fill-shell" style="--form-accent:${accent}">
        <div class="card" style="border-top:5px solid ${accent};">
          <h2>Confirmation Review</h2>
          <p class="muted-text small" style="margin-bottom:1rem;">Verify your answers below before final submission.</p>
          ${visible.filter(({ q }) => !['section_header', 'media_embed'].includes(q.type)).map(({ q, idx }) => `
            <div style="padding:0.65rem 0;border-bottom:1px solid var(--border);">
              <div class="small muted-text">${idx + 1}. ${esc(applyPiping(q.label, state.fill.answers))}</div>
              <div style="font-weight:700;margin-top:0.2rem;">${esc(formatAnswerPreview(state.fill.answers[q.id]))}</div>
            </div>
          `).join('')}
          <div style="display:flex;justify-content:space-between;margin-top:1.25rem;">
            <button class="btn btn-secondary" id="back-to-edit-ans">← Edit Answers</button>
            <button class="btn btn-primary btn-lg" id="final-submit-btn">${t('submitResponse')}</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('back-to-edit-ans').addEventListener('click', () => { state.fill.reviewMode = false; renderRespondentView(ctx, survey); });
    document.getElementById('final-submit-btn').addEventListener('click', () => handleFinalSubmit(ctx, survey, visible));
    refreshIcons();
    return;
  }

  const titleText = (state.lang === 'te' && survey.titleTe) ? survey.titleTe : survey.title;

  viewRoot.innerHTML = `
    <div class="fill-shell" style="--form-accent:${accent}">
      <!-- Sticky Progress Bar -->
      <div class="sticky-progress">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.8rem;font-weight:700;">
          <span>${esc(titleText)}</span>
          <span>${progressPct}% Completed ${totalSteps > 1 ? `• Step ${state.fill.stepIndex + 1}/${totalSteps}` : ''}</span>
        </div>
        <div class="prog-track"><div class="prog-fill" style="width:${progressPct}%"></div></div>
      </div>

      <!-- Header Card -->
      <div class="card" style="border-top:6px solid ${accent};margin-bottom:1rem;">
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.5rem;">
          ${s.isAnonymous ? `<span class="badge badge-success"><i data-lucide="eye-off" style="width:12px;"></i> ${t('anonymousBadge')}</span>` : ''}
          ${s.watermark ? `<span class="badge badge-warning"><i data-lucide="shield" style="width:12px;"></i> ${t('watermarkActive')}</span>` : ''}
          ${s.quizMode ? `<span class="badge badge-primary">Quiz Mode ${s.timerMinutes ? `• ${s.timerMinutes}m` : ''}</span>` : ''}
        </div>
        <h1 style="font-size:1.5rem;font-weight:800;">${esc(titleText)}</h1>
        ${survey.description ? `<p class="muted-text" style="margin-top:0.35rem;">${esc(survey.description)}</p>` : ''}

        <!-- Unit / Group Context (pre-filled from URL or Directory) -->
        <div class="grid-2" style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid var(--border);">
          <div>
            <label class="field-label">Unit</label>
            <select class="select" id="fill-unit">
              ${DIRECTORY.units.map((u) => `<option value="${u.id}" ${state.fill.unitId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="field-label">Group</label>
            <select class="select" id="fill-group">
              ${DIRECTORY.groups.map((g) => `<option value="${g.id}" ${state.fill.groupId === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>

      <!-- Questions -->
      ${displayList.map(({ q, idx }) => {
        const pipedLabel = applyPiping(q.label, state.fill.answers);
        if (q.type === 'section_header') {
          return `<div class="card" style="border-left:5px solid ${accent};background:var(--primary-soft);margin-bottom:0.9rem;"><h3>${esc(pipedLabel)}</h3></div>`;
        }
        if (q.type === 'media_embed') {
          return `
            <div class="card" style="margin-bottom:0.9rem;">
              <h4 style="margin-bottom:0.5rem;">${esc(pipedLabel)}</h4>
              ${q.mediaUrl?.includes('youtube') ? `<iframe src="${esc(q.mediaUrl)}" style="width:100%;height:260px;border:none;border-radius:10px;" allowfullscreen></iframe>` : q.mediaUrl ? `<img src="${esc(q.mediaUrl)}" style="max-width:100%;border-radius:10px;" />` : '<p class="small muted-text">No media URL configured</p>'}
            </div>
          `;
        }
        return `
          <div class="card" style="margin-bottom:0.9rem;">
            <label style="display:block;font-weight:700;font-size:0.98rem;margin-bottom:0.75rem;">
              ${idx + 1}. ${esc(pipedLabel)} ${q.required ? '<span style="color:var(--danger);">*</span>' : ''}
            </label>
            ${renderInputWidget(q, state.fill.answers[q.id], esc)}
          </div>
        `;
      }).join('')}

      <!-- Action Footer -->
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.6rem;margin-top:1.1rem;">
        <div style="display:flex;gap:0.45rem;">
          <button class="btn btn-secondary btn-sm" id="save-draft-btn"><i data-lucide="save"></i> ${t('saveDraft')}</button>
          <button class="btn btn-ghost btn-sm" id="share-resume-btn"><i data-lucide="link"></i> ${t('saveResume')}</button>
        </div>
        <div style="display:flex;gap:0.5rem;">
          ${totalSteps > 1 && state.fill.stepIndex > 0 ? `<button class="btn btn-secondary" id="prev-step-btn">${t('prevStep')}</button>` : ''}
          ${totalSteps > 1 && state.fill.stepIndex < totalSteps - 1
            ? `<button class="btn btn-primary" id="next-step-btn">${t('nextStep')}</button>`
            : `<button class="btn btn-primary btn-lg" id="proceed-submit-btn" style="background:${accent};">${s.enableConfirmReview ? t('reviewAnswers') : t('submitResponse')}</button>`}
        </div>
      </div>
    </div>
  `;

  bindInputWidgets(ctx, survey, visible);
  refreshIcons();
}

function renderInputWidget(q, val, esc) {
  if (q.type === 'short_text') return `<input type="text" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="Type your answer..." />`;
  if (q.type === 'number') return `<input type="number" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="Enter a number..." />`;
  if (q.type === 'email') return `<input type="email" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="name@example.com" />`;
  if (q.type === 'phone') return `<input type="tel" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="+91 98765 43210" />`;
  if (q.type === 'date') return `<input type="date" class="input" data-ans="${q.id}" value="${esc(val || '')}" />`;
  if (q.type === 'time') return `<input type="time" class="input" data-ans="${q.id}" value="${esc(val || '')}" />`;
  if (q.type === 'yes_no') {
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
      ${['Yes', 'No'].map((o) => `<button type="button" class="btn ${val === o ? 'btn-primary' : 'btn-secondary'}" data-pick="${q.id}:${o}">${o}</button>`).join('')}
    </div>`;
  }
  if (q.type === 'star_rating') {
    const n = Number(val) || 0;
    return `<div style="display:flex;gap:0.4rem;">
      ${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="btn ${n >= i ? 'btn-gold' : 'btn-secondary'}" data-pick-num="${q.id}:${i}" style="font-size:1.15rem;">★</button>`).join('')}
    </div>`;
  }
  if (q.type === 'long_text') {
    const len = String(val || '').length;
    return `
      <textarea class="textarea" data-ans="${q.id}" placeholder="Write your detailed response...">${esc(val || '')}</textarea>
      ${q.minChars || q.maxChars ? `<div class="small muted-text" style="margin-top:0.25rem;">${len} chars ${q.minChars ? `(min ${q.minChars})` : ''} ${q.maxChars ? `(max ${q.maxChars})` : ''}</div>` : ''}
    `;
  }
  if (q.type === 'radio') {
    return (q.options || []).map((o) => `
      <label class="choice-option ${val === o ? 'selected' : ''}">
        <input type="radio" name="r_${q.id}" value="${esc(o)}" data-radio="${q.id}" ${val === o ? 'checked' : ''} />
        <span>${esc(o)}</span>
      </label>
    `).join('');
  }
  if (q.type === 'checkbox') {
    const arr = Array.isArray(val) ? val : [];
    return (q.options || []).map((o) => `
      <label class="choice-option ${arr.includes(o) ? 'selected' : ''}">
        <input type="checkbox" value="${esc(o)}" data-check="${q.id}" ${arr.includes(o) ? 'checked' : ''} />
        <span>${esc(o)}</span>
      </label>
    `).join('');
  }
  if (q.type === 'searchable_dropdown') {
    return `
      <input type="text" class="input" list="dl_${q.id}" data-ans-branch="${q.id}" value="${esc(val || '')}" placeholder="Type to search or pick..." />
      <datalist id="dl_${q.id}">${(q.options || []).map((o) => `<option value="${esc(o)}"></option>`).join('')}</datalist>
    `;
  }
  if (q.type === 'yes_no_maybe') {
    return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;">
      ${['Yes', 'No', 'Maybe'].map((o) => `<button type="button" class="btn ${val === o ? 'btn-primary' : 'btn-secondary'}" data-pick="${q.id}:${o}">${o}</button>`).join('')}
    </div>`;
  }
  if (q.type === 'rating') {
    return `<div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
      ${EMOJI_RATINGS.map((e) => `<button type="button" class="btn ${Number(val) === e.val ? 'btn-primary' : 'btn-secondary'}" data-pick-num="${q.id}:${e.val}">${e.emoji} ${e.val}★</button>`).join('')}
    </div>`;
  }
  if (q.type === 'linear_scale' || q.type === 'nps') {
    const min = q.type === 'nps' ? 0 : 1;
    const max = 10;
    const nums = Array.from({ length: max - min + 1 }, (_, i) => min + i);
    return `<div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
      ${nums.map((n) => `<button type="button" class="btn btn-sm ${String(val) === String(n) ? 'btn-primary' : 'btn-secondary'}" data-pick-num="${q.id}:${n}">${n}</button>`).join('')}
    </div>`;
  }
  if (q.type === 'matrix') {
    const map = (val && typeof val === 'object') ? val : {};
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Item</th>${(q.columns || []).map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${(q.rows || []).map((row) => `
              <tr>
                <td><strong>${esc(row)}</strong></td>
                ${(q.columns || []).map((col) => `
                  <td><input type="radio" name="mx_${q.id}_${esc(row)}" data-matrix="${q.id}:::${esc(row)}:::${esc(col)}" ${map[row] === col ? 'checked' : ''} /></td>
                `).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
  if (q.type === 'ranking') {
    const list = Array.isArray(val) && val.length ? val : [...(q.options || [])];
    return list.map((item, i) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.6rem 0.85rem;border:1px solid var(--border);border-radius:10px;margin-bottom:0.4rem;background:var(--surface-2);">
        <span><strong>#${i + 1}</strong> ${esc(item)}</span>
        <div style="display:flex;gap:0.3rem;">
          <button type="button" class="icon-btn" data-rank="${q.id}:${i}:up"><i data-lucide="arrow-up"></i></button>
          <button type="button" class="icon-btn" data-rank="${q.id}:${i}:down"><i data-lucide="arrow-down"></i></button>
        </div>
      </div>
    `).join('');
  }
  if (q.type === 'point_allocator') {
    const opts = q.options || [];
    const obj = (val && typeof val === 'object') ? val : Object.fromEntries(opts.map((o) => [o, Math.floor(100 / Math.max(1, opts.length))]));
    const total = Object.values(obj).reduce((a, b) => a + Number(b || 0), 0);
    return `
      <div>
        <div style="display:flex;justify-content:space-between;margin-bottom:0.5rem;">
          <span class="small muted-text">Slide to distribute exactly 100 points</span>
          <span class="badge ${total === 100 ? 'badge-success' : 'badge-warning'}" id="alloc_tot_${q.id}">Total: ${total} / 100</span>
        </div>
        ${opts.map((o) => `
          <div class="alloc-row">
            <span style="font-weight:600;font-size:0.88rem;">${esc(o)}</span>
            <input type="range" min="0" max="100" value="${obj[o] || 0}" data-alloc="${q.id}:::${esc(o)}" style="accent-color:var(--form-accent,var(--primary));" />
            <span class="mono" style="text-align:right;font-weight:700;">${obj[o] || 0} pts</span>
          </div>
        `).join('')}
      </div>
    `;
  }
  if (q.type === 'image_choice') {
    return `<div class="grid-3">
      ${(q.options || []).map((o, i) => `
        <button type="button" class="card ${val === o ? '' : ''}" data-pick="${q.id}:${esc(o)}" style="text-align:center;cursor:pointer;border:2px solid ${val === o ? 'var(--form-accent,var(--primary))' : 'var(--border)'};">
          <div style="height:64px;border-radius:8px;background:linear-gradient(135deg,#4f46e5,#0ea5e9);opacity:${0.65 + (i % 3) * 0.12};margin-bottom:0.5rem;display:grid;place-items:center;color:#fff;font-weight:800;">${esc(o.slice(0, 2).toUpperCase())}</div>
          <strong>${esc(o)}</strong>
        </button>
      `).join('')}
    </div>`;
  }
  if (q.type === 'datetime_slot') return `<input type="datetime-local" class="input" data-ans="${q.id}" value="${esc(val || '')}" />`;
  if (q.type === 'file_upload') {
    return `<input type="file" class="input" accept="image/*,.pdf" data-file="${q.id}" />${val?.name ? `<div class="badge badge-success" style="margin-top:0.4rem;">Attached: ${esc(val.name)}</div>` : ''}`;
  }
  if (q.type === 'voice_note') {
    return `
      <div style="display:flex;gap:0.6rem;align-items:center;flex-wrap:wrap;">
        <button type="button" class="btn btn-secondary btn-sm" data-voice-rec="${q.id}"><i data-lucide="mic"></i> Record / Stop Audio Note</button>
        ${val ? `<audio controls src="${val}" style="height:34px;"></audio>` : '<span class="small muted-text">Web Audio API Recorder</span>'}
      </div>
    `;
  }
  if (q.type === 'signature') {
    return `
      <canvas class="sig-canvas" id="sig_${q.id}" data-sig="${q.id}" width="600" height="150"></canvas>
      <div style="display:flex;justify-content:space-between;margin-top:0.35rem;">
        <span class="small muted-text">${val ? 'Signature captured ✓' : 'Sign inside the box'}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-sig-clear="${q.id}">Clear</button>
      </div>
    `;
  }
  if (q.type === 'gps_location') {
    return `<div style="display:flex;gap:0.5rem;"><input type="text" class="input" data-ans="${q.id}" value="${esc(val || '')}" placeholder="Coordinates or Area..." /><button type="button" class="btn btn-secondary btn-sm" data-gps="${q.id}"><i data-lucide="map-pin"></i> Pin GPS</button></div>`;
  }
  if (q.type === 'qr_scanner') {
    return `<div style="display:flex;gap:0.5rem;"><input type="text" class="input mono" data-ans="${q.id}" value="${esc(val || '')}" placeholder="Scan QR or enter Member ID..." /><button type="button" class="btn btn-secondary btn-sm" data-qr-sim="${q.id}"><i data-lucide="qr-code"></i> Scan ID</button></div>`;
  }
  if (q.type === 'calculated') {
    const obj = (val && typeof val === 'object') ? val : { a: 0, b: 0, result: 0 };
    return `
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.5rem;align-items:end;">
        <div><label class="field-label">Value A</label><input type="number" class="input" data-calc-a="${q.id}" value="${obj.a || 0}" /></div>
        <div><label class="field-label">Value B</label><input type="number" class="input" data-calc-b="${q.id}" value="${obj.b || 0}" /></div>
        <div><label class="field-label">Calculated (A × B)</label><input type="text" class="input mono" readonly value="${Number(obj.a || 0) * Number(obj.b || 0)}" /></div>
      </div>
    `;
  }
  if (q.type === 'start_stop_continue') {
    const obj = (val && typeof val === 'object') ? val : { start: '', stop: '', continue: '' };
    return `
      <div class="ssc-grid">
        <div class="ssc-col start"><label class="field-label" style="color:var(--success);">Start Doing</label><textarea class="textarea" data-ssc="${q.id}:start" placeholder="What should we begin?">${esc(obj.start || '')}</textarea></div>
        <div class="ssc-col stop"><label class="field-label" style="color:var(--danger);">Stop Doing</label><textarea class="textarea" data-ssc="${q.id}:stop" placeholder="What slows us down?">${esc(obj.stop || '')}</textarea></div>
        <div class="ssc-col continue"><label class="field-label" style="color:var(--primary);">Continue Doing</label><textarea class="textarea" data-ssc="${q.id}:continue" placeholder="What works great?">${esc(obj.continue || '')}</textarea></div>
      </div>
    `;
  }
  if (q.type === 'pros_cons') {
    const obj = (val && typeof val === 'object') ? val : { pros: '', cons: '' };
    return `
      <div class="pros-cons-grid">
        <div><label class="field-label" style="color:var(--success);">👍 Pros / Benefits</label><textarea class="textarea" data-pc="${q.id}:pros" placeholder="Strengths & advantages...">${esc(obj.pros || '')}</textarea></div>
        <div><label class="field-label" style="color:var(--danger);">👎 Cons / Risks</label><textarea class="textarea" data-pc="${q.id}:cons" placeholder="Concerns or drawbacks...">${esc(obj.cons || '')}</textarea></div>
      </div>
    `;
  }
  if (q.type === 'range_slider') {
    const n = val !== undefined ? Number(val) : 50;
    return `<div style="display:flex;align-items:center;gap:0.75rem;"><input type="range" min="0" max="100" value="${n}" data-slider="${q.id}" style="flex:1;accent-color:var(--form-accent,var(--primary));" /><strong class="mono">${n}%</strong></div>`;
  }
  if (q.type === 'tag_selector') {
    const arr = Array.isArray(val) ? val : [];
    return `<div class="chip-group">${(q.options || []).map((o) => `<button type="button" class="chip ${arr.includes(o) ? 'active' : ''}" data-tag="${q.id}:::${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
  }
  if (q.type === 'dynamic_table') {
    const cols = q.columns || ['Column 1', 'Column 2'];
    const rows = Array.isArray(val) && val.length ? val : [cols.map(() => '')];
    return `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${rows.map((r, ri) => `<tr>${cols.map((_, ci) => `<td><input type="text" class="input" style="padding:0.4rem;" data-dt="${q.id}:${ri}:${ci}" value="${esc(r[ci] || '')}" /></td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" style="margin-top:0.5rem;" data-dt-add="${q.id}">+ Add Row</button>
    `;
  }
  return '';
}

function bindInputWidgets(ctx, survey, visible) {
  const { viewRoot, state, showToast } = ctx;
  const rerender = () => renderRespondentView(ctx, survey);
  const autoSave = () => localStorage.setItem(`sz_draft_${survey.id}`, JSON.stringify({ answers: state.fill.answers, savedAt: new Date().toISOString() }));

  document.getElementById('fill-unit').addEventListener('change', (e) => { state.fill.unitId = e.target.value; });
  document.getElementById('fill-group').addEventListener('change', (e) => { state.fill.groupId = e.target.value; });

  viewRoot.querySelectorAll('[data-ans]').forEach((el) => el.addEventListener('input', (e) => { state.fill.answers[el.dataset.ans] = e.target.value; autoSave(); }));
  viewRoot.querySelectorAll('[data-ans-branch]').forEach((el) => el.addEventListener('change', (e) => { state.fill.answers[el.dataset.ansBranch] = e.target.value; autoSave(); rerender(); }));
  viewRoot.querySelectorAll('[data-radio]').forEach((el) => el.addEventListener('change', () => { state.fill.answers[el.dataset.radio] = el.value; autoSave(); rerender(); }));
  viewRoot.querySelectorAll('[data-check]').forEach((el) => el.addEventListener('change', () => {
    const qid = el.dataset.check;
    const cur = Array.isArray(state.fill.answers[qid]) ? [...state.fill.answers[qid]] : [];
    if (el.checked) { if (!cur.includes(el.value)) cur.push(el.value); } else { cur.splice(cur.indexOf(el.value), 1); }
    state.fill.answers[qid] = cur; autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-pick]').forEach((btn) => btn.addEventListener('click', () => {
    const i = btn.dataset.pick.indexOf(':');
    state.fill.answers[btn.dataset.pick.slice(0, i)] = btn.dataset.pick.slice(i + 1);
    autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-pick-num]').forEach((btn) => btn.addEventListener('click', () => {
    const [qid, n] = btn.dataset.pickNum.split(':');
    state.fill.answers[qid] = Number(n); autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-matrix]').forEach((el) => el.addEventListener('change', () => {
    const [qid, row, col] = el.dataset.matrix.split(':::');
    const cur = (state.fill.answers[qid] && typeof state.fill.answers[qid] === 'object') ? { ...state.fill.answers[qid] } : {};
    cur[row] = col; state.fill.answers[qid] = cur; autoSave();
  }));
  viewRoot.querySelectorAll('[data-rank]').forEach((btn) => btn.addEventListener('click', () => {
    const [qid, idxStr, dir] = btn.dataset.rank.split(':');
    const q = survey.questions.find((item) => item.id === qid);
    const list = Array.isArray(state.fill.answers[qid]) ? [...state.fill.answers[qid]] : [...(q.options || [])];
    const i = +idxStr; const t = dir === 'up' ? i - 1 : i + 1;
    if (t < 0 || t >= list.length) return;
    [list[i], list[t]] = [list[t], list[i]];
    state.fill.answers[qid] = list; autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-alloc]').forEach((inp) => inp.addEventListener('input', (e) => {
    const [qid, opt] = inp.dataset.alloc.split(':::');
    const q = survey.questions.find((item) => item.id === qid);
    const base = (state.fill.answers[qid] && typeof state.fill.answers[qid] === 'object')
      ? { ...state.fill.answers[qid] }
      : Object.fromEntries((q.options || []).map((o) => [o, Math.floor(100 / Math.max(1, q.options.length))]));
    base[opt] = Number(e.target.value);
    state.fill.answers[qid] = base; autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-ssc]').forEach((el) => el.addEventListener('input', (e) => {
    const [qid, key] = el.dataset.ssc.split(':');
    const cur = (state.fill.answers[qid] && typeof state.fill.answers[qid] === 'object') ? { ...state.fill.answers[qid] } : { start: '', stop: '', continue: '' };
    cur[key] = e.target.value; state.fill.answers[qid] = cur; autoSave();
  }));
  viewRoot.querySelectorAll('[data-pc]').forEach((el) => el.addEventListener('input', (e) => {
    const [qid, key] = el.dataset.pc.split(':');
    const cur = (state.fill.answers[qid] && typeof state.fill.answers[qid] === 'object') ? { ...state.fill.answers[qid] } : { pros: '', cons: '' };
    cur[key] = e.target.value; state.fill.answers[qid] = cur; autoSave();
  }));
  viewRoot.querySelectorAll('[data-slider]').forEach((el) => el.addEventListener('change', (e) => { state.fill.answers[el.dataset.slider] = Number(e.target.value); autoSave(); rerender(); }));
  viewRoot.querySelectorAll('[data-tag]').forEach((btn) => btn.addEventListener('click', () => {
    const [qid, tag] = btn.dataset.tag.split(':::');
    const arr = Array.isArray(state.fill.answers[qid]) ? [...state.fill.answers[qid]] : [];
    const i = arr.indexOf(tag); if (i >= 0) arr.splice(i, 1); else arr.push(tag);
    state.fill.answers[qid] = arr; autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-dt]').forEach((el) => el.addEventListener('input', (e) => {
    const [qid, ri, ci] = el.dataset.dt.split(':');
    const q = survey.questions.find((item) => item.id === qid);
    const cols = q.columns || ['Col 1', 'Col 2'];
    const rows = Array.isArray(state.fill.answers[qid]) ? state.fill.answers[qid].map((r) => [...r]) : [cols.map(() => '')];
    rows[+ri][+ci] = e.target.value; state.fill.answers[qid] = rows; autoSave();
  }));
  viewRoot.querySelectorAll('[data-dt-add]').forEach((btn) => btn.addEventListener('click', () => {
    const qid = btn.dataset.dtAdd;
    const q = survey.questions.find((item) => item.id === qid);
    const cols = q.columns || ['Col 1', 'Col 2'];
    const rows = Array.isArray(state.fill.answers[qid]) ? [...state.fill.answers[qid]] : [cols.map(() => '')];
    rows.push(cols.map(() => '')); state.fill.answers[qid] = rows; autoSave(); rerender();
  }));
  viewRoot.querySelectorAll('[data-calc-a]').forEach((el) => el.addEventListener('input', (e) => {
    const qid = el.dataset.calcA; const cur = state.fill.answers[qid] || { a: 0, b: 0 };
    cur.a = Number(e.target.value); cur.result = cur.a * (cur.b || 0); state.fill.answers[qid] = cur; rerender();
  }));
  viewRoot.querySelectorAll('[data-calc-b]').forEach((el) => el.addEventListener('input', (e) => {
    const qid = el.dataset.calcB; const cur = state.fill.answers[qid] || { a: 0, b: 0 };
    cur.b = Number(e.target.value); cur.result = (cur.a || 0) * cur.b; state.fill.answers[qid] = cur; rerender();
  }));
  viewRoot.querySelectorAll('[data-gps]').forEach((btn) => btn.addEventListener('click', () => {
    const qid = btn.dataset.gps;
    if (!navigator.geolocation) { showToast('Geolocation unavailable', 'error'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { state.fill.answers[qid] = `${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`; autoSave(); rerender(); },
      () => showToast('GPS permission denied', 'error')
    );
  }));
  viewRoot.querySelectorAll('[data-qr-sim]').forEach((btn) => btn.addEventListener('click', () => {
    const code = prompt('Scan or enter Member QR / ID code:', `SNI-${Math.floor(1000 + Math.random() * 9000)}`);
    if (code) { state.fill.answers[btn.dataset.qrSim] = code.trim(); autoSave(); rerender(); }
  }));
  viewRoot.querySelectorAll('[data-file]').forEach((inp) => inp.addEventListener('change', (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 650 * 1024) { showToast('Max file size is 650 KB', 'error'); return; }
    const reader = new FileReader();
    reader.onloadend = () => { state.fill.answers[inp.dataset.file] = { name: file.name, dataUrl: reader.result }; autoSave(); rerender(); };
    reader.readAsDataURL(file);
  }));
  viewRoot.querySelectorAll('[data-voice-rec]').forEach((btn) => btn.addEventListener('click', async () => {
    const qid = btn.dataset.voiceRec;
    if (state.activeRecorder) { state.activeRecorder.stop(); state.activeRecorder = null; return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); const chunks = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const reader = new FileReader();
        reader.onloadend = () => { state.fill.answers[qid] = reader.result; autoSave(); rerender(); };
        reader.readAsDataURL(new Blob(chunks, { type: 'audio/webm' }));
      };
      state.activeRecorder = rec; rec.start(); showToast('Recording voice note... Click again to stop');
    } catch { showToast('Microphone access unavailable', 'error'); }
  }));

  // Signature Canvas
  viewRoot.querySelectorAll('[data-sig]').forEach((canvas) => {
    const qid = canvas.dataset.sig; const ctx2d = canvas.getContext('2d');
    ctx2d.strokeStyle = '#0f172a'; ctx2d.lineWidth = 2.4; ctx2d.lineCap = 'round';
    let down = false;
    const pos = (e) => { const r = canvas.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return { x: (p.clientX - r.left) * (canvas.width / r.width), y: (p.clientY - r.top) * (canvas.height / r.height) }; };
    canvas.addEventListener('mousedown', (e) => { down = true; const p = pos(e); ctx2d.beginPath(); ctx2d.moveTo(p.x, p.y); });
    canvas.addEventListener('mousemove', (e) => { if (!down) return; const p = pos(e); ctx2d.lineTo(p.x, p.y); ctx2d.stroke(); });
    window.addEventListener('mouseup', () => { if (down) { down = false; state.fill.answers[qid] = canvas.toDataURL(); autoSave(); } });
    canvas.addEventListener('touchstart', (e) => { down = true; const p = pos(e); ctx2d.beginPath(); ctx2d.moveTo(p.x, p.y); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { if (!down) return; e.preventDefault(); const p = pos(e); ctx2d.lineTo(p.x, p.y); ctx2d.stroke(); }, { passive: false });
    canvas.addEventListener('touchend', () => { if (down) { down = false; state.fill.answers[qid] = canvas.toDataURL(); autoSave(); } });
  });
  viewRoot.querySelectorAll('[data-sig-clear]').forEach((btn) => btn.addEventListener('click', () => {
    const c = document.getElementById(`sig_${btn.dataset.sigClear}`);
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
    delete state.fill.answers[btn.dataset.sigClear];
  }));

  // Navigation & Drafts
  document.getElementById('save-draft-btn').addEventListener('click', () => { autoSave(); showToast('Draft saved locally!', 'success'); });
  document.getElementById('share-resume-btn').addEventListener('click', async () => {
    autoSave();
    const link = `${window.location.href.split('#')[0]}#/take/${survey.id}?unit=${state.fill.unitId}&group=${state.fill.groupId}`;
    try { await navigator.clipboard.writeText(link); showToast('Save & Resume Magic Link copied!', 'success'); } catch { showToast(link); }
  });

  const prevBtn = document.getElementById('prev-step-btn');
  if (prevBtn) prevBtn.addEventListener('click', () => { state.fill.stepIndex--; rerender(); });
  const nextBtn = document.getElementById('next-step-btn');
  if (nextBtn) nextBtn.addEventListener('click', () => { state.fill.stepIndex++; rerender(); });
  const procBtn = document.getElementById('proceed-submit-btn');
  if (procBtn) {
    procBtn.addEventListener('click', () => {
      if (!validateVisible(survey, visible, state.fill.answers, showToast)) return;
      if (survey.settings?.enableConfirmReview) { state.fill.reviewMode = true; rerender(); }
      else handleFinalSubmit(ctx, survey, visible);
    });
  }
}

function validateVisible(survey, visible, answers, showToast) {
  for (const { q } of visible) {
    if (['section_header', 'media_embed'].includes(q.type)) continue;
    const val = answers[q.id];
    if (q.required && !hasAnswer(val)) { showToast(`Required: "${q.label}"`, 'error'); return false; }
    if (q.type === 'point_allocator' && val && typeof val === 'object') {
      const tot = Object.values(val).reduce((a, b) => a + Number(b || 0), 0);
      if (tot !== 100) { showToast(`100-Point Allocator must total exactly 100 (currently ${tot})`, 'error'); return false; }
    }
    if (typeof val === 'string' && val.trim()) {
      if (q.regexPattern && !new RegExp(q.regexPattern).test(val.trim())) { showToast(`Invalid format for "${q.label}"`, 'error'); return false; }
      if (q.minChars > 0 && val.length < q.minChars) { showToast(`Minimum ${q.minChars} characters needed for "${q.label}"`, 'error'); return false; }
      if (q.maxChars > 0 && val.length > q.maxChars) { showToast(`Maximum ${q.maxChars} characters exceeded for "${q.label}"`, 'error'); return false; }
      if (survey.settings?.profanityFilter !== false) {
        const lower = val.toLowerCase();
        if (PROFANITY_LIST.some((w) => lower.includes(w))) { showToast('Please keep language respectful & spam-free', 'error'); return false; }
      }
    }
  }
  return true;
}

async function handleFinalSubmit(ctx, survey, visible) {
  const { state, submitSurveyResponse, showToast } = ctx;
  const s = survey.settings || {};
  const user = state.currentUser;

  let quizResult = null;
  if (s.quizMode) {
    let earned = 0; let total = 0; const breakdown = [];
    for (const q of survey.questions || []) {
      if (q.correctOption) {
        const pts = Number(q.points) || 5; total += pts;
        const given = state.fill.answers[q.id];
        const isCorrect = given === q.correctOption;
        if (isCorrect) earned += pts;
        breakdown.push({ label: q.label, given, correct: q.correctOption, isCorrect, explanation: q.explanation || '' });
      }
    }
    if (total > 0) quizResult = { earned, total, pct: Math.round((earned / total) * 100), breakdown };
  }

  // True Anonymous Mode (ID Stripper): strip userId & name from response, record only in submissions_log
  const responsePayload = {
    id: uid('resp'),
    surveyId: survey.id,
    cycle: survey.currentCycle || '2026-12',
    unitId: state.fill.unitId,
    groupId: state.fill.groupId,
    userId: s.isAnonymous ? null : user.id,
    respondentName: s.isAnonymous ? 'Anonymous' : user.name,
    weight: s.weightedVoting ? (user.weight || 1) : 1,
    answers: { ...state.fill.answers },
    score: quizResult,
    upvotes: 0,
    submittedAt: new Date().toISOString()
  };

  const submissionLog = {
    id: uid('sub'),
    surveyId: survey.id,
    userId: user.id,
    unitId: state.fill.unitId,
    groupId: state.fill.groupId,
    submittedAt: new Date().toISOString()
  };

  await submitSurveyResponse(responsePayload, submissionLog);
  localStorage.removeItem(`sz_draft_${survey.id}`);
  state.fill.submitted = true;
  state.fill.reviewMode = false;
  state.fill.quizResult = quizResult;
  showToast('Response submitted!', 'success');
  renderRespondentView(ctx, survey);
}

function hasAnswer(val) {
  if (val === undefined || val === null || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object') return Object.values(val).some((v) => v !== '' && v !== null && v !== undefined);
  return true;
}

function formatAnswerPreview(val) {
  if (!hasAnswer(val)) return '—';
  if (Array.isArray(val)) return val.map((v) => (Array.isArray(v) ? v.join(' | ') : v)).join(', ');
  if (typeof val === 'object') return val.name || Object.entries(val).map(([k, v]) => `${k}: ${v}`).join(' • ');
  if (typeof val === 'string' && val.startsWith('data:')) return '[Media / Signature Attached]';
  return String(val);
}

function renderLiveChoiceBars(survey, responses, esc) {
  const qs = (survey.questions || []).filter((q) => ['radio', 'yes_no_maybe'].includes(q.type));
  return qs.map((q) => {
    const opts = q.type === 'yes_no_maybe' ? ['Yes', 'No', 'Maybe'] : (q.options || []);
    const totalWeight = responses.reduce((a, r) => a + (r.weight || 1), 0) || 1;
    return `
      <div style="margin-bottom:0.85rem;">
        <div style="font-weight:700;font-size:0.88rem;margin-bottom:0.45rem;">${esc(q.label)}</div>
        ${opts.map((o) => {
          const w = responses.filter((r) => r.answers?.[q.id] === o).reduce((a, r) => a + (r.weight || 1), 0);
          const pct = Math.round((w / totalWeight) * 100);
          return `<div class="funnel-step"><div style="display:flex;justify-content:space-between;font-size:0.82rem;"><span>${esc(o)}</span><strong>${pct}%</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
        }).join('')}
      </div>
    `;
  }).join('');
}

function renderPeerUpvoteBoard(survey, responses, state, esc) {
  const sorted = [...responses].sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
  return `
    <div class="card" style="margin-top:1rem;">
      <h3 style="margin-bottom:0.75rem;">Peer Upvoting / Idea Board</h3>
      ${sorted.map((r) => {
        const preview = Object.values(r.answers || {}).map((v) => formatAnswerPreview(v)).find((s) => s.length > 8) || 'Submitted Idea';
        return `
          <div style="display:flex;align-items:center;gap:0.85rem;padding:0.7rem 0;border-bottom:1px solid var(--border);">
            <button class="btn btn-secondary btn-sm" data-upvote="${r.id}">▲ ${r.upvotes || 0}</button>
            <div style="flex:1;font-size:0.88rem;">${esc(preview.slice(0, 180))}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function bindUpvoteHandlers(viewRoot, upvoteResponse) {
  viewRoot.querySelectorAll('[data-upvote]').forEach((btn) => {
    btn.addEventListener('click', () => upvoteResponse(btn.dataset.upvote));
  });
}
