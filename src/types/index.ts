export type Language = 'en' | 'te';

export type UserRole = 'jobseeker' | 'employer' | 'agency' | 'admin';

export type AdminSubRole =
  | 'super_admin'
  | 'moderator'
  | 'content_editor'
  | 'support_agent'
  | 'finance'
  | 'sales_manager';

export type EmployerTeamRole = 'owner' | 'recruiter' | 'viewer';

export type VerificationStatus = 'pending' | 'approved' | 'needs_info' | 'rejected';

export type JobStatus =
  | 'active'
  | 'pending_review'
  | 'paused'
  | 'expired'
  | 'draft'
  | 'closed'
  | 'rejected';

export type JobType =
  | 'full-time'
  | 'part-time'
  | 'contract'
  | 'internship'
  | 'daily-wage'
  | 'apprenticeship';

export type WorkMode = 'onsite' | 'remote' | 'hybrid';

export type QualificationLevel =
  | '10th'
  | 'Intermediate'
  | 'ITI'
  | 'Diploma'
  | 'Degree'
  | 'PG';

export type ApplicationStatus =
  | 'applied'
  | 'viewed'
  | 'shortlisted'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';

export type SectorId =
  | 'it-software'
  | 'banking-finance'
  | 'healthcare-pharma'
  | 'education'
  | 'engineering'
  | 'manufacturing'
  | 'sales-marketing'
  | 'bpo-kpo'
  | 'government'
  | 'construction-real-estate'
  | 'logistics-transport'
  | 'hospitality'
  | 'retail-ecommerce'
  | 'hr-admin'
  | 'overseas'
  | 'skilled-unskilled';

export interface Sector {
  id: SectorId;
  nameEn: string;
  nameTe: string;
  iconName: string;
  colorClass: string;
  descriptionEn: string;
  descriptionTe: string;
}

export interface District {
  id: string;
  nameEn: string;
  nameTe: string;
  state: 'AP' | 'TS';
  mandals: string[];
}

export interface ConsentRecord {
  termsAcceptedAt?: string;
  privacyAcceptedAt?: string;
  marketingOptIn: boolean;
  marketingUpdatedAt?: string;
}

export interface SessionInfo {
  id: string;
  device: string;
  location: string;
  lastActiveAt: string;
  current?: boolean;
}

export interface ResumeFile {
  id: string;
  name: string;
  sizeKb: number;
  uploadedAt: string;
  isDefault: boolean;
  templateId?: string;
  data?: ResumeBuilderData;
}

export interface ResumeBuilderData {
  fullName: string;
  phone: string;
  email: string;
  district: string;
  headline: string;
  summary: string;
  experience: { role: string; company: string; duration: string; details: string }[];
  education: { degree: string; institution: string; year: string }[];
  skills: string[];
  languages: string[];
  sectionOrder: ('summary' | 'experience' | 'education' | 'skills' | 'languages')[];
}

export interface SeekerProfile {
  headline: string;
  headlineTe?: string;
  seekerCategory: 'fresher' | 'experienced' | 'returning' | 'blue_collar';
  trade?: string;
  qualification: QualificationLevel;
  experienceYears: number;
  currentDistrict: string;
  mandal?: string;
  preferredDistricts: string[];
  preferredSectors: SectorId[];
  skills: { name: string; level: 'beginner' | 'intermediate' | 'expert' }[];
  languages: string[];
  certifications: string[];
  expectedSalaryMin: number;
  expectedSalaryMax: number;
  noticePeriod: 'Immediate' | '15 Days' | '30 Days' | '60 Days';
  hasDrivingLicence: boolean;
  returningAfterBreak: boolean;
  privacyMode: 'all' | 'applied_only' | 'hidden';
  hiddenCompanyIds: string[];
  blockedCompanyIds: string[];
  onboardingCompleted: boolean;
  xp: number;
  streakDays: number;
  badges: string[];
  vaultDocuments: { id: string; label: string; sharedWithApplied: boolean; uploadedAt: string }[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  adminSubRole?: AdminSubRole;
  employerTeamRole?: EmployerTeamRole;
  companyId?: string;
  isAgency?: boolean;
  avatarInitials: string;
  avatarColor: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  blocked: boolean;
  blockedReason?: string;
  createdAt: string;
  consent: ConsentRecord;
  sessions: SessionInfo[];
  profile?: SeekerProfile;
  resumes?: ResumeFile[];
  savedJobIds?: string[];
  recentlyViewedJobIds?: string[];
  followedCompanyIds?: string[];
}

export interface Company {
  id: string;
  name: string;
  nameTe?: string;
  sector: SectorId;
  size: '1-10' | '11-50' | '51-200' | '201-1000' | '1000+';
  state: 'AP' | 'TS';
  district: string;
  address: string;
  website?: string;
  description: string;
  descriptionTe?: string;
  perks: string[];
  logoInitials: string;
  logoColor: string;
  rating: number;
  reviewCount: number;
  verified: boolean;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  trustScore: number;
  womenSafeWorkplace: boolean;
  gstNumber?: string;
  cinNumber?: string;
  panNumber?: string;
  isAgency?: boolean;
  clientNames?: string[];
  plan: 'free' | 'growth' | 'enterprise';
  credits: number;
  createdAt: string;
}

export interface ScreeningQuestion {
  id: string;
  question: string;
  type: 'yes_no' | 'text';
  mustHaveAnswer?: string;
}

export interface Job {
  id: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  title: string;
  titleTe: string;
  sector: SectorId;
  roleCategory: string;
  district: string;
  mandal?: string;
  state: 'AP' | 'TS';
  workMode: WorkMode;
  jobType: JobType;
  qualification: QualificationLevel;
  experienceMin: number;
  experienceMax: number;
  salaryMin: number; // monthly INR
  salaryMax: number; // monthly INR
  salaryPeriod: 'monthly' | 'daily' | 'yearly';
  vacancies: number;
  skills: string[];
  description: string;
  descriptionTe: string;
  fresherFriendly: boolean;
  womenFriendly: boolean;
  isWalkIn: boolean;
  walkInDetails?: {
    date: string;
    time: string;
    venue: string;
    contactPerson: string;
  };
  isOverseas: boolean;
  overseasDetails?: {
    country: string;
    meaLicenceNo: string;
    visaSponsored: boolean;
  };
  isGovernment: boolean;
  tier: 'free' | 'standard' | 'featured';
  status: JobStatus;
  spamRiskSignals: string[];
  screeningQuestions: ScreeningQuestion[];
  postedAt: string;
  expiresAt: string;
  views: number;
  appliesCount: number;
  confidential?: boolean;
  clientLabel?: string;
}

export interface ApplicationTimelineEvent {
  status: ApplicationStatus;
  label: string;
  at: string;
  note?: string;
}

export interface Application {
  id: string;
  jobId: string;
  jobTitle: string;
  companyId: string;
  companyName: string;
  seekerId: string;
  seekerName: string;
  seekerPhone: string;
  seekerDistrict: string;
  seekerSkills: string[];
  resumeId: string;
  resumeName: string;
  coverNote?: string;
  screeningAnswers: Record<string, string>;
  matchScore: number;
  status: ApplicationStatus;
  employerNotes?: string;
  employerTags?: string[];
  interviewSlot?: {
    date: string;
    time: string;
    mode: 'In-person' | 'Video' | 'Phone';
    locationOrLink: string;
  };
  timeline: ApplicationTimelineEvent[];
  appliedAt: string;
  updatedAt: string;
}

export interface JobAlert {
  id: string;
  userId: string;
  title: string;
  keywords: string;
  district?: string;
  sector?: SectorId;
  frequency: 'instant' | 'daily' | 'weekly';
  channels: {
    email: boolean;
    inApp: boolean;
    sms: boolean;
    whatsapp: boolean;
  };
  active: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'application' | 'alert' | 'interview' | 'system' | 'promo';
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface MessageThread {
  id: string;
  jobId: string;
  jobTitle: string;
  employerUserId: string;
  employerName: string;
  companyName: string;
  seekerId: string;
  seekerName: string;
  blocked: boolean;
  messages: {
    id: string;
    senderId: string;
    senderRole: 'employer' | 'jobseeker';
    text: string;
    sentAt: string;
  }[];
}

export interface WalkInEvent {
  id: string;
  title: string;
  titleTe: string;
  companyId: string;
  companyName: string;
  verified: boolean;
  type: 'walk-in' | 'campus-drive' | 'job-fair';
  district: string;
  state: 'AP' | 'TS';
  venue: string;
  date: string;
  time: string;
  roles: string[];
  qualification: QualificationLevel;
  salaryRange: string;
  status: 'approved' | 'pending';
}

export interface GovtNotification {
  id: string;
  title: string;
  titleTe: string;
  department: string;
  category:
    | 'Latest'
    | 'Central'
    | 'State'
    | 'Banking'
    | 'Railway'
    | 'Police'
    | 'Teaching'
    | 'PSU';
  stateScope: 'AP' | 'TS' | 'All India';
  vacancies: number;
  qualification: string;
  lastDate: string;
  updateType: 'Notification' | 'Admit Card' | 'Result' | 'Exam Date';
  officialUrl: string;
  summary: string;
}

export interface BlogPost {
  id: string;
  title: string;
  titleTe: string;
  category: 'Career Advice' | 'Telugu States Hiring' | 'Interview Tips' | 'Blue-Collar & ITI' | 'Women Returners';
  readTimeMin: number;
  author: string;
  publishedAt: string;
  excerpt: string;
  content: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface QuizTopic {
  id: string;
  title: string;
  titleTe: string;
  tags: string[];
  startedCount: string;
  durationMin: number;
  questions: QuizQuestion[];
}

export interface ContestOrSession {
  id: string;
  kind: 'contest' | 'session';
  title: string;
  titleTe: string;
  organizer: string;
  dateLabel: string;
  closesIn: string;
  tags: string[];
  participantsCount: number;
  registered?: boolean;
  recordingAvailable?: boolean;
  speaker?: string;
}

export interface RoleExplorerItem {
  id: string;
  title: string;
  titleTe: string;
  track: 'Degree / IT' | 'ITI / Diploma' | '10th / Inter' | 'Banking & Commerce';
  avgSalary: string;
  keySkills: string[];
  openJobsCount: number;
  hiringCompanyIds: string[];
}

export interface CompanyReview {
  id: string;
  companyId: string;
  authorName: string;
  role: string;
  rating: number;
  pros: string;
  cons: string;
  createdAt: string;
}

export interface InterviewExperience {
  id: string;
  companyName: string;
  role: string;
  difficulty: 'Easy' | 'Moderate' | 'Hard';
  outcome: 'Selected' | 'In Process' | 'Not Selected';
  roundsSummary: string;
  tips: string;
  status: 'approved' | 'pending';
  createdAt: string;
}

export interface CmsSectionConfig {
  id: string;
  label: string;
  visible: boolean;
  order: number;
}

export interface PromoBannerConfig {
  id: string;
  placement: 'top_strip' | 'hero_sponsored';
  titleEn: string;
  titleTe: string;
  ctaTextEn: string;
  ctaTextTe: string;
  ctaLink: string;
  deadlineText?: string;
  active: boolean;
  impressions: number;
  clicks: number;
}

export interface FeatureFlags {
  prepareSection: boolean;
  aiTools: boolean;
  overseasJobs: boolean;
  walkIns: boolean;
  dailyWageHub: boolean;
  referralProgram: boolean;
  maintenanceMode: boolean;
  liteModeDefault: boolean;
}

export interface SupportTicket {
  id: string;
  userId?: string;
  email: string;
  category: 'support' | 'abuse_report' | 'grievance' | 'fraud_report';
  subject: string;
  description: string;
  targetJobId?: string;
  status: 'open' | 'investigating' | 'resolved';
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  companyId: string;
  companyName: string;
  planName: string;
  amountInr: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalInr: number;
  gstin?: string;
  couponCode?: string;
  status: 'paid' | 'refunded' | 'credit_note';
  createdAt: string;
}

export interface CrmLead {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  city: string;
  stage: 'New' | 'Contacted' | 'Proposal' | 'Won' | 'Lost';
  estimatedValueInr: number;
  notes: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  beforeSummary?: string;
  afterSummary?: string;
  at: string;
}

export interface BlacklistEntry {
  id: string;
  type: 'phone' | 'email' | 'keyword' | 'company';
  value: string;
  reason: string;
  addedAt: string;
}
