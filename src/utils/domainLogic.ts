import type { Job, SeekerProfile, User } from '../types';

export const SPAM_KEYWORDS = [
  'registration fee',
  'pay to join',
  'security deposit',
  'uniform fee',
  'training charge',
  'processing fee',
  'advance payment',
  'upi transfer',
];

/**
 * Detects potential recruitment scam / spam keywords in job text.
 */
export function detectSpamSignals(text: string, customBlacklistKeywords: string[] = []): string[] {
  const lower = text.toLowerCase();
  const combined = Array.from(new Set([...SPAM_KEYWORDS, ...customBlacklistKeywords.map((k) => k.toLowerCase())]));
  return combined.filter((kw) => kw.trim().length > 0 && lower.includes(kw));
}

/**
 * Formats Indian Rupee amounts into readable INR / Lakhs format.
 */
export function formatSalaryInr(
  min: number,
  max: number,
  period: 'monthly' | 'daily' | 'yearly',
  lang: 'en' | 'te' = 'en'
): string {
  const fmt = (val: number) => {
    if (period === 'yearly' || val >= 100000) {
      const lakhs = val / 100000;
      const rounded = Number.isInteger(lakhs) ? lakhs.toString() : lakhs.toFixed(1);
      return lang === 'te' ? `₹${rounded} లక్షలు` : `₹${rounded}L`;
    }
    return `₹${val.toLocaleString('en-IN')}`;
  };
  const suffix =
    period === 'daily'
      ? lang === 'te'
        ? '/రోజు'
        : '/day'
      : period === 'yearly'
        ? lang === 'te'
          ? '/సం'
          : '/yr'
        : lang === 'te'
          ? '/నెల'
          : '/mo';
  if (min === max) return `${fmt(min)}${suffix}`;
  return `${fmt(min)} – ${fmt(max)}${suffix}`;
}

/**
 * Computes skill match percentage and matched count between a seeker and a job.
 */
export function computeJobMatch(
  job: Pick<Job, 'skills' | 'district' | 'sector'>,
  profile?: Pick<SeekerProfile, 'skills' | 'preferredDistricts' | 'preferredSectors'>
): { score: number; matchedSkills: number; totalSkills: number } {
  const totalSkills = job.skills.length;
  if (!profile || totalSkills === 0) {
    return { score: 65, matchedSkills: 0, totalSkills };
  }
  const userSkillSet = new Set(profile.skills.map((s) => s.name.toLowerCase()));
  const matchedSkills = job.skills.filter((s) => userSkillSet.has(s.toLowerCase())).length;
  const skillRatio = matchedSkills / totalSkills;
  let score = Math.round(45 + skillRatio * 40);
  if (profile.preferredDistricts.includes(job.district)) score += 8;
  if (profile.preferredSectors.includes(job.sector)) score += 7;
  return {
    score: Math.min(99, Math.max(40, score)),
    matchedSkills,
    totalSkills,
  };
}

export interface ProfileChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  boost: number;
}

/**
 * Computes profile completeness percentage (0-100), checklist items, and recommended next steps.
 */
export function computeProfileCompleteness(user: User | null): {
  percent: number;
  nextSteps: { id: string; label: string; boost: number }[];
  checklist: ProfileChecklistItem[];
} {
  if (!user || !user.profile) {
    return { percent: 0, nextSteps: [], checklist: [] };
  }
  const p = user.profile;

  const hasPersonal = Boolean(
    user.name?.trim() &&
      (user.phone?.trim() || p.personalInfo?.alternatePhone) &&
      (p.personalInfo?.district || p.currentDistrict) &&
      p.languages?.length >= 1
  );
  const hasProfessional = Boolean(
    p.headline &&
      p.headline.trim().length >= 5 &&
      (p.professionalInfo?.employmentStatus === 'fresher' ||
        p.seekerCategory === 'fresher' ||
        (p.workExperience && p.workExperience.length >= 1) ||
        p.experienceYears > 0)
  );
  const hasEducation = Boolean(
    (p.educationList && p.educationList.length >= 1) || Boolean(p.qualification)
  );
  const hasSkills = (p.skills || []).length >= 3;
  const hasProjects = (p.projects || []).length >= 1;
  const hasCerts =
    (p.certificationsList || []).length >= 1 ||
    (p.achievements || []).length >= 1 ||
    (p.certifications || []).length >= 1;
  const hasPrefs = Boolean(
    (p.jobPreferences?.preferredLocations?.length || p.preferredDistricts?.length || 0) >= 1 &&
      ((p.jobPreferences?.expectedSalary || p.expectedSalaryMin || 0) > 0)
  );
  const hasResume = Boolean(user.resumes && user.resumes.length >= 1);

  const checklist: ProfileChecklistItem[] = [
    { id: 'personal', label: 'Personal Information', completed: hasPersonal, boost: 15 },
    { id: 'professional', label: 'Professional Info & Experience', completed: hasProfessional, boost: 15 },
    { id: 'education', label: 'Education Details', completed: hasEducation, boost: 15 },
    { id: 'skills', label: 'Key Skills (3+)', completed: hasSkills, boost: 15 },
    { id: 'projects', label: 'Projects & Portfolio', completed: hasProjects, boost: 10 },
    { id: 'certs', label: 'Certifications & Achievements', completed: hasCerts, boost: 10 },
    { id: 'prefs', label: 'Job Preferences', completed: hasPrefs, boost: 10 },
    { id: 'resume', label: 'Resume Uploaded / Built', completed: hasResume, boost: 10 },
  ];

  const percent = checklist.reduce((sum, item) => sum + (item.completed ? item.boost : 0), 0);
  const nextSteps = checklist
    .filter((item) => !item.completed)
    .map((item) => ({ id: item.id, label: `Complete ${item.label}`, boost: item.boost }));

  return { percent: Math.min(100, percent), nextSteps, checklist };
}

/**
 * Computes GST breakdown (18%): intra-state (AP/TS) uses CGST 9% + SGST 9%, inter-state uses IGST 18%.
 */
export function calculateGstBreakdown(baseAmount: number, isIntraState: boolean): {
  baseAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
} {
  const gstTotal = Math.round(baseAmount * 0.18);
  if (isIntraState) {
    const half = Math.round(gstTotal / 2);
    return {
      baseAmount,
      cgst: half,
      sgst: gstTotal - half,
      igst: 0,
      total: baseAmount + gstTotal,
    };
  }
  return {
    baseAmount,
    cgst: 0,
    sgst: 0,
    igst: gstTotal,
    total: baseAmount + gstTotal,
  };
}

/**
 * Normalizes Telugu and English location/skill queries for bilingual autosuggest.
 */
export const TRANSLITERATION_MAP: Record<string, string> = {
  'హైదరాబాద్': 'Hyderabad',
  'విజయవాడ': 'Vijayawada',
  'విశాఖపట్నం': 'Visakhapatnam',
  'గుంటూరు': 'Guntur',
  'తిరుపతి': 'Tirupati',
  'వరంగల్': 'Warangal',
  'నెల్లూరు': 'Nellore',
  'కర్నూలు': 'Kurnool',
  'రాజమండ్రి': 'Rajahmundry',
  'కరీంనగర్': 'Karimnagar',
  'నిజామాబాద్': 'Nizamabad',
  'ఖమ్మం': 'Khammam',
  'సికింద్రాబాద్': 'Secunderabad',
  'ఎలక్ట్రీషియన్': 'Electrician',
  'డ్రైవర్': 'Driver',
  'నర్సు': 'Nurse',
  'ఉపాధ్యాయుడు': 'Teacher',
  'సాఫ్ట్‌వేర్': 'Software',
};

export function normalizeSearchTerm(raw: string): string {
  const trimmed = raw.trim();
  for (const [te, en] of Object.entries(TRANSLITERATION_MAP)) {
    if (trimmed.includes(te)) {
      return trimmed.replace(te, en);
    }
  }
  return trimmed;
}
