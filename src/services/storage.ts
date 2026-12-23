import type {
  Application,
  AuditLogEntry,
  BlacklistEntry,
  BlogPost,
  CmsSectionConfig,
  Company,
  CompanyReview,
  ContestOrSession,
  CrmLead,
  FeatureFlags,
  GovtNotification,
  InterviewExperience,
  Job,
  JobAlert,
  MessageThread,
  NotificationItem,
  PromoBannerConfig,
  QuizTopic,
  SupportTicket,
  TransactionRecord,
  User,
  WalkInEvent,
} from '../types';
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
} from '../data/seedData';

export interface JobzNextDatabase {
  version: number;
  users: User[];
  companies: Company[];
  jobs: Job[];
  applications: Application[];
  alerts: JobAlert[];
  notifications: NotificationItem[];
  threads: MessageThread[];
  walkIns: WalkInEvent[];
  govtNotifications: GovtNotification[];
  blogs: BlogPost[];
  quizzes: QuizTopic[];
  contestsSessions: ContestOrSession[];
  reviews: CompanyReview[];
  interviewExperiences: InterviewExperience[];
  cmsSections: CmsSectionConfig[];
  banners: PromoBannerConfig[];
  featureFlags: FeatureFlags;
  tickets: SupportTicket[];
  transactions: TransactionRecord[];
  crmLeads: CrmLead[];
  blacklist: BlacklistEntry[];
  auditLogs: AuditLogEntry[];
  currentUserId: string | null;
  impersonatingFromAdminId: string | null;
}

const DB_KEY = 'jobznext_db_v1';

export function buildSeedDb(): JobzNextDatabase {
  const companies = generateCompanies();
  const jobs = generateJobs(companies);
  const walkIns = generateWalkIns(companies);
  const govtNotifications = generateGovtNotifications();
  const applications = generateSeedApplications();

  return {
    version: 1,
    users: SEED_USERS,
    companies,
    jobs,
    applications,
    alerts: SEED_ALERTS,
    notifications: SEED_NOTIFICATIONS,
    threads: SEED_THREADS,
    walkIns,
    govtNotifications,
    blogs: SEED_BLOGS,
    quizzes: SEED_QUIZZES,
    contestsSessions: SEED_CONTESTS_SESSIONS,
    reviews: SEED_REVIEWS,
    interviewExperiences: SEED_INTERVIEW_EXPERIENCES,
    cmsSections: DEFAULT_CMS_SECTIONS,
    banners: DEFAULT_BANNERS,
    featureFlags: DEFAULT_FEATURE_FLAGS,
    tickets: SEED_TICKETS,
    transactions: SEED_TRANSACTIONS,
    crmLeads: SEED_CRM_LEADS,
    blacklist: SEED_BLACKLIST,
    auditLogs: SEED_AUDIT_LOGS,
    currentUserId: null,
    impersonatingFromAdminId: null,
  };
}

export function loadDb(): JobzNextDatabase {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) {
      const seed = buildSeedDb();
      saveDb(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as JobzNextDatabase;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.jobs)) {
      const seed = buildSeedDb();
      saveDb(seed);
      return seed;
    }
    const existingIds = new Set((parsed.users || []).map((u) => u.id));
    const missingSeedUsers = SEED_USERS.filter((su) => !existingIds.has(su.id));
    if (missingSeedUsers.length > 0) {
      parsed.users = [...(parsed.users || []), ...missingSeedUsers];
      saveDb(parsed);
    }
    return parsed;
  } catch {
    return buildSeedDb();
  }
}

export function saveDb(db: JobzNextDatabase): void {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors in constrained environments
  }
}

export function withLatency<T>(fn: () => T, ms = 220): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(fn());
      } catch (err) {
        reject(err);
      }
    }, ms);
  });
}
