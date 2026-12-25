// Survey Zone — Form Types, Question Types & Starter Templates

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

export const FORM_TYPES = {
  survey: {
    id: 'survey',
    name: 'Survey & Questionnaire',
    shortName: 'Survey',
    icon: 'clipboard-list',
    color: '#4f46e5',
    tag: 'Multi-question',
    description: 'Build structured surveys with custom questions, choices, scales, and text fields.'
  },
  poll: {
    id: 'poll',
    name: 'Quick Live Poll',
    shortName: 'Poll',
    icon: 'bar-chart-3',
    color: '#0ea5e9',
    tag: 'Instant results',
    description: 'Launch fast voting polls and display real-time percentage results right after voting.'
  },
  feedback: {
    id: 'feedback',
    name: 'Feedback & Rating',
    shortName: 'Feedback',
    icon: 'message-square-heart',
    color: '#ec4899',
    tag: 'Stars, Emoji & NPS',
    description: 'Collect ratings, mood sentiment, Net Promoter Scores, and improvement notes.'
  },
  rsvp: {
    id: 'rsvp',
    name: 'Event RSVP / Attendance',
    shortName: 'Event RSVP',
    icon: 'calendar-check',
    color: '#10b981',
    tag: 'Registrations',
    description: 'Track attendees, confirmation status, guest count, and event preferences.'
  },
  quiz: {
    id: 'quiz',
    name: 'Quiz & Assessment',
    shortName: 'Quiz',
    icon: 'award',
    color: '#f59e0b',
    tag: 'Auto-scored',
    description: 'Create scored quizzes with correct answers and instant score feedback.'
  },
  suggestion: {
    id: 'suggestion',
    name: 'Suggestion Box / Q&A',
    shortName: 'Suggestion',
    icon: 'lightbulb',
    color: '#8b5cf6',
    tag: 'Anonymous ready',
    description: 'Gather ideas, anonymous questions, or community proposals effortlessly.'
  }
};

export const QUESTION_TYPES = [
  { id: 'short_text', label: 'Short Answer', icon: 'type' },
  { id: 'long_text', label: 'Paragraph', icon: 'align-left' },
  { id: 'radio', label: 'Multiple Choice', icon: 'circle-dot' },
  { id: 'checkbox', label: 'Checkboxes', icon: 'check-square' },
  { id: 'dropdown', label: 'Dropdown', icon: 'chevron-down-circle' },
  { id: 'rating', label: 'Star Rating (1-5)', icon: 'star' },
  { id: 'emoji', label: 'Emoji Mood', icon: 'smile' },
  { id: 'scale', label: 'Scale / NPS (0-10)', icon: 'sliders-horizontal' },
  { id: 'yes_no', label: 'Yes / No', icon: 'toggle-left' },
  { id: 'date', label: 'Date Picker', icon: 'calendar' }
];

export const EMOJI_OPTIONS = [
  { value: '1', emoji: '😡', label: 'Poor' },
  { value: '2', emoji: '😕', label: 'Fair' },
  { value: '3', emoji: '😐', label: 'Okay' },
  { value: '4', emoji: '🙂', label: 'Good' },
  { value: '5', emoji: '🤩', label: 'Awesome' }
];

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createQuestion(type = 'radio', overrides = {}) {
  const needsOptions = ['radio', 'checkbox', 'dropdown'].includes(type);
  return {
    id: uid('q'),
    type,
    label: '',
    required: false,
    options: needsOptions ? ['Option 1', 'Option 2', 'Option 3'] : [],
    scaleMin: type === 'scale' ? 0 : 1,
    scaleMax: type === 'scale' ? 10 : 5,
    scaleMinLabel: type === 'scale' ? 'Not likely' : '',
    scaleMaxLabel: type === 'scale' ? 'Very likely' : '',
    correctOption: '',
    points: 1,
    ...overrides
  };
}

export function createFormFromTemplate(typeId = 'survey') {
  const meta = FORM_TYPES[typeId] || FORM_TYPES.survey;
  const base = {
    id: uid('sz'),
    type: meta.id,
    title: '',
    description: '',
    accentColor: meta.color,
    status: 'live', // 'live' | 'closed'
    settings: {
      showLiveResults: meta.id === 'poll',
      allowMultiple: true,
      anonymous: meta.id === 'suggestion',
      thankYouMessage: 'Thank you! Your response has been recorded.'
    },
    questions: []
  };

  if (meta.id === 'survey') {
    base.title = 'Community Survey';
    base.description = 'Share your thoughts in under 2 minutes to help us improve.';
    base.questions = [
      createQuestion('short_text', { label: 'Your Name', required: false }),
      createQuestion('radio', {
        label: 'How often do you participate in our programs?',
        required: true,
        options: ['Weekly', 'Monthly', 'Occasionally', 'First time']
      }),
      createQuestion('checkbox', {
        label: 'Which topics interest you the most?',
        options: ['Workshops', 'Community Events', 'Youth Activities', 'Music & Arts']
      }),
      createQuestion('long_text', { label: 'Any additional comments or ideas?' })
    ];
  } else if (meta.id === 'poll') {
    base.title = 'Quick Community Poll';
    base.description = 'Cast your vote below and see live results instantly!';
    base.settings.showLiveResults = true;
    base.questions = [
      createQuestion('radio', {
        label: 'Which day works best for our next meetup?',
        required: true,
        options: ['Saturday Morning', 'Saturday Evening', 'Sunday Morning', 'Sunday Evening']
      })
    ];
  } else if (meta.id === 'feedback') {
    base.title = 'Session Feedback';
    base.description = 'We value your honest feedback to make future sessions even better.';
    base.questions = [
      createQuestion('emoji', { label: 'How was your overall experience today?', required: true }),
      createQuestion('rating', { label: 'Rate the quality of the session', required: true }),
      createQuestion('scale', {
        label: 'How likely are you to recommend this to a friend? (0-10)',
        required: true,
        scaleMin: 0,
        scaleMax: 10,
        scaleMinLabel: 'Not at all likely',
        scaleMaxLabel: 'Extremely likely'
      }),
      createQuestion('long_text', { label: 'What did you love, and what can we improve?' })
    ];
  } else if (meta.id === 'rsvp') {
    base.title = 'Event Registration & RSVP';
    base.description = 'Please confirm your attendance so we can plan seating and refreshments.';
    base.questions = [
      createQuestion('short_text', { label: 'Full Name', required: true }),
      createQuestion('short_text', { label: 'Phone / WhatsApp Number', required: true }),
      createQuestion('radio', {
        label: 'Will you be attending?',
        required: true,
        options: ['Yes, I will be there!', 'Maybe / Not sure yet', 'Sorry, cannot make it']
      }),
      createQuestion('dropdown', {
        label: 'Number of people joining (including you)',
        required: true,
        options: ['1', '2', '3', '4', '5+']
      }),
      createQuestion('short_text', { label: 'Any special notes or requests?' })
    ];
  } else if (meta.id === 'quiz') {
    base.title = 'Quick Knowledge Quiz';
    base.description = 'Test your knowledge! You will see your score immediately after submitting.';
    base.questions = [
      createQuestion('short_text', { label: 'Participant Name', required: true }),
      createQuestion('radio', {
        label: 'Sample Question 1: Which planet is known as the Red Planet?',
        required: true,
        options: ['Venus', 'Mars', 'Jupiter', 'Saturn'],
        correctOption: 'Mars',
        points: 1
      }),
      createQuestion('radio', {
        label: 'Sample Question 2: How many continents are on Earth?',
        required: true,
        options: ['5', '6', '7', '8'],
        correctOption: '7',
        points: 1
      })
    ];
  } else if (meta.id === 'suggestion') {
    base.title = 'Open Suggestion Box';
    base.description = 'Submit your ideas, questions, or feedback anonymously anytime.';
    base.settings.anonymous = true;
    base.questions = [
      createQuestion('dropdown', {
        label: 'Category',
        required: true,
        options: ['New Idea', 'Improvement', 'Question / Q&A', 'Appreciation', 'Other']
      }),
      createQuestion('long_text', {
        label: 'Write your suggestion or question',
        required: true
      }),
      createQuestion('short_text', {
        label: 'Your Name (Optional — leave blank to stay anonymous)',
        required: false
      })
    ];
  }

  return base;
}
