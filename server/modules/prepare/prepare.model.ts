import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const QuizTopicSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    titleTe: { type: String },
    tags: { type: [String], default: [] },
    startedCount: { type: String, default: '1.2k' },
    durationMin: { type: Number, default: 10 },
    category: { type: String, default: 'General' },
    durationMinutes: { type: Number, default: 10 },
    questions: { type: [Schema.Types.Mixed], default: [] },
    active: { type: Boolean, default: true },
  },
  baseSchemaOptions
);

export const QuizTopicModel =
  mongoose.models.QuizTopic || mongoose.model('QuizTopic', QuizTopicSchema);

const ContestSessionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    titleTe: { type: String },
    kind: { type: String, default: 'contest' },
    type: { type: String, enum: ['contest', 'expert_session', 'hackathon'], default: 'contest' },
    organizer: { type: String, default: '' },
    host: { type: String, default: '' },
    dateLabel: { type: String, default: '' },
    closesIn: { type: String, default: '' },
    tags: { type: [String], default: [] },
    speaker: { type: String },
    recordingAvailable: { type: Boolean, default: false },
    prizeOrBadge: { type: String },
    participantsCount: { type: Number, default: 0 },
    registeredUserIds: { type: [String], default: [] },
    registered: { type: Boolean, default: false },
    active: { type: Boolean, default: true, index: true },
  },
  baseSchemaOptions
);

export const ContestSessionModel =
  mongoose.models.ContestSession || mongoose.model('ContestSession', ContestSessionSchema);

