import { z } from 'zod';
import { randomUUID } from 'node:crypto';

const resourceSchema = z.object({
  title: z.string().min(2).max(180),
  type: z.preprocess(
    (value) => {
      const text = String(value ?? '').toLowerCase();
      return ['documentation', 'video', 'article', 'practice', 'book'].includes(text) ? text : 'article';
    },
    z.enum(['documentation', 'video', 'article', 'practice', 'book'])
  ),
  url: z.string().url().max(800).refine((value) => {
    try { return new URL(value).protocol === 'https:'; } catch { return false; }
  }, 'Resource links must use HTTPS.').optional(),
  note: z.string().max(400).optional()
});

export const topicSchema = z.object({
  title: z.string().min(2).max(180),
  introduction: z.string().min(20).max(2500),
  explanation: z.string().min(40).max(6000),
  concepts: z.array(z.string().min(3).max(400)).min(1).max(12),
  steps: z.array(z.string().min(3).max(1200)).min(1).max(12),
  objectives: z.array(z.string().min(3).max(240)).min(1).max(8),
  subtopics: z.array(z.object({
    title: z.string().min(2).max(160),
    explanation: z.string().min(10).max(1800),
    id: z.string().optional()
  })).min(1).max(12),
  examples: z.array(z.string().min(5).max(1400)).min(1).max(8),
  mathExamples: z.array(z.string().min(5).max(1400)).max(8).default([]),
  codeExamples: z.array(z.object({
    language: z.string().min(1).max(40),
    code: z.string().min(1).max(6000),
    explanation: z.string().min(5).max(1200)
  })).max(8).default([]),
  keyTakeaways: z.array(z.string().min(3).max(400)).min(1).max(12),
  applications: z.array(z.string().min(3).max(300)).max(8).default([]),
  resources: z.array(resourceSchema).max(8).default([]),
  exercises: z.array(z.string().min(5).max(1200)).min(1).max(8),
  completionCriteria: z.array(z.string().min(3).max(240)).min(1).max(8),
  estimatedMinutes: z.number().int().min(15).max(600)
});

export const roadmapContentSchema = z.object({
  title: z.string().min(3).max(160),
  targetOutcome: z.string().min(20).max(1200),
  assumptions: z.array(z.string().min(3).max(300)).max(12),
  learningStrategy: z.string().min(30).max(2500),
  phases: z.array(z.object({
    name: z.string().min(2).max(160),
    purpose: z.string().min(20).max(1000),
    estimatedHours: z.number().min(1).max(2000),
    milestone: z.string().min(3).max(300),
    completionCriteria: z.array(z.string().min(3).max(240)).min(1).max(8),
    modules: z.array(z.object({
      name: z.string().min(2).max(160),
      description: z.string().min(20).max(1400),
      objectives: z.array(z.string().min(3).max(240)).min(1).max(8),
      prerequisites: z.array(z.string().min(2).max(160)).max(8),
      estimatedHours: z.number().min(0.5).max(500),
      topics: z.array(topicSchema).min(1).max(20)
    })).min(1).max(16)
  })).min(1).max(12)
});

export type RoadmapContentInput = z.infer<typeof roadmapContentSchema>;

/** Deterministic quality checks applied after schema validation and before saving AI output. */
export function roadmapQualityIssues(content: RoadmapContentInput): string[] {
  const issues: string[] = [];
  const normalize = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const modules = content.phases.flatMap((phase) => phase.modules);
  const topics = modules.flatMap((module) => module.topics);
  if (modules.length < 4) issues.push(`The roadmap needs at least 4 modules; generated ${modules.length}.`);
  if (topics.length < 12) issues.push(`The roadmap needs at least 12 topics; generated ${topics.length}.`);

  const moduleNames = modules.map((module) => normalize(module.name));
  if (new Set(moduleNames).size !== moduleNames.length) issues.push('Module names must be distinct; remove duplicate modules.');

  for (const phase of content.phases) {
    const names = phase.modules.map((module) => normalize(module.name));
    if (new Set(names).size !== names.length) issues.push(`Phase "${phase.name}" contains duplicate module names.`);
    for (const module of phase.modules) {
      const titles = module.topics.map((topic) => normalize(topic.title));
      if (new Set(titles).size !== titles.length) issues.push(`Module "${module.name}" contains duplicate topic titles.`);
      for (const topic of module.topics) {
        if (topic.exercises.length === 0 || topic.examples.length === 0 || topic.completionCriteria.length === 0) {
          issues.push(`Topic "${topic.title}" is missing practice, an example, or measurable completion criteria.`);
        }
      }
    }
  }

  const phaseNames = content.phases.map((phase) => normalize(phase.name));
  if (new Set(phaseNames).size !== phaseNames.length) issues.push('Phase names must be distinct.');
  return [...new Set(issues)];
}

export function attachStableIds(content: RoadmapContentInput) {
  return {
    ...content,
    phases: content.phases.map((phase) => ({
      ...phase,
      id: randomUUID(),
      modules: phase.modules.map((module) => ({
        ...module,
        id: randomUUID(),
        topics: module.topics.map((topic) => ({
          ...topic,
          id: randomUUID(),
          subtopics: topic.subtopics.map((subtopic) => ({ ...subtopic, id: subtopic.id || randomUUID() }))
        }))
      }))
    }))
  };
}

export type TopicRecord = { id: string; title: string; estimatedMinutes?: number; [key: string]: any };

export function collectTopics(phases: Array<{ modules?: Array<{ topics?: TopicRecord[] }> }>): TopicRecord[] {
  return phases.flatMap((phase) => (phase.modules ?? []).flatMap((module) => module.topics ?? []));
}

export function calculatePercent(total: number, done: number) {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

export function calculateLearningProgress(
  phases: Array<{ modules?: Array<{ topics?: TopicRecord[] }> }>,
  completedTopicIds: Iterable<string>,
  inProgressTopicIds: Iterable<string> = []
) {
  const completed = new Set(completedTopicIds);
  const inProgress = new Set(inProgressTopicIds);
  const modules = phases.flatMap((phase) => phase.modules ?? []);
  const topics = modules.flatMap((module) => module.topics ?? []);
  const completedTopics = topics.filter((topic) => completed.has(topic.id)).length;
  const completedModules = modules.filter((module) => {
    const moduleTopics = module.topics ?? [];
    return moduleTopics.length > 0 && moduleTopics.every((topic) => completed.has(topic.id));
  }).length;
  return {
    totalTopics: topics.length,
    completedTopics,
    inProgressTopics: topics.filter((topic) => !completed.has(topic.id) && inProgress.has(topic.id)).length,
    totalModules: modules.length,
    completedModules,
    inProgressModules: modules.filter((module) => {
      const moduleTopics = module.topics ?? [];
      return moduleTopics.some((topic) => inProgress.has(topic.id) && !completed.has(topic.id)) &&
        !moduleTopics.every((topic) => completed.has(topic.id));
    }).length,
    percent: calculatePercent(topics.length, completedTopics)
  };
}

export function scheduleOccurrenceKey(courseId: string, topicId: string, startsAt: Date) {
  return `${courseId}:${topicId}:${startsAt.toISOString().slice(0, 10)}`;
}

export type PlannedSession = { topicId: string; topicTitle: string; startsAt: Date; endsAt: Date };

export function planStudySessions({
  topics,
  existing,
  startDate,
  days,
  hour,
  minute,
  dailyMinutes,
  maxDays = 730,
  endDate
}: {
  topics: TopicRecord[];
  existing: Array<{ startsAt: Date; endsAt: Date }>;
  startDate: Date;
  days: number[];
  hour: number;
  minute: number;
  dailyMinutes: number;
  maxDays?: number;
  endDate?: Date;
}) {
  const proposed: PlannedSession[] = [];
  const now = new Date();
  const firstDay = new Date(startDate);
  firstDay.setHours(0, 0, 0, 0);
  const lastDay = endDate ? new Date(endDate) : undefined;
  lastDay?.setHours(23, 59, 59, 999);
  const queue = [...topics];
  const busy = (startsAt: Date, endsAt: Date) =>
    [...existing, ...proposed].find((session) => session.startsAt < endsAt && session.endsAt > startsAt);
  for (let offset = 0; offset < maxDays && queue.length; offset += 1) {
    const date = new Date(firstDay);
    date.setDate(firstDay.getDate() + offset);
    if (lastDay && date > lastDay) break;
    if (!days.includes(date.getDay())) continue;
    const dayLimit = new Date(date);
    dayLimit.setHours(22, 0, 0, 0);
    let cursor = new Date(date);
    cursor.setHours(hour, minute, 0, 0);
    if (cursor < now) {
      cursor = new Date(Math.ceil(now.getTime() / 900_000) * 900_000);
      if (cursor.toDateString() !== date.toDateString()) continue;
    }
    let used = 0;
    while (queue.length) {
      const topic = queue[0];
      const duration = Math.max(15, Math.min(dailyMinutes, topic.estimatedMinutes ?? 60));
      if (used && used + duration > dailyMinutes) break;
      let endsAt = new Date(cursor.getTime() + duration * 60_000);
      let clash = busy(cursor, endsAt);
      while (clash) {
        cursor = new Date(clash.endsAt);
        endsAt = new Date(cursor.getTime() + duration * 60_000);
        clash = busy(cursor, endsAt);
      }
      if (endsAt > dayLimit) break;
      proposed.push({ topicId: topic.id, topicTitle: topic.title, startsAt: new Date(cursor), endsAt });
      queue.shift();
      used += duration;
      cursor = endsAt;
    }
  }
  return { proposed, unscheduled: queue };
}

export function focusDurationSeconds(start: Date, end: Date) {
  return Math.min(4 * 60 * 60, Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000)));
}

export function isInterviewClarification(message: string) {
  return /^\s*(?:what|how|which|why|can|could|would|do|is|are)\b.+\??\s*$/i.test(message) ||
    /\b(?:should i build on|i\s+(?:(?:do\s+not|don['â€™]t|didn['â€™]t)\s+(?:understand|know|get it))|i['â€™]m\s+confused|not\s+sure|can\s+you\s+(?:explain|clarify|repeat|help|suggest)|could\s+you\s+(?:explain|clarify|repeat|help|suggest)|please\s+(?:explain|clarify|repeat)|clarify\s+(?:that|this)|explain\s+(?:that|this)\s+question|give\s+(?:me\s+)?an?\s+example)\b/i.test(message);
}

export function isGreeting(message: string) {
  return /^\s*(?:hi|hello|hey|good morning|good afternoon|good evening|howdy)[!.?,\s]*$/i.test(message);
}

export function interviewState(answers: Record<string, unknown>, generated = false) {
  if (generated) return 'ROADMAP_GENERATED';
  const field = nextInterviewField(answers);
  if (!field) return 'REVIEWING_ANSWERS';
  const states: Record<string, string> = {
    goal: 'COLLECTING_GOAL',
    level: 'COLLECTING_LEVEL',
    experience: 'COLLECTING_EXPERIENCE',
    existingSkills: 'COLLECTING_SKILLS',
    dailyHours: 'COLLECTING_STUDY_HOURS',
    availableDays: 'COLLECTING_AVAILABILITY',
    preferredStudyTime: 'COLLECTING_PREFERRED_TIME',
    targetWeeks: 'COLLECTING_DURATION',
    learningStyle: 'COLLECTING_PREFERENCES',
    additionalRequirements: 'COLLECTING_REQUIREMENTS'
  };
  return states[field.key] ?? 'INITIAL';
}

export function mayContainMultipleAnswers(message: string) {
  const signals = [
    /\b(?:beginner|begineer|beginer|begginer|intermediate|advanced)\b/i,
    /\b\d+(?:\.\d+)?\s*(?:hours?|hrs?|minutes?|mins?)\b/i,
    /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekdays?|weekends?|every day)\b/i,
    /\b(?:early morning|morning|afternoon|evening|night|flexible)\b/i,
    /\b\d+\s*(?:days?|weeks?|months?|years?)\b|\b(?:recommend|recommended duration)\b/i,
    /\b(?:want to become|career goal|my goal is|i want to learn)\b/i,
    /\b(?:python|javascript|typescript|react|node\.?js|sql|html|css|java|c\+\+|statistics|machine learning)\b/i,
    /\b(?:video tutorials?|documentation|practical projects?|coding exercises?|mixed learning)\b/i
  ];
  return signals.filter((signal) => signal.test(message)).length >= 2;
}

export function extractExplicitInterviewAnswers(message: string): Record<string, unknown> {
  const answers: Record<string, unknown> = {};
  const text = message.trim();
  if (!text || isGreeting(text)) return answers;

  const goalMatch = text.match(/(?:i want to become|i'd like to become|i would like to become|my goal is to become|i want to learn|career goal is)\s+(?:a|an|the)?\s*([^.;!?]+?)(?=,\s*(?:and\s+)?(?:i am|i'm|i can|i have|my|available|prefer)|\s+and\s+(?:i am|i'm|i can|i have|i prefer)|[.;!?]|$)/i);
  if (goalMatch?.[1]) {
    const goal = interviewValue('goal', goalMatch[1]);
    if (goal !== undefined) answers.goal = goal;
  }
  const levelMatch = text.match(/\b(beginner|begineer|beginer|begginer|intermediate|advanced)\b/i);
  if (levelMatch) answers.level = interviewValue('level', levelMatch[1]!);

  const hoursMatch = text.match(/\b\d+(?:\.\d+)?\s*(?:\+|plus)?\s*(?:hours?|hrs?|minutes?|mins?)\b/i);
  if (hoursMatch) {
    const hours = interviewValue('dailyHours', hoursMatch[0]);
    if (hours !== undefined) answers.dailyHours = hours;
  }

  const daysMatch = text.match(/\b(?:every day|everyday|all week|weekdays?|weekends?|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i);
  if (daysMatch) {
    const days = interviewValue('availableDays', text);
    if (days !== undefined) answers.availableDays = days;
  }

  const timeMatch = text.match(/\b(?:early morning|morning|afternoon|evening|night|flexible|anytime)\b/i);
  if (timeMatch && /\b(?:study|prefer|available|time)\b/i.test(text)) {
    const time = interviewValue('preferredStudyTime', timeMatch[0]);
    if (time !== undefined) answers.preferredStudyTime = time;
  }

  const durationMatch = text.match(/\b(?:\d+\s*(?:days?|weeks?|months?|years?)|recommend(?:ed)? duration|let pathly recommend)\b/i);
  if (durationMatch) {
    const duration = interviewValue('targetWeeks', durationMatch[0]);
    if (duration !== undefined) answers.targetWeeks = duration;
  }

  if (/\bno (?:previous )?experience|starting from scratch\b/i.test(text)) answers.experience = 'No previous experience';
  else if (/\bprofessional experience\b/i.test(text)) answers.experience = 'Professional experience';
  else if (/\bcompleted (?:a |an |any )?(?:related )?courses?\b/i.test(text)) answers.experience = 'Completed related courses';
  else if (/\b(?:built|created) (?:a |any )?(?:small )?projects?\b/i.test(text)) answers.experience = 'Built projects';
  else if (/\bknow some basics|some basics\b/i.test(text)) answers.experience = 'I know some basics';

  const skills = ['Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'SQL', 'HTML', 'CSS', 'Java', 'C++', 'Linux', 'statistics', 'mathematics', 'AWS', 'Azure', 'Docker', 'Git'];
  const foundSkills = skills.filter((skill) => new RegExp(`\\b${skill.replace(/[.+]/g, '\\$&')}\\b`, 'i').test(text));
  if (foundSkills.length && /\b(?:know|skills?|familiar|experience|python|javascript|typescript|react|node\.?js|sql|html|css|java|linux|aws|azure|docker|git)\b/i.test(text)) {
    answers.existingSkills = foundSkills;
  }

  if (/\bvideo tutorials?|videos?\b/i.test(text) && /\b(?:prefer|learn|learning|like)\b/i.test(text)) answers.learningStyle = 'Video tutorials';
  else if (/\bdocumentation\b/i.test(text) && /\b(?:prefer|learn|learning|like)\b/i.test(text)) answers.learningStyle = 'Documentation';
  else if (/\bcoding exercises?\b/i.test(text)) answers.learningStyle = 'Coding exercises';
  else if (/\bpractical projects?\b/i.test(text)) answers.learningStyle = 'Practical projects';
  else if (/\bmixed learning|a mix|mix of\b/i.test(text)) answers.learningStyle = 'Mixed learning';

  const requirements = ['interview preparation', 'portfolio projects', 'certifications', 'real-world projects', 'placement preparation'];
  const included = requirements.filter((item) => text.toLowerCase().includes(item));
  if (included.length) answers.additionalRequirements = included.join(', ');
  return answers;
}

export function interviewClarificationText(key: string) {
  const explanations: Record<string, string> = {
    goal: 'Iâ€™m asking what job, role, or career you want this roadmap to help you work toward.',
    level: 'Iâ€™m asking how much you already know about this subject. Choose beginner if you are just starting, intermediate if you know the basics, or advanced if you have strong experience.',
    experience: 'Iâ€™m asking what relevant skills, projects, work, or courses you have already done, so I can build on them instead of starting from scratch.',
    existingSkills: 'Iâ€™m asking which tools, technologies, or related skills you already know. Say â€œnone yetâ€ if you are starting fresh.',
    dailyHours: 'Iâ€™m asking how many hours you can study on each day you choose to study. A realistic estimate is better than an ambitious one.',
    availableDays: 'Iâ€™m asking which days of the week you can usually make time to study.',
    preferredStudyTime: 'Iâ€™m asking what time of day usually works best for studying.',
    targetWeeks: 'Iâ€™m asking roughly how many weeks you want to spend reaching your goal. It can be an estimate.',
    learningStyle: 'Iâ€™m asking what helps you learn best, such as videos, reading, hands-on projects, or a mix.',
    additionalRequirements: 'Iâ€™m asking whether you want anything specific included, such as portfolio projects, interview practice, or certifications. You can also say â€œnoneâ€.'
  };
  const examples: Record<string, string> = {
    goal: 'Example: â€œI want to become a data analyst.â€',
    level: 'Example: â€œBeginner â€” I have not studied this before.â€',
    experience: 'Example: â€œI completed an introductory course and made one small project,â€ or â€œNone yet.â€',
    existingSkills: 'Example: â€œPython and basic algebra,â€ or â€œNone yet.â€',
    dailyHours: 'Example: â€œAbout 1 hour.â€',
    availableDays: 'Example: â€œWeekdaysâ€ or â€œMonday, Wednesday, and Friday.â€',
    preferredStudyTime: 'Example: â€œEveningâ€ or â€œFlexible.â€',
    targetWeeks: 'Example: â€œ12 weeksâ€ or â€œabout 6 months.â€',
    learningStyle: 'Example: â€œA mix of short videos and hands-on practice.â€',
    additionalRequirements: 'Example: â€œPortfolio projects and interview preparation,â€ or â€œNone.â€'
  };
  return `${explanations[key] ?? 'Iâ€™m asking for a little more information so I can personalize your roadmap.'} ${examples[key] ?? ''}`.trim();
}

function isValidInterviewAnswer(key: string, value: unknown) {
  if (key === 'goal') return typeof value === 'string' && value.trim().length >= 2 && interviewValue('goal', value) !== undefined;
  if (key === 'level') return typeof value === 'string' && ['beginner', 'intermediate', 'advanced'].includes(value);
  if (key === 'experience') return typeof value === 'string' && value.trim().length > 0 && !isInterviewClarification(value);
  if (key === 'existingSkills') return Array.isArray(value) && value.every((skill) => typeof skill === 'string');
  if (key === 'dailyHours') return typeof value === 'number' && Number.isFinite(value) && value >= 0.5 && value <= 12;
  if (key === 'availableDays') return Array.isArray(value) && value.length > 0 &&
    value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  if (key === 'preferredStudyTime') return typeof value === 'string' && ['Early morning', 'Morning', 'Afternoon', 'Evening', 'Night', 'Flexible'].includes(value);
  if (key === 'targetWeeks') return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 520;
  if (key === 'learningStyle') return typeof value === 'string' && value.trim().length >= 2 && !isInterviewClarification(value);
  if (key === 'additionalRequirements') return typeof value === 'string';
  return false;
}

export function nextInterviewField(answers: Record<string, unknown>) {
  const fields: Array<{ key: string; question: string }> = [
    { key: 'goal', question: 'What career or skill do you want to learn? For example, â€œMachine Learning Engineerâ€ or â€œFull Stack Developerâ€.' },
    { key: 'level', question: 'How would you describe your current level: beginner, intermediate, or advanced?' },
    { key: 'experience', question: 'Have you studied or worked with anything related to this field before?' },
    { key: 'existingSkills', question: 'Which technologies or related skills do you already know?' },
    { key: 'dailyHours', question: 'How many hours can you dedicate to learning on a study day?' },
    { key: 'availableDays', question: 'Which days of the week work best for studying?' },
    { key: 'preferredStudyTime', question: 'When do you prefer studying: early morning, morning, afternoon, evening, night, or flexible?' },
    { key: 'targetWeeks', question: 'How much time would you like to spend completing this roadmap? You can answer in days, weeks, months, or years, or say â€œrecommend a durationâ€.' },
    { key: 'learningStyle', question: 'How do you prefer learning: videos, documentation, practical projects, coding exercises, or a mix?' },
    { key: 'additionalRequirements', question: 'Anything else you want included, such as portfolio projects, certifications, or interview preparation? Say â€œnoneâ€ to skip.' }
  ];
  return fields.find((field) => !isValidInterviewAnswer(field.key, answers[field.key]));
}

export function interviewValue(field: string, message: string): unknown {
  if (field === 'goal') {
    const goal = message.trim();
    if (goal.length < 2 || /^(?:make|create|build|generate)\s+(?:a\s+)?(?:road\s?map|plan)|^(?:i\s+)?(?:want|need)\s+(?:a\s+)?road\s?map|^(?:starting|beginning)\s+now$/i.test(goal)) return undefined;
    return goal.slice(0, 500);
  }
  if (field === 'experience' || field === 'learningStyle' || field === 'additionalRequirements') {
    const answer = message.trim();
    if (/^(?:none|nothing|no|nope|skip|not applicable|n\/a|no previous experience|no experience)$/i.test(answer)) return field === 'additionalRequirements' ? 'None' : 'No previous experience';
    if (isGreeting(answer) || isInterviewClarification(answer)) return undefined;
    return answer.slice(0, field === 'experience' ? 1200 : 500);
  }
  if (field === 'existingSkills') {
    const answer = message.trim();
    if (/^(?:none(?: yet)?|nothing|no|nope|skip|not applicable|n\/a|no skills yet|starting from scratch)$/i.test(answer)) return [];
    if (isGreeting(answer) || isInterviewClarification(answer)) return undefined;
    return answer.split(/[,;\n]|\s+and\s+/i).map((skill) => skill.trim()).filter(Boolean).slice(0, 20);
  }
  if (field === 'preferredStudyTime') {
    const value = message.trim().toLowerCase();
    if (/\bflexible|anytime|any time\b/.test(value)) return 'Flexible';
    if (/\bearly morning|dawn\b/.test(value)) return 'Early morning';
    if (/\bmorning\b/.test(value)) return 'Morning';
    if (/\bafternoon\b/.test(value)) return 'Afternoon';
    if (/\bevening\b/.test(value)) return 'Evening';
    if (/\bnight|late\b/.test(value)) return 'Night';
    return undefined;
  }
  if (field === 'dailyHours') {
    if (/\b5\s*(?:\+|plus)\b/i.test(message)) return 5;
    if (/\bhalf(?:\s+an?)?\s+hour\b/i.test(message)) return 0.5;
    const minutes = message.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?)\b/i);
    if (minutes) {
      const hours = Number(minutes[1]) / 60;
      return hours >= 0.5 && hours <= 12 ? Math.round(hours * 100) / 100 : undefined;
    }
    const match = message.match(/\d+(?:\.\d+)?/);
    if (!match) return undefined;
    const value = Number(match[0]);
    return Number.isFinite(value) && value >= 0.5 && value <= 12 ? value : undefined;
  }
  if (field === 'targetWeeks') {
    if (/\b(?:recommend|recommended|you decide|not sure|let pathly)\b/i.test(message)) return 24;
    const match = message.match(/(\d+)\s*(days?|weeks?|months?|years?)\b/i) ?? message.match(/(\d+)\s*$/);
    if (!match) return undefined;
    const amount = Number(match[1]);
    const unit = match[2]?.toLowerCase();
    const weeks = unit?.startsWith('day') ? Math.ceil(amount / 7) : unit?.startsWith('month') ? amount * 4 : unit?.startsWith('year') ? amount * 52 : amount;
    return Number.isInteger(weeks) && weeks >= 1 && weeks <= 520 ? weeks : undefined;
  }
  if (field === 'level') {
    const answer = message.trim().toLowerCase();
    if (/\b(beginner|begineer|beginer|begginer|new to this|no experience|starting out)\b/.test(answer)) return 'beginner';
    if (/\b(intermediate|some experience|some knowledge)\b/.test(answer)) return 'intermediate';
    if (/\b(advanced|experienced|expert)\b/.test(answer)) return 'advanced';
    return undefined;
  }
  if (field === 'availableDays') {
    const days: Record<string, number> = {
      sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6
    };
    const answer = message.toLowerCase();
    if (/\b(?:every day|everyday|all week)\b/.test(answer)) return [0, 1, 2, 3, 4, 5, 6];
    if (/\bmonday\b.*\b(?:through|to|until)\b.*\bfriday\b/.test(answer)) return [1, 2, 3, 4, 5];
    if (/\bsaturday\b.*\b(?:through|to|until)\b.*\bsunday\b/.test(answer)) return [0, 6];
    if (/\bweekdays?\b/.test(answer)) return [1, 2, 3, 4, 5];
    if (/\bweekends?\b/.test(answer)) return [0, 6];
    const picked = Object.entries(days).filter(([day]) => answer.includes(day)).map(([, value]) => value);
    return picked.length ? picked : undefined;
  }
  return undefined;
}

export function interviewRevision(message: string) {
  const levelCorrection = message.match(/^\s*(?:actually[,\s]+)?(?:i(?:'m| am)\s+)?(beginner|intermediate|advanced)\s*[.!]?\s*$/i);
  if (levelCorrection && /\b(?:actually|i(?:'m| am))\b/i.test(message)) {
    return { key: 'level', value: interviewValue('level', levelCorrection[1]!) };
  }
  const hoursCorrection = message.match(/^\s*(?:actually[,\s]+)?(?:i can study|i have|make it)\s+(.+?)\s*(?:daily|per day)?[.!]?\s*$/i);
  if (hoursCorrection && /\d/.test(hoursCorrection[1]!)) {
    return { key: 'dailyHours', value: interviewValue('dailyHours', hoursCorrection[1]!) };
  }
  const fieldNames: Array<{ name: string; key: string }> = [
    { name: 'career goal|target role|goal', key: 'goal' },
    { name: 'current level|skill level|level', key: 'level' },
    { name: 'experience|background', key: 'experience' },
    { name: 'study hours|hours per day|daily hours', key: 'dailyHours' },
    { name: 'available days|study days', key: 'availableDays' },
    { name: 'target timeline|timeline|target weeks', key: 'targetWeeks' },
    { name: 'learning style', key: 'learningStyle' }
  ];
  const names = fieldNames.map(({ name }) => name).join('|');
  const match = message.match(new RegExp(
    `^\\s*(?:i(?:'d like to| want to)\\s+)?(?:please\\s+)?(?:change|update|set|revise)\\s+(?:my\\s+)?(${names})\\s+(?:to|as|into)\\s+(.+?)\\s*[.!]?\\s*$`,
    'i'
  ));
  if (!match) return undefined;
  const field = fieldNames.find(({ name }) => new RegExp(`^(?:${name})$`, 'i').test(match[1]));
  if (!field) return undefined;
  return { key: field.key, value: interviewValue(field.key, match[2]) };
}

export const assessmentSchema = z.object({
  title: z.string().min(3).max(160),
  questions: z.array(z.object({
    type: z.enum(['mcq', 'true_false', 'short_answer', 'programming', 'math']).default('mcq'),
    question: z.string().min(8).max(800),
    choices: z.array(z.string().min(1).max(300)).min(2).max(4).optional(),
    answerIndex: z.number().int().min(0).max(3).optional(),
    expectedAnswer: z.string().min(1).max(4000).optional(),
    gradingRubric: z.string().min(8).max(1200).optional(),
    explanation: z.string().min(8).max(1000)
  }).superRefine((question, context) => {
    if (question.type === 'mcq' &&
      (question.choices?.length !== 4 || question.answerIndex === undefined || question.answerIndex > 3)) {
      context.addIssue({ code: 'custom', message: 'Multiple-choice questions require choices and a correct answer.' });
    }
    if (question.type === 'true_false' &&
      (question.choices?.length !== 2 || question.answerIndex === undefined || question.answerIndex > 1)) {
      context.addIssue({ code: 'custom', message: 'True/false questions require choices and a correct answer.' });
    }
    if (question.type !== 'mcq' && question.type !== 'true_false' &&
      (!question.expectedAnswer || !question.gradingRubric)) {
      context.addIssue({ code: 'custom', message: 'Written-response questions require an answer and grading rubric.' });
    }
  })).min(3).max(12)
});

export const assessmentGradeSchema = z.preprocess(
  (value) => Array.isArray(value) ? { results: value } : value,
  z.object({
    results: z.array(z.object({
      questionIndex: z.number().int().min(0).max(11),
      score: z.number().min(0).max(1),
      feedback: z.string().min(1).max(1000)
    })).min(1).max(12)
  })
);

export const TOPIC_TEST_PASSING_SCORE = 90;

export function meetsTopicTestRequirement(score: number) {
  return Number.isFinite(score) && score >= TOPIC_TEST_PASSING_SCORE;
}

export const topicLessonContentSchema = z.object({
  concepts: z.array(z.string().min(3).max(400)).min(1).max(12),
  steps: z.array(z.string().min(3).max(1200)).min(1).max(12),
  examples: z.array(z.string().min(5).max(1400)).min(1).max(8),
  mathExamples: z.array(z.string().min(5).max(1400)).max(8),
  codeExamples: z.array(z.object({
    language: z.string().min(1).max(40),
    code: z.string().min(1).max(6000),
    explanation: z.string().min(5).max(1200)
  })).max(8),
  keyTakeaways: z.array(z.string().min(3).max(400)).min(2).max(12)
});
