import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const MasterItemSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    type: {
      type: String,
      enum: ['district', 'sector', 'skill', 'qualification', 'plan'],
      required: true,
      index: true,
    },
    key: { type: String, required: true, index: true },
    nameEn: { type: String, required: true },
    nameTe: { type: String, default: '' },
    state: { type: String, enum: ['AP', 'TS'] },
    mandals: { type: [String], default: [] },
    iconName: { type: String },
    colorClass: { type: String },
    descriptionEn: { type: String },
    descriptionTe: { type: String },
    metadata: { type: Schema.Types.Mixed },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  baseSchemaOptions
);

MasterItemSchema.index({ type: 1, key: 1 }, { unique: true });

export const MasterItemModel =
  mongoose.models.MasterItem || mongoose.model('MasterItem', MasterItemSchema);

