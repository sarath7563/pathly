import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const preferencesSchema = new Schema({
  careerGoals: { type: [String], default: [] },
  level: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
  experience: { type: String, default: '' },
  dailyHours: { type: Number, min: 0.5, max: 12, default: 1 },
  availableDays: { type: [Number], default: [1, 2, 3, 4, 5] },
  preferredTime: { type: String, default: '18:00' },
  targetWeeks: { type: Number, min: 1, max: 520, default: 24 },
  learningStyle: { type: String, default: 'mixed' },
  language: { type: String, default: 'English' },
  notifications: {
    reminders: { type: Boolean, default: true },
    milestones: { type: Boolean, default: true },
    testResults: { type: Boolean, default: true }
  },
  theme: { type: String, enum: ['dark', 'light', 'system'], default: 'light' },
  onboardingComplete: { type: Boolean, default: false }
}, { _id: false });

const userSchema = new Schema({
  googleId: { type: String, required: true, unique: true, index: true },
  email: { type: String, required: true, lowercase: true, index: true },
  name: { type: String, required: true },
  picture: { type: String, default: '' },
  preferences: { type: preferencesSchema, default: () => ({}) },
  lastLoginAt: { type: Date, default: Date.now }
}, { timestamps: true });

const roadmapSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  goal: { type: String, required: true, maxlength: 500 },
  targetOutcome: { type: String, required: true, maxlength: 1200 },
  level: { type: String, required: true },
  targetWeeks: { type: Number, required: true },
  assumptions: { type: [String], default: [] },
  learningStrategy: { type: String, required: true },
  phases: { type: [Schema.Types.Mixed], required: true },
  archivedAt: { type: Date, default: null },
  version: { type: Number, default: 1 }
}, { timestamps: true });
roadmapSchema.index({ owner: 1, updatedAt: -1 });

const courseSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  archivedAt: { type: Date, default: null }
}, { timestamps: true });

const conversationRequestSchema = new Schema({
  requestId: { type: String, required: true },
  status: { type: String, enum: ['processing', 'completed'], required: true },
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const conversationSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  kind: { type: String, enum: ['roadmap', 'tutor', 'interview'], required: true },
  contextId: { type: Schema.Types.ObjectId, default: null },
  title: { type: String, default: 'New conversation', maxlength: 120 },
  answers: { type: Schema.Types.Mixed, default: {} },
  roadmapDraft: { type: Schema.Types.Mixed, default: null },
  interviewState: { type: String, default: 'INITIAL' },
  generationStartedAt: { type: Date, default: null },
  messageRequests: { type: [conversationRequestSchema], default: [] },
  messages: { type: [Schema.Types.Mixed], default: [] },
  deletedAt: { type: Date, default: null }
}, { timestamps: true });
conversationSchema.index({ owner: 1, kind: 1, updatedAt: -1 });

const completionSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  topicId: { type: String, required: true },
  criteriaCompleted: { type: [String], default: [] },
  completedAt: { type: Date, default: Date.now },
  minutesSpent: { type: Number, min: 0, default: 0 }
}, { timestamps: true });
completionSchema.index({ owner: 1, topicId: 1 }, { unique: true });
completionSchema.index({ owner: 1, completedAt: -1 });

const assessmentSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  scopeType: { type: String, enum: ['topic', 'module', 'subtopic'], default: 'topic' },
  scopeId: { type: String, default: '' },
  scopeTitle: { type: String, default: '' },
  topicId: { type: String, required: true },
  title: { type: String, required: true },
  questions: { type: [Schema.Types.Mixed], required: true },
  draftAnswers: { type: [Schema.Types.Mixed], default: [] },
  difficulty: { type: String, required: true }
}, { timestamps: true });

const attemptSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  topicId: { type: String, required: true },
  answers: { type: [Schema.Types.Mixed], required: true },
  review: { type: [Schema.Types.Mixed], default: [] },
  score: { type: Number, min: 0, max: 100, required: true },
  correctCount: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true });

const scheduleSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  topicId: { type: String, required: true },
  topicTitle: { type: String, required: true },
  courseTitle: { type: String, required: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  occurrenceKey: { type: String },
  duplicateOf: { type: Schema.Types.ObjectId, ref: 'ScheduleItem' },
  status: { type: String, enum: ['scheduled', 'completed', 'missed', 'skipped'], default: 'scheduled' }
}, { timestamps: true });
scheduleSchema.index({ owner: 1, startsAt: 1 });
scheduleSchema.index(
  { owner: 1, occurrenceKey: 1 },
  { unique: true, partialFilterExpression: { occurrenceKey: { $type: 'string' } } }
);

const lessonProgressSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  topicId: { type: String, required: true },
  completedCriteria: { type: [String], default: [] }
}, { timestamps: true });
lessonProgressSchema.index({ owner: 1, course: 1, topicId: 1 }, { unique: true });

const focusSessionSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  topicId: { type: String, required: true },
  topicTitle: { type: String, required: true },
  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date, default: null },
  durationSeconds: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['running', 'completed', 'cancelled'], default: 'running' }
}, { timestamps: true });
focusSessionSchema.index({ owner: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'running' } });
focusSessionSchema.index({ owner: 1, startedAt: -1 });

const achievementSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  eventKey: { type: String, required: true },
  type: { type: String, required: true },
  title: { type: String, required: true },
  sourceId: { type: Schema.Types.ObjectId, required: true }
}, { timestamps: true });
achievementSchema.index({ owner: 1, eventKey: 1 }, { unique: true });

const notificationSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  kind: { type: String, required: true },
  readAt: { type: Date, default: null },
  sourceId: { type: Schema.Types.ObjectId, default: null }
}, { timestamps: true });
notificationSchema.index({ owner: 1, readAt: 1, createdAt: -1 });

const versionSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true },
  version: { type: Number, required: true },
  snapshot: { type: Schema.Types.Mixed, required: true }
}, { timestamps: true });
versionSchema.index({ roadmap: 1, version: 1 }, { unique: true });

const bookmarkSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true },
  topicId: { type: String, required: true },
  topicTitle: { type: String, required: true }
}, { timestamps: true });
bookmarkSchema.index({ owner: 1, course: 1, topicId: 1 }, { unique: true });

const noteSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  course: { type: Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
  roadmap: { type: Schema.Types.ObjectId, ref: 'Roadmap', required: true, index: true },
  moduleId: { type: String, required: true },
  moduleTitle: { type: String, required: true },
  topicId: { type: String, required: true },
  topicTitle: { type: String, required: true },
  subtopicId: { type: String, default: '' },
  subtopicTitle: { type: String, default: '' },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  content: { type: String, required: true, trim: true, maxlength: 20000 }
}, { timestamps: true });
noteSchema.index({ owner: 1, course: 1, topicId: 1, subtopicId: 1 });

export const User = mongoose.model('User', userSchema);
export const Roadmap = mongoose.model('Roadmap', roadmapSchema);
export const Course = mongoose.model('Course', courseSchema);
export const Conversation = mongoose.model('Conversation', conversationSchema);
export const Completion = mongoose.model('Completion', completionSchema);
export const LessonProgress = mongoose.model('LessonProgress', lessonProgressSchema);
export const Assessment = mongoose.model('Assessment', assessmentSchema);
export const Attempt = mongoose.model('Attempt', attemptSchema);
export const ScheduleItem = mongoose.model('ScheduleItem', scheduleSchema);
export const FocusSession = mongoose.model('FocusSession', focusSessionSchema);
export const Achievement = mongoose.model('Achievement', achievementSchema);
export const Notification = mongoose.model('Notification', notificationSchema);
export const RoadmapVersion = mongoose.model('RoadmapVersion', versionSchema);
export const Bookmark = mongoose.model('Bookmark', bookmarkSchema);
export const Note = mongoose.model('Note', noteSchema);
export type UserDocument = InferSchemaType<typeof userSchema>;
export type ConversationDocument = InferSchemaType<typeof conversationSchema>;
