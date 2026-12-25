// Module D: Analytics, Unit/Group Cross-Tab, Word Cloud, Drop-Off Funnel, Sentiment, AI Summary, Alerts & Exports
import { DIRECTORY } from './directory.js';

const POS_WORDS = ['great', 'good', 'thankful', 'warm', 'unity', 'helpful', 'excellent', 'love', 'supportive', 'progress', 'clear'];
const URGENT_WORDS = ['urgent', 'overwhelmed', 'stress', 'help', 'support', 'conflict', 'late', 'problem', 'blocker', 'issue', 'cancel', 'struggling'];
const STOP_WORDS = new Set(['the', 'and', 'for', 'with', 'this', 'that', 'from', 'have', 'are', 'was', 'were', 'your', 'our', 'very', 'more', 'any', 'can', 'will', 'not', 'but', 'all', 'need', 'into']);

function classifySentiment(text) {
  const lower = String(text || '').toLowerCase();
  if (URGENT_WORDS.some((w) => lower.includes(w))) return 'Urgent Concern';
  if (POS_WORDS.some((w) => lower.includes(w))) return 'Positive';
  return 'Neutral';
}

function extractTextCorpus(responses) {
  const texts = [];
  responses.forEach((r) => {
    Object.values(r.answers || {}).forEach((v) => {
      if (typeof v === 'string' && !v.startsWith('data:') && v.length > 4) texts.push(v);
      else if (v && typeof v === 'object' && !Array.isArray(v) && !v.dataUrl) {
        Object.values(v).forEach((sub) => { if (typeof sub === 'string' && sub.length > 4) texts.push(sub); });
      }
    });
  });
  return texts;
}

function buildWordCloud(texts) {
  const freq = {};
  texts.forEach((t) => {
    t.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).forEach((w) => {
      if (w.length > 3 && !STOP_WORDS.has(w)) freq[w] = (freq[w] || 0) + 1;
    });
  });
  return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 18);
}

export function renderAnalyticsView(ctx, surveyId, isReadOnlyReport = false) {
  const { viewRoot, state, esc, t, refreshIcons, triggerCareTask, showToast, navigate } = ctx;
  const survey = state.surveys.find((s) => s.id === surveyId) || state.surveys[0];
  if (!survey) {
    viewRoot.innerHTML = `<div class="card"><h3>No surveys available for analytics yet.</h3></div>`;
    return;
  }

  // Segment + Search Filter
  const fUnit = state.analyticsFilter.unit || 'all';
  const fGroup = state.analyticsFilter.group || 'all';
  const fQuery = (state.analyticsFilter.query || '').trim().toLowerCase();
  const allResps = state.responses.filter((r) => r.surveyId === survey.id);
  const resps = allResps.filter((r) => {
    if (fUnit !== 'all' && r.unitId !== fUnit) return false;
    if (fGroup !== 'all' && r.groupId !== fGroup) return false;
    if (fQuery) {
      const hay = `${r.respondentName || ''} ${r.unitId || ''} ${r.groupId || ''} ${JSON.stringify(r.answers || {})}`.toLowerCase();
      if (!hay.includes(fQuery)) return false;
    }
    return true;
  });

  const texts = extractTextCorpus(resps);
  const sentiments = { Positive: 0, Neutral: 0, 'Urgent Concern': 0 };
  texts.forEach((txt) => { sentiments[classifySentiment(txt)]++; });
  const words = buildWordCloud(texts);

  // Detect Outlier & Care Alert Flags
  const alerts = resps.filter((r) => {
    const vals = Object.values(r.answers || {});
    const lowRating = vals.some((v) => typeof v === 'number' && v > 0 && v <= 2);
    const urgentYes = vals.some((v) => v === 'Yes') && (survey.questions || []).some((q) => q.label.toLowerCase().includes('support') || q.label.toLowerCase().includes('care'));
    const urgentText = extractTextCorpus([r]).some((txt) => classifySentiment(txt) === 'Urgent Concern');
    return lowRating || urgentYes || urgentText;
  });

  // Compute average numeric score
  const numericVals = [];
  resps.forEach((r) => Object.values(r.answers || {}).forEach((v) => { if (typeof v === 'number') numericVals.push(v); }));
  const avgScore = numericVals.length ? (numericVals.reduce((a, b) => a + b, 0) / numericVals.length).toFixed(2) : '—';

  const totalMembers = DIRECTORY.groups.reduce((a, g) => a + g.memberCount, 0);
  const partPct = Math.min(100, Math.round((resps.length / Math.max(1, totalMembers)) * 100));

  viewRoot.innerHTML = `
    <div class="section-head no-print">
      <div>
        <span class="badge badge-primary">${isReadOnlyReport ? 'Read-Only Shareable Report' : 'Unified Analytics & AI Insights'}</span>
        <h1 class="section-title" style="font-size:1.45rem;margin-top:0.25rem;">${esc(survey.title)}</h1>
      </div>
      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
        ${!isReadOnlyReport ? `
          <select class="select" id="ana-survey-sel" style="width:auto;padding:0.4rem 0.7rem;">
            ${state.surveys.map((sv) => `<option value="${sv.id}" ${sv.id === survey.id ? 'selected' : ''}>${esc(sv.title)}</option>`).join('')}
          </select>
          <button class="btn btn-secondary btn-sm" id="copy-report-link"><i data-lucide="link"></i> Report Link</button>
        ` : ''}
        <button class="btn btn-secondary btn-sm" id="exp-csv-btn"><i data-lucide="file-spreadsheet"></i> ${t('exportCSV')}</button>
        <button class="btn btn-gold btn-sm" id="exp-xlsx-btn"><i data-lucide="table"></i> ${t('exportExcel')}</button>
        <button class="btn btn-secondary btn-sm" id="exp-json-btn"><i data-lucide="file-json"></i> ${t('exportJSON')}</button>
        <button class="btn btn-primary btn-sm" id="exp-pdf-btn"><i data-lucide="printer"></i> ${t('exportPDF')}</button>
      </div>
    </div>

    <!-- Filter & Segment Builder -->
    <div class="card no-print" style="margin-bottom:1rem;display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;justify-content:space-between;">
      <div style="display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center;">
        <span class="small" style="font-weight:700;">Segment Filter:</span>
        <select class="select" id="flt-unit" style="width:auto;padding:0.38rem 0.7rem;">
          <option value="all">All Units</option>
          ${DIRECTORY.units.map((u) => `<option value="${u.id}" ${fUnit === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
        </select>
        <select class="select" id="flt-group" style="width:auto;padding:0.38rem 0.7rem;">
          <option value="all">All Groups</option>
          ${DIRECTORY.groups.map((g) => `<option value="${g.id}" ${fGroup === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
        </select>
        <input type="text" class="input" id="flt-query" value="${esc(state.analyticsFilter.query || '')}" placeholder="Search responses..." style="width:190px;padding:0.38rem 0.7rem;" />
      </div>
      <div class="chip-group">
        ${['overview', 'crosstab', 'ai_insights', 'timeline'].map((tab) => `
          <button class="chip ${state.analyticsTab === tab ? 'active' : ''}" data-ana-tab="${tab}">
            ${tab === 'overview' ? 'Charts & Funnel' : tab === 'crosstab' ? 'Unit / Group Cross-Tab' : tab === 'ai_insights' ? `AI Summary & Alerts (${alerts.length})` : `Response Timeline (${resps.length})`}
          </button>
        `).join('')}
      </div>
    </div>

    <!-- KPI Row -->
    <div class="kpi-grid">
      <div class="kpi-card" style="--kpi-accent:#4f46e5;"><div class="kpi-label">Responses</div><div class="kpi-value">${resps.length}</div><div class="kpi-sub">Cycle ${esc(survey.currentCycle || 'Current')}</div></div>
      <div class="kpi-card" style="--kpi-accent:#10b981;"><div class="kpi-label">Participation</div><div class="kpi-value">${partPct}%</div><div class="kpi-sub">Quorum target: ${survey.settings?.quorumTarget || 60}%</div></div>
      <div class="kpi-card" style="--kpi-accent:#0ea5e9;"><div class="kpi-label">Avg Numeric Score</div><div class="kpi-value">${avgScore}</div><div class="kpi-sub">Across rating &amp; scale items</div></div>
      <div class="kpi-card" style="--kpi-accent:#ef4444;"><div class="kpi-label">Care / Outlier Alerts</div><div class="kpi-value">${alerts.length}</div><div class="kpi-sub">${sentiments['Urgent Concern']} urgent open-text flags</div></div>
    </div>

    <div id="ana-tab-body">
      ${renderAnalyticsTabBody(survey, resps, words, sentiments, alerts, esc, state.analyticsTab)}
    </div>
  `;

  // Bind controls
  const svSel = document.getElementById('ana-survey-sel');
  if (svSel) svSel.addEventListener('change', (e) => navigate(`#/analytics/${e.target.value}`));
  document.getElementById('flt-unit').addEventListener('change', (e) => { state.analyticsFilter.unit = e.target.value; renderAnalyticsView(ctx, survey.id, isReadOnlyReport); });
  document.getElementById('flt-group').addEventListener('change', (e) => { state.analyticsFilter.group = e.target.value; renderAnalyticsView(ctx, survey.id, isReadOnlyReport); });
  document.getElementById('flt-query').addEventListener('change', (e) => { state.analyticsFilter.query = e.target.value; renderAnalyticsView(ctx, survey.id, isReadOnlyReport); });

  viewRoot.querySelectorAll('[data-ana-tab]').forEach((b) => b.addEventListener('click', () => {
    state.analyticsTab = b.dataset.anaTab;
    renderAnalyticsView(ctx, survey.id, isReadOnlyReport);
  }));

  const rptBtn = document.getElementById('copy-report-link');
  if (rptBtn) {
    rptBtn.addEventListener('click', async () => {
      const link = `${window.location.href.split('#')[0]}#/report/${survey.id}`;
      try { await navigator.clipboard.writeText(link); showToast('Read-Only Report Link copied!', 'success'); } catch { showToast(link); }
    });
  }

  document.getElementById('exp-csv-btn').addEventListener('click', () => exportCSV(survey, resps, showToast));
  document.getElementById('exp-xlsx-btn').addEventListener('click', () => exportExcel(survey, resps, showToast));
  document.getElementById('exp-json-btn').addEventListener('click', () => exportJSON(survey, resps, showToast));
  document.getElementById('exp-pdf-btn').addEventListener('click', () => window.print());

  viewRoot.querySelectorAll('[data-edit-resp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const r = resps.find((x) => x.id === btn.dataset.editResp);
      if (!r) return;
      const note = prompt('Edit respondent display label / manager note:', r.respondentName || '');
      if (note !== null) ctx.editResponseRecord?.(r.id, { respondentName: note.trim() || r.respondentName });
    });
  });

  viewRoot.querySelectorAll('[data-del-resp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!confirm('Delete this response?')) return;
      ctx.deleteResponseRecord?.(btn.dataset.delResp);
    });
  });

  viewRoot.querySelectorAll('[data-trigger-care]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rId = btn.dataset.triggerCare;
      const r = resps.find((item) => item.id === rId);
      if (r) triggerCareTask(survey, r);
    });
  });

  if (state.analyticsTab === 'overview' && resps.length) {
    mountAnalyticsCharts(survey, resps, state);
  }
  refreshIcons();
}

function renderAnalyticsTabBody(survey, resps, words, sentiments, alerts, esc, tab) {
  if (tab === 'crosstab') {
    return `
      <div class="card">
        <h3 style="margin-bottom:0.85rem;">Unit &amp; Group Cross-Tab Comparison</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Unit</th><th>Group</th><th>Members</th><th>Responses</th><th>Completion %</th><th>Avg Score</th></tr></thead>
            <tbody>
              ${DIRECTORY.groups.map((g) => {
                const u = DIRECTORY.units.find((x) => x.id === g.unitId);
                const gResps = resps.filter((r) => r.groupId === g.id);
                const pct = Math.min(100, Math.round((gResps.length / Math.max(1, g.memberCount)) * 100));
                const nums = [];
                gResps.forEach((r) => Object.values(r.answers || {}).forEach((v) => { if (typeof v === 'number') nums.push(v); }));
                const avg = nums.length ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : '—';
                return `<tr><td><strong>${esc(u?.name || g.unitId)}</strong></td><td>${esc(g.name)}</td><td>${g.memberCount}</td><td>${gResps.length}</td><td><span class="badge ${pct >= 50 ? 'badge-success' : 'badge-warning'}">${pct}%</span></td><td>${avg}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  if (tab === 'ai_insights') {
    return `
      <div class="grid-2" style="margin-bottom:1rem;">
        <div class="card" style="border-top:4px solid #4f46e5;">
          <h3>✨ 5-Bullet AI Executive Summary</h3>
          <ul style="margin:0.75rem 0 0 1.2rem;font-size:0.88rem;display:flex;flex-direction:column;gap:0.45rem;">
            <li><strong>Participation Health:</strong> ${resps.length} verified responses collected across ${new Set(resps.map((r) => r.unitId)).size} organizational units.</li>
            <li><strong>Sentiment Balance:</strong> ${sentiments.Positive} Positive, ${sentiments.Neutral} Neutral, and <strong>${sentiments['Urgent Concern']} Urgent Concern</strong> text entries detected.</li>
            <li><strong>Top Recurring Themes:</strong> ${words.slice(0, 5).map(([w]) => `"${w}"`).join(', ') || 'Awaiting more open-text entries'}.</li>
            <li><strong>Care &amp; Outlier Signals:</strong> ${alerts.length} response(s) flagged for low rating or follow-up support.</li>
            <li><strong>Recommended Action:</strong> Review urgent flags below and assign a Unit/Group Care Task within 48 hours.</li>
          </ul>
        </div>
        <div class="card">
          <h3>Sentiment Distribution &amp; Word Cloud</h3>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin:0.65rem 0;">
            <span class="badge badge-success">Positive: ${sentiments.Positive}</span>
            <span class="badge badge-neutral">Neutral: ${sentiments.Neutral}</span>
            <span class="badge badge-danger">Urgent Concern: ${sentiments['Urgent Concern']}</span>
          </div>
          <div class="word-cloud">
            ${words.length ? words.map(([w, c]) => `<span class="wc-word" style="font-size:${Math.min(1.25, 0.78 + c * 0.14)}rem;">${esc(w)} (${c})</span>`).join('') : '<span class="muted-text small">No open-text keywords yet.</span>'}
          </div>
        </div>
      </div>

      <div class="card" style="border-top:4px solid var(--danger);">
        <h3 style="margin-bottom:0.75rem;">🚨 Outlier &amp; Care Alert Flags (${alerts.length})</h3>
        ${alerts.length === 0 ? '<p class="muted-text small">No critical low ratings or urgent support flags detected.</p>' : alerts.map((r) => {
          const u = DIRECTORY.units.find((x) => x.id === r.unitId);
          const snippet = extractTextCorpus([r]).join(' | ').slice(0, 180) || 'Low score flagged';
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:0.75rem 0;border-bottom:1px solid var(--border);flex-wrap:wrap;">
              <div>
                <span class="badge badge-danger">${esc(u?.name || r.unitId)} &bull; ${esc(r.groupId)}</span>
                <span class="small muted-text" style="margin-left:0.5rem;">${esc(r.respondentName)}</span>
                <p class="small" style="margin-top:0.3rem;">${esc(snippet)}</p>
              </div>
              <button class="btn btn-danger btn-sm" data-trigger-care="${r.id}"><i data-lucide="heart-handshake"></i> Trigger Care Task</button>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  if (tab === 'timeline') {
    const canEdit = survey.settings?.allowResponseEdit !== false;
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem;">
          <h3>Individual Responses (${resps.length})</h3>
          <span class="badge ${canEdit ? 'badge-success' : 'badge-neutral'}">${canEdit ? 'Edit Permission Enabled' : 'Read-Only Responses'}</span>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Time</th><th>Unit / Group</th><th>Identity</th><th>Highlights</th>${canEdit ? '<th>Actions</th>' : ''}</tr></thead>
            <tbody>
              ${resps.map((r) => `
                <tr>
                  <td style="white-space:nowrap;">${new Date(r.submittedAt).toLocaleString()}</td>
                  <td>${esc(r.unitId)} / ${esc(r.groupId)}</td>
                  <td><span class="badge ${r.userId === null ? 'badge-success' : 'badge-neutral'}">${esc(r.respondentName)}</span></td>
                  <td class="small">${esc(extractTextCorpus([r]).join(' • ').slice(0, 140) || JSON.stringify(r.answers).slice(0, 120))}</td>
                  ${canEdit ? `<td style="white-space:nowrap;"><button class="icon-btn" data-edit-resp="${r.id}" title="Edit"><i data-lucide="pencil"></i></button> <button class="icon-btn" data-del-resp="${r.id}" title="Delete" style="color:var(--danger);"><i data-lucide="trash-2"></i></button></td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // Overview: Bar Chart + Pie Chart + Date-wise Trend + Question-wise Analytics & Drop-Off Funnel
  const qs = (survey.questions || []).filter((q) => !['section_header', 'media_embed'].includes(q.type));
  return `
    <div class="grid-3" style="margin-bottom:1rem;">
      <div class="card">
        <h3 style="margin-bottom:0.65rem;">Responses by Unit (Bar)</h3>
        <div style="height:210px;"><canvas id="ana_unit_chart"></canvas></div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:0.65rem;">Distribution Share (Pie)</h3>
        <div style="height:210px;"><canvas id="ana_pie_chart"></canvas></div>
      </div>
      <div class="card">
        <h3 style="margin-bottom:0.65rem;">Date-Wise Response Trend</h3>
        <div style="height:210px;"><canvas id="ana_date_chart"></canvas></div>
      </div>
    </div>

    <div class="card" style="margin-bottom:1rem;">
      <h3 style="margin-bottom:0.75rem;">Question-Wise Analytics &amp; Completion Funnel</h3>
      ${qs.map((q, i) => {
        const answered = resps.filter((r) => r.answers?.[q.id] !== undefined && r.answers?.[q.id] !== '').length;
        const pct = resps.length ? Math.round((answered / resps.length) * 100) : 0;
        let breakdown = '';
        if (['radio', 'yes_no', 'yes_no_maybe'].includes(q.type) && answered > 0) {
          const opts = q.type === 'yes_no' ? ['Yes', 'No'] : q.type === 'yes_no_maybe' ? ['Yes', 'No', 'Maybe'] : (q.options || []);
          breakdown = `<div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:0.35rem;">${opts.map((o) => {
            const c = resps.filter((r) => r.answers?.[q.id] === o).length;
            return `<span class="badge badge-neutral">${esc(o)}: ${Math.round((c / answered) * 100)}% (${c})</span>`;
          }).join('')}</div>`;
        }
        return `<div class="funnel-step"><div style="display:flex;justify-content:space-between;font-size:0.82rem;"><span><strong>Q${i + 1}:</strong> ${esc(q.label.slice(0, 60))}</span><strong>${answered}/${resps.length} (${pct}%)</strong></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>${breakdown}</div>`;
      }).join('')}
    </div>
  `;
}

function mountAnalyticsCharts(survey, resps, state) {
  if (!window.Chart) return;
  const labels = DIRECTORY.units.map((u) => u.name);
  const data = DIRECTORY.units.map((u) => resps.filter((r) => r.unitId === u.id).length);
  const colors = ['#1e40af', '#f59e0b', '#0ea5e9', '#10b981'];

  const c1 = document.getElementById('ana_unit_chart');
  if (c1) {
    state.activeCharts.push(new window.Chart(c1, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Responses', data, backgroundColor: colors, borderRadius: 8 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    }));
  }

  const c2 = document.getElementById('ana_pie_chart');
  if (c2) {
    state.activeCharts.push(new window.Chart(c2, {
      type: 'pie',
      data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 1 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    }));
  }

  const c3 = document.getElementById('ana_date_chart');
  if (c3) {
    const byDate = {};
    resps.forEach((r) => {
      const day = String(r.submittedAt || '').slice(0, 10) || 'Today';
      byDate[day] = (byDate[day] || 0) + 1;
    });
    const dLabels = Object.keys(byDate).sort();
    state.activeCharts.push(new window.Chart(c3, {
      type: 'line',
      data: { labels: dLabels, datasets: [{ label: 'Daily Responses', data: dLabels.map((d) => byDate[d]), borderColor: '#1e40af', backgroundColor: 'rgba(30,64,175,0.12)', fill: true, tension: 0.35 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    }));
  }
}

function exportExcel(survey, resps, showToast) {
  if (!window.XLSX) { showToast('Excel library loading... try CSV meanwhile', 'error'); return; }
  const qs = survey.questions || [];
  const rows = resps.map((r) => {
    const obj = { SubmittedAt: r.submittedAt, Unit: r.unitId, Group: r.groupId, Respondent: r.respondentName };
    qs.forEach((q) => {
      const v = r.answers?.[q.id];
      obj[q.label || q.id] = typeof v === 'object' ? JSON.stringify(v) : (v ?? '');
    });
    return obj;
  });
  const ws = window.XLSX.utils.json_to_sheet(rows);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, 'Responses');
  window.XLSX.writeFile(wb, `${survey.slug || survey.id}_responses.xlsx`);
  showToast('Excel (.xlsx) exported!', 'success');
}

function exportCSV(survey, resps, showToast) {
  const qs = survey.questions || [];
  const header = ['SubmittedAt', 'Unit', 'Group', 'Respondent', ...qs.map((q) => q.label)];
  const rows = resps.map((r) => [
    r.submittedAt, r.unitId, r.groupId, r.respondentName,
    ...qs.map((q) => {
      const v = r.answers?.[q.id];
      return typeof v === 'object' ? JSON.stringify(v) : (v ?? '');
    })
  ]);
  const escCsv = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [header.map(escCsv).join(','), ...rows.map((r) => r.map(escCsv).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = `${survey.slug || survey.id}_report.csv`;
  a.click();
  showToast('CSV exported!', 'success');
}

function exportJSON(survey, resps, showToast) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ survey, responses: resps }, null, 2)], { type: 'application/json' }));
  a.download = `${survey.slug || survey.id}_data.json`;
  a.click();
  showToast('JSON exported!', 'success');
}
