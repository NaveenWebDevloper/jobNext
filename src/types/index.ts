export type Language = 'en' | 'te';

export type UserRole = 'jobseeker' | 'employer' | 'agency' | 'recruiter' | 'admin';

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

export interface ResumeVersion {
  id: string;
  label: string;
  savedAt: string;
  data: ResumeBuilderData;
}

export interface ResumeFile {
  id: string;
  name: string;
  sizeKb: number;
  uploadedAt: string;
  updatedAt?: string;
  isDefault: boolean;
  templateId?: string;
  data?: ResumeBuilderData;
  versions?: ResumeVersion[];
}

export interface WorkExperienceItem {
  id: string;
  companyName: string;
  designation: string;
  employmentType: 'full-time' | 'part-time' | 'contract' | 'internship' | 'freelance';
  industry: string;
  startMonthYear: string;
  endMonthYear?: string;
  currentlyWorking: boolean;
  responsibilities: string;
  achievements?: string;
  skillsUsed: string[];
}

export interface EducationItem {
  id: string;
  qualification: '10th' | 'Intermediate' | 'Diploma' | 'ITI' | 'Graduation' | 'Postgraduation' | 'Other';
  degree: string;
  specialization: string;
  institution: string;
  location: string;
  courseType: 'Full-time' | 'Part-time' | 'Distance';
  startYear: string;
  passingYear: string;
  score: string;
  status: 'Pursuing' | 'Completed';
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  technologies: string[];
  startDate: string;
  endDate?: string;
  githubUrl?: string;
  liveUrl?: string;
  attachmentName?: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuingOrg: string;
  issueDate: string;
  expiryDate?: string;
  credentialId?: string;
  certificateUrl?: string;
  fileName?: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  date: string;
  issuingOrg?: string;
}

export interface CandidateSkillItem {
  name: string;
  level: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  category?: 'technical' | 'soft' | 'tools' | 'trade' | 'industry';
  years?: number;
  lastUsed?: string;
}

export interface CandidatePersonalInfo {
  dob?: string;
  gender?: string;
  alternatePhone?: string;
  currentCity?: string;
  state?: 'AP' | 'TS' | string;
  district?: string;
  pincode?: string;
  address?: string;
  hideAddress?: boolean;
  hidePhone?: boolean;
  hideEmail?: boolean;
}

export interface CandidateProfessionalInfo {
  summary?: string;
  employmentStatus?: 'fresher' | 'employed' | 'unemployed' | 'serving_notice' | 'freelancer';
  totalExperienceMonths?: number;
  currentCompany?: string;
  currentDesignation?: string;
  currentSalary?: number;
  expectedSalary?: number;
  industry?: string;
  functionalArea?: string;
  employmentType?: 'full-time' | 'part-time' | 'contract' | 'internship' | 'daily-wage';
}

export interface CandidateJobPreferences {
  preferredRoles?: string[];
  preferredIndustries?: string[];
  preferredLocations?: string[];
  employmentType?: string;
  workMode?: 'onsite' | 'remote' | 'hybrid';
  expectedSalary?: number;
  salaryPeriod?: 'hourly' | 'daily' | 'monthly' | 'annual';
  willingToRelocate?: boolean;
  preferredShift?: 'day' | 'night' | 'flexible';
  jobSearchStatus?: 'actively_looking' | 'open_to_offers' | 'not_looking';
  trade?: string;
  wageExpectation?: number;
  hasDrivingLicence?: boolean;
  vehicleAvailable?: boolean;
}

export interface CandidatePrivacySettings {
  profileVisibility?: 'all' | 'applied_only' | 'hidden';
  showPhone?: boolean;
  showEmail?: boolean;
  showResume?: boolean;
  allowDocumentSharing?: boolean;
}

export interface CandidateDocumentItem {
  id: string;
  userId: string;
  name: string;
  category:
    | 'identity'
    | 'education'
    | 'employment'
    | 'certification'
    | 'licence'
    | 'resume'
    | 'other';
  mimeType: string;
  sizeKb: number;
  expiryDate?: string;
  verificationStatus: 'unverified' | 'pending' | 'verified';
  sharedWithApplied: boolean;
  uploadedAt: string;
}

export type ResumeSectionId =
  | 'summary'
  | 'experience'
  | 'education'
  | 'projects'
  | 'certifications'
  | 'skills'
  | 'languages';

export interface ResumeExperienceItem {
  id?: string;
  role: string;
  company: string;
  location?: string;
  duration: string;
  details: string;
}

export interface ResumeEducationItem {
  id?: string;
  degree: string;
  institution: string;
  location?: string;
  year: string;
  score?: string;
}

export interface ResumeProjectItem {
  id?: string;
  title: string;
  technologies: string[];
  link?: string;
  details: string;
}

export interface ResumeCertificationItem {
  id?: string;
  name: string;
  issuer: string;
  year: string;
}

export interface ResumeBuilderData {
  fullName: string;
  phone: string;
  email: string;
  district: string;
  headline: string;
  summary: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  photoUrl?: string;
  showPhoto?: boolean;
  accentColor?: string;
  themeId?: string;
  fontPairingId?: string;
  headingCase?: 'uppercase' | 'title';
  photoShape?: 'circle' | 'rounded' | 'square';
  skillStyle?: 'pills' | 'grid3' | 'dots' | 'plain';
  fontScale?: 'compact' | 'standard' | 'comfortable';
  isPublic?: boolean;
  publicSlug?: string;
  experience: ResumeExperienceItem[];
  education: ResumeEducationItem[];
  projects?: ResumeProjectItem[];
  certifications?: ResumeCertificationItem[];
  skills: string[];
  languages: string[];
  sectionOrder: ResumeSectionId[];
  hiddenSections?: ResumeSectionId[];
}

export interface SeekerProfile {
  headline: string;
  headlineTe?: string;
  photoUrl?: string;
  updatedAt?: string;
  seekerCategory: 'fresher' | 'experienced' | 'returning' | 'blue_collar';
  trade?: string;
  qualification: QualificationLevel;
  experienceYears: number;
  currentDistrict: string;
  mandal?: string;
  preferredDistricts: string[];
  preferredSectors: SectorId[];
  skills: CandidateSkillItem[];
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
  personalInfo?: CandidatePersonalInfo;
  professionalInfo?: CandidateProfessionalInfo;
  workExperience?: WorkExperienceItem[];
  educationList?: EducationItem[];
  projects?: ProjectItem[];
  certificationsList?: CertificationItem[];
  achievements?: AchievementItem[];
  jobPreferences?: CandidateJobPreferences;
  privacySettings?: CandidatePrivacySettings;
}

export interface NotificationPreferences {
  inApp: boolean;
  email: boolean;
  browserPush: boolean;
  soundEnabled: boolean;
  categories: {
    applications: boolean;
    interviews: boolean;
    messages: boolean;
    jobAlerts: boolean;
    profileViews: boolean;
    billing: boolean;
    security: boolean;
    system: boolean;
  };
}

export interface CompanyVerificationDoc {
  id: string;
  documentId?: string;
  name: string;
  docType?: string;
  uploadedAt: string;
}

export interface CompanyStatusSummary {
  id: string;
  name: string;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  onboardingSubmitted: boolean;
  onboardingSubmittedAt?: string;
  gstin?: string;
  cin?: string;
  pan?: string;
  verificationDocs?: CompanyVerificationDoc[];
}

export interface TourProgress {
  completedTours: string[];
  dismissedCoachMarks: string[];
  skippedAll?: boolean;
  checklistDismissed?: boolean;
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
  companyStatus?: CompanyStatusSummary | null;
  isAgency?: boolean;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  blocked: boolean;
  blockedReason?: string;
  createdAt: string;
  consent: ConsentRecord;
  notificationPreferences?: NotificationPreferences;
  tourProgress?: TourProgress;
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
  tagline?: string;
  services?: string[];
  description: string;
  descriptionTe?: string;
  perks: string[];
  isFeatured?: boolean;
  featuredOrder?: number;
  logoInitials: string;
  logoColor: string;
  logoUrl?: string;
  rating: number;
  reviewCount: number;
  verified: boolean;
  verificationStatus: VerificationStatus;
  verificationNotes?: string;
  onboardingSubmitted?: boolean;
  onboardingSubmittedAt?: string;
  verificationDocs?: CompanyVerificationDoc[];
  trustScore: number;
  womenSafeWorkplace: boolean;
  gstNumber?: string;
  gstin?: string;
  cinNumber?: string;
  cin?: string;
  panNumber?: string;
  pan?: string;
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
  companyLogoInitials?: string;
  companyLogoColor?: string;
  companyLogoUrl?: string;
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
  recruiterRating?: number;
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
  type: 'application' | 'job' | 'system' | 'message' | 'interview' | 'alert' | 'promo';
  eventKey?: string;
  priority?: 'normal' | 'high';
  soundCue?: 'default' | 'success' | 'alert';
  link?: string;
  read: boolean;
  readAt?: string;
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
  lastMessageAt?: string;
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

export type BannerPlacement =
  | 'top_strip'
  | 'hero_sponsored'
  | 'partner_spotlight'
  | 'public_inline';

export interface PromoBannerConfig {
  id: string;
  placement: BannerPlacement;
  titleEn: string;
  titleTe: string;
  subtitleEn?: string;
  subtitleTe?: string;
  ctaLabel?: string;
  ctaTextEn?: string;
  ctaTextTe?: string;
  ctaLink: string;
  deadlineText?: string;
  bgColor?: string;
  imageUrl?: string;
  logoUrl?: string;
  targetCompanyId?: string;
  isAdvertisement?: boolean;
  advertiserName?: string;
  startsAt?: string;
  endsAt?: string;
  startAt?: string;
  endAt?: string;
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
  paidPlans: boolean;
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

export interface PerformanceTip {
  id: string;
  status: 'done' | 'action' | 'waiting';
  title: string;
  subtitle: string;
  actionLabel?: string;
  link?: string;
  canRefresh?: boolean;
}

export interface EarlyAccessRoleItem {
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  companyRating: number;
  companySize: string;
  companyLogoUrl?: string;
  companyLogoInitials: string;
  companyLogoColor: string;
  sector: string;
  district: string;
  state: string;
  experienceMin: number;
  experienceMax: number;
  salaryMin: number;
  salaryMax: number;
  salaryPeriod: string;
  postedAt: string;
  matchScore: number;
  alreadyInterested: boolean;
}

export interface CandidatePerformanceData {
  summary90d: {
    searchAppearances: number;
    recruiterActions: number;
    breakdown: {
      profileViews: number;
      resumeDownloads: number;
      shortlists: number;
      recruiterMessages: number;
      contacts: number;
    };
  };
  window: {
    days: 7 | 30 | 90;
    searchAppearances: number;
    prevSearchAppearances: number;
    deltaPercent: number;
    recruiterActions: number;
    series: {
      date: string;
      label: string;
      searchAppearances: number;
      recruiterActions: number;
    }[];
  };
  activity: {
    score: number;
    level: 'LOW' | 'MEDIUM' | 'HIGH';
    profileAgeDays: number | null;
    breakdown?: {
      profileReadiness: { score: number; max: number };
      engagement: { score: number; max: number };
      login: { score: number; max: number };
      visibility: { score: number; max: number };
      responsiveness: { score: number; max: number };
    };
    tips: PerformanceTip[];
  };
  completeness: {
    percent: number;
    nextSteps: { id: string; label: string; boost: number }[];
    checklist: { id: string; label: string; completed: boolean; boost: number }[];
  };
  topInsights: {
    companies: {
      companyId: string;
      companyName: string;
      count: number;
      logoInitials: string;
      logoColor: string;
    }[];
    keywords: { keyword: string; count: number }[];
  };
  recentActivity: {
    id: string;
    action: string;
    companyId: string;
    companyName: string;
    companyLogoInitials: string;
    companyLogoColor: string;
    keywords?: string;
    viewedAt: string;
  }[];
  earlyAccessRoles: EarlyAccessRoleItem[];
}

export interface JobPipelineSummary {
  id: string;
  title: string;
  sector: string;
  district: string;
  state: string;
  status: string;
  postedAt: string;
  salaryMin: number;
  salaryMax: number;
  salaryPeriod: 'monthly' | 'daily' | 'yearly';
  experienceMin: number;
  experienceMax: number;
  openings: number;
  views: number;
  savedCount: number;
  appliesCount: number;
  conversionRate: number;
  stages: {
    applied: number;
    viewed: number;
    shortlisted: number;
    interview: number;
    selected: number;
    rejected: number;
  };
}

export interface EnrichedPipelineCandidate {
  id: string;
  name: string;
  headline: string;
  avatarUrl?: string;
  avatarInitials: string;
  avatarColor: string;
  district: string;
  state: string;
  qualification: string;
  experienceYears: number;
  noticePeriod: string;
  expectedSalaryMin: number;
  expectedSalaryMax: number;
  languages: string[];
  skills: string[];
  workExperience: {
    title?: string;
    role?: string;
    company?: string;
    companyName?: string;
    duration?: string;
    startDate?: string;
    endDate?: string;
    current?: boolean;
    description?: string;
  }[];
  educationList: {
    degree?: string;
    qualification?: string;
    institution?: string;
    year?: string;
    score?: string;
  }[];
  resumesCount: number;
  lastActiveAt?: string;
  email?: string;
  phone?: string;
  contactMaskedReason?: string;
}

export interface EnrichedPipelineApplication extends Application {
  matchedSkills: string[];
  missingSkills: string[];
  nextInterview?: {
    id: string;
    scheduledAt: string;
    mode: string;
    locationOrLink?: string;
    status: string;
  } | null;
  candidate: EnrichedPipelineCandidate | null;
}

export interface EmployerPipelineResponse {
  companyVerified: boolean;
  selectedJobId: string | null;
  jobsSummary: JobPipelineSummary[];
  applications: EnrichedPipelineApplication[];
}
