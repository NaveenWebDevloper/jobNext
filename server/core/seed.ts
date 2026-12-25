import bcrypt from 'bcryptjs';
import { env } from './env';
import {
  ALL_DISTRICTS,
  POPULAR_SKILLS,
  SECTORS,
} from '../../src/data/masters';
import {
  DEFAULT_BANNERS,
  DEFAULT_CMS_SECTIONS,
  DEFAULT_FEATURE_FLAGS,
  SEED_ALERTS,
  SEED_AUDIT_LOGS,
  SEED_BLACKLIST,
  SEED_BLOGS,
  SEED_CONTESTS_SESSIONS,
  SEED_CRM_LEADS,
  SEED_INTERVIEW_EXPERIENCES,
  SEED_NOTIFICATIONS,
  SEED_QUIZZES,
  SEED_REVIEWS,
  SEED_THREADS,
  SEED_TICKETS,
  SEED_TRANSACTIONS,
  SEED_USERS,
  generateCompanies,
  generateGovtNotifications,
  generateJobs,
  generateSeedApplications,
  generateWalkIns,
} from '../../src/data/seedData';
import { ApplicationModel, JobAlertModel } from '../modules/applications/application.model';
import { AuditLogModel, PlatformSettingsModel } from '../modules/audit/audit.model';
import { CrmLeadModel, TransactionModel } from '../modules/billing/billing.model';
import {
  BlogPostModel,
  CmsSectionModel,
  CompanyReviewModel,
  InterviewExperienceModel,
  PromoBannerModel,
} from '../modules/cms/cms.model';
import { CompanyModel } from '../modules/companies/company.model';
import { GovtNotificationModel, JobModel, WalkInEventModel } from '../modules/jobs/job.model';
import { MasterItemModel } from '../modules/masters/master.model';
import { MessageThreadModel, NotificationModel } from '../modules/messaging/messaging.model';
import { ContestSessionModel, QuizTopicModel } from '../modules/prepare/prepare.model';
import { CandidateViewLogModel } from '../modules/recruiter/recruiter.model';
import { BlacklistModel, SupportTicketModel } from '../modules/support/support.model';
import { UserModel } from '../modules/users/user.model';

async function syncDefaultUserCredentials() {
  const [seekerHash, employerHash, agencyHash, adminHash, staffHash] = await Promise.all([
    bcrypt.hash(env.DEFAULT_USERS.SEEKER_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.EMPLOYER_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.AGENCY_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.ADMIN_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.STAFF_PASSWORD, 10),
  ]);

  await Promise.all([
    UserModel.updateOne(
      { id: 'user-seeker-1' },
      { $set: { email: env.DEFAULT_USERS.SEEKER_EMAIL.toLowerCase(), passwordHash: seekerHash } }
    ),
    UserModel.updateOne(
      { id: 'user-employer-1' },
      { $set: { email: env.DEFAULT_USERS.EMPLOYER_EMAIL.toLowerCase(), passwordHash: employerHash } }
    ),
    UserModel.updateOne(
      { id: 'user-agency-1' },
      { $set: { email: env.DEFAULT_USERS.AGENCY_EMAIL.toLowerCase(), passwordHash: agencyHash } }
    ),
    UserModel.updateOne(
      { role: 'admin', adminSubRole: 'super_admin' },
      { $set: { email: env.DEFAULT_USERS.ADMIN_EMAIL.toLowerCase(), passwordHash: adminHash } }
    ),
    UserModel.updateMany(
      { role: 'admin', adminSubRole: { $ne: 'super_admin' } },
      { $set: { passwordHash: staffHash } }
    ),
  ]);
}

export async function seedIfEmpty(syncCredentials = false) {
  const [userCount, jobCount, txnCount, ticketCount, cmsCount, blogCount, leadCount] =
    await Promise.all([
      UserModel.countDocuments(),
      JobModel.countDocuments(),
      TransactionModel.countDocuments(),
      SupportTicketModel.countDocuments(),
      CmsSectionModel.countDocuments(),
      BlogPostModel.countDocuments(),
      CrmLeadModel.countDocuments(),
    ]);

  if (
    userCount > 0 &&
    jobCount > 0 &&
    txnCount > 0 &&
    ticketCount > 0 &&
    cmsCount > 0 &&
    blogCount > 0 &&
    leadCount > 0
  ) {
    if (syncCredentials) {
      await syncDefaultUserCredentials();
    }
    return;
  }

  console.log('[Seed] Initializing MongoDB with JobzNext seed data...');
  const [seekerHash, employerHash, agencyHash, adminHash, staffHash] = await Promise.all([
    bcrypt.hash(env.DEFAULT_USERS.SEEKER_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.EMPLOYER_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.AGENCY_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.ADMIN_PASSWORD, 10),
    bcrypt.hash(env.DEFAULT_USERS.STAFF_PASSWORD, 10),
  ]);

  const usersToInsert = SEED_USERS.map((u) => {
    if (u.id === 'user-seeker-1') {
      return { ...u, email: env.DEFAULT_USERS.SEEKER_EMAIL.toLowerCase(), passwordHash: seekerHash };
    }
    if (u.id === 'user-employer-1') {
      return { ...u, email: env.DEFAULT_USERS.EMPLOYER_EMAIL.toLowerCase(), passwordHash: employerHash };
    }
    if (u.id === 'user-agency-1') {
      return { ...u, email: env.DEFAULT_USERS.AGENCY_EMAIL.toLowerCase(), passwordHash: agencyHash };
    }
    if (u.role === 'admin' && u.adminSubRole === 'super_admin') {
      return { ...u, email: env.DEFAULT_USERS.ADMIN_EMAIL.toLowerCase(), passwordHash: adminHash };
    }
    if (u.role === 'admin') {
      return { ...u, passwordHash: staffHash };
    }
    return { ...u, passwordHash: seekerHash };
  });

  const companies = generateCompanies().map((c) => ({
    ...c,
    onboardingSubmitted: true,
  }));
  const jobs = generateJobs(companies);
  const walkIns = generateWalkIns(companies);
  const govtNotifications = generateGovtNotifications();
  const applications = generateSeedApplications();

  const masterDocs = [
    ...ALL_DISTRICTS.map((d, idx) => ({
      id: `mst-dist-${d.id}`,
      type: 'district',
      key: d.id,
      nameEn: d.nameEn,
      nameTe: d.nameTe,
      state: d.state,
      mandals: d.mandals,
      order: idx,
      active: true,
    })),
    ...SECTORS.map((s, idx) => ({
      id: `mst-sec-${s.id}`,
      type: 'sector',
      key: s.id,
      nameEn: s.nameEn,
      nameTe: s.nameTe,
      iconName: s.iconName,
      colorClass: s.colorClass,
      descriptionEn: s.descriptionEn,
      descriptionTe: s.descriptionTe,
      order: idx,
      active: true,
    })),
    ...POPULAR_SKILLS.map((sk, idx) => ({
      id: `mst-skill-${idx + 1}`,
      type: 'skill',
      key: sk.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      nameEn: sk,
      nameTe: sk,
      order: idx,
      active: true,
    })),
    ...['10th', 'Intermediate', 'ITI', 'Diploma', 'Degree', 'PG'].map((q, idx) => ({
      id: `mst-qual-${idx + 1}`,
      type: 'qualification',
      key: q.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      nameEn: q,
      nameTe: q,
      order: idx,
      active: true,
    })),
    {
      id: 'mst-plan-starter',
      type: 'plan',
      key: 'starter',
      nameEn: 'Starter Hiring',
      nameTe: 'స్టార్టర్ ప్లాన్',
      order: 1,
      active: true,
      metadata: { priceInr: 1999, credits: 5, validityDays: 30 },
    },
    {
      id: 'mst-plan-growth',
      type: 'plan',
      key: 'growth',
      nameEn: 'Growth Hiring',
      nameTe: 'గ్రోత్ ప్లాన్',
      order: 2,
      active: true,
      metadata: { priceInr: 4999, credits: 20, validityDays: 60 },
    },
    {
      id: 'mst-plan-enterprise',
      type: 'plan',
      key: 'enterprise',
      nameEn: 'Enterprise Unlimited',
      nameTe: 'ఎంటర్‌ప్రైజ్ ప్లాన్',
      order: 3,
      active: true,
      metadata: { priceInr: 14999, credits: 100, validityDays: 90 },
    },
  ];

  const seedTasks: Promise<unknown>[] = [];
  const seedIf = async (
    model: { countDocuments: () => Promise<number>; insertMany: (docs: unknown[]) => Promise<unknown> },
    docs: unknown[]
  ) => {
    try {
      if ((await model.countDocuments()) === 0 && docs.length > 0) {
        await model.insertMany(docs);
      }
    } catch (err) {
      console.error('[Seed Warning]', err instanceof Error ? err.message : err);
    }
  };

  const now = Date.now();
  const seedViewLogs = [
    {
      id: 'seed-sa-1',
      companyId: 'comp-1',
      companyName: 'Deccan TechLabs Pvt Ltd',
      sector: 'it-software',
      recruiterUserId: 'user-employer-1',
      candidateId: 'user-seeker-1',
      action: 'search_appearance',
      keywords: 'React, TypeScript',
      dedupeKey: `sa_seed_1_${new Date(now - 1 * 86400000).toISOString().slice(0, 10)}`,
      viewedAt: new Date(now - 1 * 86400000).toISOString(),
    },
    {
      id: 'seed-sa-2',
      companyId: 'comp-2',
      companyName: 'Amaravati Infra & Tech',
      sector: 'engineering',
      recruiterUserId: 'user-employer-1',
      candidateId: 'user-seeker-1',
      action: 'search_appearance',
      keywords: 'JavaScript, Hyderabad',
      dedupeKey: `sa_seed_2_${new Date(now - 3 * 86400000).toISOString().slice(0, 10)}`,
      viewedAt: new Date(now - 3 * 86400000).toISOString(),
    },
    {
      id: 'seed-sa-3',
      companyId: 'comp-1',
      companyName: 'Deccan TechLabs Pvt Ltd',
      sector: 'it-software',
      recruiterUserId: 'user-employer-1',
      candidateId: 'user-seeker-1',
      action: 'search_appearance',
      keywords: 'Frontend Developer',
      dedupeKey: `sa_seed_3_${new Date(now - 12 * 86400000).toISOString().slice(0, 10)}`,
      viewedAt: new Date(now - 12 * 86400000).toISOString(),
    },
    {
      id: 'seed-pv-1',
      companyId: 'comp-1',
      companyName: 'Deccan TechLabs Pvt Ltd',
      sector: 'it-software',
      recruiterUserId: 'user-employer-1',
      candidateId: 'user-seeker-1',
      action: 'profile_view',
      viewedAt: new Date(now - 2 * 86400000).toISOString(),
    },
  ];

  seedTasks.push(
    seedIf(UserModel, usersToInsert),
    seedIf(CompanyModel, companies),
    seedIf(JobModel, jobs),
    seedIf(WalkInEventModel, walkIns),
    seedIf(GovtNotificationModel, govtNotifications),
    seedIf(ApplicationModel, applications),
    seedIf(JobAlertModel, SEED_ALERTS),
    seedIf(NotificationModel, SEED_NOTIFICATIONS),
    seedIf(MessageThreadModel, SEED_THREADS),
    seedIf(BlogPostModel, SEED_BLOGS.map((b) => ({ ...b, slug: b.id, published: true }))),
    seedIf(QuizTopicModel, SEED_QUIZZES),
    seedIf(ContestSessionModel, SEED_CONTESTS_SESSIONS),
    seedIf(CompanyReviewModel, SEED_REVIEWS.map((r) => ({ ...r, moderationStatus: 'approved' }))),
    seedIf(
      InterviewExperienceModel,
      SEED_INTERVIEW_EXPERIENCES.map((i) => ({ ...i, moderationStatus: 'approved' }))
    ),
    seedIf(CmsSectionModel, DEFAULT_CMS_SECTIONS.map((s) => ({ ...s, key: s.id, titleEn: s.label }))),
    seedIf(PromoBannerModel, DEFAULT_BANNERS),
    seedIf(SupportTicketModel, SEED_TICKETS),
    seedIf(TransactionModel, SEED_TRANSACTIONS),
    seedIf(CrmLeadModel, SEED_CRM_LEADS),
    seedIf(BlacklistModel, SEED_BLACKLIST),
    seedIf(AuditLogModel, SEED_AUDIT_LOGS),
    seedIf(MasterItemModel, masterDocs),
    seedIf(CandidateViewLogModel, seedViewLogs)
  );

  await Promise.all(seedTasks);
  if ((await PlatformSettingsModel.countDocuments()) === 0) {
    await PlatformSettingsModel.create({
      id: 'singleton',
      featureFlags: DEFAULT_FEATURE_FLAGS,
    });
  }

  console.log('[Seed] MongoDB seed completed.');
}
