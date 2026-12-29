import { DISTRICT_COORDS } from '../data/masters';
import type { Job, SeekerProfile, User } from '../types';

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function findNearestDistrict(
  lat: number,
  lng: number
): { district: string; state: 'AP' | 'TS'; distanceKm: number } {
  let best = { district: 'Hyderabad', state: 'TS' as 'AP' | 'TS', distanceKm: Infinity };
  for (const [district, coords] of Object.entries(DISTRICT_COORDS)) {
    const d = haversineKm(lat, lng, coords.lat, coords.lng);
    if (d < best.distanceKm) {
      best = { district, state: coords.state, distanceKm: d };
    }
  }
  return best;
}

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
  const jobSkills = Array.isArray(job?.skills) ? job.skills : [];
  const totalSkills = jobSkills.length;
  if (!profile || totalSkills === 0) {
    return { score: 65, matchedSkills: 0, totalSkills };
  }
  const profSkills = Array.isArray(profile.skills) ? profile.skills : [];
  const prefDistricts = Array.isArray(profile.preferredDistricts) ? profile.preferredDistricts : [];
  const prefSectors = Array.isArray(profile.preferredSectors) ? profile.preferredSectors : [];

  const userSkillSet = new Set(profSkills.map((s) => String(s?.name || '').trim().toLowerCase()).filter(Boolean));
  const matchedSkills = jobSkills.filter((s) => userSkillSet.has(String(s || '').trim().toLowerCase())).length;
  const skillRatio = matchedSkills / totalSkills;
  let score = Math.round(45 + skillRatio * 40);
  if (prefDistricts.includes(job.district)) score += 8;
  if (prefSectors.includes(job.sector)) score += 7;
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
  let result = raw.trim();
  for (const [te, en] of Object.entries(TRANSLITERATION_MAP)) {
    if (result.includes(te)) {
      result = result.split(te).join(en);
    }
  }
  return result;
}

const COMPANY_AVATAR_PALETTE = [
  '#0052CC',
  '#FF6B00',
  '#0088FF',
  '#0D9488',
  '#0044AD',
  '#DC1E00',
  '#059669',
];

/**
 * Derives deterministic company initials and brand color from a company name.
 */
export function getCompanyAvatarMeta(companyName: string): { initials: string; color: string } {
  const words = (companyName || 'CO').trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[1][0]}`.toUpperCase()
      : (words[0] || 'CO').slice(0, 2).toUpperCase();
  let hash = 0;
  for (let i = 0; i < companyName.length; i++) {
    hash = (hash * 31 + companyName.charCodeAt(i)) >>> 0;
  }
  return {
    initials,
    color: COMPANY_AVATAR_PALETTE[hash % COMPANY_AVATAR_PALETTE.length],
  };
}

/**
 * Formats a job's postedAt ISO timestamp into a concise relative label.
 */
export function formatRelativePosted(postedAt?: string): string {
  if (!postedAt) return 'Recently';
  const ts = new Date(postedAt).getTime();
  if (!Number.isFinite(ts)) return 'Recently';
  const diffDays = Math.floor((Date.now() - ts) / 86400000);
  if (diffDays <= 0) return 'Posted today';
  if (diffDays === 1) return 'Posted 1d ago';
  if (diffDays <= 14) return `Posted ${diffDays}d ago`;
  return `Posted ${new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
}

/**
 * Formats an application deadline (expiresAt) when relevant and not expired.
 */
export function formatDeadlineBadge(expiresAt?: string): { text: string; urgent: boolean } | null {
  if (!expiresAt) return null;
  const ts = new Date(expiresAt).getTime();
  if (!Number.isFinite(ts)) return null;
  const diffDays = Math.ceil((ts - Date.now()) / 86400000);
  if (diffDays < 0) return { text: 'Deadline passed', urgent: true };
  if (diffDays === 0) return { text: 'Closes today', urgent: true };
  if (diffDays <= 7) return { text: `Closes in ${diffDays}d`, urgent: true };
  return {
    text: `Apply by ${new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`,
    urgent: false,
  };
}
