// AI Survey Generator, AI Question Improver & AI Survey Summary Engine
import { createQuestion, createSurveyFromTemplate } from './templates.js';

export function generateAISurvey(topic, goal = 'feedback', count = 6, createdBy = 'usr_admin') {
  const cleanTopic = (topic || 'Organization Feedback').trim();
  const lower = cleanTopic.toLowerCase();
  const base = createSurveyFromTemplate('blank', createdBy);
  base.title = `${cleanTopic} — ${goal === 'poll' ? 'Live Poll' : goal === 'quiz' ? 'Assessment' : 'Survey'}`;
  base.description = `AI-generated ${goal} survey designed to gather structured, actionable insights on ${cleanTopic}.`;
  base.accentColor = goal === 'poll' ? '#0ea5e9' : goal === 'quiz' ? '#d97706' : '#1e40af';
  base.settings.showLiveResults = goal === 'poll';
  base.settings.quizMode = goal === 'quiz';
  base.settings.isAnonymous = goal === 'anonymous';

  const pool = [];

  if (goal === 'poll') {
    pool.push(
      createQuestion('radio', { label: `What is your preferred choice regarding ${cleanTopic}?`, required: true, options: ['Strongly Support', 'Support with Minor Adjustments', 'Neutral / Need More Info', 'Prefer an Alternative'] }),
      createQuestion('rating', { label: `How excited are you about ${cleanTopic}?`, required: true }),
      createQuestion('yes_no_maybe', { label: `Will you actively participate in ${cleanTopic}?`, required: true }),
      createQuestion('short_text', { label: `One quick suggestion for ${cleanTopic}` })
    );
  } else if (goal === 'quiz') {
    pool.push(
      createQuestion('radio', { label: `Core Concept Check: What is the primary objective of ${cleanTopic}?`, required: true, options: ['Improving collaboration and clarity', 'Adding unnecessary steps', 'Delaying decisions', 'Working in silos'], correctOption: 'Improving collaboration and clarity', points: 5, explanation: `Effective ${cleanTopic} aligns teams around clarity and measurable outcomes.` }),
      createQuestion('radio', { label: `Best Practice: When applying ${cleanTopic}, which step comes first?`, required: true, options: ['Listen & gather baseline data', 'Skip planning completely', 'Ignore stakeholder feedback', 'Finalize without review'], correctOption: 'Listen & gather baseline data', points: 5, explanation: 'Starting with baseline data ensures informed decisions.' }),
      createQuestion('linear_scale', { label: `Rate your confidence applying ${cleanTopic} independently (1–10)`, required: true }),
      createQuestion('long_text', { label: `Describe one practical way you will apply ${cleanTopic} this month.`, required: true })
    );
  } else {
    // Domain-aware smart question generation
    if (lower.includes('event') || lower.includes('program') || lower.includes('retreat') || lower.includes('conference')) {
      pool.push(
        createQuestion('rating', { label: `How would you rate your overall experience at ${cleanTopic}?`, required: true }),
        createQuestion('nps', { label: `How likely are you to recommend ${cleanTopic} to others? (0–10)`, required: true }),
        createQuestion('matrix', { label: `Rate each aspect of ${cleanTopic}`, rows: ['Organization & Schedule', 'Speakers / Content', 'Venue & Comfort', 'Hospitality'], columns: ['Excellent', 'Good', 'Fair', 'Needs Work'] }),
        createQuestion('checkbox', { label: `Which sessions or highlights of ${cleanTopic} did you enjoy most?`, options: ['Keynote / Main Session', 'Group Discussions', 'Networking & Fellowship', 'Workshops / Activities'] }),
        createQuestion('yes_no_maybe', { label: `Would you attend the next edition of ${cleanTopic}?`, required: true }),
        createQuestion('long_text', { label: `What should we keep or improve for the next ${cleanTopic}?` })
      );
    } else if (lower.includes('employee') || lower.includes('team') || lower.includes('work') || lower.includes('leader') || lower.includes('culture')) {
      pool.push(
        createQuestion('rating', { label: `How satisfied are you with ${cleanTopic} right now?`, required: true }),
        createQuestion('linear_scale', { label: `How clear are goals and expectations around ${cleanTopic}? (1–10)`, required: true }),
        createQuestion('start_stop_continue', { label: `Start / Stop / Continue feedback for ${cleanTopic}`, required: true }),
        createQuestion('yes_no_maybe', { label: `Do you feel you have the resources and support needed for ${cleanTopic}?`, required: true }),
        createQuestion('point_allocator', { label: `Allocate 100 priority points for improving ${cleanTopic}`, options: ['Communication', 'Training & Growth', 'Tools & Resources', 'Recognition & Care'] }),
        createQuestion('long_text', { label: `Any candid suggestions or blockers regarding ${cleanTopic}?` })
      );
    } else {
      pool.push(
        createQuestion('rating', { label: `How satisfied are you overall with ${cleanTopic}?`, required: true }),
        createQuestion('nps', { label: `How likely are you to recommend ${cleanTopic} to a peer? (0–10)`, required: true }),
        createQuestion('radio', { label: `How frequently do you engage with ${cleanTopic}?`, required: true, options: ['Daily', 'Weekly', 'Monthly', 'Occasionally', 'First Time'] }),
        createQuestion('checkbox', { label: `Which areas of ${cleanTopic} matter most to you?`, options: ['Quality & Clarity', 'Speed & Accessibility', 'Support & Communication', 'Innovation & Features'] }),
        createQuestion('yes_no_maybe', { label: `Has ${cleanTopic} met your expectations so far?`, required: true }),
        createQuestion('ranking', { label: `Rank your top priorities for ${cleanTopic}`, options: ['Better Communication', 'More Resources', 'Faster Follow-Up', 'Regular Check-Ins'] }),
        createQuestion('pros_cons', { label: `Share key Pros & Cons you noticed in ${cleanTopic}` }),
        createQuestion('long_text', { label: `What is one specific improvement you would suggest for ${cleanTopic}?` })
      );
    }
  }

  base.questions = pool.slice(0, Math.max(2, Math.min(pool.length, Number(count) || 6)));
  return base;
}

export function improveQuestionWording(rawText, type = 'short_text') {
  const txt = String(rawText || '').trim();
  if (!txt) {
    if (type === 'rating') return 'How satisfied are you with your overall experience today?';
    if (type === 'nps') return 'How likely are you to recommend this to a colleague or friend? (0–10)';
    return 'Please share your thoughts and suggestions clearly below.';
  }

  let improved = txt
    .replace(/\s+/g, ' ')
    .replace(/^do you think\s+/i, 'To what extent do you agree that ')
    .replace(/^is it good\b/i, 'How satisfied are you with the quality of')
    .replace(/\bgood\?\s*$/i, 'effective and helpful?')
    .replace(/\bbad\b/gi, 'challenging');

  // Capitalize first character
  improved = improved.charAt(0).toUpperCase() + improved.slice(1);

  // If very short fragment (1-4 words without question mark), expand cleanly
  if (improved.split(' ').length <= 4 && !improved.endsWith('?')) {
    if (['rating', 'star_rating', 'linear_scale'].includes(type)) {
      improved = `How would you rate ${improved.toLowerCase()}?`;
    } else if (['radio', 'checkbox', 'dropdown'].includes(type)) {
      improved = `Which option best describes your view on ${improved.toLowerCase()}?`;
    } else if (type === 'yes_no_maybe' || type === 'yes_no') {
      improved = `Would you confirm ${improved.toLowerCase()}?`;
    } else {
      improved = `Please share your feedback regarding ${improved.toLowerCase()}:`;
    }
  } else if (!/[?.!:]$/.test(improved)) {
    improved += '?';
  }

  return improved;
}
