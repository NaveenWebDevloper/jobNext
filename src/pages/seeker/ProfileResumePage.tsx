import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileText,
  Printer,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { QualificationLevel, ResumeBuilderData, ResumeFile } from '../../types';
import { ALL_DISTRICTS, POPULAR_SKILLS } from '../../data/masters';
import { authService } from '../../services/api';
import { callAiEndpoint } from '../../services/aiClient';
import { computeProfileCompleteness } from '../../utils/domainLogic';
import { useApp } from '../../store/AppContext';
import { AlertBox, Badge, Button, Card, Input, ProgressBar, Select } from '../../components/ui';

const RESUME_TEMPLATES = [
  { id: 'modern-blue', name: 'Modern Hyderabad Tech', accent: '#275DF5', blueCollar: false },
  { id: 'simple-trade', name: 'Simple 1-Page Blue-Collar / ITI', accent: '#0F766E', blueCollar: true },
  { id: 'classic-clean', name: 'Classic Corporate', accent: '#1E293B', blueCollar: false },
  { id: 'pharma-pro', name: 'Pharma & Lab Specialist', accent: '#0284C7', blueCollar: false },
  { id: 'banking-edge', name: 'Banking & Accounts', accent: '#16A34A', blueCollar: false },
  { id: 'fresher-campus', name: 'Fresher Campus Pro', accent: '#7C3AED', blueCollar: false },
  { id: 'telugu-bilingual', name: 'Telugu States Bilingual', accent: '#D97706', blueCollar: true },
  { id: 'minimal-slate', name: 'Minimal Executive', accent: '#334155', blueCollar: false },
];

export function ProfileResumePage() {
  const { user, refreshSession, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'profile' | 'resume' | 'vault'>(
    searchParams.get('tab') === 'resume' ? 'resume' : 'profile'
  );

  // Profile fields
  const [headline, setHeadline] = useState(user?.profile?.headline || '');
  const [qualification, setQualification] = useState<QualificationLevel>(user?.profile?.qualification || 'Degree');
  const [currentDistrict, setCurrentDistrict] = useState(user?.profile?.currentDistrict || 'Hyderabad');
  const [expYears, setExpYears] = useState(user?.profile?.experienceYears || 0);
  const [expectedMin, setExpectedMin] = useState(user?.profile?.expectedSalaryMin || 20000);
  const [noticePeriod, setNoticePeriod] = useState(user?.profile?.noticePeriod || 'Immediate');
  const [hasLicence, setHasLicence] = useState(Boolean(user?.profile?.hasDrivingLicence));
  const [returningBreak, setReturningBreak] = useState(Boolean(user?.profile?.returningAfterBreak));
  const [privacyMode, setPrivacyMode] = useState<'all' | 'applied_only' | 'hidden'>(user?.profile?.privacyMode || 'all');
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState(user?.profile?.skills || []);
  const [quickTrade, setQuickTrade] = useState(user?.profile?.trade || '');

  // AI Parser
  const [pasteText, setPasteText] = useState('');
  const [parsing, setParsing] = useState(false);

  // Resume Builder
  const [selectedTemplate, setSelectedTemplate] = useState(RESUME_TEMPLATES[0].id);
  const [resumeData, setResumeData] = useState<ResumeBuilderData>(
    user?.resumes?.[0]?.data || {
      fullName: user?.name || 'Candidate Name',
      phone: user?.phone || '+91 90000 11223',
      email: user?.email || 'candidate@jobznext.com',
      district: user?.profile?.currentDistrict || 'Hyderabad, Telangana',
      headline: user?.profile?.headline || 'Job Seeker',
      summary: 'Reliable, punctual candidate ready to join immediately across Andhra Pradesh or Telangana.',
      experience: [{ role: 'Trainee / Associate', company: 'Regional Employer', duration: '2025 – 2026', details: 'Daily operations and quality checks.' }],
      education: [{ degree: user?.profile?.qualification || 'Degree / ITI', institution: 'Regional Institute', year: '2025' }],
      skills: (user?.profile?.skills || []).map((s) => s.name),
      languages: user?.profile?.languages || ['Telugu', 'English'],
      sectionOrder: ['summary', 'experience', 'education', 'skills', 'languages'],
    }
  );

  useEffect(() => {
    document.title = 'Profile & Resume Builder — JobzNext';
  }, []);

  if (!user || !user.profile) return null;

  const completeness = computeProfileCompleteness(user);
  const activeTpl = RESUME_TEMPLATES.find((t) => t.id === selectedTemplate) || RESUME_TEMPLATES[0];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await authService.updateUser(user.id, {
      profile: {
        ...user.profile!,
        headline,
        qualification,
        currentDistrict,
        experienceYears: Number(expYears),
        expectedSalaryMin: Number(expectedMin),
        noticePeriod: noticePeriod as typeof user.profile.noticePeriod,
        hasDrivingLicence: hasLicence,
        returningAfterBreak: returningBreak,
        privacyMode,
        skills,
        trade: quickTrade,
      },
    });
    await refreshSession();
    showToast('Profile saved!', 'success');
  };

  const handleParseResumeAi = async () => {
    if (!pasteText.trim()) return;
    setParsing(true);
    try {
      const parsed = await callAiEndpoint<{
        fullName: string;
        headline: string;
        skills: string[];
        experienceYears: number;
        summary: string;
      }>('resume-parse', { text: pasteText });
      setHeadline(parsed.headline);
      setExpYears(parsed.experienceYears);
      setSkills(parsed.skills.map((name) => ({ name, level: 'intermediate' as const })));
      setResumeData((prev) => ({
        ...prev,
        fullName: parsed.fullName,
        headline: parsed.headline,
        summary: parsed.summary,
        skills: parsed.skills,
      }));
      showToast(
        parsed.source === 'gemini' ? 'Auto-filled using Gemini AI' : 'Auto-filled using offline parser',
        'success'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleUploadMockFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const existing = user.resumes || [];
    if (existing.length >= 5) {
      showToast('Maximum 5 resumes allowed. Remove one first.', 'warning');
      return;
    }
    const nextFile: ResumeFile = {
      id: `res-${Date.now()}`,
      name: file.name,
      sizeKb: Math.max(42, Math.round(file.size / 1024)),
      uploadedAt: new Date().toISOString().slice(0, 10),
      isDefault: existing.length === 0,
    };
    await authService.updateUser(user.id, { resumes: [...existing, nextFile] });
    await refreshSession();
    showToast(`Uploaded ${file.name}`, 'success');
  };

  const handleSaveBuiltResume = async () => {
    const existing = user.resumes || [];
    const built: ResumeFile = {
      id: `res-built-${Date.now()}`,
      name: `${resumeData.fullName.replace(/\s+/g, '_')}_${activeTpl.id}.pdf`,
      sizeKb: 145,
      uploadedAt: new Date().toISOString().slice(0, 10),
      isDefault: true,
      templateId: selectedTemplate,
      data: resumeData,
    };
    const next = [built, ...existing.map((r) => ({ ...r, isDefault: false }))].slice(0, 5);
    await authService.updateUser(user.id, { resumes: next });
    await refreshSession();
    showToast('Built resume saved and set as default!', 'success');
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const order = [...resumeData.sectionOrder];
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    [order[idx], order[target]] = [order[target], order[idx]];
    setResumeData({ ...resumeData, sectionOrder: order });
  };

  const resumeScore = Math.min(
    100,
    45 +
      (resumeData.summary.length > 30 ? 15 : 0) +
      (resumeData.skills.length >= 4 ? 20 : 10) +
      (resumeData.experience.length >= 1 ? 20 : 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text)]">Profile, Resume Builder & Document Vault</h1>
          <p className="text-xs text-[var(--muted)]">Completeness: {completeness.percent}% · Keep details updated for 2-tap Quick Apply.</p>
        </div>
        <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1">
          {[
            { id: 'profile', label: 'Profile' },
            { id: 'resume', label: 'Resume Builder (8 Templates)' },
            { id: 'vault', label: 'Document Vault' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === t.id ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'profile' && (
        <div className="space-y-6">
          {/* AI Resume Parser */}
          <Card className="p-5 bg-gradient-to-r from-[var(--lavender-from)] to-[var(--lavender-to)]">
            <div className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
              <Sparkles className="h-4 w-4 text-[var(--primary)]" />
              AI Resume Auto-Fill (Paste existing CV text)
            </div>
            <textarea
              rows={3}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste any bio, resume text, or WhatsApp intro to auto-fill headline, skills & summary..."
              className="mt-2.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
            />
            <div className="mt-2 flex justify-end">
              <Button size="sm" onClick={handleParseResumeAi} disabled={parsing}>
                {parsing ? 'Parsing...' : 'Auto-Fill Profile with AI'}
              </Button>
            </div>
          </Card>

          <form onSubmit={handleSaveProfile} className="space-y-5">
            <Card className="p-5 space-y-4">
              <h2 className="text-sm font-bold">Core Profile & Blue-Collar Quick Trade</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Career Headline" value={headline} onChange={(e) => setHeadline(e.target.value)} required />
                <Input label="Trade / Specialty (for Blue-Collar Quick Apply)" value={quickTrade} onChange={(e) => setQuickTrade(e.target.value)} placeholder="e.g. Electrician, Driver, CNC Operator" />
                <Select label="Highest Qualification" value={qualification} onChange={(e) => setQualification(e.target.value as QualificationLevel)}>
                  <option value="10th">10th Pass</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="ITI">ITI</option>
                  <option value="Diploma">Diploma</option>
                  <option value="Degree">Degree</option>
                  <option value="PG">Post Graduate</option>
                </Select>
                <Select label="Current District" value={currentDistrict} onChange={(e) => setCurrentDistrict(e.target.value)}>
                  {ALL_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.nameEn}>{d.nameEn} ({d.state})</option>
                  ))}
                </Select>
                <Input label="Experience (Years)" type="number" min={0} max={40} value={expYears} onChange={(e) => setExpYears(Number(e.target.value))} />
                <Input label="Expected Monthly Salary (₹)" type="number" min={5000} step={1000} value={expectedMin} onChange={(e) => setExpectedMin(Number(e.target.value))} />
                <Select label="Notice Period" value={noticePeriod} onChange={(e) => setNoticePeriod(e.target.value as typeof noticePeriod)}>
                  <option value="Immediate">Immediate</option>
                  <option value="15 Days">15 Days</option>
                  <option value="30 Days">30 Days</option>
                  <option value="60 Days">60 Days</option>
                </Select>
                <Select label="Profile Visibility Privacy" value={privacyMode} onChange={(e) => setPrivacyMode(e.target.value as typeof privacyMode)}>
                  <option value="all">Visible to all verified employers</option>
                  <option value="applied_only">Visible only to companies I apply to</option>
                  <option value="hidden">Hidden from recruiter search</option>
                </Select>
              </div>
              <div className="flex flex-wrap gap-5 pt-2 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={hasLicence} onChange={(e) => setHasLicence(e.target.checked)} />
                  <span>I hold a valid Driving Licence</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={returningBreak} onChange={(e) => setReturningBreak(e.target.checked)} />
                  <span>Returning to work after a career break</span>
                </label>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-bold">Skills ({skills.length})</h2>
              <div className="flex flex-wrap gap-2">
                {skills.map((s) => (
                  <Badge key={s.name} tone="primary">
                    {s.name} ({s.level})
                    <button
                      type="button"
                      onClick={() => setSkills(skills.filter((x) => x.name !== s.name))}
                      className="ml-1 font-bold cursor-pointer"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  list="popular-skills-datalist"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  placeholder="Add skill (e.g. React, Electrical Wiring, Tally)..."
                  className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
                />
                <datalist id="popular-skills-datalist">
                  {POPULAR_SKILLS.map((ps) => (
                    <option key={ps} value={ps} />
                  ))}
                </datalist>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!skillInput.trim()) return;
                    if (!skills.some((x) => x.name.toLowerCase() === skillInput.trim().toLowerCase())) {
                      setSkills([...skills, { name: skillInput.trim(), level: 'intermediate' }]);
                    }
                    setSkillInput('');
                  }}
                >
                  Add
                </Button>
              </div>
            </Card>

            <div className="flex justify-end">
              <Button type="submit">Save Profile Changes</Button>
            </div>
          </form>
        </div>
      )}

      {tab === 'resume' && (
        <div className="space-y-6">
          {/* Uploaded Resumes (up to 5) */}
          <Card className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold">Uploaded Resumes ({user.resumes?.length || 0}/5)</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-semibold hover:border-[var(--primary)]">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload PDF / DOCX</span>
                <input type="file" accept=".pdf,.doc,.docx" onChange={handleUploadMockFile} className="hidden" />
              </label>
            </div>
            <div className="space-y-2">
              {(user.resumes || []).map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--primary)]" />
                    <span className="font-semibold">{r.name}</span>
                    <span className="text-[var(--muted)]">{r.sizeKb} KB</span>
                    {r.isDefault && <Badge tone="success">Default</Badge>}
                  </div>
                  <div className="flex items-center gap-2">
                    {!r.isDefault && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          const next = (user.resumes || []).map((x) => ({ ...x, isDefault: x.id === r.id }));
                          await authService.updateUser(user.id, { resumes: next });
                          await refreshSession();
                          showToast('Default resume updated', 'success');
                        }}
                      >
                        Set Default
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        const next = (user.resumes || []).filter((x) => x.id !== r.id);
                        await authService.updateUser(user.id, { resumes: next });
                        await refreshSession();
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* 8-Template Live Resume Builder */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="p-5 lg:col-span-5 space-y-4 no-print">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Resume Builder</h2>
                <Badge tone="primary">Score: {resumeScore}/100</Badge>
              </div>
              <ProgressBar value={resumeScore} />

              <Select label="Choose Template (8 Styles)" value={selectedTemplate} onChange={(e) => setSelectedTemplate(e.target.value)}>
                {RESUME_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {t.blueCollar ? '(Simple 1-Page)' : ''}
                  </option>
                ))}
              </Select>

              <Input label="Full Name" value={resumeData.fullName} onChange={(e) => setResumeData({ ...resumeData, fullName: e.target.value })} />
              <Input label="Headline / Trade" value={resumeData.headline} onChange={(e) => setResumeData({ ...resumeData, headline: e.target.value })} />
              <Input label="District" value={resumeData.district} onChange={(e) => setResumeData({ ...resumeData, district: e.target.value })} />
              <div>
                <label className="mb-1 block text-xs font-semibold">Summary</label>
                <textarea
                  rows={3}
                  value={resumeData.summary}
                  onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold">Reorder Sections</p>
                <div className="space-y-1">
                  {resumeData.sectionOrder.map((sec, i) => (
                    <div key={sec} className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs capitalize">
                      <span>{sec}</span>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => moveSection(i, -1)} aria-label={`Move ${sec} up`} className="p-1 cursor-pointer">
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button type="button" onClick={() => moveSection(i, 1)} aria-label={`Move ${sec} down`} className="p-1 cursor-pointer">
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button size="sm" onClick={handleSaveBuiltResume}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Save to Profile
                </Button>
                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Download PDF
                </Button>
              </div>
            </Card>

            {/* Live Printable Preview */}
            <Card className="p-8 lg:col-span-7 bg-white text-slate-900">
              <div className="border-b-2 pb-4" style={{ borderColor: activeTpl.accent }}>
                <h3 className="text-2xl font-extrabold" style={{ color: activeTpl.accent }}>
                  {resumeData.fullName}
                </h3>
                <p className="text-sm font-semibold text-slate-700">{resumeData.headline}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {resumeData.phone} · {resumeData.email} · {resumeData.district}
                </p>
              </div>
              <div className="mt-5 space-y-4 text-xs">
                {resumeData.sectionOrder.map((sec) => {
                  if (sec === 'summary') {
                    return (
                      <div key={sec}>
                        <h4 className="font-bold uppercase tracking-wide text-slate-500">Summary</h4>
                        <p className="mt-1 leading-relaxed text-slate-800">{resumeData.summary}</p>
                      </div>
                    );
                  }
                  if (sec === 'experience') {
                    return (
                      <div key={sec}>
                        <h4 className="font-bold uppercase tracking-wide text-slate-500">Experience</h4>
                        {resumeData.experience.map((ex, idx) => (
                          <div key={idx} className="mt-1.5">
                            <p className="font-bold text-slate-900">
                              {ex.role} — {ex.company} ({ex.duration})
                            </p>
                            <p className="text-slate-700">{ex.details}</p>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  if (sec === 'education') {
                    return (
                      <div key={sec}>
                        <h4 className="font-bold uppercase tracking-wide text-slate-500">Education</h4>
                        {resumeData.education.map((ed, idx) => (
                          <p key={idx} className="mt-1 text-slate-800">
                            <strong>{ed.degree}</strong> · {ed.institution} ({ed.year})
                          </p>
                        ))}
                      </div>
                    );
                  }
                  if (sec === 'skills') {
                    return (
                      <div key={sec}>
                        <h4 className="font-bold uppercase tracking-wide text-slate-500">Key Skills</h4>
                        <p className="mt-1 text-slate-800">{resumeData.skills.join(' · ')}</p>
                      </div>
                    );
                  }
                  return (
                    <div key={sec}>
                      <h4 className="font-bold uppercase tracking-wide text-slate-500">Languages</h4>
                      <p className="mt-1 text-slate-800">{resumeData.languages.join(' · ')}</p>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'vault' && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="text-sm font-bold">Consent-Based Document Vault</h2>
          </div>
          <AlertBox tone="info">
            Store ITI certificates, marksheets, or licences securely. Employers only view documents you explicitly mark for sharing.
          </AlertBox>
          <div className="space-y-2">
            {(user.profile.vaultDocuments || []).map((doc) => (
              <div key={doc.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs">
                <div>
                  <p className="font-bold">{doc.label}</p>
                  <p className="text-[var(--muted)]">Uploaded {doc.uploadedAt}</p>
                </div>
                <Badge tone={doc.sharedWithApplied ? 'success' : 'neutral'}>
                  {doc.sharedWithApplied ? 'Shared with Applied Employers' : 'Private'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
