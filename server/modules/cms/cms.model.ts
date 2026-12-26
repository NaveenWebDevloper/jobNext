import mongoose, { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../core/schemaOptions';

const BlogPostSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    slug: { type: String, unique: true, sparse: true, index: true },
    title: { type: String, required: true },
    titleTe: { type: String },
    category: { type: String, default: 'Career Guide' },
    excerpt: { type: String, default: '' },
    content: { type: String, default: '' },
    readTime: { type: String, default: '4 min read' },
    publishedAt: { type: String, default: () => new Date().toISOString() },
    published: { type: Boolean, default: true },
  },
  baseSchemaOptions
);

export const BlogPostModel =
  mongoose.models.BlogPost || mongoose.model('BlogPost', BlogPostSchema);

const CmsSectionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    key: { type: String, default: '' },
    label: { type: String, default: '' },
    titleEn: { type: String, default: '' },
    titleTe: { type: String, default: '' },
    subtitleEn: { type: String },
    subtitleTe: { type: String },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  baseSchemaOptions
);

export const CmsSectionModel =
  mongoose.models.CmsSection || mongoose.model('CmsSection', CmsSectionSchema);

const PromoBannerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    titleEn: { type: String, required: true },
    titleTe: { type: String, default: '' },
    subtitleEn: { type: String, default: '' },
    subtitleTe: { type: String, default: '' },
    ctaLabel: { type: String, default: 'Explore' },
    ctaTextEn: { type: String, default: '' },
    ctaTextTe: { type: String, default: '' },
    ctaLink: { type: String, default: '/jobs' },
    deadlineText: { type: String, default: '' },
    placement: { type: String, default: 'home_top' },
    active: { type: Boolean, default: true },
    bgColor: { type: String, default: '#0052CC' },
    imageUrl: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    targetCompanyId: { type: String, default: '' },
    isAdvertisement: { type: Boolean, default: false },
    advertiserName: { type: String, default: '' },
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    startAt: { type: String },
    endAt: { type: String },
    startsAt: { type: String },
    endsAt: { type: String },
  },
  baseSchemaOptions
);

export const PromoBannerModel =
  mongoose.models.PromoBanner || mongoose.model('PromoBanner', PromoBannerSchema);

const CompanyReviewSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, required: true, index: true },
    authorName: { type: String, required: true },
    roleTitle: { type: String, default: '' },
    rating: { type: Number, required: true },
    pros: { type: String, default: '' },
    cons: { type: String, default: '' },
    moderationStatus: {
      type: String,
      enum: ['pending', 'approved', 'hidden'],
      default: 'approved',
      index: true,
    },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const CompanyReviewModel =
  mongoose.models.CompanyReview || mongoose.model('CompanyReview', CompanyReviewSchema);

const InterviewExperienceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    companyId: { type: String, default: '', index: true },
    companyName: { type: String, default: '' },
    roleTitle: { type: String, default: '' },
    role: { type: String, default: '' },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Moderate', 'Hard'], default: 'Medium' },
    outcome: { type: String, enum: ['Selected', 'Rejected', 'Awaiting', 'In Process', 'Not Selected'], default: 'Selected' },
    roundsSummary: { type: String, default: '' },
    tips: { type: String, default: '' },
    questions: { type: [String], default: [] },
    moderationStatus: {
      type: String,
      enum: ['pending', 'approved', 'hidden'],
      default: 'approved',
      index: true,
    },
    createdAt: { type: String, default: () => new Date().toISOString() },
  },
  baseSchemaOptions
);

export const InterviewExperienceModel =
  mongoose.models.InterviewExperience ||
  mongoose.model('InterviewExperience', InterviewExperienceSchema);

