import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGstBreakdown,
  computeJobMatch,
  computeProfileCompleteness,
  detectSpamSignals,
  formatSalaryInr,
  normalizeSearchTerm,
} from './domainLogic';
import type { User } from '../types';

test('detectSpamSignals flags registration fee and deposit scams', () => {
  const clean = detectSpamSignals('Hiring CNC Operator in Sri City with PF and ESI.');
  assert.equal(clean.length, 0);

  const risky = detectSpamSignals('Pay registration fee of Rs 500 via UPI transfer to join immediately.');
  assert.ok(risky.includes('registration fee'));
  assert.ok(risky.includes('upi transfer'));
});

test('formatSalaryInr formats monthly, daily, and lakh packages properly', () => {
  assert.equal(formatSalaryInr(18000, 25000, 'monthly', 'en'), '₹18,000 – ₹25,000/mo');
  assert.equal(formatSalaryInr(800, 1000, 'daily', 'en'), '₹800 – ₹1,000/day');
  assert.equal(formatSalaryInr(400000, 600000, 'yearly', 'en'), '₹4L – ₹6L/yr');
});

test('computeJobMatch scores matched skills and preferred district higher', () => {
  const job = {
    skills: ['React', 'TypeScript', 'SQL', 'Tailwind CSS'],
    district: 'Hyderabad',
    sector: 'it-software' as const,
  };
  const highMatch = computeJobMatch(job, {
    skills: [
      { name: 'React', level: 'intermediate' },
      { name: 'TypeScript', level: 'intermediate' },
      { name: 'SQL', level: 'beginner' },
      { name: 'Tailwind CSS', level: 'intermediate' },
    ],
    preferredDistricts: ['Hyderabad'],
    preferredSectors: ['it-software'],
  });
  assert.equal(highMatch.matchedSkills, 4);
  assert.ok(highMatch.score >= 95);
});

test('calculateGstBreakdown splits CGST/SGST for intra-state and IGST for inter-state', () => {
  const intra = calculateGstBreakdown(1000, true);
  assert.equal(intra.cgst, 90);
  assert.equal(intra.sgst, 90);
  assert.equal(intra.igst, 0);
  assert.equal(intra.total, 1180);

  const inter = calculateGstBreakdown(1000, false);
  assert.equal(inter.cgst, 0);
  assert.equal(inter.sgst, 0);
  assert.equal(inter.igst, 180);
  assert.equal(inter.total, 1180);
});

test('normalizeSearchTerm maps Telugu city and trade queries to English', () => {
  assert.equal(normalizeSearchTerm('హైదరాబాద్'), 'Hyderabad');
  assert.equal(normalizeSearchTerm('ఎలక్ట్రీషియన్'), 'Electrician');
});

test('computeProfileCompleteness computes 100% when all sections exist', () => {
  const fullUser = {
    id: 'u1',
    name: 'Test',
    email: 'a@b.com',
    phone: '9000011111',
    role: 'jobseeker',
    avatarInitials: 'TE',
    avatarColor: '#000',
    emailVerified: true,
    twoFactorEnabled: false,
    blocked: false,
    createdAt: '',
    consent: { marketingOptIn: false },
    sessions: [],
    resumes: [{ id: 'r1', name: 'cv.pdf', sizeKb: 100, uploadedAt: '2026-12-01', isDefault: true }],
    profile: {
      headline: 'React Developer',
      seekerCategory: 'fresher',
      qualification: 'Degree',
      experienceYears: 1,
      currentDistrict: 'Hyderabad',
      preferredDistricts: ['Hyderabad'],
      preferredSectors: ['it-software'],
      skills: [
        { name: 'React', level: 'intermediate' },
        { name: 'SQL', level: 'beginner' },
        { name: 'Telugu', level: 'expert' },
      ],
      languages: ['Telugu', 'English'],
      certifications: [],
      expectedSalaryMin: 25000,
      expectedSalaryMax: 40000,
      noticePeriod: 'Immediate',
      hasDrivingLicence: false,
      returningAfterBreak: false,
      privacyMode: 'all',
      hiddenCompanyIds: [],
      blockedCompanyIds: [],
      onboardingCompleted: true,
      xp: 0,
      streakDays: 0,
      badges: [],
      vaultDocuments: [],
    },
  } satisfies User;
  const res = computeProfileCompleteness(fullUser);
  assert.equal(res.percent, 100);
  assert.equal(res.nextSteps.length, 0);
});
