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
  DEFAULT_CMS_SECTIONS,
  DEFAULT_FEATURE_FLAGS,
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
  return {
    version: 1,
    users: [],
    companies: [],
    jobs: [],
    applications: [],
    alerts: [],
    notifications: [],
    threads: [],
    walkIns: [],
    govtNotifications: [],
    blogs: [],
    quizzes: [],
    contestsSessions: [],
    reviews: [],
    interviewExperiences: [],
    cmsSections: DEFAULT_CMS_SECTIONS,
    banners: [],
    featureFlags: DEFAULT_FEATURE_FLAGS,
    tickets: [],
    transactions: [],
    crmLeads: [],
    blacklist: [],
    auditLogs: [],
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
