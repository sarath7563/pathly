import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { assessmentGradeSchema, assessmentSchema, calculateLearningProgress, calculatePercent, collectTopics, extractExplicitInterviewAnswers, focusDurationSeconds, interviewClarificationText, interviewRevision, interviewState, interviewValue, isGreeting, isInterviewClarification, mayContainMultipleAnswers, meetsTopicTestRequirement, nextInterviewField, planStudySessions, roadmapContentSchema, roadmapQualityIssues, scheduleOccurrenceKey, TOPIC_TEST_PASSING_SCORE } from './domain.js';

describe('roadmap and progress domain', () => {
  it('flags duplicate curriculum items and accepts a distinct, complete outline', () => {
    const makeTopic = (title: string) => ({
      title, introduction: `Learn ${title} through a focused practical introduction.`,
      explanation: `This topic explains ${title} and how it is applied in a realistic learning workflow.`,
      concepts: ['Core concept'], steps: ['Follow the practical steps'], objectives: ['Apply the concept'],
      subtopics: [{ title: 'Core idea', explanation: 'Understand the central idea clearly.' }],
      examples: ['A realistic example for practice.'], mathExamples: [], codeExamples: [],
      keyTakeaways: ['Explain the core concept'], applications: [], resources: [],
      exercises: ['Complete a small practical exercise.'], completionCriteria: ['Demonstrate the skill'],
      estimatedMinutes: 45
    });
    const makeModule = (name: string, topicNames: string[]) => ({
      name, description: `Learn and apply the important skills in ${name}.`,
      objectives: ['Apply the module skills'], prerequisites: [], estimatedHours: 3,
      topics: topicNames.map(makeTopic)
    });
    const valid = roadmapContentSchema.parse({
      title: 'Career learning roadmap', targetOutcome: 'Build the practical skills required for this career goal.',
      assumptions: [], learningStrategy: 'Learn concepts, practice them, and complete applied projects.',
      phases: [{ name: 'Foundations', purpose: 'Build the required foundations before advanced practice.',
        estimatedHours: 12, milestone: 'Complete the foundation work', completionCriteria: ['Complete practice'],
        modules: [makeModule('Module A', ['Topic A', 'Topic B', 'Topic C']), makeModule('Module B', ['Topic D', 'Topic E', 'Topic F']),
          makeModule('Module C', ['Topic G', 'Topic H', 'Topic I']), makeModule('Module D', ['Topic J', 'Topic K', 'Topic L'])]
      }]
    });
    assert.deepEqual(roadmapQualityIssues(valid), []);
    const duplicate = structuredClone(valid);
    duplicate.phases[0]!.modules[1]!.topics[0]!.title = duplicate.phases[0]!.modules[1]!.topics[1]!.title;
    assert.ok(roadmapQualityIssues(duplicate).some((issue) => issue.includes('duplicate topic titles')));
  });

  it('accepts valid mixed assessment questions and rejects incomplete generated answers', () => {
    const valid = {
      title: 'Topic check',
      questions: [
        { type: 'mcq', question: 'Which value is the answer?', choices: ['One', 'Two', 'Three', 'Four'], answerIndex: 1, explanation: 'Two is correct.' },
        { type: 'short_answer', question: 'Explain the main idea.', expectedAnswer: 'A complete expected answer.', gradingRubric: 'Award credit for the key idea.', explanation: 'This checks understanding.' },
        { type: 'true_false', question: 'This statement is correct.', choices: ['True', 'False'], answerIndex: 0, explanation: 'The statement is true.' }
      ]
    };
    assert.equal(assessmentSchema.safeParse(valid).success, true);
    const invalid = structuredClone(valid);
    invalid.questions[1].expectedAnswer = '';
    assert.equal(assessmentSchema.safeParse(invalid).success, false);
  });

  it('validates grader results whether returned as an array or wrapped object', () => {
    const grade = { questionIndex: 2, score: 0.75, feedback: 'Mostly correct.' };
    assert.deepEqual(assessmentGradeSchema.parse([grade]), { results: [grade] });
    assert.deepEqual(assessmentGradeSchema.parse({ results: [grade] }), { results: [grade] });
    assert.equal(assessmentGradeSchema.safeParse([{ ...grade, score: 1.5 }]).success, false);
    assert.equal(assessmentGradeSchema.safeParse([{ ...grade, questionIndex: -1 }]).success, false);
  });

  it('requires a topic test score of at least 90 percent to pass', () => {
    assert.equal(TOPIC_TEST_PASSING_SCORE, 90);
    assert.equal(meetsTopicTestRequirement(89), false);
    assert.equal(meetsTopicTestRequirement(90), true);
    assert.equal(meetsTopicTestRequirement(100), true);
    assert.equal(meetsTopicTestRequirement(Number.NaN), false);
  });

  it('uses the interview answers to ask exactly one next question', () => {
    assert.equal(nextInterviewField({})?.key, 'goal');
    assert.equal(nextInterviewField({ goal: 'Data analyst', level: 'beginner' })?.key, 'experience');
    assert.equal(nextInterviewField({
      goal: 'Data analyst', level: 'beginner', experience: 'None', existingSkills: [],
      dailyHours: 2, availableDays: [1, 3, 5], preferredStudyTime: 'Evening',
      targetWeeks: 20, learningStyle: 'mixed', additionalRequirements: 'None'
    }), undefined);
  });

  it('derives conversation state from saved answers, not chat-message text', () => {
    assert.equal(interviewState({}), 'COLLECTING_GOAL');
    assert.equal(interviewState({ goal: 'ML Engineer' }), 'COLLECTING_LEVEL');
    assert.equal(interviewState({
      goal: 'ML Engineer', level: 'beginner', experience: 'None', existingSkills: [],
      dailyHours: 2, availableDays: [1, 2], preferredStudyTime: 'Evening', targetWeeks: 24,
      learningStyle: 'Mixed', additionalRequirements: 'None'
    }), 'REVIEWING_ANSWERS');
    assert.equal(interviewState({
      goal: 'ML Engineer', level: 'beginner', experience: 'None', existingSkills: [],
      dailyHours: 2, availableDays: [1], preferredStudyTime: 'Evening', targetWeeks: 24,
      learningStyle: 'Mixed', additionalRequirements: 'None'
    }, true), 'ROADMAP_GENERATED');
  });

  it('recognizes greetings and messages that may contain multiple interview answers', () => {
    assert.equal(isGreeting('Hi!'), true);
    assert.equal(isGreeting('Hello, I want to become a nurse'), false);
    assert.equal(mayContainMultipleAnswers('I am a beginner and can study 2 hours daily'), true);
    assert.equal(mayContainMultipleAnswers('beginner'), false);
  });

  it('extracts multiple explicitly stated answers from one message', () => {
    assert.deepEqual(extractExplicitInterviewAnswers('I want to become a Full Stack Developer. I am a beginner and can study 3 hours daily.'), {
      goal: 'Full Stack Developer',
      level: 'beginner',
      dailyHours: 3
    });
    assert.deepEqual(extractExplicitInterviewAnswers('Hi!'), {});
  });

  it('advances exactly once through the complete personalized interview', () => {
    const answers: Record<string, unknown> = {};
    const sequence: Array<[string, string]> = [
      ['goal', 'Machine Learning Engineer'],
      ['level', 'Beginner'],
      ['experience', 'No previous experience'],
      ['existingSkills', 'Python, mathematics'],
      ['dailyHours', '2 hours'],
      ['availableDays', 'Monday through Friday'],
      ['preferredStudyTime', 'Evening'],
      ['targetWeeks', '90 days'],
      ['learningStyle', 'Mixed learning'],
      ['additionalRequirements', 'Portfolio projects and interview preparation']
    ];
    for (const [field, answer] of sequence) {
      assert.equal(nextInterviewField(answers)?.key, field);
      answers[field] = interviewValue(field, answer);
      assert.notEqual(answers[field], undefined);
    }
    assert.deepEqual(answers.availableDays, [1, 2, 3, 4, 5]);
    assert.equal(answers.targetWeeks, 13);
    assert.equal(nextInterviewField(answers), undefined);
    assert.equal(interviewState(answers), 'REVIEWING_ANSWERS');
  });

  it('parses time availability without accepting impossible study hours', () => {
    assert.equal(interviewValue('dailyHours', 'about 3 hours'), 3);
    assert.equal(interviewValue('targetWeeks', 'in 12 weeks'), 12);
    assert.deepEqual(interviewValue('availableDays', 'Monday, Wednesday and Friday'), [1, 3, 5]);
    assert.deepEqual(interviewValue('availableDays', 'weekdays'), [1, 2, 3, 4, 5]);
    assert.equal(interviewValue('dailyHours', 'I do not know'), undefined);
    assert.equal(interviewValue('dailyHours', 'half an hour'), 0.5);
    assert.equal(interviewValue('dailyHours', '90 minutes'), 1.5);
    assert.equal(interviewValue('targetWeeks', 'several years'), undefined);
    assert.equal(interviewValue('targetWeeks', '3 months'), 12);
    assert.equal(interviewValue('availableDays', 'whenever'), undefined);
  });

  it('normalizes levels and keeps an unanswered interview field active', () => {
    assert.equal(interviewValue('level', 'I am new to this'), 'beginner');
    assert.equal(interviewValue('level', 'I do not understand'), undefined);
    assert.equal(nextInterviewField({ goal: 'Designer', level: 'beginner', experience: 'I do not understand' })?.key, 'experience');
    assert.equal(nextInterviewField({
      goal: 'Designer', level: 'beginner', experience: 'None', existingSkills: [],
      dailyHours: 'I do not understand'
    })?.key, 'dailyHours');
  });

  it('accepts a plain lowercase beginner answer and advances to experience', () => {
    const answers: Record<string, unknown> = { goal: 'Data Science' };
    const currentField = nextInterviewField(answers);
    assert.equal(currentField?.key, 'level');
    const value = interviewValue(currentField!.key, 'beginner');
    assert.equal(value, 'beginner');
    answers[currentField!.key] = value;
    assert.equal(nextInterviewField(answers)?.key, 'experience');
  });

  it('recognizes common beginner typos and advances instead of repeating the level question', () => {
    for (const answer of ['begineer', 'beginer', 'begginer']) {
      const answers: Record<string, unknown> = { goal: 'Data Science' };
      const currentField = nextInterviewField(answers);
      assert.equal(currentField?.key, 'level');
      answers.level = interviewValue(currentField!.key, answer);
      assert.equal(answers.level, 'beginner');
      assert.equal(nextInterviewField(answers)?.key, 'experience');
    }
    assert.deepEqual(extractExplicitInterviewAnswers('I am a begineer and can study 2 hours daily.'), {
      level: 'beginner',
      dailyHours: 2
    });
  });

  it('recognizes interview clarification requests', () => {
    assert.equal(isInterviewClarification("I didn't understand what you are asking"), true);
    assert.equal(isInterviewClarification('Can you explain this question?'), true);
    assert.equal(isInterviewClarification('What experience or completed courses should I build on?'), true);
    assert.equal(isInterviewClarification('completed courses should I build on?'), true);
    assert.equal(isInterviewClarification('I completed a beginner course'), false);
    assert.match(interviewClarificationText('experience'), /skills, projects, work, or courses/);
    assert.match(interviewClarificationText('experience'), /None yet/);
  });

  it('does not accept generic roadmap requests as a career goal', () => {
    assert.equal(interviewValue('goal', 'make a road map'), undefined);
    assert.equal(interviewValue('goal', 'I want a roadmap'), undefined);
    assert.equal(interviewValue('goal', 'I want to become a nurse'), 'I want to become a nurse');
  });

  it('distinguishes answers from clarification questions', () => {
    assert.equal(interviewValue('level', 'beginner'), 'beginner');
    assert.equal(interviewValue('experience', 'I completed an introductory course'), 'I completed an introductory course');
    assert.equal(interviewValue('experience', 'What courses should I take?'), undefined);
    assert.equal(interviewValue('learningStyle', 'I like videos and hands-on practice'), 'I like videos and hands-on practice');
    assert.equal(interviewValue('learningStyle', 'What learning style is best?'), undefined);
  });

  it('parses explicit roadmap-answer revisions without changing unrelated fields', () => {
    assert.deepEqual(interviewRevision('Change my career goal to data analyst'), { key: 'goal', value: 'data analyst' });
    assert.deepEqual(interviewRevision("I'd like to update my target timeline to 3 months"), { key: 'targetWeeks', value: 12 });
    assert.deepEqual(interviewRevision('Actually, I am Intermediate.'), { key: 'level', value: 'intermediate' });
    assert.deepEqual(interviewRevision('Actually, I can study 3 hours daily.'), { key: 'dailyHours', value: 3 });
    assert.deepEqual(interviewRevision('Set my study hours to whenever'), { key: 'dailyHours', value: undefined });
    assert.equal(interviewRevision('Can you explain my timeline?'), undefined);
  });

  it('calculates empty and non-empty progress safely', () => {
    assert.equal(calculatePercent(0, 0), 0);
    assert.equal(calculatePercent(7, 3), 43);
  });

  it('calculates module and course progress from actual topic IDs only', () => {
    const phases = [{
      modules: [
        { topics: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] },
        { topics: [{ id: 'c', title: 'C' }] }
      ]
    }];
    const progress = calculateLearningProgress(phases, ['a', 'unknown'], ['b']);
    assert.deepEqual(progress, {
      totalTopics: 3,
      completedTopics: 1,
      inProgressTopics: 1,
      totalModules: 2,
      completedModules: 0,
      inProgressModules: 1,
      percent: 33
    });
    assert.equal(calculateLearningProgress(phases, ['a', 'b', 'c']).completedModules, 2);
  });

  it('creates stable occurrence keys per course, topic, and UTC date', () => {
    assert.equal(
      scheduleOccurrenceKey('course-1', 'topic-1', new Date('2026-11-03T08:30:00Z')),
      'course-1:topic-1:2026-11-03'
    );
    assert.notEqual(
      scheduleOccurrenceKey('course-1', 'topic-1', new Date('2026-11-04T08:30:00Z')),
      scheduleOccurrenceKey('course-1', 'topic-1', new Date('2026-11-03T08:30:00Z'))
    );
  });

  it('plans future sessions without overlapping existing sessions', () => {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 2);
    startDate.setHours(0, 0, 0, 0);
    const firstSlot = new Date(startDate);
    firstSlot.setHours(18, 0, 0, 0);
    const result = planStudySessions({
      topics: [
        { id: 'a', title: 'A', estimatedMinutes: 45 },
        { id: 'b', title: 'B', estimatedMinutes: 45 }
      ],
      existing: [{ startsAt: firstSlot, endsAt: new Date(firstSlot.getTime() + 60 * 60_000) }],
      startDate,
      days: [0, 1, 2, 3, 4, 5, 6],
      hour: 18,
      minute: 0,
      dailyMinutes: 60,
      maxDays: 10
    });
    assert.equal(result.proposed.length, 2);
    assert.equal(result.unscheduled.length, 0);
    assert.ok(result.proposed.every((item) => item.startsAt >= new Date()));
    assert.equal(result.proposed.some((item) => firstSlot < item.endsAt && new Date(firstSlot.getTime() + 60 * 60_000) > item.startsAt), false);
    assert.equal(result.proposed.some((item, index) => result.proposed.slice(index + 1).some((other) =>
      item.startsAt < other.endsAt && item.endsAt > other.startsAt
    )), false);
    assert.notEqual(result.proposed[0]!.startsAt.getDate(), result.proposed[1]!.startsAt.getDate());
  });

  it('packs several topics into one day at different times and stops at the end date', () => {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 1);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1);
    const topics = Array.from({ length: 12 }, (_, index) => ({ id: `t${index}`, title: `T${index}`, estimatedMinutes: 30 }));
    const result = planStudySessions({
      topics, existing: [], startDate, days: [0, 1, 2, 3, 4, 5, 6], hour: 9, minute: 0, dailyMinutes: 120, endDate
    });
    assert.equal(result.proposed.length, 8);
    assert.equal(result.unscheduled.length, 4);
    assert.equal(result.proposed[0]!.startsAt.getDate(), startDate.getDate());
    assert.equal(result.proposed[1]!.startsAt.getTime(), result.proposed[0]!.endsAt.getTime());
    assert.ok(result.proposed.every((item) => item.startsAt <= new Date(endDate.getTime() + 86_400_000)));
  });

  it('uses server elapsed time for focus sessions and applies a bounded duration', () => {
    const start = new Date('2026-01-01T10:00:00Z');
    assert.equal(focusDurationSeconds(start, new Date('2026-01-01T10:03:18Z')), 198);
    assert.equal(focusDurationSeconds(start, new Date('2026-01-01T09:00:00Z')), 0);
    assert.equal(focusDurationSeconds(start, new Date('2026-01-02T10:00:00Z')), 14400);
  });

  it('collects goal-specific topics from nested phases', () => {
    assert.deepEqual(collectTopics([{ modules: [{ topics: [{ id: 'a', title: 'One' }] }] }]), [{ id: 'a', title: 'One' }]);
  });

  it('rejects roadmaps that do not include useful topic content', () => {
    const topic = {
      title: 'Topic', introduction: 'An introduction to a topic that is useful for study.',
      explanation: 'A detailed explanation of concepts, why they work and when a learner should apply them.',
      concepts: ['A key concept', 'A second key concept'],
      steps: ['Start by examining a small example.', 'Then apply the idea to a new case.'],
      keyTakeaways: ['Remember the main idea', 'Check your assumptions'],
      objectives: ['Explain the key idea'], subtopics: [{ title: 'Detail', explanation: 'A useful concept explained clearly.' }],
      examples: ['An example that demonstrates this concept in a practical situation.'],
      applications: [], resources: [], exercises: ['Practice applying the concept to a small project.'],
      completionCriteria: ['Explain the concept'], estimatedMinutes: 30
    };
    const phase = {
      name: 'Start', purpose: 'A clear purpose that helps the learner begin this career path.',
      estimatedHours: 2, milestone: 'Milestone', completionCriteria: ['Complete a project'],
      modules: [{
        name: 'Basics', description: 'Learn the essential concepts before building projects.',
        objectives: ['Understand core concepts'], prerequisites: [], estimatedHours: 2, topics: [topic]
      }]
    };
    const content = {
      title: 'Career path', targetOutcome: 'A practical job-ready outcome for this path.',
      assumptions: [], learningStrategy: 'A carefully paced strategy with regular practice and review.',
      phases: [phase]
    };
    const result = roadmapContentSchema.safeParse(content);
    assert.equal(result.success, true);
    const invalidRoadmap = roadmapContentSchema.safeParse({
      ...content,
      phases: [{ ...phase, modules: [{ ...phase.modules[0], topics: [{ ...topic, estimatedMinutes: 10 }] }] }]
    });
    assert.equal(invalidRoadmap.success, false);
  });
});
