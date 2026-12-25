// Universal Internal Survey Portal — 25 Core & Special Question Types + 7 Special Templates + Blank Canvas

export const ACCENT_COLORS = [
  '#4f46e5', // Indigo
  '#0ea5e9', // Sky
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Violet
  '#ef4444', // Red
  '#14b8a6'  // Teal
];

export const QUESTION_PALETTE_GROUPS = [
  { id: 'core', name: 'Core Inputs (1–15)', color: '#4f46e5' },
  { id: 'special', name: 'Special & Interactive (16–25)', color: '#ec4899' },
  { id: 'layout', name: 'Structure & Media Embeds', color: '#10b981' }
];

export const QUESTION_TYPES = [
  // Core Inputs (1–22)
  { id: 'short_text', label: 'Short Answer', icon: 'type', group: 'core', color: '#1e40af' },
  { id: 'long_text', label: 'Long Answer', icon: 'align-left', group: 'core', color: '#2563eb' },
  { id: 'radio', label: 'Multiple Choice', icon: 'circle-dot', group: 'core', color: '#0ea5e9' },
  { id: 'checkbox', label: 'Checkboxes', icon: 'check-square', group: 'core', color: '#06b6d4' },
  { id: 'searchable_dropdown', label: 'Dropdown', icon: 'search', group: 'core', color: '#0284c7' },
  { id: 'yes_no', label: 'Yes / No', icon: 'toggle-left', group: 'core', color: '#14b8a6' },
  { id: 'yes_no_maybe', label: 'Yes / No / Maybe', icon: 'toggle-right', group: 'core', color: '#0d9488' },
  { id: 'star_rating', label: 'Star Rating (1–5)', icon: 'star', group: 'core', color: '#d97706' },
  { id: 'rating', label: 'Rating Scale (Emoji)', icon: 'smile', group: 'core', color: '#f59e0b' },
  { id: 'linear_scale', label: 'Linear Scale (1–10)', icon: 'sliders-horizontal', group: 'core', color: '#8b5cf6' },
  { id: 'nps', label: 'NPS (0–10)', icon: 'gauge', group: 'core', color: '#a855f7' },
  { id: 'date', label: 'Date', icon: 'calendar', group: 'core', color: '#10b981' },
  { id: 'time', label: 'Time', icon: 'clock', group: 'core', color: '#059669' },
  { id: 'datetime_slot', label: 'Date & Time Slot', icon: 'calendar-clock', group: 'core', color: '#047857' },
  { id: 'number', label: 'Number', icon: 'hash', group: 'core', color: '#1d4ed8' },
  { id: 'email', label: 'Email', icon: 'mail', group: 'core', color: '#3b82f6' },
  { id: 'phone', label: 'Phone Number', icon: 'phone', group: 'core', color: '#0369a1' },
  { id: 'file_upload', label: 'File Upload', icon: 'paperclip', group: 'core', color: '#059669' },
  { id: 'image_choice', label: 'Image Selection', icon: 'image', group: 'core', color: '#db2777' },
  { id: 'ranking', label: 'Ranking Questions', icon: 'list-ordered', group: 'core', color: '#2563eb' },
  { id: 'matrix', label: 'Matrix Questions', icon: 'table', group: 'core', color: '#1e3a8a' },
  { id: 'point_allocator', label: '100-Point Allocator', icon: 'pie-chart', group: 'core', color: '#7c3aed' },

  // Special & Interactive Inputs (16–25)
  { id: 'voice_note', label: 'Voice Note (Audio)', icon: 'mic', group: 'special', color: '#f97316' },
  { id: 'signature', label: 'Digital Signature Pad', icon: 'pen-tool', group: 'special', color: '#ea580c' },
  { id: 'gps_location', label: 'Live GPS / Location Pin', icon: 'map-pin', group: 'special', color: '#16a34a' },
  { id: 'qr_scanner', label: 'QR / Member ID Scanner', icon: 'qr-code', group: 'special', color: '#0d9488' },
  { id: 'calculated', label: 'Calculated Number Field', icon: 'calculator', group: 'special', color: '#4338ca' },
  { id: 'start_stop_continue', label: 'Start / Stop / Continue', icon: 'columns-3', group: 'special', color: '#ec4899' },
  { id: 'pros_cons', label: 'Pros & Cons Split', icon: 'scale', group: 'special', color: '#e11d48' },
  { id: 'range_slider', label: 'Range Slider (0–100)', icon: 'sliders', group: 'special', color: '#9333ea' },
  { id: 'tag_selector', label: 'Tag / Skill Selector', icon: 'tags', group: 'special', color: '#0284c7' },
  { id: 'dynamic_table', label: 'Repeating Table (+Row)', icon: 'table-2', group: 'special', color: '#d97706' },

  // Layout & Media Embeds (59–60)
  { id: 'section_header', label: 'Section Divider', icon: 'heading', group: 'layout', color: '#10b981' },
  { id: 'media_embed', label: 'Video / Image Embed', icon: 'play-square', group: 'layout', color: '#0f766e' }
];

export const EMOJI_RATINGS = [
  { val: 1, emoji: '😡', label: 'Critical' },
  { val: 2, emoji: '😕', label: 'Low' },
  { val: 3, emoji: '😐', label: 'Neutral' },
  { val: 4, emoji: '🙂', label: 'Good' },
  { val: 5, emoji: '🤩', label: 'Excellent' }
];

export const SPECIAL_TEMPLATES = {
  blank: {
    id: 'blank',
    name: 'Start from Blank Canvas',
    nameTe: 'ఖాళీ కాన్వాస్ నుండి ప్రారంభించండి',
    icon: 'file-plus-2',
    color: '#6366f1',
    tag: 'Custom Builder',
    description: 'Clean blank canvas with full access to all 25 core & special inputs, branching logic, and RBAC security.',
    defaults: {},
    questions: []
  },
  scenario_decision: {
    id: 'scenario_decision',
    name: 'Scenario-Based Decision Check',
    nameTe: 'సినారియో నిర్ణయ తనిఖీ',
    icon: 'award',
    color: '#f59e0b',
    tag: 'Quiz + Timer + Cert',
    description: 'Auto-scored real-life scenarios with countdown timer, instant answer explanations, and completion badge.',
    defaults: { quizMode: true, timerMinutes: 5, displayMode: 'conversational' },
    questions: [
      {
        type: 'radio',
        label: 'Scenario: Two group members disagree strongly before an event. What is your first action?',
        required: true,
        options: ['Listen to each privately first', 'Debate it in the main chat', 'Cancel the event', 'Ignore the conflict'],
        correctOption: 'Listen to each privately first',
        points: 5,
        explanation: 'Private 1-on-1 listening de-escalates tension and clarifies root concerns.'
      },
      { type: 'long_text', label: 'Explain your reasoning in 2–3 sentences', required: true, minChars: 15, maxChars: 400 }
    ]
  },
  blindspot_ssc: {
    id: 'blindspot_ssc',
    name: 'Anonymous Blind-Spot Finder',
    nameTe: 'అనామక బ్లైండ్-స్పాట్ ఫైండర్',
    icon: 'shield-check',
    color: '#ec4899',
    tag: 'True Anonymous + SSC',
    description: 'Confidential Start/Stop/Continue board with ID Stripper, SVG Watermark, and peer upvoting.',
    defaults: { isAnonymous: true, watermark: true, allowUpvoting: true, oneResponsePerUser: true },
    questions: [
      { type: 'rating', label: 'Overall trust & openness in our unit', required: true },
      { type: 'start_stop_continue', label: 'Start / Stop / Continue — Candid Team Feedback', required: true },
      { type: 'yes_no_maybe', label: 'Are there unspoken bottlenecks leaders should address?', required: true }
    ]
  },
  priority_100: {
    id: 'priority_100',
    name: '100-Point Priority & Budget Game',
    nameTe: '100-పాయింట్ల ప్రాధాన్యత గేమ్',
    icon: 'pie-chart',
    color: '#4f46e5',
    tag: '100-Pt Allocator',
    description: 'Distribute exactly 100 points across competing priorities plus Drag-and-Drop ranking.',
    defaults: { showLiveResults: true, weightedVoting: true },
    questions: [
      { type: 'point_allocator', label: 'Distribute 100 points across these 4 priorities', required: true, options: ['Youth Programs', 'Care & Visiting', 'Infrastructure', 'Training & Study'] },
      { type: 'ranking', label: 'Rank the top 4 initiatives in order of urgency', required: true, options: ['Mentorship', 'Digital Portal', 'Monthly Retreat', 'Community Drive'] }
    ]
  },
  talent_radar: {
    id: 'talent_radar',
    name: 'Hidden Talent & Micro-Skill Radar',
    nameTe: 'నైపుణ్యాలు & ప్రతిభ రాడార్',
    icon: 'cpu',
    color: '#0ea5e9',
    tag: 'Skills + Portfolio',
    description: 'Discover hidden member skills, availability, repeating experience table, and sample uploads.',
    defaults: {},
    questions: [
      { type: 'tag_selector', label: 'Select all skills & talents you have', required: true, options: ['Design', 'Coding', 'Video/Photo', 'Music', 'Teaching', 'Counseling', 'Finance', 'Logistics'] },
      { type: 'range_slider', label: 'Your weekly availability capacity (0–100%)', required: true },
      { type: 'dynamic_table', label: 'List past projects or roles you have handled', columns: ['Project / Role', 'Year', 'Contribution'] },
      { type: 'file_upload', label: 'Optional: Upload sample work or PDF profile' }
    ]
  },
  premortem_risk: {
    id: 'premortem_risk',
    name: 'Pre-Mortem / Before-Event Risk Alert',
    nameTe: 'ఈవెంట్ ముందు రిస్క్ అలర్ట్',
    icon: 'alert-triangle',
    color: '#ef4444',
    tag: 'Risk + Matrix',
    description: 'Identify logistical risks before a major event using Matrix rating, Pros/Cons, and mitigation notes.',
    defaults: { isAnonymous: true, showLiveResults: true },
    questions: [
      { type: 'matrix', label: 'Rate readiness risk across event pillars', rows: ['Venue & Seating', 'Audio / Video Tech', 'Volunteers', 'Food & Logistics'], columns: ['Ready', 'Minor Risk', 'High Risk'] },
      { type: 'pros_cons', label: 'Biggest strengths vs potential failure points', required: true },
      { type: 'voice_note', label: 'Optional: Record a quick 30-sec risk alert voice note' }
    ]
  },
  care_pulse: {
    id: 'care_pulse',
    name: 'Roadblock & Care Pulse Check-In',
    nameTe: 'కేర్ & రోడ్‌బ్లాక్ పల్స్ చెక్-ఇన్',
    icon: 'heart-pulse',
    color: '#10b981',
    tag: 'Recurring + Alerts',
    description: 'Weekly/Monthly care check-in that automatically flags low ratings or urgent support requests for leaders.',
    defaults: { recurring: 'weekly', enableBranching: true },
    questions: [
      { type: 'rating', label: 'How are you doing emotionally & spiritually this week?', required: true },
      { type: 'yes_no_maybe', label: 'Would you like a leader to reach out for personal care/support?', required: true },
      { type: 'gps_location', label: 'Optional: Share your area/location for visiting coordination' },
      { type: 'long_text', label: 'Share any roadblocks or prayer/care notes' }
    ]
  },
  proposal_vote: {
    id: 'proposal_vote',
    name: 'Decision & Proposal Voting',
    nameTe: 'ప్రతిపాదన ఓటింగ్ (ఆమోదం/మార్పు)',
    icon: 'vote',
    color: '#8b5cf6',
    tag: 'Quorum + Weighted',
    description: 'Formal Approve / Revise / Object voting with Live Poll Ticker, Quorum %, Weighted Voting, and Signature.',
    defaults: { showLiveResults: true, quorumTarget: 65, weightedVoting: true, oneResponsePerUser: true },
    questions: [
      { type: 'radio', label: 'Cast your formal vote on the proposal', required: true, options: ['Approve as Proposed', 'Approve with Minor Revisions', 'Revise & Re-submit', 'Object (Requires Discussion)'] },
      { type: 'pros_cons', label: 'Key benefits vs concerns with this proposal' },
      { type: 'signature', label: 'Digital Signature for Audit Record', required: true }
    ]
  }
};

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createQuestion(type = 'radio', overrides = {}) {
  const needsOpts = ['radio', 'checkbox', 'searchable_dropdown', 'ranking', 'point_allocator', 'image_choice', 'tag_selector'].includes(type);
  const base = {
    id: uid('q'),
    type,
    label: type === 'section_header' ? 'New Section' : type === 'media_embed' ? 'Watch Briefing Before Answering' : '',
    required: false,
    options: needsOpts ? ['Option 1', 'Option 2', 'Option 3'] : [],
    rows: type === 'matrix' ? ['Item 1', 'Item 2', 'Item 3'] : [],
    columns: type === 'matrix' ? ['Low', 'Medium', 'High'] : type === 'dynamic_table' ? ['Column 1', 'Column 2', 'Column 3'] : [],
    scaleMin: type === 'nps' ? 0 : 1,
    scaleMax: type === 'nps' || type === 'linear_scale' ? 10 : 5,
    mediaUrl: '',
    formula: type === 'calculated' ? 'a * b' : '',
    regexPattern: '',
    minChars: 0,
    maxChars: 0,
    minSelect: 0,
    maxSelect: 0,
    correctOption: '',
    points: 5,
    explanation: '',
    branchRules: [],
    ...overrides
  };
  return base;
}

export function createSurveyFromTemplate(tplId = 'blank', createdBy = 'usr_admin') {
  const tpl = SPECIAL_TEMPLATES[tplId] || SPECIAL_TEMPLATES.blank;
  const d = tpl.defaults || {};
  const now = new Date();
  const cycle = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  return {
    id: uid('srv'),
    slug: `${tpl.id}-${Math.random().toString(36).slice(2, 6)}`,
    title: tpl.id === 'blank' ? '' : tpl.name,
    titleTe: tpl.id === 'blank' ? '' : (tpl.nameTe || ''),
    description: tpl.id === 'blank' ? '' : tpl.description,
    templateType: tpl.id,
    category: 'custom',
    accentColor: tpl.color,
    status: 'live',
    createdBy,
    targetRoles: ['All Members'],
    targetUnits: ['U1', 'U2', 'U3'],
    currentCycle: cycle,
    cycles: [cycle],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    settings: {
      isAnonymous: Boolean(d.isAnonymous),
      oneResponsePerUser: Boolean(d.oneResponsePerUser),
      requireGoogleLogin: false,
      watermark: d.watermark !== undefined ? d.watermark : true,
      displayMode: d.displayMode || 'classic', // 'classic' | 'wizard' | 'conversational'
      quizMode: Boolean(d.quizMode),
      timerMinutes: d.timerMinutes || 0,
      allowUpvoting: Boolean(d.allowUpvoting),
      showLiveResults: Boolean(d.showLiveResults),
      quorumTarget: d.quorumTarget || 60,
      weightedVoting: Boolean(d.weightedVoting),
      recurring: d.recurring || 'none',
      passcode: '',
      startsAt: '',
      closesAt: '',
      quotaCap: 0,
      isPublic: false,
      allowResponseEdit: true,
      issueCertificate: Boolean(d.quizMode),
      shuffleQuestions: false,
      shuffleOptions: false,
      enableBranching: Boolean(d.enableBranching),
      enableConfirmReview: true,
      profanityFilter: true,
      kioskMode: false,
      peerNomination: false,
      thankYouMessage: 'Thank you! Your response has been securely recorded.'
    },
    questions: (tpl.questions || []).map((q) => createQuestion(q.type, q))
  };
}
