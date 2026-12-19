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

/**
 * Computes profile completeness percentage (0-100) and recommended next steps.
 */
export function computeProfileCompleteness(user: User | null): {
  percent: number;
  nextSteps: { id: string; label: string; boost: number }[];
} {
  if (!user || !user.profile) {
    return { percent: 0, nextSteps: [] };
  }
  const p = user.profile;
  let score = 20; // account basics
  const nextSteps: { id: string; label: string; boost: number }[] = [];

  if (p.headline && p.headline.trim().length >= 5) score += 15;
  else nextSteps.push({ id: 'headline', label: 'Add a clear career headline', boost: 15 });

  if (p.skills.length >= 3) score += 20;
  else nextSteps.push({ id: 'skills', label: 'Add at least 3 key skills', boost: 20 });

  if (p.preferredDistricts.length >= 1) score += 15;
  else nextSteps.push({ id: 'districts', label: 'Select preferred AP / TS districts', boost: 15 });

  if (user.resumes && user.resumes.length >= 1) score += 20;
  else nextSteps.push({ id: 'resume', label: 'Upload or build your resume', boost: 20 });

  if (p.languages.length >= 1 && p.expectedSalaryMin > 0) score += 10;
  else nextSteps.push({ id: 'prefs', label: 'Set expected salary & languages', boost: 10 });

  return { percent: Math.min(100, score), nextSteps };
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
