// Master Directory Schema (3 Units, 2 Groups per Unit), Mock RBAC Users, Question Bank & 3 Seed Surveys

export const DIRECTORY = {
  units: [
    { id: 'U1', name: 'North Zone Unit', nameTe: 'నార్త్ జోన్ యూనిట్', leaderId: 'usr_u1' },
    { id: 'U2', name: 'Central Metro Unit', nameTe: 'సెంట్రల్ మెట్రో యూనిట్', leaderId: 'usr_u2' },
    { id: 'U3', name: 'South Coastal Unit', nameTe: 'సౌత్ కోస్టల్ యూనిట్', leaderId: 'usr_u3' }
  ],
  groups: [
    { id: 'G1', unitId: 'U1', name: 'Alpha Fellowship Group', leaderId: 'usr_g1', memberCount: 14 },
    { id: 'G2', unitId: 'U1', name: 'Youth & Media Group', leaderId: 'usr_g2', memberCount: 18 },
    { id: 'G3', unitId: 'U2', name: 'Core Operations Group', leaderId: 'usr_g3', memberCount: 12 },
    { id: 'G4', unitId: 'U2', name: 'Family Care Group', leaderId: 'usr_g4', memberCount: 16 },
    { id: 'G5', unitId: 'U3', name: 'Outreach & Visiting Group', leaderId: 'usr_g5', memberCount: 15 },
    { id: 'G6', unitId: 'U3', name: 'Study & Growth Group', leaderId: 'usr_g6', memberCount: 11 }
  ],
  users: [
    { id: 'usr_admin', name: 'Surya Prakash', email: 'surya.admin@sni.org.in', role: 'Admin', unitId: 'U1', groupId: 'G1', weight: 2 },
    { id: 'usr_u1', name: 'Praveen Rao', email: 'praveen.u1@sni.org.in', role: 'Unit Leader', unitId: 'U1', groupId: 'G1', weight: 2 },
    { id: 'usr_u2', name: 'Lakshmi Devi', email: 'lakshmi.u2@sni.org.in', role: 'Unit Leader', unitId: 'U2', groupId: 'G3', weight: 2 },
    { id: 'usr_u3', name: 'Ramesh Babu', email: 'ramesh.u3@sni.org.in', role: 'Unit Leader', unitId: 'U3', groupId: 'G5', weight: 2 },
    { id: 'usr_g1', name: 'Anitha Reddy', email: 'anitha.g1@sni.org.in', role: 'Group Leader', unitId: 'U1', groupId: 'G1', weight: 1.5 },
    { id: 'usr_g2', name: 'Karthik Varma', email: 'karthik.g2@sni.org.in', role: 'Group Leader', unitId: 'U1', groupId: 'G2', weight: 1.5 },
    { id: 'usr_m1', name: 'Ravi Kiran', email: 'ravi.member@sni.org.in', role: 'Member', unitId: 'U1', groupId: 'G2', weight: 1 },
    { id: 'usr_m2', name: 'Sneha Latha', email: 'sneha.member@sni.org.in', role: 'Member', unitId: 'U2', groupId: 'G4', weight: 1 },
    { id: 'usr_m3', name: 'Naveen Kumar', email: 'naveen.member@sni.org.in', role: 'Member', unitId: 'U3', groupId: 'G6', weight: 1 }
  ]
};

export const ROLE_PERMISSIONS = {
  Admin: { canCreate: true, canEditAll: true, canViewAnalytics: true, canManageIntegrations: true, label: 'Admin (Full Control)' },
  'Survey Creator': { canCreate: true, canEditAll: false, canViewAnalytics: true, canManageIntegrations: false, label: 'Survey Creator' },
  Manager: { canCreate: true, canEditAll: true, canViewAnalytics: true, canManageIntegrations: false, label: 'Manager' },
  'Unit Leader': { canCreate: true, canEditAll: false, canViewAnalytics: true, canManageIntegrations: false, label: 'Unit Leader' },
  'Group Leader': { canCreate: true, canEditAll: false, canViewAnalytics: true, canManageIntegrations: false, label: 'Group Leader' },
  Respondent: { canCreate: false, canEditAll: false, canViewAnalytics: false, canManageIntegrations: false, label: 'Respondent' },
  Member: { canCreate: false, canEditAll: false, canViewAnalytics: false, canManageIntegrations: false, label: 'Member (Respondent)' }
};

export const PROFANITY_LIST = ['spam', 'scam', 'idiot', 'stupid', 'trash', 'fake123', 'abuse'];

export const REUSABLE_QUESTION_BANK = [
  { label: 'How supported do you feel in your group this month?', type: 'rating', required: true },
  { label: 'How likely are you to recommend our monthly gathering? (NPS)', type: 'nps', required: true },
  { label: 'Start / Stop / Continue — Leadership & Operations Feedback', type: 'start_stop_continue', required: true },
  { label: 'Allocate 100 priority points across Q1 initiatives', type: 'point_allocator', options: ['Youth Mentorship', 'Community Care', 'Digital Media', 'Training Workshops'], required: true },
  { label: 'Do you require personal follow-up or care support?', type: 'yes_no_maybe', required: true },
  { label: 'Select your core skills available for volunteering', type: 'tag_selector', options: ['Video Editing', 'Web / Tech', 'Music', 'Hospitality', 'Teaching', 'Counseling', 'Logistics'], required: false },
  { label: 'Digital Confirmation Signature', type: 'signature', required: false },
  { label: 'Pros & Cons of the proposed schedule change', type: 'pros_cons', required: false }
];

export const SEED_SURVEYS = [
  {
    id: 'seed_blindspot_360',
    slug: 'q4-blindspot-check',
    title: 'Anonymous Blind-Spot & Care Pulse (Q4)',
    titleTe: 'అనామక ఫీడ్‌బ్యాక్ & కేర్ పల్స్ (Q4)',
    description: '100% anonymous Start/Stop/Continue board & care pulse. Your identity is verified only for duplicate protection and stripped before storage.',
    templateType: 'blindspot_ssc',
    category: 'people_culture',
    accentColor: '#ec4899',
    status: 'live',
    createdBy: 'usr_admin',
    targetRoles: ['All Members'],
    targetUnits: ['U1', 'U2', 'U3'],
    currentCycle: '2026-12',
    cycles: ['2026-11', '2026-12'],
    createdAt: '2026-12-10T09:00:00Z',
    updatedAt: '2026-12-20T09:00:00Z',
    settings: {
      isAnonymous: true,
      oneResponsePerUser: true,
      requireGoogleLogin: false,
      watermark: true,
      displayMode: 'wizard',
      quizMode: false,
      timerMinutes: 0,
      allowUpvoting: true,
      showLiveResults: true,
      quorumTarget: 70,
      weightedVoting: false,
      recurring: 'monthly',
      passcode: '',
      closesAt: '2026-12-31',
      quotaCap: 200,
      shuffleQuestions: false,
      shuffleOptions: false,
      enableBranching: true,
      enableConfirmReview: true,
      profanityFilter: true,
      kioskMode: false,
      thankYouMessage: 'Thank you for your candid feedback! Your response was recorded anonymously.'
    },
    questions: [
      { id: 'q_bs_1', type: 'rating', label: 'How healthy and supportive is your group environment right now?', required: true, scaleMax: 5 },
      { id: 'q_bs_2', type: 'nps', label: 'How confident are you in our leadership communication? (0–10)', required: true, scaleMin: 0, scaleMax: 10 },
      { id: 'q_bs_3', type: 'start_stop_continue', label: 'Share candid Start / Stop / Continue suggestions for our unit', required: true },
      { id: 'q_bs_4', type: 'yes_no_maybe', label: 'Do you or someone in your group need urgent care/support follow-up?', required: true },
      { id: 'q_bs_5', type: 'long_text', label: 'Any specific blockers or care notes for leaders? (Use {{q_bs_4}} context)', required: false, minChars: 0, maxChars: 600 }
    ]
  },
  {
    id: 'seed_priority_100',
    slug: '2027-priority-budget',
    title: '2027 100-Point Priority & Resource Allocation',
    titleTe: '2027 100-పాయింట్ల ప్రాధాన్యత కేటాయింపు',
    description: 'Distribute exactly 100 points across our 4 strategic pillars and rank your top focus areas for the upcoming year.',
    templateType: 'priority_100',
    category: 'events_ops',
    accentColor: '#4f46e5',
    status: 'live',
    createdBy: 'usr_admin',
    targetRoles: ['Admin', 'Unit Leader', 'Group Leader', 'Member'],
    targetUnits: ['U1', 'U2', 'U3'],
    currentCycle: '2026-12',
    cycles: ['2026-12'],
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-22T10:00:00Z',
    settings: {
      isAnonymous: false,
      oneResponsePerUser: false,
      requireGoogleLogin: false,
      watermark: true,
      displayMode: 'classic',
      quizMode: false,
      timerMinutes: 0,
      allowUpvoting: false,
      showLiveResults: true,
      quorumTarget: 60,
      weightedVoting: true,
      recurring: 'none',
      passcode: '',
      closesAt: '2027-01-15',
      quotaCap: 150,
      shuffleQuestions: false,
      shuffleOptions: false,
      enableBranching: false,
      enableConfirmReview: true,
      profanityFilter: true,
      kioskMode: false,
      thankYouMessage: 'Your 100-point allocation has been synced to the leadership dashboard.'
    },
    questions: [
      { id: 'q_p_1', type: 'point_allocator', label: 'Allocate exactly 100 points across these 4 strategic areas', required: true, options: ['Youth & Student Mentorship', 'Family Care & Visiting', 'Digital Media & Portal', 'Leadership Workshops'] },
      { id: 'q_p_2', type: 'ranking', label: 'Drag or move to rank your top event formats by priority', required: true, options: ['Weekend Retreat', 'Monthly Workshop', 'Small Group Dinner', 'Community Outreach'] },
      { id: 'q_p_3', type: 'pros_cons', label: 'Share Pros & Cons of shifting Sunday sessions to morning slots', required: false },
      { id: 'q_p_4', type: 'signature', label: 'Sign below to confirm your unit proposal submission', required: false }
    ]
  },
  {
    id: 'seed_quiz_readiness',
    slug: 'leader-readiness-quiz',
    title: 'Scenario Decision Check & Leadership Quiz',
    titleTe: 'నాయకత్వ నిర్ణయ క్విజ్ & సినారియో చెక్',
    description: 'Timed auto-scored scenario assessment with instant explanations, leaderboard, and downloadable completion certificate.',
    templateType: 'scenario_decision',
    category: 'interactive_learning',
    accentColor: '#f59e0b',
    status: 'live',
    createdBy: 'usr_u1',
    targetRoles: ['All Members'],
    targetUnits: ['U1', 'U2', 'U3'],
    currentCycle: '2026-12',
    cycles: ['2026-12'],
    createdAt: '2026-12-18T11:00:00Z',
    updatedAt: '2026-12-24T11:00:00Z',
    settings: {
      isAnonymous: false,
      oneResponsePerUser: false,
      requireGoogleLogin: false,
      watermark: false,
      displayMode: 'conversational',
      quizMode: true,
      timerMinutes: 5,
      allowUpvoting: false,
      showLiveResults: true,
      quorumTarget: 50,
      weightedVoting: false,
      recurring: 'none',
      passcode: '',
      closesAt: '2027-01-31',
      quotaCap: 500,
      shuffleQuestions: false,
      shuffleOptions: false,
      enableBranching: false,
      enableConfirmReview: false,
      profanityFilter: true,
      kioskMode: false,
      thankYouMessage: 'Assessment complete! Review your score, explanations, and certificate below.'
    },
    questions: [
      {
        id: 'q_qz_1',
        type: 'radio',
        label: 'Scenario: A member misses 3 consecutive meetings without notice. Best first response?',
        required: true,
        options: ['Send a warm personal check-in message & offer a quick call', 'Remove them from the group list immediately', 'Ask publicly in the group chat why they missed', 'Wait 2 months before contacting'],
        correctOption: 'Send a warm personal check-in message & offer a quick call',
        points: 5,
        explanation: 'Personal, empathetic 1-on-1 outreach builds trust and uncovers care needs early.'
      },
      {
        id: 'q_qz_2',
        type: 'radio',
        label: 'When handling confidential 360° feedback, what is the golden rule?',
        required: true,
        options: ['Strip respondent identity and focus on constructive patterns', 'Share screenshots in public chats', 'Guess who wrote negative feedback', 'Ignore all critical ratings'],
        correctOption: 'Strip respondent identity and focus on constructive patterns',
        points: 5,
        explanation: 'True anonymity protects psychological safety and encourages honest improvement.'
      },
      { id: 'q_qz_3', type: 'tag_selector', label: 'Select skills you want to strengthen next quarter', options: ['Conflict Resolution', 'Active Listening', 'Event Planning', 'Public Speaking', 'Mentoring'], required: false }
    ]
  }
];

export const SEED_RESPONSES = [
  {
    id: 'resp_seed_1',
    surveyId: 'seed_blindspot_360',
    cycle: '2026-12',
    unitId: 'U1',
    groupId: 'G1',
    userId: null,
    respondentName: 'Anonymous',
    answers: {
      q_bs_1: 5,
      q_bs_2: 9,
      q_bs_3: { start: 'Short 15-min prayer & care huddles', stop: 'Last-minute schedule changes', continue: 'Warm welcome for newcomers' },
      q_bs_4: 'No',
      q_bs_5: 'Great energy and unity in the group this month! Very thankful.'
    },
    upvotes: 7,
    submittedAt: '2026-12-21T10:15:00Z'
  },
  {
    id: 'resp_seed_2',
    surveyId: 'seed_blindspot_360',
    cycle: '2026-12',
    unitId: 'U2',
    groupId: 'G4',
    userId: null,
    respondentName: 'Anonymous',
    answers: {
      q_bs_1: 2,
      q_bs_2: 4,
      q_bs_3: { start: 'Clearer weekly agenda sharing', stop: 'Overlapping late-night meetings', continue: 'Family care visits' },
      q_bs_4: 'Yes',
      q_bs_5: 'Feeling overwhelmed with travel and need urgent support/follow-up from unit leader.'
    },
    upvotes: 11,
    submittedAt: '2026-12-22T14:40:00Z'
  },
  {
    id: 'resp_seed_3',
    surveyId: 'seed_blindspot_360',
    cycle: '2026-12',
    unitId: 'U3',
    groupId: 'G5',
    userId: null,
    respondentName: 'Anonymous',
    answers: {
      q_bs_1: 4,
      q_bs_2: 8,
      q_bs_3: { start: 'Monthly skill-sharing workshops', stop: 'Long unstructured announcements', continue: 'Outreach visiting logs' },
      q_bs_4: 'Maybe',
      q_bs_5: 'Good progress overall, would appreciate more digital training resources.'
    },
    upvotes: 5,
    submittedAt: '2026-12-23T18:05:00Z'
  },
  {
    id: 'resp_seed_4',
    surveyId: 'seed_priority_100',
    cycle: '2026-12',
    unitId: 'U1',
    groupId: 'G2',
    userId: 'usr_g2',
    respondentName: 'Karthik Varma',
    weight: 1.5,
    answers: {
      q_p_1: { 'Youth & Student Mentorship': 35, 'Family Care & Visiting': 25, 'Digital Media & Portal': 25, 'Leadership Workshops': 15 },
      q_p_2: ['Monthly Workshop', 'Weekend Retreat', 'Community Outreach', 'Small Group Dinner'],
      q_p_3: { pros: 'Frees up Sunday evenings for families', cons: 'Traffic/commute can be tight for students' }
    },
    upvotes: 3,
    submittedAt: '2026-12-23T11:20:00Z'
  },
  {
    id: 'resp_seed_5',
    surveyId: 'seed_quiz_readiness',
    cycle: '2026-12',
    unitId: 'U2',
    groupId: 'G3',
    userId: 'usr_u2',
    respondentName: 'Lakshmi Devi',
    score: { earned: 10, total: 10, pct: 100 },
    answers: {
      q_qz_1: 'Send a warm personal check-in message & offer a quick call',
      q_qz_2: 'Strip respondent identity and focus on constructive patterns',
      q_qz_3: ['Mentoring', 'Active Listening']
    },
    upvotes: 0,
    submittedAt: '2026-12-24T09:10:00Z'
  }
];

export const SEED_SUBMISSIONS_LOG = [
  { id: 'sub_1', surveyId: 'seed_blindspot_360', userId: 'usr_g1', unitId: 'U1', groupId: 'G1', submittedAt: '2026-12-21T10:15:00Z' },
  { id: 'sub_2', surveyId: 'seed_blindspot_360', userId: 'usr_m2', unitId: 'U2', groupId: 'G4', submittedAt: '2026-12-22T14:40:00Z' },
  { id: 'sub_3', surveyId: 'seed_blindspot_360', userId: 'usr_u3', unitId: 'U3', groupId: 'G5', submittedAt: '2026-12-23T18:05:00Z' },
  { id: 'sub_4', surveyId: 'seed_priority_100', userId: 'usr_g2', unitId: 'U1', groupId: 'G2', submittedAt: '2026-12-23T11:20:00Z' },
  { id: 'sub_5', surveyId: 'seed_quiz_readiness', userId: 'usr_u2', unitId: 'U2', groupId: 'G3', submittedAt: '2026-12-24T09:10:00Z' }
];
