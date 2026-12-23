import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Edit2,
  FileText,
  History,
  Plus,
  Printer,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import type { Job, ResumeBuilderData, ResumeFile, User } from '../../../types';
import { callAiEndpoint } from '../../../services/aiClient';
import { candidateService, jobsService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { AlertBox, Badge, Button, Card, Input, ProgressBar, Select } from '../../../components/ui';

export const RESUME_TEMPLATES = [
  { id: 'modern-blue', name: 'Modern Hyderabad Tech', accent: '#275DF5', blueCollar: false },
  { id: 'simple-trade', name: 'Simple 1-Page Blue-Collar / ITI', accent: '#0F766E', blueCollar: true },
  { id: 'classic-clean', name: 'Classic Corporate', accent: '#1E293B', blueCollar: false },
  { id: 'pharma-pro', name: 'Pharma & Lab Specialist', accent: '#0284C7', blueCollar: false },
  { id: 'banking-edge', name: 'Banking & Accounts', accent: '#16A34A', blueCollar: false },
  { id: 'fresher-campus', name: 'Fresher Campus Pro', accent: '#7C3AED', blueCollar: false },
  { id: 'telugu-bilingual', name: 'Telugu States Bilingual', accent: '#D97706', blueCollar: true },
  { id: 'minimal-slate', name: 'Minimal Executive', accent: '#334155', blueCollar: false },
];

function buildDataFromProfile(user: User): ResumeBuilderData {
  const p = user.profile;
  return {
    fullName: user.name || 'Candidate Name',
    phone: user.phone || '',
    email: user.email || '',
    district: p?.personalInfo?.currentCity || p?.currentDistrict || 'Hyderabad',
    headline: p?.headline || 'Job Seeker',
    summary: p?.professionalInfo?.summary || '',
    experience: (p?.workExperience || []).map((ex) => ({
      role: ex.designation,
      company: ex.companyName,
      duration: `${ex.startMonthYear} – ${ex.currentlyWorking ? 'Present' : ex.endMonthYear || ''}`,
      details: ex.responsibilities || '',
    })),
    education: (p?.educationList || []).map((ed) => ({
      degree: ed.degree || ed.qualification,
      institution: ed.institution,
      year: ed.passingYear,
    })),
    skills: (p?.skills || []).map((s) => s.name),
    languages: p?.languages || ['Telugu', 'English'],
    sectionOrder: ['summary', 'experience', 'education', 'skills', 'languages'],
  };
}

export function ResumeBuilderTab({ user }: { user: User }) {
  const { refreshSession, showToast } = useApp();
  const resumes = user.resumes || [];
  const [activeResumeId, setActiveResumeId] = useState<string>(resumes[0]?.id || '');
  const activeResume = resumes.find((r) => r.id === activeResumeId) || resumes[0];

  const [selectedTemplate, setSelectedTemplate] = useState(
    activeResume?.templateId || RESUME_TEMPLATES[0].id
  );
  const [resumeTitle, setResumeTitle] = useState(activeResume?.name || `${user.name}_Resume`);
  const [resumeData, setResumeData] = useState<ResumeBuilderData>(
    activeResume?.data || buildDataFromProfile(user)
  );
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [saving, setSaving] = useState(false);

  // AI & ATS Analysis
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [customJd, setCustomJd] = useState('');
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [atsResult, setAtsResult] = useState<{
    atsScore: number;
    strengths?: string[];
    improvements?: string[];
    matchedKeywords?: string[];
    missingKeywords?: string[];
  } | null>(null);

  useEffect(() => {
    jobsService
      .searchJobs({ limit: 30 })
      .then((res) => setJobs(res.items))
      .catch(() => {});
  }, []);

  const selectResume = (r: ResumeFile) => {
    setActiveResumeId(r.id);
    setResumeTitle(r.name);
    setSelectedTemplate(r.templateId || RESUME_TEMPLATES[0].id);
    setResumeData(r.data || buildDataFromProfile(user));
  };

  const persistResumes = async (next: ResumeFile[], message: string) => {
    setSaving(true);
    try {
      await candidateService.saveResumes(next);
      await refreshSession();
      showToast(message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save resumes', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCurrent = async () => {
    const now = new Date().toISOString();
    const versionEntry = {
      id: `ver-${Date.now()}`,
      label: `Saved ${new Date().toLocaleTimeString()}`,
      savedAt: now,
      data: resumeData,
    };

    if (activeResume) {
      const next = resumes.map((r) =>
        r.id === activeResume.id
          ? {
              ...r,
              name: resumeTitle.trim() || r.name,
              templateId: selectedTemplate,
              updatedAt: now,
              data: resumeData,
              versions: [versionEntry, ...(r.versions || [])].slice(0, 8),
            }
          : r
      );
      await persistResumes(next, 'Resume saved with version snapshot');
    } else {
      const created: ResumeFile = {
        id: `res-${Date.now()}`,
        name: resumeTitle.trim() || `${user.name.replace(/\s+/g, '_')}_Resume`,
        sizeKb: 128,
        uploadedAt: now.slice(0, 10),
        updatedAt: now,
        isDefault: true,
        templateId: selectedTemplate,
        data: resumeData,
        versions: [versionEntry],
      };
      setActiveResumeId(created.id);
      await persistResumes([created, ...resumes], 'Resume created and set as default');
    }
  };

  const handleCreateNew = async () => {
    const now = new Date().toISOString();
    const freshData = buildDataFromProfile(user);
    const created: ResumeFile = {
      id: `res-${Date.now()}`,
      name: `Resume_${resumes.length + 1}`,
      sizeKb: 120,
      uploadedAt: now.slice(0, 10),
      updatedAt: now,
      isDefault: resumes.length === 0,
      templateId: selectedTemplate,
      data: freshData,
      versions: [{ id: `ver-${Date.now()}`, label: 'Initial draft', savedAt: now, data: freshData }],
    };
    selectResume(created);
    await persistResumes([created, ...resumes], 'New resume created from profile');
  };

  const handleDuplicate = async (r: ResumeFile) => {
    const now = new Date().toISOString();
    const copy: ResumeFile = {
      ...r,
      id: `res-${Date.now()}`,
      name: `${r.name} (Copy)`,
      isDefault: false,
      uploadedAt: now.slice(0, 10),
      updatedAt: now,
    };
    await persistResumes([copy, ...resumes], `Duplicated "${r.name}"`);
  };

  const handleExportDocx = () => {
    const html = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word'>
      <head><meta charset='utf-8'><title>${resumeData.fullName}</title></head>
      <body style="font-family:Calibri,Arial,sans-serif;padding:24px;">
        <h1 style="margin:0;color:#275DF5;">${resumeData.fullName}</h1>
        <p style="margin:4px 0;font-weight:bold;">${resumeData.headline}</p>
        <p style="margin:0 0 16px;color:#555;">${resumeData.phone} | ${resumeData.email} | ${resumeData.district}</p>
        <h3>Summary</h3><p>${resumeData.summary}</p>
        <h3>Experience</h3>
        ${resumeData.experience.map((e) => `<p><strong>${e.role}</strong> — ${e.company} (${e.duration})<br/>${e.details}</p>`).join('')}
        <h3>Education</h3>
        ${resumeData.education.map((ed) => `<p><strong>${ed.degree}</strong> — ${ed.institution} (${ed.year})</p>`).join('')}
        <h3>Skills</h3><p>${resumeData.skills.join(', ')}</p>
        <h3>Languages</h3><p>${resumeData.languages.join(', ')}</p>
      </body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(resumeTitle || resumeData.fullName).replace(/\s+/g, '_')}.doc`;
    a.click();
    showToast('Word document (.doc) downloaded', 'success');
  };

  const handleAtsAnalyze = async (mode: 'analyze' | 'tailor') => {
    const selectedJob = jobs.find((j) => j.id === selectedJobId);
    const jdText = customJd.trim() || selectedJob?.description || '';
    if (mode === 'tailor' && !jdText) {
      showToast('Select a target job or paste a job description first.', 'warning');
      return;
    }
    setAiBusy(mode);
    try {
      const res = await callAiEndpoint<{
        atsScore: number;
        strengths?: string[];
        improvements?: string[];
        matchedKeywords?: string[];
        missingKeywords?: string[];
        headline?: string;
        summary?: string;
        matchedSkills?: string[];
        missingSkills?: string[];
      }>('resume-ats', {
        mode,
        resumeData,
        candidateProfile: user.profile,
        jobTitle: selectedJob?.title,
        jobDescription: jdText,
      });

      if (mode === 'tailor') {
        setResumeData((prev) => ({
          ...prev,
          headline: res.headline || prev.headline,
          summary: res.summary || prev.summary,
          skills: res.matchedSkills?.length ? res.matchedSkills : prev.skills,
        }));
        setAtsResult({
          atsScore: res.atsScore,
          matchedKeywords: res.matchedSkills,
          missingKeywords: res.missingSkills,
        });
        showToast('Tailored resume generated using your genuine profile! Review & save.', 'success');
      } else {
        setAtsResult(res);
        showToast(`ATS Compatibility Score: ${res.atsScore}/100`, 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI ATS analysis unavailable', 'warning');
    } finally {
      setAiBusy(null);
    }
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const order = [...resumeData.sectionOrder];
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    [order[idx], order[target]] = [order[target], order[idx]];
    setResumeData({ ...resumeData, sectionOrder: order });
  };

  const activeTpl = RESUME_TEMPLATES.find((t) => t.id === selectedTemplate) || RESUME_TEMPLATES[0];

  return (
    <div className="space-y-6">
      {/* Multi-Resume Manager */}
      <Card className="p-5 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">My Resumes ({resumes.length}/10)</h2>
            <p className="text-xs text-[var(--muted)]">
              Maintain multiple role-specific resumes, duplicate versions, and set your default for Quick Apply.
            </p>
          </div>
          <Button type="button" size="sm" onClick={handleCreateNew} disabled={saving}>
            <Plus className="h-3.5 w-3.5" /> Create New Resume
          </Button>
        </div>

        <div className="space-y-2">
          {resumes.map((r) => (
            <div
              key={r.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                activeResume?.id === r.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]/30' : 'border-[var(--border)]'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--primary)]" />
                {renamingId === r.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs"
                    />
                    <Button
                      size="sm"
                      onClick={async () => {
                        const next = resumes.map((x) =>
                          x.id === r.id ? { ...x, name: renameValue.trim() || x.name } : x
                        );
                        setRenamingId(null);
                        await persistResumes(next, 'Resume renamed');
                      }}
                    >
                      Save
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectResume(r)}
                    className="font-bold text-[var(--text)] hover:text-[var(--primary)] cursor-pointer"
                  >
                    {r.name}
                  </button>
                )}
                {r.isDefault && <Badge tone="success">Default</Badge>}
                {r.versions && r.versions.length > 0 && (
                  <Badge tone="neutral">{r.versions.length} versions</Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => selectResume(r)}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRenamingId(r.id);
                    setRenameValue(r.name);
                  }}
                >
                  <Edit2 className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDuplicate(r)}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                {!r.isDefault && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      persistResumes(
                        resumes.map((x) => ({ ...x, isDefault: x.id === r.id })),
                        'Default resume updated'
                      )
                    }
                  >
                    Set Default
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    persistResumes(
                      resumes.filter((x) => x.id !== r.id),
                      'Resume deleted'
                    )
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* AI ATS & Job-Specific Tailoring */}
      <Card className="p-5 space-y-3 no-print">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[var(--primary)]" />
          <h3 className="text-sm font-bold text-[var(--text)]">
            AI ATS Compatibility & Job-Specific Resume Tailoring
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Select Target Job (Optional)"
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
          >
            <option value="">-- Choose an active job or paste JD below --</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.companyName} ({j.district})
              </option>
            ))}
          </Select>
          <div className="flex items-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={aiBusy !== null}
              onClick={() => handleAtsAnalyze('analyze')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy === 'analyze' ? 'Analyzing...' : 'Analyze ATS Score'}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={aiBusy !== null}
              onClick={() => handleAtsAnalyze('tailor')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy === 'tailor' ? 'Tailoring...' : 'Tailor for Selected Job'}
            </Button>
          </div>
        </div>
        <textarea
          rows={2}
          value={customJd}
          onChange={(e) => setCustomJd(e.target.value)}
          placeholder="Or paste any Job Description here for keyword comparison..."
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
        />

        {atsResult && (
          <AlertBox tone={atsResult.atsScore >= 75 ? 'success' : 'info'} title={`ATS Score: ${atsResult.atsScore}/100`}>
            <div className="space-y-2 mt-1">
              <ProgressBar value={atsResult.atsScore} />
              {atsResult.matchedKeywords && atsResult.matchedKeywords.length > 0 && (
                <p><strong>Matched Keywords:</strong> {atsResult.matchedKeywords.join(', ')}</p>
              )}
              {atsResult.missingKeywords && atsResult.missingKeywords.length > 0 && (
                <p><strong>Missing Keywords / Skill Gaps:</strong> {atsResult.missingKeywords.join(', ')}</p>
              )}
              {atsResult.improvements && atsResult.improvements.length > 0 && (
                <ul className="list-disc pl-4">
                  {atsResult.improvements.map((imp, i) => <li key={i}>{imp}</li>)}
                </ul>
              )}
            </div>
          </AlertBox>
        )}
      </Card>

      {/* Editor + Live Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5 space-y-4 no-print">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Editor & 8 Templates</h3>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setResumeData(buildDataFromProfile(user));
                showToast('Synced latest data from your Profile', 'info');
              }}
            >
              Sync from Profile
            </Button>
          </div>

          <Input
            label="Resume Name"
            value={resumeTitle}
            onChange={(e) => setResumeTitle(e.target.value)}
          />
          <Select
            label="Template Style"
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value)}
          >
            {RESUME_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.blueCollar ? '(Simple 1-Page)' : ''}
              </option>
            ))}
          </Select>
          <Input
            label="Full Name"
            value={resumeData.fullName}
            onChange={(e) => setResumeData({ ...resumeData, fullName: e.target.value })}
          />
          <Input
            label="Headline"
            value={resumeData.headline}
            onChange={(e) => setResumeData({ ...resumeData, headline: e.target.value })}
          />
          <div>
            <label className="mb-1 block text-xs font-semibold">Professional Summary</label>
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
                    <button type="button" onClick={() => moveSection(i, -1)} className="p-1 cursor-pointer">
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={() => moveSection(i, 1)} className="p-1 cursor-pointer">
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {activeResume?.versions && activeResume.versions.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
              <p className="text-xs font-semibold flex items-center gap-1">
                <History className="h-3.5 w-3.5" /> Version History
              </p>
              <div className="max-h-28 overflow-y-auto space-y-1">
                {activeResume.versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between text-[11px] rounded border border-[var(--border)] px-2 py-1">
                    <span>{v.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setResumeData(v.data);
                        showToast(`Restored "${v.label}"`, 'info');
                      }}
                      className="text-[var(--primary)] font-semibold hover:underline cursor-pointer"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Button size="sm" onClick={handleSaveCurrent} disabled={saving}>
              <CheckCircle2 className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Resume'}
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Export PDF
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportDocx}>
              <Download className="h-3.5 w-3.5" /> Export DOCX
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
                    <p className="mt-1 leading-relaxed text-slate-800">{resumeData.summary || 'Add a professional summary in your profile or editor.'}</p>
                  </div>
                );
              }
              if (sec === 'experience') {
                return (
                  <div key={sec}>
                    <h4 className="font-bold uppercase tracking-wide text-slate-500">Experience</h4>
                    {resumeData.experience.length === 0 ? (
                      <p className="mt-1 text-slate-500">Fresher / Entry-level candidate</p>
                    ) : (
                      resumeData.experience.map((ex, idx) => (
                        <div key={idx} className="mt-1.5">
                          <p className="font-bold text-slate-900">
                            {ex.role} — {ex.company} ({ex.duration})
                          </p>
                          <p className="text-slate-700">{ex.details}</p>
                        </div>
                      ))
                    )}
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
                    <p className="mt-1 text-slate-800">{(resumeData.skills || []).join(' · ')}</p>
                  </div>
                );
              }
              return (
                <div key={sec}>
                  <h4 className="font-bold uppercase tracking-wide text-slate-500">Languages</h4>
                  <p className="mt-1 text-slate-800">{(resumeData.languages || []).join(' · ')}</p>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}

