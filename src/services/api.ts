import type {
  AdminSubRole,
  Application,
  ApplicationStatus,
  AuditLogEntry,
  BlacklistEntry,
  CmsSectionConfig,
  Company,
  CompanyReview,
  CrmLead,
  FeatureFlags,
  GovtNotification,
  InterviewExperience,
  Job,
  JobAlert,
  JobStatus,
  JobType,
  MessageThread,
  NotificationItem,
  PromoBannerConfig,
  QualificationLevel,
  SectorId,
  SupportTicket,
  TransactionRecord,
  User,
  UserRole,
  VerificationStatus,
  WalkInEvent,
  WorkMode,
} from '../types';
import { calculateGstBreakdown, detectSpamSignals, normalizeSearchTerm } from '../utils/domainLogic';
import { loadDb, saveDb, withLatency } from './storage';

export interface JobSearchParams {
  q?: string;
  district?: string;
  state?: 'AP' | 'TS' | '';
  sector?: SectorId | '';
  experience?: 'fresher' | '1-3' | '3+' | '';
  salaryMin?: number;
  jobType?: JobType | '';
  workMode?: WorkMode | '';
  qualification?: QualificationLevel | '';
  postedWithinDays?: number;
  walkInOnly?: boolean;
  womenFriendly?: boolean;
  wfhOnly?: boolean;
  fresherFriendly?: boolean;
  verifiedOnly?: boolean;
  govtOnly?: boolean;
  overseasOnly?: boolean;
  sort?: 'newest' | 'salary_desc' | 'relevant';
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

function appendAudit(
  actorEmail: string,
  actorRole: string,
  action: string,
  target: string,
  beforeSummary?: string,
  afterSummary?: string
) {
  const db = loadDb();
  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}`,
    actorEmail,
    actorRole,
    action,
    target,
    beforeSummary,
    afterSummary,
    at: new Date().toISOString(),
  };
  db.auditLogs.unshift(entry);
  saveDb(db);
}

export const authService = {
  async getCurrentSession(): Promise<{ user: User | null; impersonatingFrom: User | null }> {
    return withLatency(() => {
      const db = loadDb();
      const user = db.users.find((u) => u.id === db.currentUserId) || null;
      const impersonatingFrom = db.impersonatingFromAdminId
        ? db.users.find((u) => u.id === db.impersonatingFromAdminId) || null
        : null;
      return { user, impersonatingFrom };
    }, 120);
  },

  async demoLogin(role: UserRole, adminSubRole?: AdminSubRole): Promise<User> {
    return withLatency(() => {
      const db = loadDb();
      let user: User | undefined;
      if (role === 'admin') {
        user = db.users.find((u) => u.role === 'admin' && u.adminSubRole === (adminSubRole || 'super_admin'));
      } else {
        user = db.users.find((u) => u.role === role);
      }
      if (!user) throw new Error('Demo account not found.');
      if (user.blocked) throw new Error(`Account blocked: ${user.blockedReason || 'Contact support.'}`);
      db.currentUserId = user.id;
      db.impersonatingFromAdminId = null;
      saveDb(db);
      return user;
    }, 200);
  },

  async loginWithOtp(phone: string, otp: string, roleChoice: 'jobseeker' | 'employer', name?: string): Promise<User> {
    return withLatency(() => {
      if (otp !== '123456') {
        throw new Error('Invalid OTP. Use demo code 123456.');
      }
      const db = loadDb();
      let user = db.users.find((u) => u.phone.replace(/\s+/g, '') === phone.replace(/\s+/g, ''));
      if (!user) {
        const now = new Date().toISOString();
        const id = `user-${Date.now()}`;
        const displayName = name?.trim() || (roleChoice === 'employer' ? 'New Employer' : 'New Job Seeker');
        const initials = displayName
          .split(' ')
          .slice(0, 2)
          .map((s) => s[0])
          .join('')
          .toUpperCase();
        let companyId: string | undefined;
        if (roleChoice === 'employer') {
          companyId = `comp-${Date.now()}`;
          db.companies.unshift({
            id: companyId,
            name: `${displayName} Enterprises`,
            sector: 'it-software',
            size: '11-50',
            state: 'TS',
            district: 'Hyderabad',
            address: 'Hyderabad, Telangana',
            description: 'Regional employer registered on JobzNext.',
            perks: ['Timely Pay'],
            logoInitials: initials || 'NE',
            logoColor: '#275DF5',
            rating: 4.2,
            reviewCount: 1,
            verified: false,
            verificationStatus: 'pending',
            trustScore: 60,
            womenSafeWorkplace: false,
            plan: 'free',
            credits: 10,
            createdAt: now,
          });
        }
        user = {
          id,
          name: displayName,
          email: `${id}@jobznext.com`,
          phone,
          role: roleChoice,
          companyId,
          employerTeamRole: roleChoice === 'employer' ? 'owner' : undefined,
          avatarInitials: initials || 'JN',
          avatarColor: '#275DF5',
          emailVerified: true,
          twoFactorEnabled: false,
          blocked: false,
          createdAt: now,
          consent: {
            termsAcceptedAt: now,
            privacyAcceptedAt: now,
            marketingOptIn: true,
            marketingUpdatedAt: now,
          },
          sessions: [
            { id: `sess-${Date.now()}`, device: 'Current Browser', location: 'AP / Telangana', lastActiveAt: now, current: true },
          ],
          profile:
            roleChoice === 'jobseeker'
              ? {
                  headline: 'Job Seeker on JobzNext',
                  seekerCategory: 'fresher',
                  qualification: 'Degree',
                  experienceYears: 0,
                  currentDistrict: 'Hyderabad',
                  preferredDistricts: ['Hyderabad'],
                  preferredSectors: ['it-software'],
                  skills: [{ name: 'Communication', level: 'intermediate' }],
                  languages: ['Telugu', 'English'],
                  certifications: [],
                  expectedSalaryMin: 18000,
                  expectedSalaryMax: 30000,
                  noticePeriod: 'Immediate',
                  hasDrivingLicence: false,
                  returningAfterBreak: false,
                  privacyMode: 'all',
                  hiddenCompanyIds: [],
                  blockedCompanyIds: [],
                  onboardingCompleted: false,
                  xp: 50,
                  streakDays: 1,
                  badges: ['Welcome Badge'],
                  vaultDocuments: [],
                }
              : undefined,
          resumes: [],
          savedJobIds: [],
          recentlyViewedJobIds: [],
          followedCompanyIds: [],
        };
        db.users.push(user);
      }
      if (user.blocked) {
        throw new Error(`Your account is blocked (${user.blockedReason || 'Policy violation'}).`);
      }
      db.currentUserId = user.id;
      db.impersonatingFromAdminId = null;
      saveDb(db);
      return user;
    }, 260);
  },

  async loginWithEmail(email: string, password: string): Promise<User> {
    return withLatency(() => {
      if (!email.includes('@') || password.length < 4) {
        throw new Error('Please enter a valid email and password (min 4 chars).');
      }
      const emailAliases: Record<string, string> = {
        'seeker@jobznext.com': 'karthik.seeker@jobznext.com',
        'jobseeker@jobznext.com': 'karthik.seeker@jobznext.com',
        'employer@jobznext.com': 'hr@deccantechlabs.jobznext.com',
        'jobposter@jobznext.com': 'poster@jobznext.com',
        'admin@jobznext.com': 'super_admin@jobznext.com',
      };
      const normalized = email.trim().toLowerCase();
      const targetEmail = emailAliases[normalized] || normalized;
      const db = loadDb();
      const user = db.users.find((u) => u.email.toLowerCase() === targetEmail);
      if (!user) {
        throw new Error('No account found with that email. Try OTP or a default account.');
      }
      if (user.blocked) {
        throw new Error(`Account blocked: ${user.blockedReason || 'Contact support@jobznext.com'}`);
      }
      db.currentUserId = user.id;
      db.impersonatingFromAdminId = null;
      saveDb(db);
      return user;
    }, 240);
  },

  async logout(): Promise<void> {
    return withLatency(() => {
      const db = loadDb();
      db.currentUserId = null;
      db.impersonatingFromAdminId = null;
      saveDb(db);
    }, 100);
  },

  async updateUser(userId: string, patch: Partial<User>): Promise<User> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.users.findIndex((u) => u.id === userId);
      if (idx === -1) throw new Error('User not found');
      db.users[idx] = { ...db.users[idx], ...patch };
      saveDb(db);
      return db.users[idx];
    }, 180);
  },

  async logoutAllSessions(userId: string): Promise<User> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.users.findIndex((u) => u.id === userId);
      if (idx === -1) throw new Error('User not found');
      db.users[idx].sessions = db.users[idx].sessions.filter((s) => s.current);
      saveDb(db);
      return db.users[idx];
    }, 180);
  },

  async deleteAccount(userId: string): Promise<void> {
    return withLatency(() => {
      const db = loadDb();
      db.users = db.users.filter((u) => u.id !== userId);
      if (db.currentUserId === userId) db.currentUserId = null;
      saveDb(db);
    }, 240);
  },

  async impersonateUser(adminId: string, targetUserId: string): Promise<User> {
    return withLatency(() => {
      const db = loadDb();
      const admin = db.users.find((u) => u.id === adminId && u.role === 'admin');
      const target = db.users.find((u) => u.id === targetUserId);
      if (!admin || !target) throw new Error('Target user not found');
      db.impersonatingFromAdminId = admin.id;
      db.currentUserId = target.id;
      saveDb(db);
      appendAudit(admin.email, admin.adminSubRole || 'admin', 'IMPERSONATE_USER', target.email);
      return target;
    }, 200);
  },

  async exitImpersonation(): Promise<User | null> {
    return withLatency(() => {
      const db = loadDb();
      if (!db.impersonatingFromAdminId) return null;
      db.currentUserId = db.impersonatingFromAdminId;
      db.impersonatingFromAdminId = null;
      saveDb(db);
      return db.users.find((u) => u.id === db.currentUserId) || null;
    }, 150);
  },
};

export const jobsService = {
  async searchJobs(params: JobSearchParams): Promise<PaginatedResult<Job>> {
    return withLatency(() => {
      const db = loadDb();
      const qNorm = params.q ? normalizeSearchTerm(params.q).toLowerCase() : '';
      const distNorm = params.district ? normalizeSearchTerm(params.district).toLowerCase() : '';

      let list = db.jobs.filter((j) => j.status === 'active');

      if (qNorm) {
        list = list.filter(
          (j) =>
            j.title.toLowerCase().includes(qNorm) ||
            j.titleTe.toLowerCase().includes(qNorm) ||
            j.companyName.toLowerCase().includes(qNorm) ||
            j.skills.some((s) => s.toLowerCase().includes(qNorm)) ||
            j.district.toLowerCase().includes(qNorm)
        );
      }
      if (distNorm) {
        list = list.filter(
          (j) =>
            j.district.toLowerCase().includes(distNorm) ||
            (j.mandal && j.mandal.toLowerCase().includes(distNorm))
        );
      }
      if (params.state) list = list.filter((j) => j.state === params.state);
      if (params.sector) list = list.filter((j) => j.sector === params.sector);
      if (params.experience === 'fresher') list = list.filter((j) => j.experienceMin === 0 || j.fresherFriendly);
      if (params.experience === '1-3') list = list.filter((j) => j.experienceMin <= 3 && j.experienceMax >= 1);
      if (params.experience === '3+') list = list.filter((j) => j.experienceMax >= 3);
      if (params.salaryMin && params.salaryMin > 0) list = list.filter((j) => j.salaryMax >= params.salaryMin!);
      if (params.jobType) list = list.filter((j) => j.jobType === params.jobType);
      if (params.workMode) list = list.filter((j) => j.workMode === params.workMode);
      if (params.qualification) list = list.filter((j) => j.qualification === params.qualification);
      if (params.postedWithinDays) {
        const cutoff = Date.now() - params.postedWithinDays * 86400000;
        list = list.filter((j) => new Date(j.postedAt).getTime() >= cutoff);
      }
      if (params.walkInOnly) list = list.filter((j) => j.isWalkIn);
      if (params.womenFriendly) list = list.filter((j) => j.womenFriendly);
      if (params.wfhOnly) list = list.filter((j) => j.workMode === 'remote');
      if (params.fresherFriendly) list = list.filter((j) => j.fresherFriendly);
      if (params.verifiedOnly) list = list.filter((j) => j.companyVerified);
      if (params.govtOnly) list = list.filter((j) => j.isGovernment);
      if (params.overseasOnly) list = list.filter((j) => j.isOverseas);

      if (params.sort === 'salary_desc') {
        list = [...list].sort((a, b) => b.salaryMax - a.salaryMax);
      } else {
        list = [...list].sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime());
      }

      const page = Math.max(1, params.page || 1);
      const limit = params.limit || 18;
      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const items = list.slice((page - 1) * limit, page * limit);
      return { items, total, page, totalPages };
    }, 220);
  },

  async getJobById(id: string): Promise<Job | null> {
    return withLatency(() => {
      const db = loadDb();
      return db.jobs.find((j) => j.id === id) || null;
    }, 150);
  },

  async getSectorCounts(): Promise<Record<string, number>> {
    return withLatency(() => {
      const db = loadDb();
      const counts: Record<string, number> = {};
      for (const j of db.jobs) {
        if (j.status === 'active') {
          counts[j.sector] = (counts[j.sector] || 0) + 1;
        }
      }
      return counts;
    }, 120);
  },

  async getDistrictCounts(): Promise<Record<string, number>> {
    return withLatency(() => {
      const db = loadDb();
      const counts: Record<string, number> = {};
      for (const j of db.jobs) {
        if (j.status === 'active') {
          counts[j.district] = (counts[j.district] || 0) + 1;
        }
      }
      return counts;
    }, 120);
  },

  async getEmployerJobs(companyId: string): Promise<Job[]> {
    return withLatency(() => {
      const db = loadDb();
      return db.jobs.filter((j) => j.companyId === companyId);
    }, 180);
  },

  async createJob(jobInput: Omit<Job, 'id' | 'postedAt' | 'views' | 'appliesCount' | 'spamRiskSignals'>): Promise<Job> {
    return withLatency(() => {
      const db = loadDb();
      const blacklistedKeywords = db.blacklist.filter((b) => b.type === 'keyword').map((b) => b.value);
      const signals = detectSpamSignals(`${jobInput.title} ${jobInput.description}`, blacklistedKeywords);
      const job: Job = {
        ...jobInput,
        id: `job-${Date.now()}`,
        postedAt: new Date().toISOString(),
        views: 1,
        appliesCount: 0,
        spamRiskSignals: signals,
        status: signals.length > 0 ? 'pending_review' : jobInput.status,
      };
      db.jobs.unshift(job);
      saveDb(db);
      return job;
    }, 260);
  },

  async updateJobStatus(jobId: string, status: JobStatus): Promise<Job> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.jobs.findIndex((j) => j.id === jobId);
      if (idx === -1) throw new Error('Job not found');
      db.jobs[idx].status = status;
      saveDb(db);
      return db.jobs[idx];
    }, 160);
  },
};

export const companiesService = {
  async listCompanies(sector?: SectorId | ''): Promise<Company[]> {
    return withLatency(() => {
      const db = loadDb();
      return sector ? db.companies.filter((c) => c.sector === sector) : db.companies;
    }, 160);
  },

  async getCompanyById(id: string): Promise<{ company: Company | null; jobs: Job[]; reviews: CompanyReview[] }> {
    return withLatency(() => {
      const db = loadDb();
      const company = db.companies.find((c) => c.id === id) || null;
      const jobs = db.jobs.filter((j) => j.companyId === id && j.status === 'active');
      const reviews = db.reviews.filter((r) => r.companyId === id);
      return { company, jobs, reviews };
    }, 180);
  },

  async updateCompany(id: string, patch: Partial<Company>): Promise<Company> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.companies.findIndex((c) => c.id === id);
      if (idx === -1) throw new Error('Company not found');
      db.companies[idx] = { ...db.companies[idx], ...patch };
      saveDb(db);
      return db.companies[idx];
    }, 180);
  },

  async submitReview(review: Omit<CompanyReview, 'id' | 'createdAt'>): Promise<CompanyReview> {
    return withLatency(() => {
      const db = loadDb();
      const item: CompanyReview = {
        ...review,
        id: `rev-${Date.now()}`,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      db.reviews.unshift(item);
      saveDb(db);
      return item;
    }, 180);
  },
};

export const applicationsService = {
  async applyToJob(payload: {
    job: Job;
    seeker: User;
    resumeId: string;
    resumeName: string;
    coverNote?: string;
    screeningAnswers: Record<string, string>;
    matchScore: number;
  }): Promise<Application> {
    return withLatency(() => {
      const db = loadDb();
      const existing = db.applications.find(
        (a) => a.jobId === payload.job.id && a.seekerId === payload.seeker.id && a.status !== 'withdrawn'
      );
      if (existing) {
        throw new Error('You have already applied to this job.');
      }
      const now = new Date().toISOString();
      const app: Application = {
        id: `app-${Date.now()}`,
        jobId: payload.job.id,
        jobTitle: payload.job.title,
        companyId: payload.job.companyId,
        companyName: payload.job.companyName,
        seekerId: payload.seeker.id,
        seekerName: payload.seeker.name,
        seekerPhone: payload.seeker.phone,
        seekerDistrict: payload.seeker.profile?.currentDistrict || 'Hyderabad',
        seekerSkills: payload.seeker.profile?.skills.map((s) => s.name) || [],
        resumeId: payload.resumeId,
        resumeName: payload.resumeName,
        coverNote: payload.coverNote,
        screeningAnswers: payload.screeningAnswers,
        matchScore: payload.matchScore,
        status: 'applied',
        timeline: [{ status: 'applied', label: 'Application Submitted', at: now }],
        appliedAt: now,
        updatedAt: now,
      };
      db.applications.unshift(app);
      const jobIdx = db.jobs.findIndex((j) => j.id === payload.job.id);
      if (jobIdx !== -1) db.jobs[jobIdx].appliesCount += 1;

      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        userId: payload.seeker.id,
        title: `Applied to ${payload.job.title}`,
        body: `Your application to ${payload.job.companyName} was sent.`,
        type: 'application',
        link: '/dashboard/applications',
        read: false,
        createdAt: now,
      });

      saveDb(db);
      return app;
    }, 260);
  },

  async getSeekerApplications(seekerId: string): Promise<Application[]> {
    return withLatency(() => {
      const db = loadDb();
      return db.applications.filter((a) => a.seekerId === seekerId);
    }, 160);
  },

  async getCompanyApplications(companyId: string): Promise<Application[]> {
    return withLatency(() => {
      const db = loadDb();
      return db.applications.filter((a) => a.companyId === companyId);
    }, 180);
  },

  async updateApplicationStatus(
    appId: string,
    status: ApplicationStatus,
    note?: string,
    interviewSlot?: Application['interviewSlot']
  ): Promise<Application> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.applications.findIndex((a) => a.id === appId);
      if (idx === -1) throw new Error('Application not found');
      const now = new Date().toISOString();
      const labelMap: Record<ApplicationStatus, string> = {
        applied: 'Application Submitted',
        viewed: 'Viewed by Employer',
        shortlisted: 'Shortlisted',
        interview: interviewSlot ? `Interview Scheduled (${interviewSlot.date} ${interviewSlot.time})` : 'Interview Stage',
        selected: 'Selected / Offer Extended',
        rejected: 'Not Selected',
        withdrawn: 'Withdrawn by Candidate',
      };
      db.applications[idx].status = status;
      db.applications[idx].updatedAt = now;
      if (note) db.applications[idx].employerNotes = note;
      if (interviewSlot) db.applications[idx].interviewSlot = interviewSlot;
      db.applications[idx].timeline.push({
        status,
        label: labelMap[status],
        at: now,
        note,
      });
      saveDb(db);
      return db.applications[idx];
    }, 200);
  },
};

export const alertsService = {
  async listAlerts(userId: string): Promise<JobAlert[]> {
    return withLatency(() => {
      const db = loadDb();
      return db.alerts.filter((a) => a.userId === userId);
    }, 140);
  },

  async createAlert(alert: Omit<JobAlert, 'id' | 'createdAt'>): Promise<JobAlert> {
    return withLatency(() => {
      const db = loadDb();
      const existing = db.alerts.filter((a) => a.userId === alert.userId);
      if (existing.length >= 10) {
        throw new Error('Maximum 10 job alerts allowed per account.');
      }
      const item: JobAlert = { ...alert, id: `alert-${Date.now()}`, createdAt: new Date().toISOString() };
      db.alerts.unshift(item);
      saveDb(db);
      return item;
    }, 180);
  },

  async toggleAlert(alertId: string): Promise<JobAlert> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.alerts.findIndex((a) => a.id === alertId);
      if (idx === -1) throw new Error('Alert not found');
      db.alerts[idx].active = !db.alerts[idx].active;
      saveDb(db);
      return db.alerts[idx];
    }, 120);
  },

  async deleteAlert(alertId: string): Promise<void> {
    return withLatency(() => {
      const db = loadDb();
      db.alerts = db.alerts.filter((a) => a.id !== alertId);
      saveDb(db);
    }, 120);
  },
};

export const notificationsService = {
  async listNotifications(userId: string): Promise<NotificationItem[]> {
    return withLatency(() => {
      const db = loadDb();
      return db.notifications.filter((n) => n.userId === userId || n.userId === 'all');
    }, 120);
  },

  async markAllRead(userId: string): Promise<void> {
    return withLatency(() => {
      const db = loadDb();
      db.notifications = db.notifications.map((n) =>
        n.userId === userId || n.userId === 'all' ? { ...n, read: true } : n
      );
      saveDb(db);
    }, 120);
  },

  async listThreads(userId: string, role: UserRole): Promise<MessageThread[]> {
    return withLatency(() => {
      const db = loadDb();
      return role === 'employer'
        ? db.threads.filter((t) => t.employerUserId === userId)
        : db.threads.filter((t) => t.seekerId === userId);
    }, 140);
  },

  async sendMessage(threadId: string, senderId: string, senderRole: 'employer' | 'jobseeker', text: string): Promise<MessageThread> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.threads.findIndex((t) => t.id === threadId);
      if (idx === -1) throw new Error('Thread not found');
      if (db.threads[idx].blocked) throw new Error('This conversation has been blocked.');
      db.threads[idx].messages.push({
        id: `m-${Date.now()}`,
        senderId,
        senderRole,
        text,
        sentAt: new Date().toISOString(),
      });
      saveDb(db);
      return db.threads[idx];
    }, 150);
  },
};

export const contentService = {
  async getPublicConfig(): Promise<{
    cmsSections: CmsSectionConfig[];
    banners: PromoBannerConfig[];
    featureFlags: FeatureFlags;
  }> {
    return withLatency(() => {
      const db = loadDb();
      return {
        cmsSections: [...db.cmsSections].sort((a, b) => a.order - b.order),
        banners: db.banners,
        featureFlags: db.featureFlags,
      };
    }, 100);
  },

  async getWalkIns(): Promise<WalkInEvent[]> {
    return withLatency(() => loadDb().walkIns.filter((w) => w.status === 'approved'), 140);
  },

  async createWalkIn(event: Omit<WalkInEvent, 'id' | 'status'>): Promise<WalkInEvent> {
    return withLatency(() => {
      const db = loadDb();
      const item: WalkInEvent = { ...event, id: `walkin-${Date.now()}`, status: 'approved' };
      db.walkIns.unshift(item);
      saveDb(db);
      return item;
    }, 200);
  },

  async getGovtNotifications(): Promise<GovtNotification[]> {
    return withLatency(() => loadDb().govtNotifications, 140);
  },

  async createGovtNotification(item: Omit<GovtNotification, 'id'>): Promise<GovtNotification> {
    return withLatency(() => {
      const db = loadDb();
      const created: GovtNotification = { ...item, id: `govt-${Date.now()}` };
      db.govtNotifications.unshift(created);
      saveDb(db);
      return created;
    }, 180);
  },

  async getPrepareData() {
    return withLatency(() => {
      const db = loadDb();
      return {
        quizzes: db.quizzes,
        contestsSessions: db.contestsSessions,
        blogs: db.blogs,
        interviewExperiences: db.interviewExperiences.filter((e) => e.status === 'approved'),
      };
    }, 140);
  },

  async submitInterviewExperience(exp: Omit<InterviewExperience, 'id' | 'status' | 'createdAt'>): Promise<InterviewExperience> {
    return withLatency(() => {
      const db = loadDb();
      const created: InterviewExperience = {
        ...exp,
        id: `ie-${Date.now()}`,
        status: 'approved',
        createdAt: new Date().toISOString().slice(0, 10),
      };
      db.interviewExperiences.unshift(created);
      saveDb(db);
      return created;
    }, 180);
  },

  async registerForContestOrSession(id: string): Promise<void> {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.contestsSessions.findIndex((c) => c.id === id);
      if (idx !== -1) {
        db.contestsSessions[idx].registered = true;
        db.contestsSessions[idx].participantsCount += 1;
        saveDb(db);
      }
    }, 150);
  },

  async submitSupportTicket(ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>): Promise<SupportTicket> {
    return withLatency(() => {
      const db = loadDb();
      const item: SupportTicket = {
        ...ticket,
        id: `tkt-${Date.now()}`,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      db.tickets.unshift(item);
      saveDb(db);
      return item;
    }, 200);
  },
};

export const paymentsService = {
  async getCompanyTransactions(companyId: string): Promise<TransactionRecord[]> {
    return withLatency(() => loadDb().transactions.filter((t) => t.companyId === companyId), 150);
  },

  async checkoutPlan(payload: {
    companyId: string;
    companyName: string;
    planName: string;
    baseAmount: number;
    gstin?: string;
    couponCode?: string;
    isIntraState: boolean;
    creditsToAdd: number;
  }): Promise<TransactionRecord> {
    return withLatency(() => {
      const db = loadDb();
      const discount = payload.couponCode?.toUpperCase() === 'TELUGU20' ? Math.round(payload.baseAmount * 0.2) : 0;
      const taxable = Math.max(0, payload.baseAmount - discount);
      const gst = calculateGstBreakdown(taxable, payload.isIntraState);
      const txn: TransactionRecord = {
        id: `txn-${Date.now()}`,
        companyId: payload.companyId,
        companyName: payload.companyName,
        planName: payload.planName,
        amountInr: taxable,
        cgst: gst.cgst,
        sgst: gst.sgst,
        igst: gst.igst,
        totalInr: gst.total,
        gstin: payload.gstin,
        couponCode: discount > 0 ? payload.couponCode?.toUpperCase() : undefined,
        status: 'paid',
        createdAt: new Date().toISOString(),
      };
      db.transactions.unshift(txn);
      const compIdx = db.companies.findIndex((c) => c.id === payload.companyId);
      if (compIdx !== -1) {
        db.companies[compIdx].credits += payload.creditsToAdd;
        if (payload.planName.toLowerCase().includes('enterprise')) db.companies[compIdx].plan = 'enterprise';
        else if (payload.planName.toLowerCase().includes('growth')) db.companies[compIdx].plan = 'growth';
      }
      saveDb(db);
      return txn;
    }, 320);
  },
};

export const adminService = {
  async getDashboardSnapshot() {
    return withLatency(() => {
      const db = loadDb();
      return {
        users: db.users,
        companies: db.companies,
        jobs: db.jobs,
        applications: db.applications,
        tickets: db.tickets,
        transactions: db.transactions,
        cmsSections: db.cmsSections,
        banners: db.banners,
        featureFlags: db.featureFlags,
        blacklist: db.blacklist,
        auditLogs: db.auditLogs,
        crmLeads: db.crmLeads,
      };
    }, 180);
  },

  async verifyCompany(companyId: string, status: VerificationStatus, notes: string, actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.companies.findIndex((c) => c.id === companyId);
      if (idx === -1) throw new Error('Company not found');
      const prev = db.companies[idx].verificationStatus;
      db.companies[idx].verificationStatus = status;
      db.companies[idx].verified = status === 'approved';
      db.companies[idx].verificationNotes = notes;
      db.companies[idx].trustScore = status === 'approved' ? 92 : 45;
      db.jobs.forEach((j) => {
        if (j.companyId === companyId) j.companyVerified = status === 'approved';
      });
      saveDb(db);
      appendAudit(actorEmail, 'admin', 'VERIFY_COMPANY', companyId, prev, status);
      return db.companies[idx];
    }, 180);
  },

  async moderateJob(jobId: string, status: JobStatus, actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.jobs.findIndex((j) => j.id === jobId);
      if (idx === -1) throw new Error('Job not found');
      const prev = db.jobs[idx].status;
      db.jobs[idx].status = status;
      saveDb(db);
      appendAudit(actorEmail, 'admin', 'MODERATE_JOB', jobId, prev, status);
      return db.jobs[idx];
    }, 150);
  },

  async toggleBlockUser(userId: string, blocked: boolean, reason: string, actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.users.findIndex((u) => u.id === userId);
      if (idx === -1) throw new Error('User not found');
      db.users[idx].blocked = blocked;
      db.users[idx].blockedReason = blocked ? reason : undefined;
      saveDb(db);
      appendAudit(actorEmail, 'admin', blocked ? 'BLOCK_USER' : 'UNBLOCK_USER', userId, undefined, reason);
      return db.users[idx];
    }, 150);
  },

  async updateCms(sections: CmsSectionConfig[], banners: PromoBannerConfig[], actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      db.cmsSections = sections;
      db.banners = banners;
      saveDb(db);
      appendAudit(actorEmail, 'admin', 'UPDATE_HOMEPAGE_CMS', 'homepage');
    }, 160);
  },

  async updateFeatureFlags(flags: FeatureFlags, actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      db.featureFlags = flags;
      saveDb(db);
      appendAudit(actorEmail, 'admin', 'UPDATE_FEATURE_FLAGS', 'platform', undefined, JSON.stringify(flags));
    }, 140);
  },

  async addBlacklist(entry: Omit<BlacklistEntry, 'id' | 'addedAt'>, actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      const item: BlacklistEntry = {
        ...entry,
        id: `bl-${Date.now()}`,
        addedAt: new Date().toISOString().slice(0, 10),
      };
      db.blacklist.unshift(item);
      saveDb(db);
      appendAudit(actorEmail, 'admin', 'ADD_BLACKLIST', `${entry.type}:${entry.value}`);
      return item;
    }, 140);
  },

  async resolveTicket(ticketId: string, status: SupportTicket['status'], actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.tickets.findIndex((t) => t.id === ticketId);
      if (idx !== -1) {
        db.tickets[idx].status = status;
        saveDb(db);
        appendAudit(actorEmail, 'admin', 'UPDATE_TICKET', ticketId, undefined, status);
      }
    }, 140);
  },

  async broadcastNotification(title: string, body: string, actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        userId: 'all',
        title,
        body,
        type: 'system',
        read: false,
        createdAt: new Date().toISOString(),
      });
      saveDb(db);
      appendAudit(actorEmail, 'admin', 'BROADCAST_NOTIFICATION', title);
    }, 160);
  },

  async updateCrmStage(leadId: string, stage: CrmLead['stage'], actorEmail: string) {
    return withLatency(() => {
      const db = loadDb();
      const idx = db.crmLeads.findIndex((l) => l.id === leadId);
      if (idx !== -1) {
        db.crmLeads[idx].stage = stage;
        saveDb(db);
        appendAudit(actorEmail, 'admin', 'UPDATE_CRM_LEAD', leadId, undefined, stage);
      }
    }, 140);
  },
};
