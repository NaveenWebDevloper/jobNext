import { computeProfileCompleteness } from '../../../src/utils/domainLogic';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import { ApplicationModel } from '../applications/application.model';
import { CompanyModel } from '../companies/company.model';
import { InterviewModel } from '../interviews/interview.model';
import { JobModel } from '../jobs/job.model';
import { emailTemplates } from '../notifications/emailTemplates';
import { notificationService } from '../notifications/notification.service';
import { CandidateDocumentModel } from '../users/candidateDocument.model';
import { UserModel } from '../users/user.model';
import { buildBooleanMatcher } from './booleanParser';
import {
  CandidateViewLogModel,
  RecruiterFolderModel,
  RecruiterNoteModel,
  SavedSearchModel,
} from './recruiter.model';

export interface ResdexSearchFilters {
  keywords?: string;
  designation?: string;
  expMin?: number;
  expMax?: number;
  currentLocation?: string;
  preferredLocation?: string;
  currentSalaryMin?: number;
  currentSalaryMax?: number;
  expectedSalaryMin?: number;
  expectedSalaryMax?: number;
  noticePeriod?: string;
  qualification?: string;
  specialization?: string;
  currentCompany?: string;
  previousCompany?: string;
  industry?: string;
  functionalArea?: string;
  employmentType?: string;
  workMode?: string;
  jobSearchStatus?: string;
  skills?: string[];
  updatedWithinDays?: number;
  page?: number;
  limit?: number;
}

function buildSearchableText(u: Record<string, unknown>): string {
  const p = (u.profile as Record<string, unknown>) || {};
  const prof = (p.professionalInfo as Record<string, unknown>) || {};
  const skills = Array.isArray(p.skills)
    ? p.skills.map((s) => (typeof s === 'string' ? s : (s as Record<string, unknown>).name || '')).join(' ')
    : '';
  const exps = Array.isArray(p.workExperience)
    ? p.workExperience
        .map((e) => {
          const ex = e as Record<string, unknown>;
          return `${ex.companyName || ''} ${ex.designation || ''} ${ex.responsibilities || ''} ${(ex.skillsUsed as string[] || []).join(' ')}`;
        })
        .join(' ')
    : '';
  const edus = Array.isArray(p.educationList)
    ? p.educationList
        .map((e) => {
          const ed = e as Record<string, unknown>;
          return `${ed.qualification || ''} ${ed.degree || ''} ${ed.specialization || ''} ${ed.institution || ''}`;
        })
        .join(' ')
    : '';
  const projs = Array.isArray(p.projects)
    ? p.projects
        .map((pr) => {
          const pj = pr as Record<string, unknown>;
          return `${pj.title || ''} ${pj.description || ''} ${(pj.technologies as string[] || []).join(' ')}`;
        })
        .join(' ')
    : '';

  return [
    u.name,
    p.headline,
    p.trade,
    prof.summary,
    prof.currentCompany,
    prof.currentDesignation,
    prof.industry,
    prof.functionalArea,
    skills,
    exps,
    edus,
    projs,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function sanitizeCandidateSummary(u: Record<string, unknown>, companyVerified: boolean) {
  const p = (u.profile as Record<string, unknown>) || {};
  const prof = (p.professionalInfo as Record<string, unknown>) || {};
  const jp = (p.jobPreferences as Record<string, unknown>) || {};
  const ps = (p.privacySettings as Record<string, unknown>) || {};
  const pi = (p.personalInfo as Record<string, unknown>) || {};

  const completeness = computeProfileCompleteness(u as never);
  const showResume = companyVerified && (ps.showResume !== false);
  const resumes = Array.isArray(u.resumes) ? u.resumes : [];

  const eduList = Array.isArray(p.educationList) ? (p.educationList as Record<string, unknown>[]) : [];
  const topEdu = eduList[0];
  const rawSkills = Array.isArray(p.skills) ? p.skills : [];
  const skillDetails = rawSkills
    .map((s) => {
      if (typeof s === 'string') return { name: s };
      const obj = s as Record<string, unknown>;
      return {
        name: String(obj.name || ''),
        level: obj.level ? String(obj.level) : undefined,
        category: obj.category ? String(obj.category) : undefined,
        years: typeof obj.years === 'number' ? obj.years : undefined,
      };
    })
    .filter((s) => s.name);

  return {
    id: String(u.id),
    name: String(u.name || 'Candidate'),
    avatarInitials: String(u.avatarInitials || 'CN'),
    avatarColor: String(u.avatarColor || '#0052CC'),
    photoUrl: (p.photoUrl as string) || (u.avatarUrl as string) || undefined,
    headline: String(p.headline || ''),
    currentDesignation: String(prof.currentDesignation || ''),
    currentCompany: String(prof.currentCompany || ''),
    employmentStatus: String(prof.employmentStatus || (p.seekerCategory === 'fresher' ? 'fresher' : 'employed')),
    jobSearchStatus: String(jp.jobSearchStatus || 'actively_looking'),
    seekerCategory: String(p.seekerCategory || ''),
    trade: String(p.trade || jp.trade || ''),
    experienceYears: Number(p.experienceYears || 0),
    currentDistrict: String(pi.currentCity || p.currentDistrict || 'Hyderabad'),
    mandal: String(p.mandal || ''),
    preferredLocations: (jp.preferredLocations as string[]) || (p.preferredDistricts as string[]) || [],
    preferredRoles: Array.isArray(jp.preferredRoles) ? jp.preferredRoles.map(String) : [],
    preferredSectors: Array.isArray(p.preferredSectors) ? p.preferredSectors.map(String) : [],
    preferredShift: String(jp.preferredShift || ''),
    willingToRelocate: Boolean(jp.willingToRelocate),
    currentSalary: Number(prof.currentSalary || 0),
    expectedSalary: Number(jp.expectedSalary || prof.expectedSalary || p.expectedSalaryMin || 0),
    expectedSalaryMin: Number(p.expectedSalaryMin || jp.expectedSalary || 0),
    expectedSalaryMax: Number(p.expectedSalaryMax || jp.expectedSalary || prof.expectedSalary || 0),
    salaryPeriod: String(jp.salaryPeriod || 'monthly'),
    noticePeriod: String(p.noticePeriod || 'Immediate'),
    highestQualification: topEdu
      ? `${topEdu.degree || topEdu.qualification}${topEdu.specialization ? ` ${topEdu.specialization}` : ''}`
      : String(p.qualification || 'Degree'),
    skills: skillDetails.map((s) => s.name),
    skillDetails,
    languages: Array.isArray(p.languages) ? p.languages.map(String) : [],
    workMode: String(jp.workMode || 'onsite'),
    industry: String(prof.industry || ''),
    hasDrivingLicence: Boolean(p.hasDrivingLicence ?? jp.hasDrivingLicence),
    vehicleAvailable: Boolean(jp.vehicleAvailable),
    returningAfterBreak: Boolean(p.returningAfterBreak),
    emailVerified: Boolean(u.emailVerified),
    certificationsCount: Array.isArray(p.certificationsList)
      ? p.certificationsList.length
      : Array.isArray(p.certifications)
        ? p.certifications.length
        : 0,
    completenessPercent: completeness.percent,
    hasResume: resumes.length > 0 && showResume,
    updatedAt: String(p.updatedAt || u.createdAt || ''),
  };
}

function sanitizeCandidateFull(
  u: Record<string, unknown>,
  companyVerified: boolean,
  sharedDocs: Record<string, unknown>[] = []
) {
  const summary = sanitizeCandidateSummary(u, companyVerified);
  const p = (u.profile as Record<string, unknown>) || {};
  const prof = (p.professionalInfo as Record<string, unknown>) || {};
  const ps = (p.privacySettings as Record<string, unknown>) || {};
  const pi = (p.personalInfo as Record<string, unknown>) || {};

  const canSeePhone = companyVerified && ps.showPhone !== false && pi.hidePhone !== true;
  const canSeeEmail = companyVerified && ps.showEmail !== false && pi.hideEmail !== true;
  const canSeeResume = companyVerified && ps.showResume !== false;
  const canSeeDocs = companyVerified && ps.allowDocumentSharing !== false;

  const rawResumes = canSeeResume && Array.isArray(u.resumes) ? (u.resumes as Record<string, unknown>[]) : [];
  const defaultResume =
    rawResumes.find((r) => r.isDefault && r.data) || rawResumes.find((r) => r.data) || null;
  const rawResumeData =
    defaultResume && typeof defaultResume.data === 'object'
      ? (defaultResume.data as Record<string, unknown>)
      : null;

  const sanitizedResumeData = rawResumeData
    ? {
        ...rawResumeData,
        phone: canSeePhone ? String(rawResumeData.phone || u.phone || '') : 'Hidden by candidate privacy',
        email: canSeeEmail ? String(rawResumeData.email || u.email || '') : 'Hidden by candidate privacy',
      }
    : undefined;

  const resumes = rawResumes.map((r) => ({
    id: String(r.id || ''),
    name: String(r.name || 'Resume'),
    sizeKb: typeof r.sizeKb === 'number' ? r.sizeKb : undefined,
    uploadedAt: r.uploadedAt ? String(r.uploadedAt) : undefined,
    templateId: r.templateId ? String(r.templateId) : undefined,
    isDefault: Boolean(r.isDefault),
    hasBuilderData: Boolean(r.data),
  }));

  return {
    ...summary,
    state: String(pi.state || 'TS'),
    memberSince: String(u.createdAt || ''),
    summary: String(prof.summary || ''),
    functionalArea: String(prof.functionalArea || ''),
    employmentType: String(prof.employmentType || 'full-time'),
    badges: Array.isArray(p.badges) ? p.badges.map(String) : [],
    socialLinks: {
      linkedinUrl: rawResumeData?.linkedinUrl ? String(rawResumeData.linkedinUrl) : undefined,
      githubUrl: rawResumeData?.githubUrl ? String(rawResumeData.githubUrl) : undefined,
      portfolioUrl: rawResumeData?.portfolioUrl ? String(rawResumeData.portfolioUrl) : undefined,
    },
    phone: canSeePhone ? String(u.phone || 'Not provided') : 'Hidden by candidate privacy',
    email: canSeeEmail ? String(u.email || '') : 'Hidden by candidate privacy',
    contactUnlocked: canSeePhone || canSeeEmail,
    workExperience: Array.isArray(p.workExperience) ? p.workExperience : [],
    educationList: Array.isArray(p.educationList) ? p.educationList : [],
    projects: Array.isArray(p.projects) ? p.projects : [],
    certificationsList: Array.isArray(p.certificationsList) ? p.certificationsList : [],
    achievements: Array.isArray(p.achievements) ? p.achievements : [],
    resumes,
    defaultResumeTemplateId: defaultResume?.templateId ? String(defaultResume.templateId) : undefined,
    defaultResumeData: sanitizedResumeData,
    sharedDocuments: canSeeDocs
      ? sharedDocs.map((d) => ({
          id: String(d.id || ''),
          name: String(d.name || ''),
          category: String(d.category || 'other'),
          mimeType: String(d.mimeType || ''),
          sizeKb: Number(d.sizeKb || 0),
          verificationStatus: String(d.verificationStatus || 'unverified'),
          expiryDate: d.expiryDate ? String(d.expiryDate) : undefined,
          uploadedAt: String(d.uploadedAt || ''),
        }))
      : [],
  };
}

/**
 * Weighted Candidate-to-Job Matching Engine:
 * Skills (30%) + Experience (20%) + Designation (15%) + Location (10%) +
 * Education (10%) + Salary (10%) + Notice Period (5%) = 100%
 */
export function computeCandidateJobMatch(
  u: Record<string, unknown>,
  job: Record<string, unknown>
): { score: number; breakdown: Record<string, number>; reasons: string[] } {
  const p = (u.profile as Record<string, unknown>) || {};
  const prof = (p.professionalInfo as Record<string, unknown>) || {};
  const jp = (p.jobPreferences as Record<string, unknown>) || {};

  const candSkills = Array.isArray(p.skills)
    ? p.skills.map((s) => (typeof s === 'string' ? s : String((s as Record<string, unknown>).name || '')).toLowerCase())
    : [];
  const jobSkills = Array.isArray(job.skills) ? job.skills.map((s) => String(s).toLowerCase()) : [];

  // 1. Skills (30%)
  const matchedSkills = jobSkills.filter((js) =>
    candSkills.some((cs) => cs.includes(js) || js.includes(cs))
  );
  const skillsScore =
    jobSkills.length > 0 ? Math.round((matchedSkills.length / jobSkills.length) * 30) : 20;

  // 2. Experience (20%)
  const exp = Number(p.experienceYears || 0);
  const expMin = Number(job.experienceMin || 0);
  const expMax = Number(job.experienceMax || 10);
  let expScore = 0;
  if (exp >= expMin && exp <= expMax) expScore = 20;
  else if (Math.abs(exp - expMin) <= 1 || Math.abs(exp - expMax) <= 1) expScore = 13;
  else expScore = 5;

  // 3. Designation / Headline (15%)
  const jobTitle = String(job.title || '').toLowerCase();
  const candTitle = `${p.headline || ''} ${prof.currentDesignation || ''}`.toLowerCase();
  const titleWords = jobTitle.split(/\s+/).filter((w) => w.length > 2);
  const titleHits = titleWords.filter((w) => candTitle.includes(w)).length;
  const designationScore =
    titleWords.length > 0 ? Math.min(15, Math.round((titleHits / titleWords.length) * 15)) : 8;

  // 4. Location (10%)
  const jobDistrict = String(job.district || '').toLowerCase();
  const candDistrict = String(p.currentDistrict || '').toLowerCase();
  const prefLocs = ((jp.preferredLocations as string[]) || (p.preferredDistricts as string[]) || []).map((l) =>
    l.toLowerCase()
  );
  const locScore =
    candDistrict === jobDistrict || prefLocs.includes(jobDistrict)
      ? 10
      : jp.willingToRelocate
        ? 6
        : 2;

  // 5. Education (10%)
  const jobQual = String(job.qualification || '').toLowerCase();
  const candQual = String(p.qualification || '').toLowerCase();
  const eduScore = !jobQual || candQual === jobQual ? 10 : 6;

  // 6. Salary (10%)
  const jobMaxSal = Number(job.salaryMax || 0);
  const candExpSal = Number(jp.expectedSalary || prof.expectedSalary || p.expectedSalaryMin || 0);
  let salaryScore = 8;
  if (jobMaxSal > 0 && candExpSal > 0) {
    if (candExpSal <= jobMaxSal) salaryScore = 10;
    else if (candExpSal <= jobMaxSal * 1.2) salaryScore = 6;
    else salaryScore = 2;
  }

  // 7. Notice Period (5%)
  const np = String(p.noticePeriod || 'Immediate');
  const noticeScore = np === 'Immediate' || np === '15 Days' ? 5 : 3;

  const total = Math.min(
    99,
    skillsScore + expScore + designationScore + locScore + eduScore + salaryScore + noticeScore
  );

  const reasons: string[] = [];
  if (matchedSkills.length > 0) reasons.push(`${matchedSkills.length}/${jobSkills.length} key skills match`);
  if (expScore === 20) reasons.push('Experience fits range');
  if (locScore === 10) reasons.push('Location match');
  if (salaryScore < 6) reasons.push('Salary expectation above budget');

  return {
    score: total,
    breakdown: {
      skills: skillsScore,
      experience: expScore,
      designation: designationScore,
      location: locScore,
      education: eduScore,
      salary: salaryScore,
      notice: noticeScore,
    },
    reasons,
  };
}

async function getCompanyMeta(companyId?: string): Promise<{ verified: boolean; name: string; sector: string }> {
  if (!companyId) return { verified: false, name: 'Employer', sector: '' };
  const comp = (await CompanyModel.findOne({ id: companyId }).select('verificationStatus name sector').lean()) as
    | Record<string, unknown>
    | null;
  if (!comp) return { verified: false, name: 'Employer', sector: '' };
  return {
    verified: comp.verificationStatus === 'approved',
    name: String(comp.name || 'Employer'),
    sector: String(comp.sector || ''),
  };
}

async function isCompanyVerified(companyId?: string): Promise<boolean> {
  return (await getCompanyMeta(companyId)).verified;
}

async function logSearchAppearances(params: {
  companyId?: string;
  companyName?: string;
  sector?: string;
  recruiterUserId?: string;
  candidateIds: string[];
  keywords?: string;
  jobId?: string;
}) {
  if (!params.companyId || params.candidateIds.length === 0) return;
  const day = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const dedupeKeys = params.candidateIds.map(
    (cid) => `sa_${params.companyId}_${cid}_${day}`
  );
  const existing = await CandidateViewLogModel.find({
    dedupeKey: { $in: dedupeKeys },
  })
    .select('dedupeKey')
    .lean();
  const existingSet = new Set(existing.map((e) => String((e as Record<string, unknown>).dedupeKey)));

  const toInsert = params.candidateIds
    .map((cid, idx) => {
      const dk = dedupeKeys[idx];
      if (existingSet.has(dk)) return null;
      return {
        id: `sa-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        companyId: params.companyId!,
        companyName: params.companyName || 'Employer',
        sector: params.sector || '',
        recruiterUserId: params.recruiterUserId || 'system',
        candidateId: cid,
        action: 'search_appearance',
        keywords: params.keywords?.trim().slice(0, 120) || undefined,
        jobId: params.jobId,
        dedupeKey: dk,
        viewedAt: now,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (toInsert.length > 0) {
    await CandidateViewLogModel.insertMany(toInsert).catch((err) =>
      console.warn('[SearchAppearanceLog Error]', err instanceof Error ? err.message : err)
    );
  }
}

export const recruiterService = {
  async searchCandidates(filters: ResdexSearchFilters, companyId?: string, recruiterUserId?: string) {
    const compMeta = await getCompanyMeta(companyId);
    const verified = compMeta.verified;

    // Base MongoDB query: active jobseekers who allow search discovery
    const mongoQuery: Record<string, unknown> = {
      role: 'jobseeker',
      blocked: false,
      'profile.privacyMode': { $nin: ['hidden', 'applied_only'] },
      'profile.privacySettings.profileVisibility': { $nin: ['hidden', 'applied_only'] },
    };

    if (filters.expMin !== undefined || filters.expMax !== undefined) {
      const expCond: Record<string, number> = {};
      if (filters.expMin !== undefined && !Number.isNaN(filters.expMin)) expCond.$gte = filters.expMin;
      if (filters.expMax !== undefined && !Number.isNaN(filters.expMax)) expCond.$lte = filters.expMax;
      if (Object.keys(expCond).length > 0) mongoQuery['profile.experienceYears'] = expCond;
    }

    if (filters.currentLocation?.trim()) {
      const escapedLoc = filters.currentLocation.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      mongoQuery['profile.currentDistrict'] = {
        $regex: escapedLoc,
        $options: 'i',
      };
    }

    if (filters.noticePeriod && filters.noticePeriod !== 'all') {
      mongoQuery['profile.noticePeriod'] = filters.noticePeriod;
    }

    if (filters.workMode && filters.workMode !== 'all') {
      mongoQuery['profile.jobPreferences.workMode'] = filters.workMode;
    }

    if (filters.jobSearchStatus && filters.jobSearchStatus !== 'all') {
      mongoQuery['profile.jobPreferences.jobSearchStatus'] = filters.jobSearchStatus;
    }

    if (filters.updatedWithinDays && filters.updatedWithinDays > 0) {
      const cutoff = new Date(Date.now() - filters.updatedWithinDays * 86400000).toISOString();
      mongoQuery['profile.updatedAt'] = { $gte: cutoff };
    }

    const rawUsers = await UserModel.find(mongoQuery)
      .select('id name avatarInitials avatarColor avatarUrl createdAt profile resumes.id')
      .sort({ 'profile.updatedAt': -1 })
      .limit(200)
      .lean();
    const boolMatcher = buildBooleanMatcher(filters.keywords || '');

    const filtered = rawUsers.filter((doc) => {
      const u = doc as Record<string, unknown>;
      const p = (u.profile as Record<string, unknown>) || {};
      const prof = (p.professionalInfo as Record<string, unknown>) || {};
      const jp = (p.jobPreferences as Record<string, unknown>) || {};
      const eduList = Array.isArray(p.educationList) ? (p.educationList as Record<string, unknown>[]) : [];
      const exps = Array.isArray(p.workExperience) ? (p.workExperience as Record<string, unknown>[]) : [];

      if (filters.keywords?.trim() && !boolMatcher(buildSearchableText(u))) return false;

      if (filters.designation?.trim()) {
        const d = filters.designation.trim().toLowerCase();
        const hay = `${p.headline || ''} ${prof.currentDesignation || ''}`.toLowerCase();
        if (!hay.includes(d)) return false;
      }

      if (filters.preferredLocation?.trim()) {
        const pl = filters.preferredLocation.trim().toLowerCase();
        const locs = ((jp.preferredLocations as string[]) || (p.preferredDistricts as string[]) || []).map((x) =>
          x.toLowerCase()
        );
        if (!locs.some((l) => l.includes(pl))) return false;
      }

      if (filters.currentSalaryMin !== undefined && Number(prof.currentSalary || 0) < filters.currentSalaryMin) {
        return false;
      }
      if (filters.currentSalaryMax !== undefined && Number(prof.currentSalary || 0) > filters.currentSalaryMax) {
        return false;
      }

      const expSal = Number(jp.expectedSalary || prof.expectedSalary || p.expectedSalaryMin || 0);
      if (filters.expectedSalaryMin !== undefined && expSal < filters.expectedSalaryMin) return false;
      if (filters.expectedSalaryMax !== undefined && expSal > filters.expectedSalaryMax) return false;

      if (filters.qualification?.trim()) {
        const q = filters.qualification.trim().toLowerCase();
        const matchEdu =
          String(p.qualification || '').toLowerCase().includes(q) ||
          eduList.some((e) => `${e.qualification || ''} ${e.degree || ''}`.toLowerCase().includes(q));
        if (!matchEdu) return false;
      }

      if (filters.specialization?.trim()) {
        const sp = filters.specialization.trim().toLowerCase();
        if (!eduList.some((e) => String(e.specialization || '').toLowerCase().includes(sp))) return false;
      }

      if (filters.currentCompany?.trim()) {
        const cc = filters.currentCompany.trim().toLowerCase();
        if (!String(prof.currentCompany || '').toLowerCase().includes(cc)) return false;
      }

      if (filters.previousCompany?.trim()) {
        const pc = filters.previousCompany.trim().toLowerCase();
        if (!exps.some((e) => String(e.companyName || '').toLowerCase().includes(pc))) return false;
      }

      if (filters.industry?.trim()) {
        const ind = filters.industry.trim().toLowerCase();
        if (!String(prof.industry || '').toLowerCase().includes(ind)) return false;
      }

      if (filters.functionalArea?.trim()) {
        const fa = filters.functionalArea.trim().toLowerCase();
        if (!String(prof.functionalArea || '').toLowerCase().includes(fa)) return false;
      }

      if (filters.employmentType && filters.employmentType !== 'all') {
        if (String(prof.employmentType || 'full-time') !== filters.employmentType) return false;
      }

      if (filters.workMode && filters.workMode !== 'all') {
        if (String(jp.workMode || 'onsite') !== filters.workMode) return false;
      }

      if (filters.jobSearchStatus && filters.jobSearchStatus !== 'all') {
        if (String(jp.jobSearchStatus || 'actively_looking') !== filters.jobSearchStatus) return false;
      }

      if (filters.skills && filters.skills.length > 0) {
        const candSkills = Array.isArray(p.skills)
          ? p.skills.map((s) => (typeof s === 'string' ? s : String((s as Record<string, unknown>).name || '')).toLowerCase())
          : [];
        const hasAll = filters.skills.every((reqSkill) =>
          candSkills.some((cs) => cs.includes(reqSkill.toLowerCase()))
        );
        if (!hasAll) return false;
      }

      return true;
    });

    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(50, Math.max(1, filters.limit || 12));
    const total = filtered.length;
    const paged = filtered.slice((page - 1) * limit, page * limit);
    const items = paged.map((u) => sanitizeCandidateSummary(u as Record<string, unknown>, verified));

    if (companyId && items.length > 0) {
      await logSearchAppearances({
        companyId,
        companyName: compMeta.name,
        sector: compMeta.sector,
        recruiterUserId,
        candidateIds: items.map((i) => i.id),
        keywords: [filters.keywords, filters.designation, ...(filters.skills || [])].filter(Boolean).join(', '),
      });
    }

    return {
      items,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      companyVerified: verified,
    };
  },

  async getCandidateFullProfile(
    candidateId: string,
    recruiterUserId: string,
    companyId?: string,
    jobId?: string
  ) {
    const user = await UserModel.findOne({ id: candidateId, role: 'jobseeker', blocked: false }).lean();
    if (!user) throw new AppError('Candidate not found', 404, 'CANDIDATE_NOT_FOUND');

    const u = user as Record<string, unknown>;
    const p = (u.profile as Record<string, unknown>) || {};
    const ps = (p.privacySettings as Record<string, unknown>) || {};
    const vis = String(ps.profileVisibility || p.privacyMode || 'all');
    if (vis === 'hidden') {
      throw new AppError('Candidate profile is private', 403, 'PROFILE_PRIVATE');
    }
    if (vis === 'applied_only' && companyId) {
      const hasApplied = await ApplicationModel.exists({ companyId, seekerId: candidateId });
      if (!hasApplied) {
        throw new AppError(
          'Candidate only shares their profile with companies they have applied to.',
          403,
          'PROFILE_PRIVATE'
        );
      }
    }

    const compMeta = await getCompanyMeta(companyId);
    const verified = compMeta.verified;

    if (companyId) {
      await CandidateViewLogModel.create({
        id: `view-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        companyId,
        companyName: compMeta.name,
        sector: compMeta.sector,
        recruiterUserId,
        candidateId,
        action: 'profile_view',
        viewedAt: new Date().toISOString(),
      });
      const compName = compMeta.name || 'An employer';
      await notificationService.notifyUsers({
        userIds: [candidateId],
        eventKey: 'profile.viewed',
        category: 'profileViews',
        type: 'system',
        title: `${compName} viewed your profile`,
        body: `A recruiter from ${compName} checked your JobzNext profile.`,
        link: '/dashboard',
        dedupeKey: `profile_view_${companyId}_${candidateId}`,
        dedupeWindowMs: 24 * 60 * 60 * 1000,
        emailDedupeWindowMs: 24 * 60 * 60 * 1000,
        email: emailTemplates.profileActivity(
          String(u.name || 'Candidate'),
          compName,
          'viewed your profile'
        ),
      });
    }

    const [noteDoc, folders, companyApps, recentLogs, sharedDocs, matchJob] = await Promise.all([
      companyId ? RecruiterNoteModel.findOne({ companyId, candidateId }).lean() : null,
      companyId
        ? RecruiterFolderModel.find({ companyId, candidateIds: candidateId }).limit(50).lean()
        : [],
      companyId
        ? ApplicationModel.find({ companyId, seekerId: candidateId })
            .select('id jobId jobTitle stage status appliedAt')
            .sort({ appliedAt: -1 })
            .limit(50)
            .lean()
        : [],
      companyId
        ? CandidateViewLogModel.find({
            companyId,
            candidateId,
            action: { $in: ['profile_view', 'resume_download', 'shortlist', 'contact', 'job_invite'] },
          })
            .select('action jobId recruiterUserId viewedAt')
            .sort({ viewedAt: -1 })
            .limit(8)
            .lean()
        : [],
      verified
        ? CandidateDocumentModel.find({
            userId: candidateId,
            category: { $ne: 'resume' },
            sharedWithApplied: true,
          })
            .select('id name category mimeType sizeKb verificationStatus expiryDate uploadedAt')
            .sort({ uploadedAt: -1 })
            .lean()
        : [],
      jobId && companyId ? JobModel.findOne({ id: jobId, companyId }).lean() : null,
    ]);

    const actorIds = Array.from(
      new Set(
        [
          noteDoc ? String((noteDoc as Record<string, unknown>).recruiterUserId || '') : '',
          ...recentLogs.map((l) => String((l as Record<string, unknown>).recruiterUserId || '')),
        ].filter(Boolean)
      )
    );
    const actors = actorIds.length
      ? await UserModel.find({ id: { $in: actorIds } }).select('id name').lean()
      : [];
    const actorNameMap = new Map(
      actors.map((a) => [String((a as Record<string, unknown>).id), String((a as Record<string, unknown>).name || 'Recruiter')])
    );

    const matchAnalysis = matchJob
      ? {
          jobId: String((matchJob as Record<string, unknown>).id),
          jobTitle: String((matchJob as Record<string, unknown>).title || ''),
          ...computeCandidateJobMatch(u, matchJob as Record<string, unknown>),
        }
      : null;

    const noteObj = noteDoc as Record<string, unknown> | null;
    return {
      candidate: sanitizeCandidateFull(u, verified, sharedDocs as Record<string, unknown>[]),
      note: noteObj ? String(noteObj.note || '') : '',
      noteMeta: noteObj
        ? {
            updatedAt: String(noteObj.updatedAt || ''),
            updatedByName: actorNameMap.get(String(noteObj.recruiterUserId || '')) || 'Recruiter',
          }
        : null,
      folderIds: folders.map((f) => String((f as Record<string, unknown>).id)),
      companyVerified: verified,
      companyApplications: companyApps.map((a) => {
        const app = a as Record<string, unknown>;
        return {
          id: String(app.id || ''),
          jobId: String(app.jobId || ''),
          jobTitle: String(app.jobTitle || ''),
          stage: String(app.stage || app.status || 'applied'),
          appliedAt: String(app.appliedAt || ''),
        };
      }),
      teamActivity: recentLogs.map((l) => {
        const log = l as Record<string, unknown>;
        return {
          action: String(log.action || 'profile_view'),
          jobId: log.jobId ? String(log.jobId) : undefined,
          actorName: actorNameMap.get(String(log.recruiterUserId || '')) || 'Recruiter',
          viewedAt: String(log.viewedAt || ''),
        };
      }),
      matchAnalysis,
    };
  },

  async inviteCandidateToJob(
    candidateId: string,
    jobId: string,
    companyId: string,
    recruiterUserId: string
  ) {
    if (!jobId) throw new AppError('jobId is required', 400, 'VALIDATION_ERROR');
    const [job, candidate, compMeta] = await Promise.all([
      JobModel.findOne({ id: jobId, companyId }).lean(),
      UserModel.findOne({ id: candidateId, role: 'jobseeker', blocked: false }).lean(),
      getCompanyMeta(companyId),
    ]);
    if (!job) throw new AppError('Job not found for your company', 404, 'JOB_NOT_FOUND');
    if (!candidate) throw new AppError('Candidate not found', 404, 'CANDIDATE_NOT_FOUND');

    const j = job as Record<string, unknown>;
    const cand = candidate as Record<string, unknown>;
    const jobTitle = String(j.title || 'Open Position');
    const compName = compMeta.name || String(j.companyName || 'An employer');
    const jobLink = `/jobs/${String(j.slug || j.id)}`;

    await CandidateViewLogModel.create({
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      companyId,
      companyName: compName,
      sector: compMeta.sector,
      recruiterUserId,
      candidateId,
      action: 'job_invite',
      jobId: String(j.id),
      viewedAt: new Date().toISOString(),
    });

    await notificationService.notifyUsers({
      userIds: [candidateId],
      eventKey: 'profile.viewed',
      category: 'jobAlerts',
      type: 'job',
      title: `${compName} invited you to apply: ${jobTitle}`,
      body: `A recruiter at ${compName} reviewed your profile and invited you to apply for ${jobTitle} in ${String(j.district || 'AP/TS')}.`,
      link: jobLink,
      dedupeKey: `job_invite_${companyId}_${candidateId}_${String(j.id)}`,
      dedupeWindowMs: 7 * 24 * 60 * 60 * 1000,
      emailDedupeWindowMs: 7 * 24 * 60 * 60 * 1000,
      email: emailTemplates.profileActivity(
        String(cand.name || 'Candidate'),
        compName,
        `invited you to apply for ${jobTitle}`
      ),
    });

    return { ok: true, jobId: String(j.id), jobTitle };
  },

  async getJobRecommendations(jobId: string, companyId?: string, recruiterUserId?: string) {
    const job = await JobModel.findOne({ id: jobId }).lean();
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');
    if (companyId && String((job as Record<string, unknown>).companyId) !== companyId) {
      throw new AppError('Not authorized to access recommendations for another company job', 403, 'FORBIDDEN');
    }
    const compMeta = await getCompanyMeta(companyId);
    const verified = compMeta.verified;

    const candidates = await UserModel.find({
      role: 'jobseeker',
      blocked: false,
      'profile.privacyMode': { $nin: ['hidden', 'applied_only'] },
      'profile.privacySettings.profileVisibility': { $nin: ['hidden', 'applied_only'] },
    })
      .select('id name avatarInitials avatarColor avatarUrl createdAt profile resumes.id')
      .sort({ 'profile.updatedAt': -1 })
      .limit(150)
      .lean();

    const ranked = candidates
      .map((u) => {
        const doc = u as Record<string, unknown>;
        const match = computeCandidateJobMatch(doc, job as Record<string, unknown>);
        return {
          ...sanitizeCandidateSummary(doc, verified),
          matchScore: match.score,
          matchBreakdown: match.breakdown,
          matchReasons: match.reasons,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 25);

    if (companyId && ranked.length > 0) {
      await logSearchAppearances({
        companyId,
        companyName: compMeta.name,
        sector: compMeta.sector,
        recruiterUserId,
        candidateIds: ranked.map((r) => r.id),
        keywords: String((job as Record<string, unknown>).title || ''),
        jobId,
      });
    }

    return { jobTitle: (job as Record<string, unknown>).title, items: ranked };
  },

  async getDashboardStats(companyId?: string) {
    const [discoverableCandidates, appStatusAgg, recentViews] = await Promise.all([
      UserModel.countDocuments({
        role: 'jobseeker',
        blocked: false,
        'profile.privacyMode': { $nin: ['hidden', 'applied_only'] },
      }),
      companyId
        ? ApplicationModel.aggregate([
            { $match: { companyId } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
          ])
        : [],
      companyId ? CandidateViewLogModel.countDocuments({ companyId }) : 0,
    ]);

    const statusCounts = new Map<string, number>();
    for (const row of appStatusAgg as { _id: string; count: number }[]) {
      statusCounts.set(String(row._id), Number(row.count || 0));
    }
    let totalApps = 0;
    for (const c of statusCounts.values()) totalApps += c;
    const appliedCount = statusCounts.get('applied') || 0;

    return {
      discoverableCandidates,
      shortlistedCount: statusCounts.get('shortlisted') || 0,
      contactedCount: totalApps - appliedCount,
      interviewsCount: statusCounts.get('interview') || 0,
      recentViewsCount: recentViews,
    };
  },

  async getAnalytics(companyId?: string, days = 7) {
    const windowDays = Math.min(90, Math.max(1, Number(days) || 7));
    const cutoffIso = new Date(Date.now() - windowDays * 86400000).toISOString();
    const [jobs, applications, interviews, viewLogs] = await Promise.all([
      companyId
        ? JobModel.find({ companyId })
            .select('id title district status viewsCount views postedAt')
            .sort({ postedAt: -1 })
            .limit(200)
            .lean()
        : [],
      companyId
        ? ApplicationModel.find({ companyId })
            .select('id jobId status appliedAt timeline')
            .sort({ appliedAt: -1 })
            .limit(1000)
            .lean()
        : [],
      companyId
        ? InterviewModel.find({ companyId })
            .select('id recruiterId scheduledAt')
            .sort({ scheduledAt: -1 })
            .limit(500)
            .lean()
        : [],
      companyId
        ? CandidateViewLogModel.find({ companyId, viewedAt: { $gte: cutoffIso } })
            .select('action recruiterUserId viewedAt')
            .sort({ viewedAt: -1 })
            .limit(2000)
            .lean()
        : [],
    ]);

    const jobDocs = jobs as Record<string, unknown>[];
    const appDocs = applications as Record<string, unknown>[];
    const interviewDocs = interviews as Record<string, unknown>[];
    const logDocs = viewLogs as Record<string, unknown>[];

    // Daily time series for the last `windowDays` days
    const dailyMap = new Map<string, { date: string; day: string; views: number; applies: number }>();
    const now = new Date();
    for (let i = windowDays - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      dailyMap.set(iso, { date: iso, day: label, views: 0, applies: 0 });
    }

    for (const a of appDocs) {
      const day = String(a.appliedAt || '').slice(0, 10);
      const bucket = dailyMap.get(day);
      if (bucket) bucket.applies += 1;
    }
    for (const l of logDocs) {
      const day = String(l.viewedAt || '').slice(0, 10);
      const bucket = dailyMap.get(day);
      if (bucket) bucket.views += 1;
    }

    const appsByJob = new Map<
      string,
      { total: number; shortlisted: number; interview: number; hired: number }
    >();
    const funnel = {
      applied: appDocs.length,
      viewed: 0,
      shortlisted: 0,
      interview: 0,
      selected: 0,
      rejected: 0,
    };

    for (const a of appDocs) {
      const st = String(a.status || '');
      const jId = String(a.jobId || '');
      let jb = appsByJob.get(jId);
      if (!jb) {
        jb = { total: 0, shortlisted: 0, interview: 0, hired: 0 };
        appsByJob.set(jId, jb);
      }
      jb.total += 1;

      if (st === 'viewed' || st === 'shortlisted' || st === 'interview' || st === 'selected') {
        funnel.viewed += 1;
      }
      if (st === 'shortlisted' || st === 'interview' || st === 'selected') {
        funnel.shortlisted += 1;
        jb.shortlisted += 1;
      }
      if (st === 'interview' || st === 'selected') {
        funnel.interview += 1;
        jb.interview += 1;
      }
      if (st === 'selected') {
        funnel.selected += 1;
        jb.hired += 1;
      } else if (st === 'rejected') {
        funnel.rejected += 1;
      }
    }

    const jobPerformance = jobDocs.map((j) => {
      const jId = String(j.id);
      const bucket = appsByJob.get(jId);
      const views = Number(j.viewsCount ?? j.views ?? 0);
      const appliesCount = bucket ? bucket.total : 0;
      const shortlistedCount = bucket ? bucket.shortlisted : 0;
      const interviewCount = bucket ? bucket.interview : 0;
      const hiredCount = bucket ? bucket.hired : 0;
      return {
        jobId: jId,
        title: String(j.title || 'Untitled'),
        district: String(j.district || ''),
        status: String(j.status || 'active'),
        views,
        appliesCount,
        shortlistedCount,
        interviewCount,
        hiredCount,
        conversionRate: views > 0 ? Math.round((appliesCount / views) * 100) : 0,
      };
    });

    const teamMap = new Map<
      string,
      { recruiterId: string; profileViews: number; resumeDownloads: number; shortlists: number; interviewsScheduled: number }
    >();
    const ensureMember = (rid: string) => {
      if (!teamMap.has(rid)) {
        teamMap.set(rid, {
          recruiterId: rid,
          profileViews: 0,
          resumeDownloads: 0,
          shortlists: 0,
          interviewsScheduled: 0,
        });
      }
      return teamMap.get(rid)!;
    };
    for (const l of logDocs) {
      const m = ensureMember(String(l.recruiterUserId || 'unknown'));
      if (l.action === 'profile_view') m.profileViews += 1;
      else if (l.action === 'resume_download') m.resumeDownloads += 1;
      else if (l.action === 'shortlist') m.shortlists += 1;
    }
    for (const iv of interviewDocs) {
      const m = ensureMember(String(iv.recruiterId || 'unknown'));
      m.interviewsScheduled += 1;
    }

    let shortlistDaysSum = 0;
    let shortlistSamples = 0;
    for (const a of appDocs) {
      const timeline = Array.isArray(a.timeline) ? (a.timeline as Record<string, unknown>[]) : [];
      const sl = timeline.find((t) => t.status === 'shortlisted');
      if (sl && a.appliedAt && sl.at) {
        const diff = (new Date(String(sl.at)).getTime() - new Date(String(a.appliedAt)).getTime()) / 86400000;
        if (Number.isFinite(diff) && diff >= 0) {
          shortlistDaysSum += diff;
          shortlistSamples += 1;
        }
      }
    }

    return {
      dailySeries: Array.from(dailyMap.values()),
      funnel,
      jobPerformance,
      teamActivity: Array.from(teamMap.values()),
      avgTimeToShortlistDays: shortlistSamples > 0 ? Number((shortlistDaysSum / shortlistSamples).toFixed(1)) : 0,
      totalInterviews: interviewDocs.length,
    };
  },

  async bulkShortlist(
    jobId: string,
    candidateIds: string[],
    companyId: string,
    recruiterUserId: string
  ) {
    const uniqueCandidateIds = Array.from(new Set(candidateIds.filter(Boolean))).slice(0, 100);
    if (uniqueCandidateIds.length === 0) return { shortlisted: 0 };

    const [job, seekers, existingApps] = await Promise.all([
      JobModel.findOne({ id: jobId }).lean(),
      UserModel.find({ id: { $in: uniqueCandidateIds } })
        .select('id name phone profile')
        .lean(),
      ApplicationModel.find({ jobId, seekerId: { $in: uniqueCandidateIds } })
        .select('id seekerId')
        .lean(),
    ]);
    if (!job) throw new AppError('Job not found', 404, 'JOB_NOT_FOUND');

    const j = job as Record<string, unknown>;
    if (String(j.companyId) !== companyId) {
      throw new AppError('Not authorized to shortlist candidates for another company job', 403, 'FORBIDDEN');
    }
    const now = new Date().toISOString();
    const existingBySeeker = new Map(
      (existingApps as Record<string, unknown>[]).map((a) => [String(a.seekerId), String(a.id)])
    );

    const ops: Parameters<typeof ApplicationModel.bulkWrite>[0] = [];
    const shortlistedIds: string[] = [];
    let newInsertCount = 0;
    const seekerNamesById = new Map<string, string>();

    for (const rawSeeker of seekers as Record<string, unknown>[]) {
      const seekerId = String(rawSeeker.id);
      const seekerName = String(rawSeeker.name || 'Candidate');
      seekerNamesById.set(seekerId, seekerName);
      shortlistedIds.push(seekerId);

      if (existingBySeeker.has(seekerId)) {
        ops.push({
          updateOne: {
            filter: { jobId, seekerId, status: { $nin: ['shortlisted', 'interview', 'selected'] } },
            update: {
              $set: { status: 'shortlisted', updatedAt: now },
              $push: {
                timeline: { status: 'shortlisted', label: 'Shortlisted by recruiter', at: now },
              },
            },
          },
        });
      } else {
        newInsertCount += 1;
        ops.push({
          insertOne: {
            document: {
              id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              jobId,
              jobTitle: String(j.title),
              companyId,
              companyName: String(j.companyName),
              seekerId,
              seekerName,
              seekerPhone: String(rawSeeker.phone || ''),
              status: 'shortlisted',
              matchScore: computeCandidateJobMatch(rawSeeker, j).score,
              timeline: [{ status: 'shortlisted', label: 'Shortlisted by recruiter', at: now }],
              appliedAt: now,
              updatedAt: now,
            },
          },
        });
      }
    }

    if (ops.length > 0) {
      await ApplicationModel.bulkWrite(ops, { ordered: false }).catch((err: unknown) => {
        const writeErr = err as { code?: number; writeErrors?: { code?: number }[] };
        const nonDup = (writeErr.writeErrors || []).some((we) => we.code !== 11000);
        if (writeErr.code !== 11000 && nonDup) throw err;
      });
      await Promise.allSettled([
        newInsertCount > 0
          ? JobModel.updateOne({ id: jobId }, { $inc: { applicationsCount: newInsertCount } })
          : Promise.resolve(),
        notificationService.notifyUsers({
          userIds: shortlistedIds,
          eventKey: 'application.status_shortlisted',
          category: 'applications',
          type: 'application',
          priority: 'high',
          soundCue: 'success',
          title: `Shortlisted by ${j.companyName}`,
          body: `You have been shortlisted for ${j.title}!`,
          link: '/dashboard/applications',
          email: (u) =>
            emailTemplates.applicationStatusUpdated(
              String(u.name || seekerNamesById.get(String(u.id)) || 'Candidate'),
              String(j.title),
              String(j.companyName),
              'shortlisted'
            ),
        }),
        CandidateViewLogModel.create({
          id: `view-${Date.now()}`,
          companyId,
          recruiterUserId,
          candidateId: shortlistedIds[0] || 'bulk',
          action: 'shortlist',
          viewedAt: now,
        }),
      ]);
    }

    return { shortlisted: shortlistedIds.length };
  },

  async listFolders(companyId: string) {
    const docs = await RecruiterFolderModel.find({ companyId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return docs.map(({ _id, __v, ...rest }) => rest);
  },

  async createFolder(companyId: string, recruiterUserId: string, name: string) {
    const doc = await RecruiterFolderModel.create({
      id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      companyId,
      recruiterUserId,
      name: name.trim(),
      candidateIds: [],
      createdAt: new Date().toISOString(),
    });
    return doc.toJSON();
  },

  async toggleCandidateInFolder(folderId: string, companyId: string, candidateId: string) {
    const folder = await RecruiterFolderModel.findOne({ id: folderId, companyId })
      .select('id candidateIds')
      .lean();
    if (!folder) throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
    const exists = Array.isArray((folder as Record<string, unknown>).candidateIds)
      ? ((folder as Record<string, unknown>).candidateIds as string[]).includes(candidateId)
      : false;
    const updated = await RecruiterFolderModel.findOneAndUpdate(
      { id: folderId, companyId },
      exists
        ? { $pull: { candidateIds: candidateId } }
        : { $addToSet: { candidateIds: candidateId } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('Folder not found', 404, 'FOLDER_NOT_FOUND');
    const { _id, __v, ...rest } = updated as Record<string, unknown>;
    return rest;
  },

  async deleteFolder(folderId: string, companyId: string) {
    await RecruiterFolderModel.findOneAndDelete({ id: folderId, companyId });
    return { ok: true };
  },

  async saveNote(companyId: string, recruiterUserId: string, candidateId: string, note: string) {
    const doc = await RecruiterNoteModel.findOneAndUpdate(
      { companyId, candidateId },
      {
        $set: {
          id: `note-${companyId}-${candidateId}`,
          companyId,
          recruiterUserId,
          candidateId,
          note,
          updatedAt: new Date().toISOString(),
        },
      },
      { new: true, upsert: true }
    ).lean();
    const { _id, __v, ...rest } = doc as Record<string, unknown>;
    return rest;
  },

  async listSavedSearches(companyId: string) {
    const docs = await SavedSearchModel.find({ companyId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return docs.map(({ _id, __v, ...rest }) => rest);
  },

  async createSavedSearch(
    companyId: string,
    recruiterUserId: string,
    name: string,
    filters: ResdexSearchFilters
  ) {
    const doc = await SavedSearchModel.create({
      id: `srch-${Date.now()}`,
      companyId,
      recruiterUserId,
      name: name.trim(),
      filters,
      createdAt: new Date().toISOString(),
    });
    return doc.toJSON();
  },

  async deleteSavedSearch(id: string, companyId: string) {
    await SavedSearchModel.findOneAndDelete({ id, companyId });
    return { ok: true };
  },

  async listRecentViews(companyId: string) {
    const logs = await CandidateViewLogModel.find({ companyId, action: 'profile_view' })
      .sort({ viewedAt: -1 })
      .limit(30)
      .lean();
    const seen = new Set<string>();
    const uniqueIds: string[] = [];
    for (const l of logs) {
      const cid = String((l as Record<string, unknown>).candidateId);
      if (!seen.has(cid)) {
        seen.add(cid);
        uniqueIds.push(cid);
      }
    }
    const users = uniqueIds.length
      ? await UserModel.find({ id: { $in: uniqueIds } })
          .select('id name avatarInitials avatarColor avatarUrl createdAt profile resumes.id')
          .lean()
      : [];
    const verified = await isCompanyVerified(companyId);
    const map = new Map(users.map((u) => [String((u as Record<string, unknown>).id), u]));
    return uniqueIds
      .map((id) => map.get(id))
      .filter(Boolean)
      .map((u) => sanitizeCandidateSummary(u as Record<string, unknown>, verified));
  },
};

