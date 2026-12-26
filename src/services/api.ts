import type {
  AdminSubRole,
  Application,
  ApplicationStatus,
  AuditLogEntry,
  BlacklistEntry,
  BlogPost,
  CandidateDocumentItem,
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
  JobStatus,
  JobType,
  MessageThread,
  NotificationItem,
  PromoBannerConfig,
  QualificationLevel,
  QuizTopic,
  SectorId,
  SupportTicket,
  TransactionRecord,
  User,
  UserRole,
  VerificationStatus,
  WalkInEvent,
  WorkMode,
} from '../types';
import { apiRequest, getAuthToken, setAuthToken } from './http';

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
  lat?: number;
  lng?: number;
  radiusKm?: number;
  sort?: 'newest' | 'salary_desc' | 'relevant' | 'nearest';
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== false) {
      qs.set(k, String(v));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const authService = {
  async getCurrentSession(lite = false): Promise<{ user: User | null; impersonatingFrom: User | null }> {
    return apiRequest(lite ? '/auth/session?lite=1' : '/auth/session');
  },

  async demoLogin(role: UserRole, adminSubRole?: AdminSubRole): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role, adminSubRole }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async sendOtp(phone: string, purpose: 'login' | 'phone_verify' = 'login'): Promise<{ ok: boolean; mode: string; devOtp?: string }> {
    return apiRequest('/auth/otp-send', {
      method: 'POST',
      body: JSON.stringify({ phone, purpose }),
    });
  },

  async loginWithOtp(
    phone: string,
    otp: string,
    roleChoice: 'jobseeker' | 'employer',
    name?: string
  ): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/otp-login', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, roleChoice, name }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async loginWithEmail(email: string, password: string): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async register(payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: 'jobseeker' | 'employer' | 'agency';
    marketingOptIn?: boolean;
  }): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async loginWithPassword(identifier: string, password: string): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async loginWithGoogle(
    idToken: string,
    roleChoice: 'jobseeker' | 'employer' = 'jobseeker',
    portal: 'public' | 'admin' = 'public'
  ): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken, roleChoice, portal }),
    });
    setAuthToken(res.token);
    return res.user;
  },

  async forgotPassword(email: string): Promise<{ ok: boolean; message: string; devResetUrl?: string }> {
    return apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    return apiRequest('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  },

  async logout(): Promise<void> {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
      window.google?.accounts?.id?.disableAutoSelect();
    }
  },

  async updateUser(_userId: string, patch: Partial<User>): Promise<User> {
    if (patch.profile) {
      return apiRequest('/users/me/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch.profile),
      });
    }
    return apiRequest('/users/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async logoutAllSessions(_userId?: string): Promise<{ ok: boolean }> {
    return apiRequest('/auth/logout-all', { method: 'POST' });
  },

  async toggleMfa(enabled: boolean): Promise<{ user: User }> {
    return apiRequest('/auth/mfa/toggle', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    });
  },

  async deleteAccount(_userId: string): Promise<void> {
    await this.logout();
  },

  async impersonateUser(_adminId: string, targetUserId: string): Promise<User> {
    const res = await apiRequest<{ user: User; token: string }>(`/auth/impersonate/${targetUserId}`, {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res.user;
  },

  async exitImpersonation(): Promise<User | null> {
    const res = await apiRequest<{ user: User; token: string }>('/auth/exit-impersonation', {
      method: 'POST',
    });
    setAuthToken(res.token);
    return res.user;
  },

  async updateTourProgress(patch: Partial<import('../types').TourProgress>): Promise<User> {
    return apiRequest('/users/me/tour-progress', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};

let facetsCache: { promise: Promise<{ sectorCounts: Record<string, number>; districtCounts: Record<string, number> }>; at: number } | null = null;
function fetchFacetsCached() {
  if (facetsCache && Date.now() - facetsCache.at < 30_000) {
    return facetsCache.promise;
  }
  const promise = apiRequest<{ sectorCounts: Record<string, number>; districtCounts: Record<string, number> }>('/jobs/facets').catch((err) => {
    facetsCache = null;
    throw err;
  });
  facetsCache = { promise, at: Date.now() };
  return promise;
}

export const jobsService = {
  async searchJobs(params: JobSearchParams): Promise<PaginatedResult<Job & { distanceKm?: number }>> {
    return apiRequest(`/jobs${buildQuery(params as Record<string, unknown>)}`);
  },

  async getRecommendedJobs(params?: {
    lat?: number;
    lng?: number;
    radiusKm?: number;
    limit?: number;
  }): Promise<{
    items: (Job & { matchScore?: number; distanceKm?: number; matchReasons?: string[] })[];
    usedGps: boolean;
  }> {
    return apiRequest(`/jobs/recommended${buildQuery((params || {}) as Record<string, unknown>)}`);
  },

  async getJobsByIds(ids: string[]): Promise<Job[]> {
    if (ids.length === 0) return [];
    const res = await apiRequest<PaginatedResult<Job>>(`/jobs?ids=${encodeURIComponent(ids.join(','))}&limit=${ids.length}`);
    return res.items;
  },

  async getJobById(id: string): Promise<Job | null> {
    try {
      return await apiRequest<Job>(`/jobs/${id}`);
    } catch {
      return null;
    }
  },

  async getSectorCounts(): Promise<Record<string, number>> {
    const { sectorCounts } = await fetchFacetsCached();
    return sectorCounts;
  },

  async getDistrictCounts(): Promise<Record<string, number>> {
    const { districtCounts } = await fetchFacetsCached();
    return districtCounts;
  },

  async getEmployerJobs(companyId: string): Promise<Job[]> {
    const res = await apiRequest<PaginatedResult<Job>>(`/jobs?companyId=${companyId}&status=all&limit=100`);
    return res.items;
  },

  async createJob(
    jobInput: Omit<Job, 'id' | 'postedAt' | 'views' | 'appliesCount' | 'spamRiskSignals'>
  ): Promise<Job> {
    return apiRequest('/jobs', {
      method: 'POST',
      body: JSON.stringify(jobInput),
    });
  },

  async updateJobStatus(jobId: string, status: JobStatus): Promise<Job> {
    return apiRequest(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async updateJob(jobId: string, patch: Partial<Job>): Promise<Job> {
    return apiRequest(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deleteJob(jobId: string): Promise<void> {
    await apiRequest(`/jobs/${jobId}`, { method: 'DELETE' });
  },
};

export const companiesService = {
  async listCompanies(sector?: SectorId | ''): Promise<Company[]> {
    return apiRequest(`/companies${buildQuery({ sector })}`);
  },

  async getCompanyById(
    id: string
  ): Promise<{ company: Company | null; jobs: Job[]; reviews: CompanyReview[] }> {
    const [company, jobsRes, reviews] = await Promise.all([
      apiRequest<Company>(`/companies/${id}`).catch(() => null),
      apiRequest<PaginatedResult<Job>>(`/jobs?companyId=${id}&limit=50`),
      apiRequest<CompanyReview[]>(`/cms/reviews?companyId=${id}`),
    ]);
    return { company, jobs: jobsRes.items, reviews };
  },

  async updateCompany(id: string, patch: Partial<Company>): Promise<Company> {
    return apiRequest(`/companies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async listDocuments(id: string): Promise<(CandidateDocumentItem & { docType?: string })[]> {
    return apiRequest(`/companies/${id}/documents`);
  },

  async submitVerification(
    id: string,
    payload: {
      name: string;
      sector?: string;
      size?: string;
      state?: 'AP' | 'TS';
      district?: string;
      website?: string;
      description?: string;
      perks?: string[];
      logoUrl?: string;
      logoInitials?: string;
      logoColor?: string;
      gstin?: string;
      cin?: string;
      pan?: string;
      address?: string;
      officeLat?: number;
      officeLng?: number;
      verificationDocs?: { id: string; documentId?: string; name: string; docType?: string; uploadedAt?: string }[];
    }
  ): Promise<Company> {
    return apiRequest(`/companies/${id}/submit-verification`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async submitReview(review: Omit<CompanyReview, 'id' | 'createdAt'>): Promise<CompanyReview> {
    return apiRequest('/cms/reviews', {
      method: 'POST',
      body: JSON.stringify(review),
    });
  },
};

export const applicationsService = {
  async applyToJob(payload: {
    jobId?: string;
    seekerId?: string;
    seeker?: User;
    job?: Job;
    coverNote?: string;
    resumeId?: string;
    resumeName?: string;
    matchScore?: number;
    screeningAnswers?: Record<string, string>;
  }): Promise<Application> {
    return apiRequest('/applications/apply', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        jobId: payload.jobId || payload.job?.id,
        seekerId: payload.seekerId || payload.seeker?.id,
      }),
    });
  },

  async getSeekerApplications(_seekerId: string): Promise<Application[]> {
    return apiRequest('/applications/mine');
  },

  async getCompanyApplications(companyId: string): Promise<Application[]> {
    return apiRequest(`/applications/employer?companyId=${companyId}`);
  },

  async getEmployerPipeline(
    companyId: string,
    jobId?: string
  ): Promise<import('../types').EmployerPipelineResponse> {
    const qs = new URLSearchParams({ companyId });
    if (jobId) qs.set('jobId', jobId);
    return apiRequest(`/applications/employer/pipeline?${qs.toString()}`);
  },

  async bulkUpdateStatus(
    applicationIds: string[],
    status: ApplicationStatus,
    notes?: string
  ): Promise<{ updatedCount: number }> {
    return apiRequest('/applications/bulk-status', {
      method: 'PATCH',
      body: JSON.stringify({ applicationIds, status, employerNotes: notes }),
    });
  },

  async updateApplicationStatus(
    appId: string,
    status: ApplicationStatus | undefined,
    extras?:
      | string
      | { interview?: Application['interviewSlot']; notes?: string; rating?: number }
  ): Promise<Application> {
    const normalized =
      typeof extras === 'string' ? { notes: extras } : extras;
    return apiRequest(`/applications/${appId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        employerNotes: normalized?.notes,
        interviewSchedule: normalized?.interview,
        recruiterRating: normalized?.rating,
      }),
    });
  },
};

export const alertsService = {
  async listAlerts(_userId: string): Promise<JobAlert[]> {
    return apiRequest('/applications/alerts');
  },

  async createAlert(alert: Omit<JobAlert, 'id' | 'createdAt'>): Promise<JobAlert> {
    return apiRequest('/applications/alerts', {
      method: 'POST',
      body: JSON.stringify(alert),
    });
  },

  async toggleAlert(alertId: string, active = true): Promise<JobAlert> {
    return apiRequest(`/applications/alerts/${alertId}`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    });
  },

  async deleteAlert(alertId: string): Promise<void> {
    await apiRequest(`/applications/alerts/${alertId}`, { method: 'DELETE' });
  },
};

export const notificationsService = {
  async listNotifications(
    _userId: string,
    opts?: { since?: string; unreadOnly?: boolean; type?: string; limit?: number }
  ): Promise<NotificationItem[]> {
    const params = new URLSearchParams();
    if (opts?.since) params.set('since', opts.since);
    if (opts?.unreadOnly) params.set('unreadOnly', 'true');
    if (opts?.type && opts.type !== 'all') params.set('type', opts.type);
    if (opts?.limit) params.set('limit', String(opts.limit));
    const qs = params.toString();
    return apiRequest(`/messaging/notifications${qs ? `?${qs}` : ''}`);
  },

  async markRead(notificationId: string): Promise<void> {
    await apiRequest(`/messaging/notifications/${notificationId}/read`, { method: 'POST' });
  },

  async markAllRead(_userId: string): Promise<void> {
    await apiRequest('/messaging/notifications/read-all', { method: 'POST' });
  },

  async deleteNotification(notificationId: string): Promise<void> {
    await apiRequest(`/messaging/notifications/${notificationId}`, { method: 'DELETE' });
  },

  async updatePreferences(
    prefs: Partial<import('../types').NotificationPreferences>
  ): Promise<import('../types').User> {
    return apiRequest('/users/me/notification-preferences', {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    });
  },

  async listEmailLogs(limit = 50): Promise<Record<string, unknown>[]> {
    return apiRequest(`/messaging/notifications/email-logs?limit=${limit}`);
  },

  async listThreads(_userId: string, _role: UserRole): Promise<MessageThread[]> {
    return apiRequest('/messaging/threads');
  },

  async createOrGetThread(payload: {
    seekerId: string;
    jobId?: string;
    jobTitle?: string;
  }): Promise<MessageThread> {
    return apiRequest('/messaging/threads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async sendMessage(
    threadId: string,
    _senderId: string,
    senderRole: 'employer' | 'jobseeker',
    text: string
  ): Promise<MessageThread> {
    return apiRequest(`/messaging/threads/${threadId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body: text, senderName: senderRole }),
    });
  },
};

let publicConfigCache: {
  promise: Promise<{
    sections: CmsSectionConfig[];
    cmsSections: CmsSectionConfig[];
    banners: PromoBannerConfig[];
    featureFlags: FeatureFlags;
    blogs: BlogPost[];
    googleClientId?: string | null;
    realtimeSocket?: boolean;
  }>;
  at: number;
} | null = null;

export const contentService = {
  async getPublicConfig(): Promise<{
    sections: CmsSectionConfig[];
    cmsSections: CmsSectionConfig[];
    banners: PromoBannerConfig[];
    featureFlags: FeatureFlags;
    blogs: BlogPost[];
    googleClientId?: string | null;
    realtimeSocket?: boolean;
  }> {
    if (publicConfigCache && Date.now() - publicConfigCache.at < 30_000) {
      return publicConfigCache.promise;
    }
    const promise = apiRequest<{
      sections: CmsSectionConfig[];
      cmsSections: CmsSectionConfig[];
      banners: PromoBannerConfig[];
      featureFlags: FeatureFlags;
      blogs: BlogPost[];
      googleClientId?: string | null;
      realtimeSocket?: boolean;
    }>('/cms/bootstrap').catch((err) => {
      publicConfigCache = null;
      throw err;
    });
    publicConfigCache = { promise, at: Date.now() };
    return promise;
  },

  async getBanners(): Promise<PromoBannerConfig[]> {
    const cfg = await this.getPublicConfig();
    return cfg.banners || [];
  },

  async trackBanner(id: string, action: 'impression' | 'click'): Promise<void> {
    try {
      await apiRequest(`/cms/banners/${encodeURIComponent(id)}/track`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
    } catch {
      // ignore non-blocking analytics errors
    }
  },

  async getWalkIns(): Promise<WalkInEvent[]> {
    return apiRequest('/jobs/walk-ins');
  },

  async createWalkIn(event: Omit<WalkInEvent, 'id' | 'status'>): Promise<WalkInEvent> {
    return apiRequest('/jobs/walk-ins', {
      method: 'POST',
      body: JSON.stringify(event),
    });
  },

  async getGovtNotifications(): Promise<GovtNotification[]> {
    return apiRequest('/jobs/govt-notifications');
  },

  async createGovtNotification(item: Omit<GovtNotification, 'id'>): Promise<GovtNotification> {
    return apiRequest('/jobs/govt-notifications', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  async getPrepareData(): Promise<{
    quizzes: QuizTopic[];
    contestsSessions: ContestOrSession[];
    interviewExperiences: InterviewExperience[];
    blogs: BlogPost[];
  }> {
    const [quizzes, contestsSessions, interviewExperiences, pub] = await Promise.all([
      apiRequest<QuizTopic[]>('/prepare/quizzes'),
      apiRequest<ContestOrSession[]>('/prepare/contests'),
      apiRequest<InterviewExperience[]>('/cms/interviews'),
      this.getPublicConfig(),
    ]);
    return { quizzes, contestsSessions, interviewExperiences, blogs: pub.blogs };
  },

  async submitInterviewExperience(
    exp: Omit<InterviewExperience, 'id' | 'status' | 'createdAt'>
  ): Promise<InterviewExperience> {
    return apiRequest('/cms/interviews', {
      method: 'POST',
      body: JSON.stringify(exp),
    });
  },

  async registerForContestOrSession(id: string): Promise<void> {
    await apiRequest(`/prepare/contests/${id}/register`, { method: 'POST' });
  },

  async submitSupportTicket(
    ticket: Omit<SupportTicket, 'id' | 'status' | 'createdAt'>
  ): Promise<SupportTicket> {
    return apiRequest('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(ticket),
    });
  },
};

export interface SubscriptionPlanItem {
  id: string;
  code: string;
  name: string;
  description: string;
  priceInr: number;
  validityDays: number;
  jobLimit: number;
  resumeUnlockCredits: number;
  featuredJobsLimit: number;
  recruiterSeats: number;
  features: string[];
  active: boolean;
  sortOrder?: number;
}

export interface EmployerSubscriptionItem {
  id: string;
  companyId: string;
  planId: string;
  planName: string;
  status: string;
  startsAt: string;
  endsAt: string;
  jobLimit: number;
  jobsUsed: number;
  creditsRemaining: number;
  featuredRemaining: number;
}

export const subscriptionsService = {
  async listPlans(all = false): Promise<SubscriptionPlanItem[]> {
    return apiRequest(`/subscriptions/plans${all ? '?all=true' : ''}`);
  },
  async upsertPlan(plan: Partial<SubscriptionPlanItem>): Promise<SubscriptionPlanItem> {
    return apiRequest('/subscriptions/plans', {
      method: 'POST',
      body: JSON.stringify(plan),
    });
  },
  async deletePlan(id: string): Promise<void> {
    await apiRequest(`/subscriptions/plans/${id}`, { method: 'DELETE' });
  },
  async getMySubscription(companyId?: string): Promise<EmployerSubscriptionItem | null> {
    return apiRequest(`/subscriptions/mine${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ''}`);
  },
  async cancelSubscription(companyId?: string): Promise<EmployerSubscriptionItem> {
    return apiRequest('/subscriptions/cancel', {
      method: 'POST',
      body: JSON.stringify({ companyId }),
    });
  },
};

export const paymentsService = {
  async getCompanyTransactions(companyId: string): Promise<TransactionRecord[]> {
    return apiRequest(`/billing/transactions?companyId=${companyId}`);
  },

  async getCreditLedger(companyId?: string): Promise<{
    unlocks: { id: string; candidateId: string; recruiterUserId: string; viewedAt: string }[];
    purchases: TransactionRecord[];
  }> {
    return apiRequest(`/billing/credit-ledger${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ''}`);
  },

  async createOrder(payload: {
    companyId: string;
    planId?: string;
    planName?: string;
    basePriceInr?: number;
    gstin?: string;
    couponCode?: string;
    isIntraState?: boolean;
  }): Promise<{
    mode: 'mock' | 'razorpay';
    keyId: string;
    orderId: string;
    amountPaise: number;
    currency: string;
    transaction: TransactionRecord;
    planId?: string;
  }> {
    return apiRequest('/payments/create-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async verifyPayment(payload: {
    orderId: string;
    paymentId?: string;
    signature?: string;
    planId?: string;
  }): Promise<TransactionRecord> {
    return apiRequest('/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async checkoutPlan(payload: {
    companyId: string;
    companyName?: string;
    planName: string;
    baseAmountInr?: number;
    baseAmount?: number;
    gstin?: string;
    couponCode?: string;
    isIntraState?: boolean;
    creditsToAdd: number;
  }): Promise<TransactionRecord> {
    return apiRequest('/billing/purchase', {
      method: 'POST',
      body: JSON.stringify({
        companyId: payload.companyId,
        planName: payload.planName,
        basePriceInr: payload.baseAmountInr ?? payload.baseAmount ?? 0,
        credits: payload.creditsToAdd,
      }),
    });
  },
};

export const adminService = {
  async getDashboardOverview(): Promise<{
    kpis: {
      totalUsers: number;
      blockedUsers: number;
      activeJobs: number;
      pendingJobs: number;
      totalApplications: number;
      pendingCompanies: number;
      openTickets: number;
      revenueInr: number;
    };
    jobsBySector: { sector: string; count: number }[];
    jobsByState: { state: string; count: number }[];
    signupSeries: { month: string; signups: number }[];
    recentAudits: AuditLogEntry[];
  }> {
    return apiRequest('/admin/dashboard');
  },

  async listCompanies(): Promise<Company[]> {
    return apiRequest<Company[]>('/companies');
  },

  async getModerationQueue(): Promise<{
    jobs: Job[];
    companies: Company[];
    reviews: CompanyReview[];
    blacklist: BlacklistEntry[];
  }> {
    const [jobsRes, companies, reviews, blacklist] = await Promise.all([
      apiRequest<PaginatedResult<Job>>('/jobs?status=all&limit=100'),
      apiRequest<Company[]>('/companies'),
      apiRequest<CompanyReview[]>('/cms/reviews?all=true'),
      apiRequest<BlacklistEntry[]>('/support/blacklist'),
    ]);
    return { jobs: jobsRes.items, companies, reviews, blacklist };
  },

  async getCmsWorkspace(): Promise<{
    cmsSections: CmsSectionConfig[];
    banners: PromoBannerConfig[];
    blogs: (BlogPost & { published?: boolean })[];
    featureFlags: FeatureFlags;
  }> {
    const [cmsSections, banners, blogs, settings] = await Promise.all([
      apiRequest<CmsSectionConfig[]>('/cms/sections'),
      apiRequest<PromoBannerConfig[]>('/cms/banners'),
      apiRequest<(BlogPost & { published?: boolean })[]>('/cms/blogs?all=true'),
      apiRequest<Record<string, unknown>>('/audit/settings'),
    ]);
    return {
      cmsSections,
      banners,
      blogs,
      featureFlags: (settings.featureFlags || {}) as FeatureFlags,
    };
  },

  async listMasters(includeInactive = true): Promise<{
    districts: Record<string, unknown>[];
    sectors: Record<string, unknown>[];
    skills: Record<string, unknown>[];
    qualifications: Record<string, unknown>[];
    plans: Record<string, unknown>[];
  }> {
    return apiRequest(`/masters${includeInactive ? '?all=true' : ''}`);
  },

  async getBillingWorkspace(): Promise<{
    transactions: TransactionRecord[];
    leads: CrmLead[];
    companies: Company[];
  }> {
    const [transactions, leads, companies] = await Promise.all([
      apiRequest<TransactionRecord[]>('/billing/transactions'),
      apiRequest<CrmLead[]>('/billing/leads'),
      apiRequest<Company[]>('/companies'),
    ]);
    return { transactions, leads, companies };
  },

  async listSupportTickets(): Promise<SupportTicket[]> {
    return apiRequest<SupportTicket[]>('/support/tickets');
  },

  async getPlatformSettings(): Promise<Record<string, unknown>> {
    return apiRequest<Record<string, unknown>>('/audit/settings');
  },

  async getDashboardSnapshot() {
    const results = await Promise.allSettled([
      apiRequest<{
        kpis: {
          totalUsers: number;
          blockedUsers: number;
          activeJobs: number;
          pendingJobs: number;
          totalApplications: number;
          pendingCompanies: number;
          openTickets: number;
          revenueInr: number;
        };
        jobsBySector: { sector: string; count: number }[];
        jobsByState: { state: string; count: number }[];
        recentAudits: AuditLogEntry[];
      }>('/admin/dashboard'),
      apiRequest<PaginatedResult<User>>('/users?limit=100'),
      apiRequest<Company[]>('/companies'),
      apiRequest<PaginatedResult<Job>>('/jobs?status=all&limit=100'),
      apiRequest<TransactionRecord[]>('/billing/transactions'),
      apiRequest<SupportTicket[]>('/support/tickets'),
      apiRequest<CrmLead[]>('/billing/leads'),
      apiRequest<BlacklistEntry[]>('/support/blacklist'),
      apiRequest<PaginatedResult<AuditLogEntry>>('/audit/logs?limit=100'),
      apiRequest<CmsSectionConfig[]>('/cms/sections'),
      apiRequest<PromoBannerConfig[]>('/cms/banners'),
      apiRequest<Record<string, unknown>>('/audit/settings'),
      apiRequest<BlogPost[]>('/cms/blogs?all=true'),
      apiRequest<CompanyReview[]>('/cms/reviews?all=true'),
      apiRequest<{
        districts: Record<string, unknown>[];
        sectors: Record<string, unknown>[];
        skills: Record<string, unknown>[];
        qualifications: Record<string, unknown>[];
        plans: Record<string, unknown>[];
      }>('/masters?all=true'),
    ]);

    const val = <T>(idx: number, fallback: T): T =>
      results[idx].status === 'fulfilled' ? (results[idx].value as T) : fallback;

    const dashboard = val(0, {
      kpis: {
        totalUsers: 0,
        blockedUsers: 0,
        activeJobs: 0,
        pendingJobs: 0,
        totalApplications: 0,
        pendingCompanies: 0,
        openTickets: 0,
        revenueInr: 0,
      },
      jobsBySector: [] as { sector: string; count: number }[],
      jobsByState: [] as { state: string; count: number }[],
      recentAudits: [] as AuditLogEntry[],
    });
    const usersRes = val(1, { items: [] as User[], total: 0, page: 1, totalPages: 1 });
    const companies = val(2, [] as Company[]);
    const jobsRes = val(3, { items: [] as Job[], total: 0, page: 1, totalPages: 1 });
    const transactions = val(4, [] as TransactionRecord[]);
    const tickets = val(5, [] as SupportTicket[]);
    const leads = val(6, [] as CrmLead[]);
    const blacklist = val(7, [] as BlacklistEntry[]);
    const auditRes = val(8, { items: [] as AuditLogEntry[], total: 0, page: 1, totalPages: 1 });
    const sections = val(9, [] as CmsSectionConfig[]);
    const banners = val(10, [] as PromoBannerConfig[]);
    const settings = val(11, {} as Record<string, unknown>);
    const blogs = val(12, [] as BlogPost[]);
    const reviews = val(13, [] as CompanyReview[]);
    const masters = val(14, {
      districts: [],
      sectors: [],
      skills: [],
      qualifications: [],
      plans: [],
    });

    return {
      kpis: dashboard.kpis,
      jobsBySector: dashboard.jobsBySector,
      jobsByState: dashboard.jobsByState,
      users: usersRes.items,
      companies,
      jobs: jobsRes.items,
      applications: [] as Application[],
      transactions,
      tickets,
      leads,
      blacklist,
      auditLogs: auditRes.items,
      cmsSections: sections,
      banners,
      blogs,
      reviews,
      masters,
      settings,
      featureFlags: (settings.featureFlags || {}) as FeatureFlags,
    };
  },

  async verifyCompany(
    companyId: string,
    status: VerificationStatus,
    notes: string,
    _actorEmail: string
  ) {
    return apiRequest(`/companies/${companyId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ status, notes }),
    });
  },

  async updateCompanyAdmin(companyId: string, patch: Partial<Company>) {
    return apiRequest(`/companies/${companyId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deleteUser(userId: string) {
    return apiRequest(`/users/${userId}`, { method: 'DELETE' });
  },

  async listUsers(params: { q?: string; role?: string; blocked?: string; page?: number; limit?: number }): Promise<PaginatedResult<User>> {
    return apiRequest(`/users${buildQuery(params as Record<string, unknown>)}`);
  },

  async listCandidatesAdmin(params?: { q?: string; district?: string; skill?: string }): Promise<User[]> {
    return apiRequest(`/users/candidates${buildQuery((params || {}) as Record<string, unknown>)}`);
  },

  async listResumes(params?: {
    category?: string;
    verificationStatus?: string;
    userId?: string;
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    items: (CandidateDocumentItem & { ownerName: string; ownerEmail: string; ownerRole: string })[];
    total: number;
    page: number;
    totalPages: number;
  }> {
    return apiRequest(`/admin/resumes${buildQuery((params || {}) as Record<string, unknown>)}`);
  },

  async verifyResume(id: string, verificationStatus: 'pending' | 'verified' | 'rejected') {
    return apiRequest(`/admin/resumes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    });
  },

  async deleteResume(id: string) {
    return apiRequest(`/admin/resumes/${id}`, { method: 'DELETE' });
  },

  async listSubscriptions(status = 'all'): Promise<(EmployerSubscriptionItem & { companyName: string })[]> {
    return apiRequest(`/admin/subscriptions?status=${encodeURIComponent(status)}`);
  },

  async grantSubscription(companyId: string, planId: string) {
    return apiRequest('/admin/subscriptions/grant', {
      method: 'POST',
      body: JSON.stringify({ companyId, planId }),
    });
  },

  async cancelSubscriptionAdmin(subscriptionId: string) {
    return apiRequest(`/admin/subscriptions/${subscriptionId}/cancel`, { method: 'POST' });
  },

  async getReports(days = 30): Promise<{
    days: number;
    revenueSummary: {
      paidCount: number;
      paidTotalInr: number;
      gstCollectedInr: number;
      refundedCount: number;
      refundedTotalInr: number;
    };
    districtBreakdown: { district: string; jobs: number; seekers: number }[];
    applicationFunnel: {
      applied: number;
      shortlisted: number;
      interview: number;
      selected: number;
      rejected: number;
    };
    supportSummary: {
      total: number;
      open: number;
      inProgress: number;
      resolved: number;
      fraudReports: number;
      grievances: number;
    };
  }> {
    return apiRequest(`/admin/reports?days=${days}`);
  },

  async listAuditLogs(params?: {
    actorEmail?: string;
    action?: string;
    targetType?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<AuditLogEntry>> {
    return apiRequest(`/audit/logs${buildQuery((params || {}) as Record<string, unknown>)}`);
  },

  async moderateJob(jobId: string, status: JobStatus, _actorEmail: string) {
    return apiRequest(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async updateJobAdmin(jobId: string, patch: Partial<Job>) {
    return apiRequest(`/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deleteJobAdmin(jobId: string) {
    return apiRequest(`/jobs/${jobId}`, { method: 'DELETE' });
  },

  async moderateReview(reviewId: string, moderationStatus: 'approved' | 'hidden' | 'pending') {
    return apiRequest(`/cms/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      body: JSON.stringify({ moderationStatus }),
    });
  },

  async createUser(payload: Record<string, unknown>) {
    return apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUserAdmin(userId: string, patch: Record<string, unknown>) {
    return apiRequest(`/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async toggleBlockUser(
    userId: string,
    blocked: boolean,
    reason: string,
    _actorEmail: string
  ) {
    return apiRequest(`/users/${userId}/block`, {
      method: 'POST',
      body: JSON.stringify({ blocked, reason }),
    });
  },

  async updateCms(
    sections: CmsSectionConfig[],
    banners: PromoBannerConfig[],
    _actorEmail: string
  ) {
    publicConfigCache = null;
    await apiRequest('/cms/sections', {
      method: 'PUT',
      body: JSON.stringify({ sections }),
    });
    await Promise.all(
      banners.map((b) =>
        apiRequest('/cms/banners', {
          method: 'POST',
          body: JSON.stringify(b),
        })
      )
    );
  },

  async upsertBanner(banner: Partial<PromoBannerConfig>) {
    publicConfigCache = null;
    return apiRequest('/cms/banners', {
      method: 'POST',
      body: JSON.stringify(banner),
    });
  },

  async deleteBanner(id: string) {
    publicConfigCache = null;
    return apiRequest(`/cms/banners/${id}`, { method: 'DELETE' });
  },

  async upsertBlog(blog: Partial<BlogPost> & { published?: boolean }) {
    publicConfigCache = null;
    return apiRequest('/cms/blogs', {
      method: 'POST',
      body: JSON.stringify(blog),
    });
  },

  async deleteBlog(id: string) {
    publicConfigCache = null;
    return apiRequest(`/cms/blogs/${id}`, { method: 'DELETE' });
  },

  async updateFeatureFlags(flags: FeatureFlags, _actorEmail: string) {
    publicConfigCache = null;
    return apiRequest('/audit/settings', {
      method: 'PATCH',
      body: JSON.stringify({ featureFlags: flags }),
    });
  },

  async updatePlatformSettings(patch: Record<string, unknown>) {
    return apiRequest('/audit/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async upsertMasterItem(item: Record<string, unknown>) {
    if (item.id) {
      return apiRequest(`/masters/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify(item),
      });
    }
    return apiRequest('/masters', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  async deleteMasterItem(id: string) {
    return apiRequest(`/masters/${id}`, { method: 'DELETE' });
  },

  async addBlacklist(
    entry: Omit<BlacklistEntry, 'id' | 'addedAt'>,
    _actorEmail: string
  ) {
    return apiRequest('/support/blacklist', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  },

  async removeBlacklist(id: string) {
    return apiRequest(`/support/blacklist/${id}`, { method: 'DELETE' });
  },

  async resolveTicket(
    ticketId: string,
    status: SupportTicket['status'],
    _actorEmail: string
  ) {
    return apiRequest(`/support/tickets/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async updateTicketAdmin(ticketId: string, patch: Record<string, unknown>) {
    return apiRequest(`/support/tickets/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async replyTicket(ticketId: string, body: string, isInternal = false) {
    return apiRequest(`/support/tickets/${ticketId}/replies`, {
      method: 'POST',
      body: JSON.stringify({ body, isInternal }),
    });
  },

  async updateTransactionRefund(
    txnId: string,
    action: 'approve_refund' | 'reject_refund' | 'issue_credit_note',
    reason: string
  ) {
    return apiRequest(`/billing/transactions/${txnId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ action, reason }),
    });
  },

  async updateCrmStage(leadId: string, stage: CrmLead['stage'], _actorEmail: string) {
    return apiRequest('/billing/leads', {
      method: 'POST',
      body: JSON.stringify({ id: leadId, stage }),
    });
  },

  async upsertCrmLead(lead: Record<string, unknown>) {
    return apiRequest('/billing/leads', {
      method: 'POST',
      body: JSON.stringify(lead),
    });
  },

  async broadcastNotification(_title: string, _body: string, _actorEmail: string) {
    return { ok: true };
  },
};

export const candidateService = {
  async getFullProfile(): Promise<{ user: User; documents: CandidateDocumentItem[] }> {
    return apiRequest('/candidate/profile');
  },

  async saveSection(
    profilePatch: Record<string, unknown>,
    userFields?: { name?: string; phone?: string }
  ): Promise<User> {
    return apiRequest('/candidate/profile/section', {
      method: 'PATCH',
      body: JSON.stringify({ profilePatch, userFields }),
    });
  },

  async saveResumes(resumes: unknown[]): Promise<User> {
    return apiRequest('/candidate/resumes', {
      method: 'PUT',
      body: JSON.stringify({ resumes }),
    });
  },

  async listDocuments(): Promise<CandidateDocumentItem[]> {
    return apiRequest('/candidate/documents');
  },

  async uploadDocument(payload: {
    name: string;
    category: CandidateDocumentItem['category'];
    mimeType: string;
    dataBase64: string;
    expiryDate?: string;
    sharedWithApplied?: boolean;
    companyId?: string;
    docType?: string;
  }): Promise<CandidateDocumentItem> {
    return apiRequest('/candidate/documents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateDocument(
    id: string,
    patch: Partial<Pick<CandidateDocumentItem, 'name' | 'category' | 'expiryDate' | 'sharedWithApplied'>>
  ): Promise<CandidateDocumentItem> {
    return apiRequest(`/candidate/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  async deleteDocument(id: string): Promise<void> {
    await apiRequest(`/candidate/documents/${id}`, { method: 'DELETE' });
  },

  async getSignedDownloadUrl(id: string): Promise<{ url: string; expiresAt: string }> {
    return apiRequest(`/candidate/documents/${id}/signed-url`);
  },

  async getPerformance(days: 7 | 30 | 90 = 7): Promise<import('../types').CandidatePerformanceData> {
    return apiRequest(`/candidate/performance?days=${days}`);
  },

  async refreshProfileFreshness(): Promise<{ ok: boolean; updatedAt: string; xpAwarded: number }> {
    return apiRequest('/candidate/performance/refresh-profile', { method: 'POST' });
  },

  async shareInterest(jobId: string): Promise<{ ok: boolean; alreadyInterested: boolean }> {
    return apiRequest('/candidate/performance/share-interest', {
      method: 'POST',
      body: JSON.stringify({ jobId }),
    });
  },
};

export interface ResdexSkillDetail {
  name: string;
  level?: string;
  category?: string;
  years?: number;
}

export interface ResdexCandidateSummary {
  id: string;
  name: string;
  avatarInitials: string;
  avatarColor: string;
  photoUrl?: string;
  headline: string;
  currentDesignation: string;
  currentCompany: string;
  employmentStatus: string;
  jobSearchStatus: string;
  seekerCategory?: string;
  trade?: string;
  experienceYears: number;
  currentDistrict: string;
  mandal?: string;
  preferredLocations: string[];
  preferredRoles?: string[];
  preferredSectors?: string[];
  preferredShift?: string;
  willingToRelocate?: boolean;
  currentSalary: number;
  expectedSalary: number;
  expectedSalaryMin?: number;
  expectedSalaryMax?: number;
  salaryPeriod?: string;
  noticePeriod: string;
  highestQualification: string;
  skills: string[];
  skillDetails?: ResdexSkillDetail[];
  languages?: string[];
  workMode: string;
  industry: string;
  hasDrivingLicence?: boolean;
  vehicleAvailable?: boolean;
  returningAfterBreak?: boolean;
  emailVerified?: boolean;
  certificationsCount?: number;
  completenessPercent: number;
  hasResume: boolean;
  updatedAt: string;
  matchScore?: number;
  matchBreakdown?: Record<string, number>;
  matchReasons?: string[];
}

export interface ResdexCandidateProfileResponse {
  candidate: ResdexCandidateFull;
  note: string;
  noteMeta?: { updatedAt: string; updatedByName: string } | null;
  folderIds: string[];
  companyVerified: boolean;
  companyApplications?: {
    id: string;
    jobId: string;
    jobTitle: string;
    stage: string;
    appliedAt: string;
  }[];
  teamActivity?: {
    action: string;
    jobId?: string;
    actorName: string;
    viewedAt: string;
  }[];
  matchAnalysis?: {
    jobId: string;
    jobTitle: string;
    score: number;
    breakdown: Record<string, number>;
    reasons: string[];
  } | null;
}

export interface ResdexCandidateFull extends ResdexCandidateSummary {
  state: string;
  memberSince?: string;
  summary: string;
  functionalArea: string;
  employmentType: string;
  languages: string[];
  badges?: string[];
  socialLinks?: {
    linkedinUrl?: string;
    githubUrl?: string;
    portfolioUrl?: string;
  };
  phone: string;
  email: string;
  contactUnlocked: boolean;
  workExperience: Record<string, unknown>[];
  educationList: Record<string, unknown>[];
  projects: Record<string, unknown>[];
  certificationsList: Record<string, unknown>[];
  achievements: Record<string, unknown>[];
  resumes: {
    id: string;
    name: string;
    sizeKb?: number;
    uploadedAt?: string;
    templateId?: string;
    isDefault?: boolean;
    hasBuilderData?: boolean;
  }[];
  defaultResumeTemplateId?: string;
  defaultResumeData?: import('../types').ResumeBuilderData;
  sharedDocuments?: {
    id: string;
    name: string;
    category: string;
    mimeType: string;
    sizeKb: number;
    verificationStatus: string;
    expiryDate?: string;
    uploadedAt: string;
  }[];
}

export interface RecruiterFolder {
  id: string;
  name: string;
  candidateIds: string[];
  createdAt: string;
}

export interface SavedSearchItem {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  createdAt: string;
}

export interface RecruiterAnalytics {
  dailySeries: { date: string; day: string; views: number; applies: number }[];
  funnel: {
    applied: number;
    viewed: number;
    shortlisted: number;
    interview: number;
    selected: number;
    rejected: number;
  };
  jobPerformance: {
    jobId: string;
    title: string;
    district: string;
    status: string;
    views: number;
    appliesCount: number;
    shortlistedCount: number;
    interviewCount: number;
    hiredCount: number;
    conversionRate: number;
  }[];
  teamActivity: {
    recruiterId: string;
    profileViews: number;
    resumeDownloads: number;
    shortlists: number;
    interviewsScheduled: number;
  }[];
  avgTimeToShortlistDays: number;
  totalInterviews: number;
}

export const recruiterService = {
  async getDashboardStats(): Promise<{
    discoverableCandidates: number;
    shortlistedCount: number;
    contactedCount: number;
    interviewsCount: number;
    recentViewsCount: number;
  }> {
    return apiRequest('/recruiter/dashboard-stats');
  },

  async getAnalytics(days = 7): Promise<RecruiterAnalytics> {
    return apiRequest(`/recruiter/analytics?days=${days}`);
  },

  async searchCandidates(filters: Record<string, unknown>): Promise<{
    items: ResdexCandidateSummary[];
    total: number;
    page: number;
    totalPages: number;
    companyVerified: boolean;
  }> {
    return apiRequest('/recruiter/candidates/search', {
      method: 'POST',
      body: JSON.stringify(filters),
    });
  },

  async getCandidateProfile(id: string, jobId?: string): Promise<ResdexCandidateProfileResponse> {
    const qs = jobId ? `?jobId=${encodeURIComponent(jobId)}` : '';
    return apiRequest(`/recruiter/candidates/${id}${qs}`);
  },

  async inviteCandidateToJob(
    candidateId: string,
    jobId: string
  ): Promise<{ ok: boolean; jobId: string; jobTitle: string }> {
    return apiRequest(`/recruiter/candidates/${candidateId}/invite`, {
      method: 'POST',
      body: JSON.stringify({ jobId }),
    });
  },

  async getJobRecommendations(jobId: string): Promise<{
    jobTitle: string;
    items: ResdexCandidateSummary[];
  }> {
    return apiRequest(`/recruiter/jobs/${jobId}/recommendations`);
  },

  async bulkShortlist(jobId: string, candidateIds: string[]): Promise<{ shortlisted: number }> {
    return apiRequest('/recruiter/candidates/bulk-shortlist', {
      method: 'POST',
      body: JSON.stringify({ jobId, candidateIds }),
    });
  },

  async listFolders(): Promise<RecruiterFolder[]> {
    return apiRequest('/recruiter/folders');
  },

  async createFolder(name: string): Promise<RecruiterFolder> {
    return apiRequest('/recruiter/folders', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  async toggleCandidateInFolder(folderId: string, candidateId: string): Promise<RecruiterFolder> {
    return apiRequest(`/recruiter/folders/${folderId}/candidates`, {
      method: 'POST',
      body: JSON.stringify({ candidateId }),
    });
  },

  async deleteFolder(folderId: string): Promise<void> {
    await apiRequest(`/recruiter/folders/${folderId}`, { method: 'DELETE' });
  },

  async saveNote(candidateId: string, note: string): Promise<void> {
    await apiRequest(`/recruiter/notes/${candidateId}`, {
      method: 'PUT',
      body: JSON.stringify({ note }),
    });
  },

  async listSavedSearches(): Promise<SavedSearchItem[]> {
    return apiRequest('/recruiter/saved-searches');
  },

  async createSavedSearch(name: string, filters: Record<string, unknown>): Promise<SavedSearchItem> {
    return apiRequest('/recruiter/saved-searches', {
      method: 'POST',
      body: JSON.stringify({ name, filters }),
    });
  },

  async deleteSavedSearch(id: string): Promise<void> {
    await apiRequest(`/recruiter/saved-searches/${id}`, { method: 'DELETE' });
  },

  async listRecentViews(): Promise<ResdexCandidateSummary[]> {
    return apiRequest('/recruiter/recent-views');
  },
};

export interface InterviewRecord {
  id: string;
  applicationId?: string;
  jobId: string;
  jobTitle: string;
  companyId: string;
  companyName: string;
  seekerId: string;
  seekerName: string;
  recruiterId: string;
  recruiterName: string;
  scheduledAt: string;
  durationMinutes: number;
  mode: 'video' | 'phone' | 'in_person';
  locationOrLink: string;
  status: 'scheduled' | 'confirmed' | 'reschedule_requested' | 'completed' | 'cancelled';
  outcome: 'pending' | 'selected' | 'next_round' | 'rejected';
  notes: string;
}

export const interviewsService = {
  async list(): Promise<InterviewRecord[]> {
    return apiRequest('/interviews');
  },
  async create(payload: {
    applicationId?: string;
    jobId: string;
    seekerId: string;
    scheduledAt: string;
    durationMinutes?: number;
    mode: 'video' | 'phone' | 'in_person';
    locationOrLink?: string;
    notes?: string;
  }): Promise<InterviewRecord> {
    return apiRequest('/interviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async update(
    id: string,
    patch: Partial<Pick<InterviewRecord, 'status' | 'outcome' | 'scheduledAt' | 'mode' | 'locationOrLink' | 'notes'>>
  ): Promise<InterviewRecord> {
    return apiRequest(`/interviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
};

export interface RecruiterTeamMember {
  id?: string;
  userId?: string;
  name?: string;
  email: string;
  role: 'owner' | 'recruiter' | 'viewer';
  permissions?: {
    canPostJobs: boolean;
    canSearchCandidates: boolean;
    canDownloadResumes: boolean;
    canScheduleInterviews: boolean;
  };
  status?: string;
}

export const recruitersTeamService = {
  async list(): Promise<{ companyId: string; companyName: string; members: RecruiterTeamMember[] }> {
    return apiRequest('/recruiters');
  },
  async invite(payload: {
    name?: string;
    email: string;
    teamRole: 'owner' | 'recruiter' | 'viewer';
    permissions?: RecruiterTeamMember['permissions'];
  }): Promise<{ member: RecruiterTeamMember; members: RecruiterTeamMember[] }> {
    return apiRequest('/recruiters', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async update(memberId: string, patch: Partial<RecruiterTeamMember>): Promise<{ members: RecruiterTeamMember[] }> {
    return apiRequest(`/recruiters/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },
  async remove(memberId: string): Promise<{ members: RecruiterTeamMember[] }> {
    return apiRequest(`/recruiters/${memberId}`, { method: 'DELETE' });
  },
};

export const resumesService = {
  async uploadResume(file: File, isDefault = true): Promise<{ document: CandidateDocumentItem; resume: unknown }> {
    const form = new FormData();
    form.append('file', file);
    form.append('isDefault', String(isDefault));
    return apiRequest('/resumes/upload', {
      method: 'POST',
      body: form,
    });
  },
  getDownloadPath(resumeId: string): string {
    return `/api/v1/resumes/${encodeURIComponent(resumeId)}`;
  },
  async downloadResume(resumeId: string, fallbackName = 'resume.pdf'): Promise<void> {
    const token = getAuthToken();
    const res = await fetch(`/api/v1/resumes/${encodeURIComponent(resumeId)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      let msg = `Download failed (${res.status})`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body?.error) msg = body.error;
      } catch {
        // ignore parse error
      }
      throw new Error(msg);
    }
    const contentType = res.headers.get('content-type') || '';
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    if (contentType.includes('text/html')) {
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },
  async deleteResume(resumeId: string): Promise<void> {
    await apiRequest(`/resumes/${resumeId}`, { method: 'DELETE' });
  },
};
