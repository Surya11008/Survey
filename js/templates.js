// Universal Survey Engine — 4 Categories, 15 Templates, Question Types & Core Settings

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

export const SURVEY_CATEGORIES = [
  {
    id: 'regular_tracking',
    name: 'Regular Tracking',
    icon: 'activity',
    color: '#4f46e5',
    description: 'Recurring pulse check-ins, self-assessments, growth tracking, and field visiting logs.'
  },
  {
    id: 'events_ops',
    name: 'Events & Operations',
    icon: 'calendar-check',
    color: '#0ea5e9',
    description: 'Readiness checks, attendance confirmations, post-event feedback, and live polls.'
  },
  {
    id: 'people_culture',
    name: 'People & Culture',
    icon: 'users',
    color: '#ec4899',
    description: 'Anonymous 360° leader feedback, onboarding/exit surveys, needs assessment, and skill mapping.'
  },
  {
    id: 'interactive_learning',
    name: 'Interactive & Learning',
    icon: 'sparkles',
    color: '#f59e0b',
    description: 'Auto-scoring quizzes, upvotable suggestion boxes, and scenario/case-study surveys.'
  }
];

export const TARGET_ROLES = [
  'All Members',
  'Group Leaders',
  'Unit Leaders',
  'Core Team / Admin'
];

export const RECURRING_OPTIONS = [
  { id: 'none', label: 'One-time (No Repeat)' },
  { id: 'weekly', label: 'Weekly Cycle' },
  { id: 'biweekly', label: 'Bi-Weekly Cycle' },
  { id: 'monthly', label: 'Monthly Cycle' }
];

export const QUESTION_GROUPS = [
  { id: 'text', name: 'Text & Contact', color: '#4f46e5' },
  { id: 'choices', name: 'Choices & Voting', color: '#0ea5e9' },
  { id: 'ratings', name: 'Ratings & Scales', color: '#ec4899' },
  { id: 'datetime', name: 'Date, Time & Place', color: '#10b981' },
  { id: 'media', name: 'Media & Interactive', color: '#f59e0b' },
  { id: 'layout', name: 'Layout & Consent', color: '#8b5cf6' }
];

export const QUESTION_TYPES = [
  // 1. Text & Contact (8)
  { id: 'short_text', label: 'Short Answer', icon: 'type', group: 'text', color: '#4f46e5' },
  { id: 'long_text', label: 'Paragraph', icon: 'align-left', group: 'text', color: '#6366f1' },
  { id: 'full_name', label: 'Full Name', icon: 'user', group: 'text', color: '#4338ca' },
  { id: 'email', label: 'Email Address', icon: 'mail', group: 'text', color: '#3b82f6' },
  { id: 'phone', label: 'Phone / WhatsApp', icon: 'phone', group: 'text', color: '#2563eb' },
  { id: 'number', label: 'Number / Age', icon: 'hash', group: 'text', color: '#1d4ed8' },
  { id: 'website', label: 'Website / URL', icon: 'globe', group: 'text', color: '#0284c7' },
  { id: 'address', label: 'Address / City', icon: 'home', group: 'text', color: '#0369a1' },

  // 2. Choices & Voting (8)
  { id: 'radio', label: 'Multiple Choice', icon: 'circle-dot', group: 'choices', color: '#0ea5e9' },
  { id: 'checkbox', label: 'Checkboxes', icon: 'check-square', group: 'choices', color: '#06b6d4' },
  { id: 'dropdown', label: 'Dropdown Select', icon: 'chevron-down-circle', group: 'choices', color: '#0891b2' },
  { id: 'yes_no', label: 'Yes / No', icon: 'toggle-left', group: 'choices', color: '#14b8a6' },
  { id: 'true_false', label: 'True / False', icon: 'check-circle', group: 'choices', color: '#0d9488' },
  { id: 'agree_disagree', label: 'Agree / Disagree', icon: 'scale', group: 'choices', color: '#059669' },
  { id: 'multi_tag', label: 'Quick Tag Chips', icon: 'tags', group: 'choices', color: '#0284c7' },
  { id: 'ranking', label: 'Priority Ranking', icon: 'list-ordered', group: 'choices', color: '#2563eb' },

  // 3. Ratings & Scales (8)
  { id: 'rating', label: 'Star Rating (1-5)', icon: 'star', group: 'ratings', color: '#f59e0b' },
  { id: 'heart_rating', label: 'Heart Rating (1-5)', icon: 'heart', group: 'ratings', color: '#ec4899' },
  { id: 'thumbs', label: 'Thumbs Up / Down', icon: 'thumbs-up', group: 'ratings', color: '#f43f5e' },
  { id: 'emoji', label: 'Emoji Mood', icon: 'smile', group: 'ratings', color: '#d946ef' },
  { id: 'scale', label: 'Scale / NPS (0-10)', icon: 'sliders-horizontal', group: 'ratings', color: '#a855f7' },
  { id: 'slider', label: 'Slider (0-100%)', icon: 'gauge', group: 'ratings', color: '#9333ea' },
  { id: 'likert', label: 'Likert 5-Point', icon: 'bar-chart-horizontal', group: 'ratings', color: '#db2777' },
  { id: 'confidence', label: 'Confidence Meter', icon: 'zap', group: 'ratings', color: '#e11d48' },

  // 4. Date, Time & Place (6)
  { id: 'date', label: 'Date Picker', icon: 'calendar', group: 'datetime', color: '#10b981' },
  { id: 'time', label: 'Time Picker', icon: 'clock', group: 'datetime', color: '#059669' },
  { id: 'datetime', label: 'Date & Time', icon: 'calendar-clock', group: 'datetime', color: '#16a34a' },
  { id: 'date_range', label: 'Date Range', icon: 'calendar-range', group: 'datetime', color: '#15803d' },
  { id: 'duration', label: 'Duration / Hours', icon: 'hourglass', group: 'datetime', color: '#0d9488' },
  { id: 'location', label: 'Location / GPS', icon: 'map-pin', group: 'datetime', color: '#047857' },

  // 5. Media & Interactive (4)
  { id: 'voice_note', label: 'Voice Note (Audio)', icon: 'mic', group: 'media', color: '#f97316' },
  { id: 'file_upload', label: 'Photo / PDF Upload', icon: 'paperclip', group: 'media', color: '#ea580c' },
  { id: 'signature', label: 'Digital Signature', icon: 'pen-tool', group: 'media', color: '#d97706' },
  { id: 'color_pick', label: 'Color Picker', icon: 'palette', group: 'media', color: '#ca8a04' },

  // 6. Layout & Consent (2)
  { id: 'section_header', label: 'Section Divider', icon: 'heading', group: 'layout', color: '#8b5cf6' },
  { id: 'consent_box', label: 'Consent / Agreement', icon: 'shield-check', group: 'layout', color: '#7c3aed' }
];

export const LIKERT_OPTIONS = [
  'Strongly Disagree',
  'Disagree',
  'Neutral',
  'Agree',
  'Strongly Agree'
];

export const CONFIDENCE_OPTIONS = [
  'Not Confident',
  'Slightly Confident',
  'Moderately Confident',
  'Very Confident',
  'Expert / Ready'
];

export const EMOJI_OPTIONS = [
  { value: '1', emoji: '😡', label: 'Poor' },
  { value: '2', emoji: '😕', label: 'Fair' },
  { value: '3', emoji: '😐', label: 'Okay' },
  { value: '4', emoji: '🙂', label: 'Good' },
  { value: '5', emoji: '🤩', label: 'Awesome' }
];

export const TEMPLATES = {
  // 0. BLANK CANVAS
  blank: {
    id: 'blank',
    category: 'custom',
    name: 'Start from Blank',
    shortName: 'Blank Form',
    icon: 'file-plus-2',
    color: '#6366f1',
    tag: '100% Custom Canvas',
    description: 'Start with a clean empty canvas and pick from 36 colorful field types to build anything from scratch.',
    defaults: {},
    questions: []
  },

  // 1. REGULAR TRACKING
  pulse_checkin: {
    id: 'pulse_checkin',
    category: 'regular_tracking',
    name: 'Pulse Check-in',
    shortName: 'Pulse Check-in',
    icon: 'heart-pulse',
    color: '#4f46e5',
    tag: 'Weekly Recurring',
    description: 'Quick mood, energy, and blocker check-in for regular team or group pulses.',
    defaults: {
      recurring: 'weekly',
      showLiveResults: false
    },
    questions: [
      { type: 'emoji', label: 'How are you feeling this week overall?', required: true },
      { type: 'scale', label: 'How manageable is your current schedule / workload? (1-5)', required: true, scaleMin: 1, scaleMax: 5, scaleMinLabel: 'Overwhelmed', scaleMaxLabel: 'Balanced' },
      { type: 'yes_no', label: 'Do you need any support from your leader this week?', required: true },
      { type: 'long_text', label: 'Any wins, prayer requests, or blockers to share?' }
    ]
  },
  self_assessment: {
    id: 'self_assessment',
    category: 'regular_tracking',
    name: 'Self-Assessment',
    shortName: 'Self-Assessment',
    icon: 'user-check',
    color: '#6366f1',
    tag: 'Personal Reflection',
    description: 'Structured monthly self-reflection across habits, goals, and key commitments.',
    defaults: { recurring: 'monthly' },
    questions: [
      { type: 'rating', label: 'Rate your consistency on personal goals this month', required: true },
      { type: 'radio', label: 'Which area did you grow the most in?', required: true, options: ['Discipline', 'Communication', 'Teamwork', 'Leadership', 'Study'] },
      { type: 'long_text', label: 'What is your #1 focus goal for next month?', required: true }
    ]
  },
  growth_progress: {
    id: 'growth_progress',
    category: 'regular_tracking',
    name: 'Study / Growth Progress',
    shortName: 'Growth Progress',
    icon: 'trending-up',
    color: '#14b8a6',
    tag: 'Longitudinal',
    description: 'Track study milestones, chapter completion, and monthly growth metrics.',
    defaults: { recurring: 'monthly' },
    questions: [
      { type: 'dropdown', label: 'Current Study Track / Level', required: true, options: ['Foundation', 'Intermediate', 'Advanced', 'Leadership Track'] },
      { type: 'scale', label: 'Confidence level with current material (0-10)', required: true, scaleMin: 0, scaleMax: 10, scaleMinLabel: 'Need Help', scaleMaxLabel: 'Mastered' },
      { type: 'checkbox', label: 'Completed activities this cycle', options: ['Daily Reading', 'Group Discussion', 'Practice Notes', 'Peer Mentoring'] },
      { type: 'long_text', label: 'Key takeaway or question from this cycle' }
    ]
  },
  visiting_logs: {
    id: 'visiting_logs',
    category: 'regular_tracking',
    name: 'Visiting Logs',
    shortName: 'Visiting Log',
    icon: 'map-pin',
    color: '#10b981',
    tag: 'Voice & Photo Ready',
    description: 'Field visit reporting with date, visit outcome, optional voice note, and photo/PDF.',
    defaults: { requireMedia: true, recurring: 'weekly' },
    questions: [
      { type: 'date', label: 'Date of Visit', required: true },
      { type: 'short_text', label: 'Person / Family / Location Visited', required: true },
      { type: 'radio', label: 'Visit Status', required: true, options: ['Completed in Person', 'Phone / Video Follow-up', 'Rescheduled', 'Could Not Reach'] },
      { type: 'long_text', label: 'Visit Summary & Follow-up Action Needed', required: true },
      { type: 'voice_note', label: 'Quick Voice Summary (Optional / Mandatory if enabled)' },
      { type: 'file_upload', label: 'Attach Visit Photo or Notes PDF' }
    ]
  },

  // 2. EVENTS & OPERATIONS
  readiness: {
    id: 'readiness',
    category: 'events_ops',
    name: 'Readiness / Availability',
    shortName: 'Readiness',
    icon: 'clock',
    color: '#0ea5e9',
    tag: 'Scheduling',
    description: 'Check team availability, preferred time slots, and readiness before launching an event.',
    defaults: { showLiveResults: true },
    questions: [
      { type: 'radio', label: 'Are you available for the upcoming program?', required: true, options: ['Fully Available', 'Partially Available', 'Not Available'] },
      { type: 'checkbox', label: 'Which time slots work best for you?', options: ['Saturday Morning', 'Saturday Evening', 'Sunday Morning', 'Sunday Evening', 'Weekday Evening'] },
      { type: 'dropdown', label: 'Role you can help with', options: ['Coordination', 'Hospitality', 'Media / Tech', 'Participant Only'] }
    ]
  },
  attendance: {
    id: 'attendance',
    category: 'events_ops',
    name: 'Attendance Confirmation',
    shortName: 'Attendance',
    icon: 'calendar-check-2',
    color: '#10b981',
    tag: 'RSVP & Headcount',
    description: 'Confirm attendance status, guest count, and logistics for upcoming gatherings.',
    defaults: {},
    questions: [
      { type: 'radio', label: 'Will you be attending?', required: true, options: ['Yes, Confirmed!', 'Maybe / Tentatively', 'No, Unable to Attend'] },
      { type: 'dropdown', label: 'Total people attending (including you)', required: true, options: ['1', '2', '3', '4', '5+'] },
      { type: 'yes_no', label: 'Do you need transportation assistance?', required: false },
      { type: 'short_text', label: 'Any notes or special requests?' }
    ]
  },
  post_event_feedback: {
    id: 'post_event_feedback',
    category: 'events_ops',
    name: 'Post-Event Feedback',
    shortName: 'Event Feedback',
    icon: 'message-square-heart',
    color: '#ec4899',
    tag: 'Stars & NPS',
    description: 'Measure event impact with emoji mood, star ratings, NPS (0-10), and takeaways.',
    defaults: {},
    questions: [
      { type: 'emoji', label: 'How was your overall experience at the event?', required: true },
      { type: 'rating', label: 'Rate the content & organization', required: true },
      { type: 'scale', label: 'How likely are you to invite a friend next time? (0-10)', required: true, scaleMin: 0, scaleMax: 10, scaleMinLabel: 'Not Likely', scaleMaxLabel: 'Definitely' },
      { type: 'long_text', label: 'What was the highlight, and what can we improve?' }
    ]
  },
  live_poll: {
    id: 'live_poll',
    category: 'events_ops',
    name: 'Live Poll',
    shortName: 'Live Poll',
    icon: 'bar-chart-3',
    color: '#0284c7',
    tag: 'Live Charts',
    description: 'Fast voting poll that displays live animated percentage charts immediately on submit.',
    defaults: { showLiveResults: true },
    questions: [
      { type: 'radio', label: 'Cast your vote: Which option should we choose?', required: true, options: ['Option A — Morning Session', 'Option B — Afternoon Session', 'Option C — Evening Session'] }
    ]
  },

  // 3. PEOPLE & CULTURE
  feedback_360: {
    id: 'feedback_360',
    category: 'people_culture',
    name: 'Anonymous 360° Leader Feedback',
    shortName: '360° Feedback',
    icon: 'shield-check',
    color: '#db2777',
    tag: 'Anonymous + Watermark',
    description: 'Confidential leadership feedback with Anonymous Mode & Leak Protection enabled.',
    defaults: { anonymous: true, leakProtection: true },
    questions: [
      { type: 'rating', label: 'Clarity of communication & vision', required: true },
      { type: 'rating', label: 'Supportiveness, listening & empathy', required: true },
      { type: 'rating', label: 'Accountability & fairness in decisions', required: true },
      { type: 'long_text', label: 'What should this leader KEEP doing? (100% Anonymous)', required: true },
      { type: 'long_text', label: 'What is one thing they could IMPROVE?' }
    ]
  },
  onboarding_exit: {
    id: 'onboarding_exit',
    category: 'people_culture',
    name: 'Onboarding / Exit Survey',
    shortName: 'Onboarding/Exit',
    icon: 'door-open',
    color: '#8b5cf6',
    tag: 'Dynamic Branching',
    description: 'Capture newcomer onboarding smoothness or exit insights with smart conditional jumps.',
    defaults: { enableBranching: true },
    questions: [
      { type: 'radio', label: 'Which stage are you completing this for?', required: true, options: ['New Member Onboarding', 'Role Transition', 'Exiting / Stepping Back'] },
      { type: 'yes_no', label: 'Did you feel clearly welcomed and guided?', required: true },
      { type: 'rating', label: 'Overall satisfaction with your experience', required: true },
      { type: 'long_text', label: 'What went really well?' },
      { type: 'long_text', label: 'What could have made your experience much better?' }
    ]
  },
  needs_assessment: {
    id: 'needs_assessment',
    category: 'people_culture',
    name: 'Needs Assessment',
    shortName: 'Needs Check',
    icon: 'compass',
    color: '#f43f5e',
    tag: 'Branching Logic',
    description: 'Identify group needs, training gaps, and priority support areas using branching logic.',
    defaults: { enableBranching: true },
    questions: [
      { type: 'yes_no', label: 'Are you facing any specific challenge in your group/unit right now?', required: true },
      { type: 'checkbox', label: 'Which resources or trainings would help you most?', options: ['Leadership Training', 'Technical / Digital Skills', 'Time Management', 'Team Building', 'Mentorship'] },
      { type: 'radio', label: 'How urgent is this need?', options: ['Immediate (This Week)', 'This Month', 'Next Quarter'] },
      { type: 'long_text', label: 'Describe any other needs or suggestions' }
    ]
  },
  skill_mapping: {
    id: 'skill_mapping',
    category: 'people_culture',
    name: 'Skill-Mapping',
    shortName: 'Skill Map',
    icon: 'cpu',
    color: '#0d9488',
    tag: 'Portfolio Ready',
    description: 'Map member talents, proficiency levels, and optional portfolio uploads.',
    defaults: { requireMedia: false },
    questions: [
      { type: 'checkbox', label: 'Select your core skills & talents', required: true, options: ['Design & Video', 'Coding / Tech', 'Music & Vocals', 'Teaching / Speaking', 'Event Management', 'Writing & Translation', 'Finance / Admin'] },
      { type: 'radio', label: 'Overall experience level in your primary skill', required: true, options: ['Beginner', 'Intermediate', 'Advanced / Can Mentor Others'] },
      { type: 'yes_no', label: 'Are you open to volunteering this skill for upcoming projects?', required: true },
      { type: 'file_upload', label: 'Optional: Upload Resume / Portfolio PDF or Sample Image' }
    ]
  },

  // 4. INTERACTIVE & LEARNING
  auto_quiz: {
    id: 'auto_quiz',
    category: 'interactive_learning',
    name: 'Auto-Scoring Quiz',
    shortName: 'Quiz',
    icon: 'award',
    color: '#f59e0b',
    tag: 'Timer + Auto-Grade',
    description: 'Timed knowledge check with correct answers, marks, and instant explanations.',
    defaults: { quizMode: true, timerMinutes: 5 },
    questions: [
      {
        type: 'radio',
        label: 'Sample Question 1: Which planet is known as the Red Planet?',
        required: true,
        options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
        correctOption: 'Mars',
        points: 2,
        explanation: 'Mars appears reddish because of iron oxide (rust) on its surface.'
      },
      {
        type: 'radio',
        label: 'Sample Question 2: How many continents are on Earth?',
        required: true,
        options: ['5', '6', '7', '8'],
        correctOption: '7',
        points: 2,
        explanation: 'The 7 continents are Asia, Africa, North America, South America, Antarctica, Europe, and Australia.'
      }
    ]
  },
  suggestion_box: {
    id: 'suggestion_box',
    category: 'interactive_learning',
    name: 'Suggestion Box (Upvoting)',
    shortName: 'Suggestion Box',
    icon: 'lightbulb',
    color: '#8b5cf6',
    tag: 'Upvote & Rank',
    description: 'Crowdsource ideas anonymously and let members upvote the best suggestions live.',
    defaults: { anonymous: true, allowUpvoting: true, showLiveResults: true },
    questions: [
      { type: 'dropdown', label: 'Idea Category', required: true, options: ['New Initiative', 'Process Improvement', 'Event Idea', 'Community Care', 'Other'] },
      { type: 'short_text', label: 'Idea Headline (Short Title)', required: true },
      { type: 'long_text', label: 'Describe your suggestion & why it helps', required: true }
    ]
  },
  scenario_study: {
    id: 'scenario_study',
    category: 'interactive_learning',
    name: 'Scenario / Case-Study',
    shortName: 'Case Study',
    icon: 'book-open',
    color: '#ea580c',
    tag: 'Decision Analysis',
    description: 'Present real-world scenarios with branching choices and rationale explanations.',
    defaults: { enableBranching: true, quizMode: false },
    questions: [
      { type: 'radio', label: 'Scenario: Two team members strongly disagree on an event deadline. What is your first step?', required: true, options: ['Listen to both privately first', 'Call a quick joint alignment meeting', 'Escalate to senior leader immediately', 'Postpone the deadline'] },
      { type: 'long_text', label: 'Explain the reasoning behind your choice', required: true },
      { type: 'scale', label: 'How confident are you in handling similar situations? (1-5)', scaleMin: 1, scaleMax: 5, scaleMinLabel: 'Low', scaleMaxLabel: 'Very Confident' }
    ]
  }
};

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getDefaultCycleLabel(recurring = 'none') {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  if (recurring === 'monthly') return `${y}-${m}`;
  if (recurring === 'weekly' || recurring === 'biweekly') {
    const start = new Date(y, 0, 1);
    const week = Math.ceil((((now - start) / 86400000) + start.getDay() + 1) / 7);
    return `${y}-W${String(week).padStart(2, '0')}`;
  }
  return 'Cycle 1';
}

export function createQuestion(type = 'radio', overrides = {}) {
  const needsOptions = ['radio', 'checkbox', 'dropdown', 'multi_tag', 'ranking'].includes(type);
  return {
    id: uid('q'),
    type,
    label: type === 'consent_box' ? 'I agree and confirm the above information is accurate.' : '',
    required: false,
    options: needsOptions ? ['Option 1', 'Option 2', 'Option 3'] : [],
    scaleMin: type === 'scale' ? 0 : 1,
    scaleMax: type === 'scale' ? 10 : 5,
    scaleMinLabel: type === 'scale' ? 'Not likely' : '',
    scaleMaxLabel: type === 'scale' ? 'Very likely' : '',
    correctOption: '',
    points: 1,
    explanation: '',
    branchRules: [], // [{ whenValue: 'No', jumpTo: 'q_id' | '__END__' }]
    ...overrides
  };
}

export function createFormFromTemplate(templateId = 'pulse_checkin') {
  const tpl = TEMPLATES[templateId] || TEMPLATES.pulse_checkin;
  const d = tpl.defaults || {};
  const recurring = d.recurring || 'none';
  const currentCycle = getDefaultCycleLabel(recurring);

  return {
    id: uid('sz'),
    templateId: tpl.id,
    category: tpl.category,
    type: tpl.id,
    title: tpl.id === 'blank' ? '' : tpl.name,
    description: tpl.id === 'blank' ? '' : tpl.description,
    accentColor: tpl.color,
    status: 'live',
    currentCycle,
    cycles: [currentCycle],
    settings: {
      anonymous: Boolean(d.anonymous),
      requireGoogleLogin: false,
      autoCaptureGoogleSession: true,
      hideIdentityFields: false,
      quizMode: Boolean(d.quizMode),
      timerMinutes: d.timerMinutes || 0,
      allowUpvoting: Boolean(d.allowUpvoting),
      recurring,
      showLiveResults: Boolean(d.showLiveResults),
      requireMedia: Boolean(d.requireMedia),
      enableBranching: Boolean(d.enableBranching),
      allowMultiple: true,
      thankYouMessage: 'Thank you! Your response has been recorded.'
    },
    audience: {
      targetRole: 'All Members',
      targetGroups: ['All Groups'],
      expectedRoster: [], // [{ name: 'Ravi', group: 'Unit A' }]
      leakProtection: Boolean(d.leakProtection)
    },
    questions: (tpl.questions || []).map((q) => createQuestion(q.type, q))
  };
}

export function getTemplateMeta(form) {
  if (!form) return TEMPLATES.pulse_checkin;
  const id = form.templateId || form.type;
  if (TEMPLATES[id]) return TEMPLATES[id];
  // Legacy fallback for earlier forms
  const legacyMap = {
    survey: TEMPLATES.self_assessment,
    poll: TEMPLATES.live_poll,
    feedback: TEMPLATES.post_event_feedback,
    rsvp: TEMPLATES.attendance,
    quiz: TEMPLATES.auto_quiz,
    suggestion: TEMPLATES.suggestion_box
  };
  return legacyMap[id] || TEMPLATES.pulse_checkin;
}
