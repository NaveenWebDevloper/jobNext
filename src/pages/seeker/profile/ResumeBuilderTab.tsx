import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  History,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Share2,
  Sparkles,
  Target,
  Trash2,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  Job,
  ResumeBuilderData,
  ResumeCertificationItem,
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumeFile,
  ResumeProjectItem,
  ResumeSectionId,
  User,
} from '../../../types';
import { callAiEndpoint } from '../../../services/aiClient';
import { candidateService, jobsService, resumesService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { AlertBox, Badge, Button, Card, Input, Modal, ProgressBar, Select } from '../../../components/ui';
import { FONT_PAIRINGS, RESUME_THEMES, resolveDesignTokens } from './resumeDesignTokens';
import { RESUME_TEMPLATES, ResumeTemplateRenderer } from './ResumeTemplates';

const DEFAULT_SECTION_ORDER: ResumeSectionId[] = [
  'summary',
  'experience',
  'education',
  'projects',
  'certifications',
  'skills',
  'languages',
];

const ACCENT_SWATCHES = ['#275DF5', '#0F766E', '#1E293B', '#0284C7', '#15803D', '#7C3AED', '#D97706', '#BE123C'];

function normalizeResumeData(raw: Partial<ResumeBuilderData> | undefined, user: User): ResumeBuilderData {
  const p = user.profile;
  const baseOrder = raw?.sectionOrder?.length ? raw.sectionOrder : DEFAULT_SECTION_ORDER;
  const mergedOrder = Array.from(new Set([...baseOrder, ...DEFAULT_SECTION_ORDER])) as ResumeSectionId[];

  return {
    fullName: raw?.fullName ?? user.name ?? 'Candidate Name',
    phone: raw?.phone ?? user.phone ?? '',
    email: raw?.email ?? user.email ?? '',
    district: raw?.district ?? p?.personalInfo?.currentCity ?? p?.currentDistrict ?? 'Hyderabad',
    headline: raw?.headline ?? p?.headline ?? 'Job Seeker',
    summary: raw?.summary ?? p?.professionalInfo?.summary ?? '',
    linkedinUrl: raw?.linkedinUrl ?? '',
    githubUrl: raw?.githubUrl ?? '',
    portfolioUrl: raw?.portfolioUrl ?? '',
    photoUrl: raw?.photoUrl ?? p?.photoUrl ?? user.avatarUrl ?? '',
    showPhoto: raw?.showPhoto ?? true,
    accentColor: raw?.accentColor,
    themeId: raw?.themeId,
    fontPairingId: raw?.fontPairingId,
    headingCase: raw?.headingCase ?? 'title',
    photoShape: raw?.photoShape ?? 'circle',
    skillStyle: raw?.skillStyle,
    fontScale: raw?.fontScale ?? 'standard',
    isPublic: raw?.isPublic ?? false,
    publicSlug: raw?.publicSlug,
    experience:
      raw?.experience ??
      (p?.workExperience || []).map((ex, i) => ({
        id: ex.id || `exp-${i}`,
        role: ex.designation,
        company: ex.companyName,
        duration: `${ex.startMonthYear} – ${ex.currentlyWorking ? 'Present' : ex.endMonthYear || ''}`,
        details: ex.responsibilities || '',
      })),
    education:
      raw?.education ??
      (p?.educationList || []).map((ed, i) => ({
        id: ed.id || `edu-${i}`,
        degree: ed.degree || ed.qualification,
        institution: ed.institution,
        location: ed.location,
        year: ed.passingYear,
        score: ed.score,
      })),
    projects:
      raw?.projects ??
      (p?.projects || []).map((pr, i) => ({
        id: pr.id || `proj-${i}`,
        title: pr.title,
        technologies: pr.technologies || [],
        link: pr.liveUrl || pr.githubUrl,
        details: pr.description || '',
      })),
    certifications:
      raw?.certifications ??
      (p?.certificationsList || []).map((c, i) => ({
        id: c.id || `cert-${i}`,
        name: c.name,
        issuer: c.issuingOrg,
        year: c.issueDate,
      })),
    skills: raw?.skills ?? (p?.skills || []).map((s) => s.name),
    languages: raw?.languages ?? p?.languages ?? ['Telugu', 'English'],
    sectionOrder: mergedOrder,
    hiddenSections: raw?.hiddenSections ?? [],
  };
}

type EditorPanel = 'contact' | 'summary' | 'experience' | 'education' | 'projects' | 'certifications' | 'skills' | 'design';

export function ResumeBuilderTab({ user }: { user: User }) {
  const { refreshSession, showToast } = useApp();
  const resumes = user.resumes || [];
  const [activeResumeId, setActiveResumeId] = useState<string>(resumes[0]?.id || '');
  const activeResume = resumes.find((r) => r.id === activeResumeId) || resumes[0];

  const [selectedTemplate, setSelectedTemplate] = useState(
    activeResume?.templateId || RESUME_TEMPLATES[0].id
  );
  const [resumeTitle, setResumeTitle] = useState(activeResume?.name || `${user.name}_Resume`);
  const [resumeData, setResumeData] = useState<ResumeBuilderData>(() =>
    normalizeResumeData(activeResume?.data, user)
  );
  const [undoSnapshot, setUndoSnapshot] = useState<ResumeBuilderData | null>(null);
  const [openPanel, setOpenPanel] = useState<EditorPanel>('contact');
  const [zoom, setZoom] = useState<number>(1);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [versionModalOpen, setVersionModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [proUnlocked, setProUnlocked] = useState(true);
  const [previewMode, setPreviewMode] = useState<'resume' | 'cover-letter'>('resume');
  const [showPageGuide, setShowPageGuide] = useState(true);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [coverLetter, setCoverLetter] = useState<{
    subject: string;
    salutation: string;
    body: string;
    signOff: string;
  } | null>(null);

  const [skillDraft, setSkillDraft] = useState('');
  const [langDraft, setLangDraft] = useState('');

  // AI & ATS Analysis
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [customJd, setCustomJd] = useState('');
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [atsResult, setAtsResult] = useState<{
    source?: string;
    atsScore: number;
    categoryScores?: { keywords: number; impact: number; completeness: number; formatting: number };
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
    setResumeData(normalizeResumeData(r.data, user));
    setUndoSnapshot(null);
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
    const freshData = normalizeResumeData(undefined, user);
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
    const d = resumeData;
    const html = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word'>
      <head><meta charset='utf-8'><title>${d.fullName}</title></head>
      <body style="font-family:Calibri,Arial,sans-serif;padding:24px;color:#0f172a;">
        <h1 style="margin:0;color:${d.accentColor || activeTpl.accent};">${d.fullName}</h1>
        <p style="margin:4px 0;font-weight:bold;">${d.headline}</p>
        <p style="margin:0 0 16px;color:#475569;">${[d.phone, d.email, d.district, d.linkedinUrl].filter(Boolean).join(' | ')}</p>
        <h3>Professional Summary</h3><p>${d.summary}</p>
        <h3>Work Experience</h3>
        ${d.experience.map((e) => `<p><strong>${e.role}</strong> — ${e.company} (${e.duration})<br/>${e.details.replace(/\n/g, '<br/>')}</p>`).join('')}
        <h3>Education</h3>
        ${d.education.map((ed) => `<p><strong>${ed.degree}</strong> — ${ed.institution} (${ed.year}) ${ed.score || ''}</p>`).join('')}
        ${(d.projects || []).length ? `<h3>Projects</h3>${(d.projects || []).map((p) => `<p><strong>${p.title}</strong> (${p.technologies.join(', ')})<br/>${p.details}</p>`).join('')}` : ''}
        ${(d.certifications || []).length ? `<h3>Certifications</h3>${(d.certifications || []).map((c) => `<p><strong>${c.name}</strong> — ${c.issuer} (${c.year})</p>`).join('')}` : ''}
        <h3>Skills</h3><p>${d.skills.join(', ')}</p>
        <h3>Languages</h3><p>${d.languages.join(', ')}</p>
      </body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${(resumeTitle || d.fullName).replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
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
        source?: string;
        atsScore: number;
        categoryScores?: { keywords: number; impact: number; completeness: number; formatting: number };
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
        setUndoSnapshot(resumeData);
        setResumeData((prev) => ({
          ...prev,
          headline: res.headline || prev.headline,
          summary: res.summary || prev.summary,
          skills: res.matchedSkills?.length ? res.matchedSkills : prev.skills,
        }));
        setAtsResult({
          source: res.source,
          atsScore: res.atsScore,
          categoryScores: res.categoryScores,
          matchedKeywords: res.matchedSkills || res.matchedKeywords,
          missingKeywords: res.missingSkills || res.missingKeywords,
          strengths: res.strengths,
          improvements: res.improvements,
        });
        showToast('Resume tailored using your genuine profile! Review or click Undo.', 'success');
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

  const runInlineAi = async (
    task: 'headline' | 'summary' | 'bullets' | 'project',
    input: string,
    context: Record<string, unknown>,
    onApply: (text: string) => void,
    busyKey: string
  ) => {
    setAiBusy(busyKey);
    try {
      const res = await callAiEndpoint<{ text?: string; source?: string }>('resume-enhance', {
        task,
        input,
        context,
      });
      if (res.text) {
        setUndoSnapshot(resumeData);
        onApply(res.text);
        showToast(
          res.source === 'gemini' ? 'Enhanced with Gemini AI!' : 'Enhanced with smart ATS phrasing!',
          'success'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI enhancement failed', 'warning');
    } finally {
      setAiBusy(null);
    }
  };

  const handleImportFromText = async () => {
    if (!importText.trim()) return;
    setAiBusy('import');
    try {
      const parsed = await callAiEndpoint<{
        fullName?: string;
        headline?: string;
        skills?: string[];
        summary?: string;
      }>('resume-parse', { text: importText });
      setUndoSnapshot(resumeData);
      setResumeData((prev) => ({
        ...prev,
        fullName: parsed.fullName || prev.fullName,
        headline: parsed.headline || prev.headline,
        summary: parsed.summary || prev.summary,
        skills: parsed.skills?.length ? Array.from(new Set([...prev.skills, ...parsed.skills])) : prev.skills,
      }));
      setImportModalOpen(false);
      setImportText('');
      showToast('Imported details into resume editor!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Parse failed', 'danger');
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

  const toggleSectionVisible = (sec: ResumeSectionId) => {
    const hidden = new Set(resumeData.hiddenSections || []);
    if (hidden.has(sec)) hidden.delete(sec);
    else hidden.add(sec);
    setResumeData({ ...resumeData, hiddenSections: Array.from(hidden) });
  };

  const addSkillChip = (raw: string) => {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setResumeData((prev) => ({
      ...prev,
      skills: Array.from(new Set([...prev.skills, ...parts])),
    }));
    setSkillDraft('');
  };

  const addLangChip = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setResumeData((prev) => ({
      ...prev,
      languages: Array.from(new Set([...prev.languages, clean])),
    }));
    setLangDraft('');
  };

  const activeTpl = RESUME_TEMPLATES.find((t) => t.id === selectedTemplate) || RESUME_TEMPLATES[0];

  const AccordionHeader = ({
    id,
    title,
    badge,
  }: {
    id: EditorPanel;
    title: string;
    badge?: string | number;
  }) => {
    const active = openPanel === id;
    return (
      <button
        type="button"
        onClick={() => setOpenPanel(id)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
          active
            ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 text-[var(--primary)]'
            : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text)] hover:border-[var(--primary)]/50'
        }`}
      >
        <span>{title}</span>
        {badge !== undefined && <Badge tone={active ? 'primary' : 'neutral'}>{badge}</Badge>}
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Multi-Resume Manager Bar */}
      <Card className="p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">My Resumes ({resumes.length}/10)</h2>
            <p className="text-xs text-[var(--muted)]">
              Create role-tailored resumes, track versions, and pick your default for Quick Apply.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <button
              type="button"
              onClick={() => setProUnlocked((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                proUnlocked
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-[var(--border)] text-[var(--muted)]'
              }`}
            >
              <Crown className="h-3.5 w-3.5 text-amber-500" />
              {proUnlocked ? 'Pro Studio Active (Demo)' : 'Unlock Pro (Demo)'}
            </button>
            <Button type="button" size="sm" variant="outline" onClick={() => setImportModalOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> AI Import CV Text
            </Button>
            <Button type="button" size="sm" onClick={handleCreateNew} disabled={saving}>
              <Plus className="h-3.5 w-3.5" /> New Resume
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {resumes.map((r) => {
            const isSel = activeResume?.id === r.id;
            return (
              <div
                key={r.id}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
                  isSel ? 'border-[var(--primary)] bg-[var(--primary-soft)]/35' : 'border-[var(--border)]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 text-[var(--primary)] shrink-0" />
                {renamingId === r.id ? (
                  <div className="flex items-center gap-1">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="w-32 rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-xs"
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
                      OK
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
                <button
                  type="button"
                  title="Rename"
                  onClick={() => {
                    setRenamingId(r.id);
                    setRenameValue(r.name);
                  }}
                  className="p-0.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <Edit2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Download Resume"
                  onClick={async () => {
                    try {
                      await resumesService.downloadResume(r.id, r.name || 'resume.pdf');
                    } catch {
                      selectResume(r);
                      handleExportDocx();
                    }
                  }}
                  className="p-0.5 text-[var(--primary)] hover:opacity-80 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Duplicate"
                  onClick={() => handleDuplicate(r)}
                  className="p-0.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                </button>
                {!r.isDefault && (
                  <button
                    type="button"
                    onClick={() =>
                      persistResumes(
                        resumes.map((x) => ({ ...x, isDefault: x.id === r.id })),
                        'Default resume updated'
                      )
                    }
                    className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    Set Default
                  </button>
                )}
                <button
                  type="button"
                  title="Delete"
                  onClick={() =>
                    persistResumes(
                      resumes.filter((x) => x.id !== r.id),
                      'Resume deleted'
                    )
                  }
                  className="p-0.5 text-[var(--danger)] cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </Card>

      {/* AI ATS & Job Tailoring Studio */}
      <Card className="p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[var(--primary)]" />
            <h3 className="text-sm font-bold text-[var(--text)]">
              AI ATS Score, Keyword Gap & Job Tailoring Studio
            </h3>
          </div>
          {undoSnapshot && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setResumeData(undoSnapshot);
                setUndoSnapshot(null);
                showToast('Reverted last AI edit', 'info');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Undo Last AI Edit
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
          <div className="sm:col-span-5">
            <Select
              label="Target Active Job (Optional)"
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
          </div>
          <div className="sm:col-span-7 flex flex-wrap gap-2">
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
              <Wand2 className="h-3.5 w-3.5" />
              {aiBusy === 'tailor' ? 'Tailoring...' : 'Tailor Resume for Job'}
            </Button>
          </div>
        </div>

        <textarea
          rows={2}
          value={customJd}
          onChange={(e) => setCustomJd(e.target.value)}
          placeholder="Paste any Job Description here to scan keyword matches, missing skills, and ATS compatibility..."
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
        />

        {atsResult && (
          <AlertBox
            tone={atsResult.atsScore >= 75 ? 'success' : 'info'}
            title={`ATS Compatibility: ${atsResult.atsScore}/100 (${atsResult.source === 'gemini' ? 'Gemini AI' : 'Smart ATS Engine'})`}
          >
            <div className="space-y-3 mt-1.5">
              <ProgressBar value={atsResult.atsScore} />
              {atsResult.categoryScores && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/40 p-2">
                    <span className="text-[var(--muted)] block">Keywords</span>
                    <strong>{atsResult.categoryScores.keywords}%</strong>
                  </div>
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/40 p-2">
                    <span className="text-[var(--muted)] block">Impact & Metrics</span>
                    <strong>{atsResult.categoryScores.impact}%</strong>
                  </div>
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/40 p-2">
                    <span className="text-[var(--muted)] block">Completeness</span>
                    <strong>{atsResult.categoryScores.completeness}%</strong>
                  </div>
                  <div className="rounded-lg bg-white/70 dark:bg-slate-900/40 p-2">
                    <span className="text-[var(--muted)] block">ATS Structure</span>
                    <strong>{atsResult.categoryScores.formatting}%</strong>
                  </div>
                </div>
              )}

              {atsResult.matchedKeywords && atsResult.matchedKeywords.length > 0 && (
                <p>
                  <strong>Matched Keywords:</strong> {atsResult.matchedKeywords.join(', ')}
                </p>
              )}

              {atsResult.missingKeywords && atsResult.missingKeywords.length > 0 && (
                <div>
                  <p className="font-semibold mb-1">Missing JD Keywords (Click to add if you have this skill):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {atsResult.missingKeywords.map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => addSkillChip(kw)}
                        className="rounded-full border border-[var(--primary)]/40 bg-white dark:bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)] cursor-pointer"
                      >
                        + {kw}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {atsResult.improvements && atsResult.improvements.length > 0 && (
                <ul className="list-disc pl-4 space-y-0.5">
                  {atsResult.improvements.map((imp, i) => (
                    <li key={i}>{imp}</li>
                  ))}
                </ul>
              )}
            </div>
          </AlertBox>
        )}
      </Card>

      {/* Main Split Studio: Sectioned Editor (Left) + Live A4 Preview (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Pane: Production Sectioned Editor */}
        <Card className="p-4 lg:col-span-5 space-y-2.5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
            <div>
              <h3 className="text-sm font-bold">Resume Studio Editor</h3>
              <p className="text-[11px] text-[var(--muted)]">Edit every section inline with AI assist</p>
            </div>
            <div className="flex gap-1.5">
              {activeResume?.versions && activeResume.versions.length > 0 && (
                <Button size="sm" variant="ghost" onClick={() => setVersionModalOpen(true)}>
                  <History className="h-3.5 w-3.5" /> Versions
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setResumeData(normalizeResumeData(undefined, user));
                  showToast('Synced latest data from your Profile', 'info');
                }}
              >
                Sync Profile
              </Button>
            </div>
          </div>

          {/* 1. Template, Typography, Themes & Photo */}
          <AccordionHeader id="design" title="1. Templates, Fonts, Themes & Photo" badge={activeTpl.isPro ? 'PRO' : 'CORE'} />
          {openPanel === 'design' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-4 bg-[var(--surface)]">
              <Input
                label="Resume Name"
                value={resumeTitle}
                onChange={(e) => setResumeTitle(e.target.value)}
              />

              {/* Signature Pro + Core Template Gallery */}
              <div>
                <p className="mb-1.5 text-xs font-semibold flex items-center justify-between">
                  <span>Choose Template Layout (12 Designs)</span>
                  <span className="text-[10px] text-[var(--muted)]">4 Pro + 8 Core</span>
                </p>
                <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {RESUME_TEMPLATES.map((t) => {
                    const active = selectedTemplate === t.id;
                    const locked = Boolean(t.isPro && !proUnlocked);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            showToast('Enable "Unlock Pro (Demo)" at top to use Pro templates.', 'warning');
                            return;
                          }
                          setSelectedTemplate(t.id);
                          setResumeData((prev) => ({
                            ...prev,
                            themeId: t.defaultThemeId,
                            fontPairingId: t.defaultFontId,
                            accentColor: undefined,
                          }));
                        }}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[var(--primary)] bg-[var(--primary-soft)]/40 ring-1 ring-[var(--primary)]'
                            : 'border-[var(--border)] hover:border-[var(--primary)]/50'
                        } ${locked ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: t.accent }} />
                          {t.isPro ? (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                              <Crown className="h-2.5 w-2.5" /> PRO
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-[var(--muted)]">{t.layoutType}</span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-bold leading-tight">{t.name}</p>
                        <p className="text-[10px] text-[var(--muted)] mt-0.5">{t.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8 Curated Google Font Pairings */}
              <div>
                <p className="mb-1.5 text-xs font-semibold flex items-center gap-1">
                  <Type className="h-3.5 w-3.5" /> Font Pairing (8 Google Font Styles)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {FONT_PAIRINGS.map((fp) => {
                    const isActive = (resumeData.fontPairingId || activeTpl.defaultFontId) === fp.id;
                    const locked = fp.isPro && !proUnlocked;
                    return (
                      <button
                        key={fp.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            showToast('Enable Pro (Demo) to use Pro font pairings.', 'warning');
                            return;
                          }
                          setResumeData({ ...resumeData, fontPairingId: fp.id });
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[var(--primary)] bg-[var(--primary-soft)]/40'
                            : 'border-[var(--border)] hover:border-[var(--primary)]/50'
                        } ${locked ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate" style={{ fontFamily: fp.headingFont }}>
                            {fp.name}
                          </span>
                          {fp.isPro && <Crown className="h-2.5 w-2.5 text-amber-500 shrink-0" />}
                        </div>
                        <p className="text-[10px] text-[var(--muted)] truncate">{fp.label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8 Multi-Token Editorial Themes + Custom Accent */}
              <div className="space-y-2">
                <p className="text-xs font-semibold flex items-center gap-1">
                  <Palette className="h-3.5 w-3.5" /> Editorial Color Theme (8 Palettes)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {RESUME_THEMES.map((th) => {
                    const isActive = (resumeData.themeId || activeTpl.defaultThemeId) === th.id && !resumeData.accentColor;
                    const locked = th.isPro && !proUnlocked;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            showToast('Enable Pro (Demo) to use Pro color themes.', 'warning');
                            return;
                          }
                          setResumeData({ ...resumeData, themeId: th.id, accentColor: undefined });
                        }}
                        className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                          isActive ? 'border-[var(--primary)] bg-[var(--primary-soft)]/35' : 'border-[var(--border)]'
                        } ${locked ? 'opacity-60' : ''}`}
                      >
                        <span className="font-semibold truncate">{th.name}</span>
                        <span className="flex items-center gap-0.5 shrink-0">
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: th.primary }} />
                          <span className="h-3 w-3 rounded-full border border-slate-200" style={{ backgroundColor: th.bandBg }} />
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-[var(--muted)]">Custom Override:</span>
                  {ACCENT_SWATCHES.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setResumeData({ ...resumeData, accentColor: col })}
                      className={`h-4 w-4 rounded-full border cursor-pointer ${
                        resumeData.accentColor === col ? 'border-slate-900 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              {/* Portrait Photo Uploader + Shape + Typography Toggles */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-[var(--border)]">
                <div>
                  <label className="text-[11px] font-semibold block mb-1">Portrait Photo</label>
                  <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border)] py-1.5 text-[11px] font-semibold hover:border-[var(--primary)]">
                    <Upload className="h-3 w-3" /> Upload & Crop
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const img = new Image();
                        const reader = new FileReader();
                        reader.onload = () => {
                          img.onload = () => {
                            const canvas = document.createElement('canvas');
                            canvas.width = 256;
                            canvas.height = 256;
                            const ctx = canvas.getContext('2d');
                            if (!ctx) return;
                            const side = Math.min(img.width, img.height);
                            const sx = (img.width - side) / 2;
                            const sy = (img.height - side) / 2;
                            ctx.drawImage(img, sx, sy, side, side, 0, 0, 256, 256);
                            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                            setResumeData((prev) => ({ ...prev, photoUrl: dataUrl, showPhoto: true }));
                            showToast('Portrait photo cropped & applied!', 'success');
                          };
                          img.src = String(reader.result || '');
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <Select
                  label="Photo Shape"
                  value={resumeData.photoShape || 'circle'}
                  onChange={(e) =>
                    setResumeData({
                      ...resumeData,
                      photoShape: e.target.value as ResumeBuilderData['photoShape'],
                    })
                  }
                >
                  <option value="circle">Circle</option>
                  <option value="rounded">Rounded Square</option>
                  <option value="square">Sharp Square</option>
                </Select>
                <Select
                  label="Skill Style"
                  value={resumeData.skillStyle || 'pills'}
                  onChange={(e) =>
                    setResumeData({
                      ...resumeData,
                      skillStyle: e.target.value as ResumeBuilderData['skillStyle'],
                    })
                  }
                >
                  <option value="pills">Tag Pills</option>
                  <option value="grid3">3-Column Bullets</option>
                  <option value="dots">Proficiency Dots</option>
                  <option value="plain">Clean Inline</option>
                </Select>
                <Select
                  label="Density"
                  value={resumeData.fontScale || 'standard'}
                  onChange={(e) =>
                    setResumeData({
                      ...resumeData,
                      fontScale: e.target.value as ResumeBuilderData['fontScale'],
                    })
                  }
                >
                  <option value="compact">Compact (1-Page)</option>
                  <option value="standard">Standard</option>
                  <option value="comfortable">Comfortable</option>
                </Select>
              </div>

              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(resumeData.showPhoto)}
                    onChange={(e) => setResumeData({ ...resumeData, showPhoto: e.target.checked })}
                  />
                  Show Photo
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resumeData.headingCase === 'uppercase'}
                    onChange={(e) =>
                      setResumeData({
                        ...resumeData,
                        headingCase: e.target.checked ? 'uppercase' : 'title',
                      })
                    }
                  />
                  UPPERCASE Name
                </label>
              </div>

              <div className="pt-2 border-t border-[var(--border)]">
                <p className="mb-1.5 text-xs font-semibold">Reorder & Toggle Sections</p>
                <div className="space-y-1">
                  {resumeData.sectionOrder.map((sec, i) => {
                    const isHidden = (resumeData.hiddenSections || []).includes(sec);
                    return (
                      <div key={sec} className="flex items-center justify-between rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs capitalize">
                        <span className={isHidden ? 'line-through text-[var(--muted)]' : ''}>{sec}</span>
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => toggleSectionVisible(sec)} className="p-1 cursor-pointer" title="Toggle visibility">
                            {isHidden ? <EyeOff className="h-3 w-3 text-[var(--muted)]" /> : <Eye className="h-3 w-3" />}
                          </button>
                          <button type="button" onClick={() => moveSection(i, -1)} className="p-1 cursor-pointer">
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button type="button" onClick={() => moveSection(i, 1)} className="p-1 cursor-pointer">
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 2. Contact & Headline */}
          <AccordionHeader id="contact" title="2. Contact Details & Headline" />
          {openPanel === 'contact' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-3 bg-[var(--surface)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Input label="Full Name" value={resumeData.fullName} onChange={(e) => setResumeData({ ...resumeData, fullName: e.target.value })} />
                <Input label="District / City" value={resumeData.district} onChange={(e) => setResumeData({ ...resumeData, district: e.target.value })} />
                <Input label="Phone" value={resumeData.phone} onChange={(e) => setResumeData({ ...resumeData, phone: e.target.value })} />
                <Input label="Email" value={resumeData.email} onChange={(e) => setResumeData({ ...resumeData, email: e.target.value })} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">Target Role / Headline</label>
                  <button
                    type="button"
                    disabled={aiBusy !== null}
                    onClick={() =>
                      runInlineAi(
                        'headline',
                        resumeData.headline,
                        { role: resumeData.headline, skills: resumeData.skills },
                        (text) => setResumeData((p) => ({ ...p, headline: text })),
                        'headline'
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" /> {aiBusy === 'headline' ? 'Polishing...' : 'AI Polish'}
                  </button>
                </div>
                <Input value={resumeData.headline} onChange={(e) => setResumeData({ ...resumeData, headline: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Input label="LinkedIn URL" value={resumeData.linkedinUrl || ''} onChange={(e) => setResumeData({ ...resumeData, linkedinUrl: e.target.value })} placeholder="linkedin.com/in/..." />
                <Input label="GitHub / Portfolio" value={resumeData.githubUrl || ''} onChange={(e) => setResumeData({ ...resumeData, githubUrl: e.target.value })} placeholder="github.com/..." />
              </div>
            </div>
          )}

          {/* 3. Summary */}
          <AccordionHeader id="summary" title="3. Professional Summary" />
          {openPanel === 'summary' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-2 bg-[var(--surface)]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">Summary (2–3 concise sentences)</label>
                <button
                  type="button"
                  disabled={aiBusy !== null}
                  onClick={() =>
                    runInlineAi(
                      'summary',
                      resumeData.summary,
                      {
                        role: resumeData.headline,
                        skills: resumeData.skills,
                        experienceCount: resumeData.experience.length,
                      },
                      (text) => setResumeData((p) => ({ ...p, summary: text })),
                      'summary'
                    )
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" /> {aiBusy === 'summary' ? 'Drafting...' : 'AI Draft Summary'}
                </button>
              </div>
              <textarea
                rows={4}
                value={resumeData.summary}
                onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })}
                placeholder="Summarize your core strengths, years of experience or education, and key outcomes..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
              />
            </div>
          )}

          {/* 4. Work Experience */}
          <AccordionHeader id="experience" title="4. Work Experience" badge={resumeData.experience.length} />
          {openPanel === 'experience' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-3 bg-[var(--surface)]">
              {resumeData.experience.map((ex, idx) => (
                <div key={ex.id || idx} className="rounded-xl border border-[var(--border)] p-3 space-y-2 bg-[var(--surface-muted)]/40">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[var(--muted)]">Role #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setResumeData({
                          ...resumeData,
                          experience: resumeData.experience.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[var(--danger)] text-xs cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label="Job Title / Role"
                      value={ex.role}
                      onChange={(e) => {
                        const next = [...resumeData.experience];
                        next[idx] = { ...ex, role: e.target.value };
                        setResumeData({ ...resumeData, experience: next });
                      }}
                    />
                    <Input
                      label="Company"
                      value={ex.company}
                      onChange={(e) => {
                        const next = [...resumeData.experience];
                        next[idx] = { ...ex, company: e.target.value };
                        setResumeData({ ...resumeData, experience: next });
                      }}
                    />
                    <Input
                      label="Duration"
                      value={ex.duration}
                      placeholder="Jan 2024 – Present"
                      onChange={(e) => {
                        const next = [...resumeData.experience];
                        next[idx] = { ...ex, duration: e.target.value };
                        setResumeData({ ...resumeData, experience: next });
                      }}
                    />
                    <Input
                      label="Location (optional)"
                      value={ex.location || ''}
                      placeholder="Hyderabad"
                      onChange={(e) => {
                        const next = [...resumeData.experience];
                        next[idx] = { ...ex, location: e.target.value };
                        setResumeData({ ...resumeData, experience: next });
                      }}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold">Key Responsibilities & Achievements</label>
                      <button
                        type="button"
                        disabled={aiBusy !== null}
                        onClick={() =>
                          runInlineAi(
                            'bullets',
                            ex.details,
                            { role: ex.role, company: ex.company },
                            (text) => {
                              const next = [...resumeData.experience];
                              next[idx] = { ...ex, details: text };
                              setResumeData((p) => ({ ...p, experience: next }));
                            },
                            `exp-${idx}`
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" /> {aiBusy === `exp-${idx}` ? 'Rewriting...' : 'AI Impact Bullets'}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={ex.details}
                      placeholder="• Built React dashboard improving load speed by 35%..."
                      onChange={(e) => {
                        const next = [...resumeData.experience];
                        next[idx] = { ...ex, details: e.target.value };
                        setResumeData({ ...resumeData, experience: next });
                      }}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-xs"
                    />
                  </div>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const item: ResumeExperienceItem = {
                    id: `exp-${Date.now()}`,
                    role: '',
                    company: '',
                    duration: '',
                    details: '',
                  };
                  setResumeData({ ...resumeData, experience: [...resumeData.experience, item] });
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Experience
              </Button>
            </div>
          )}

          {/* 5. Education */}
          <AccordionHeader id="education" title="5. Education" badge={resumeData.education.length} />
          {openPanel === 'education' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-3 bg-[var(--surface)]">
              {resumeData.education.map((ed, idx) => (
                <div key={ed.id || idx} className="rounded-xl border border-[var(--border)] p-3 space-y-2 bg-[var(--surface-muted)]/40">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[var(--muted)]">Education #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setResumeData({
                          ...resumeData,
                          education: resumeData.education.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label="Degree / ITI / Course"
                      value={ed.degree}
                      onChange={(e) => {
                        const next = [...resumeData.education];
                        next[idx] = { ...ed, degree: e.target.value };
                        setResumeData({ ...resumeData, education: next });
                      }}
                    />
                    <Input
                      label="College / Institute"
                      value={ed.institution}
                      onChange={(e) => {
                        const next = [...resumeData.education];
                        next[idx] = { ...ed, institution: e.target.value };
                        setResumeData({ ...resumeData, education: next });
                      }}
                    />
                    <Input
                      label="Passing Year"
                      value={ed.year}
                      onChange={(e) => {
                        const next = [...resumeData.education];
                        next[idx] = { ...ed, year: e.target.value };
                        setResumeData({ ...resumeData, education: next });
                      }}
                    />
                    <Input
                      label="CGPA / % (optional)"
                      value={ed.score || ''}
                      onChange={(e) => {
                        const next = [...resumeData.education];
                        next[idx] = { ...ed, score: e.target.value };
                        setResumeData({ ...resumeData, education: next });
                      }}
                    />
                  </div>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const item: ResumeEducationItem = {
                    id: `edu-${Date.now()}`,
                    degree: '',
                    institution: '',
                    year: '',
                  };
                  setResumeData({ ...resumeData, education: [...resumeData.education, item] });
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Education
              </Button>
            </div>
          )}

          {/* 6. Projects */}
          <AccordionHeader id="projects" title="6. Projects" badge={(resumeData.projects || []).length} />
          {openPanel === 'projects' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-3 bg-[var(--surface)]">
              {(resumeData.projects || []).map((pr, idx) => (
                <div key={pr.id || idx} className="rounded-xl border border-[var(--border)] p-3 space-y-2 bg-[var(--surface-muted)]/40">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[var(--muted)]">Project #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setResumeData({
                          ...resumeData,
                          projects: (resumeData.projects || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      label="Project Title"
                      value={pr.title}
                      onChange={(e) => {
                        const next = [...(resumeData.projects || [])];
                        next[idx] = { ...pr, title: e.target.value };
                        setResumeData({ ...resumeData, projects: next });
                      }}
                    />
                    <Input
                      label="Technologies (comma separated)"
                      value={(pr.technologies || []).join(', ')}
                      onChange={(e) => {
                        const next = [...(resumeData.projects || [])];
                        next[idx] = {
                          ...pr,
                          technologies: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        };
                        setResumeData({ ...resumeData, projects: next });
                      }}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold">Project Description</label>
                      <button
                        type="button"
                        disabled={aiBusy !== null}
                        onClick={() =>
                          runInlineAi(
                            'project',
                            pr.details,
                            { title: pr.title, technologies: pr.technologies },
                            (text) => {
                              const next = [...(resumeData.projects || [])];
                              next[idx] = { ...pr, details: text };
                              setResumeData((p) => ({ ...p, projects: next }));
                            },
                            `proj-${idx}`
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" /> {aiBusy === `proj-${idx}` ? 'Polishing...' : 'AI Polish'}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={pr.details}
                      onChange={(e) => {
                        const next = [...(resumeData.projects || [])];
                        next[idx] = { ...pr, details: e.target.value };
                        setResumeData({ ...resumeData, projects: next });
                      }}
                      className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 text-xs"
                    />
                  </div>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const item: ResumeProjectItem = {
                    id: `proj-${Date.now()}`,
                    title: '',
                    technologies: [],
                    details: '',
                  };
                  setResumeData({ ...resumeData, projects: [...(resumeData.projects || []), item] });
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Project
              </Button>
            </div>
          )}

          {/* 7. Certifications */}
          <AccordionHeader id="certifications" title="7. Certifications & Awards" badge={(resumeData.certifications || []).length} />
          {openPanel === 'certifications' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-3 bg-[var(--surface)]">
              {(resumeData.certifications || []).map((cert, idx) => (
                <div key={cert.id || idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end rounded-xl border border-[var(--border)] p-2.5">
                  <div className="sm:col-span-5">
                    <Input
                      label="Certification"
                      value={cert.name}
                      onChange={(e) => {
                        const next = [...(resumeData.certifications || [])];
                        next[idx] = { ...cert, name: e.target.value };
                        setResumeData({ ...resumeData, certifications: next });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <Input
                      label="Issuer"
                      value={cert.issuer}
                      onChange={(e) => {
                        const next = [...(resumeData.certifications || [])];
                        next[idx] = { ...cert, issuer: e.target.value };
                        setResumeData({ ...resumeData, certifications: next });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Year"
                      value={cert.year}
                      onChange={(e) => {
                        const next = [...(resumeData.certifications || [])];
                        next[idx] = { ...cert, year: e.target.value };
                        setResumeData({ ...resumeData, certifications: next });
                      }}
                    />
                  </div>
                  <div className="sm:col-span-1 pb-2">
                    <button
                      type="button"
                      onClick={() =>
                        setResumeData({
                          ...resumeData,
                          certifications: (resumeData.certifications || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[var(--danger)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const item: ResumeCertificationItem = {
                    id: `cert-${Date.now()}`,
                    name: '',
                    issuer: '',
                    year: '',
                  };
                  setResumeData({
                    ...resumeData,
                    certifications: [...(resumeData.certifications || []), item],
                  });
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Add Certification
              </Button>
            </div>
          )}

          {/* 8. Skills & Languages */}
          <AccordionHeader id="skills" title="8. Skills & Languages" badge={resumeData.skills.length} />
          {openPanel === 'skills' && (
            <div className="p-3 rounded-xl border border-[var(--border)] space-y-3 bg-[var(--surface)]">
              <div>
                <label className="text-xs font-semibold block mb-1">Key Skills (Press Enter or comma)</label>
                <div className="flex gap-2">
                  <Input
                    value={skillDraft}
                    onChange={(e) => setSkillDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addSkillChip(skillDraft);
                      }
                    }}
                    placeholder="e.g. React, TypeScript, Tally..."
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => addSkillChip(skillDraft)}>
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {resumeData.skills.map((sk) => (
                    <span key={sk} className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                      {sk}
                      <button
                        type="button"
                        onClick={() =>
                          setResumeData({
                            ...resumeData,
                            skills: resumeData.skills.filter((x) => x !== sk),
                          })
                        }
                        className="hover:text-[var(--danger)] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">Languages</label>
                <div className="flex gap-2">
                  <Input
                    value={langDraft}
                    onChange={(e) => setLangDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addLangChip(langDraft);
                      }
                    }}
                    placeholder="e.g. Telugu, English, Hindi"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => addLangChip(langDraft)}>
                    Add
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {resumeData.languages.map((lg) => (
                    <span key={lg} className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-0.5 text-xs font-semibold">
                      {lg}
                      <button
                        type="button"
                        onClick={() =>
                          setResumeData({
                            ...resumeData,
                            languages: resumeData.languages.filter((x) => x !== lg),
                          })
                        }
                        className="hover:text-[var(--danger)] cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* Right Pane: Sticky A4 Preview + Cover Letter Studio + Export Toolbar */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 space-y-3">
          <Card className="p-3 flex flex-wrap items-center justify-between gap-2 no-print">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="inline-flex rounded-lg border border-[var(--border)] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode('resume')}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer ${
                    previewMode === 'resume' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                  }`}
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!proUnlocked) {
                      showToast('Enable Pro (Demo) to open Cover Letter Studio.', 'warning');
                      return;
                    }
                    setPreviewMode('cover-letter');
                    if (!coverLetter) {
                      const job = jobs.find((j) => j.id === selectedJobId);
                      setAiBusy('cover-letter');
                      try {
                        const res = await callAiEndpoint<{
                          subject: string;
                          salutation: string;
                          body: string;
                          signOff: string;
                        }>('cover-letter', {
                          resumeData,
                          jobTitle: job?.title,
                          companyName: job?.companyName,
                          jobDescription: customJd || job?.description,
                        });
                        setCoverLetter(res);
                      } finally {
                        setAiBusy(null);
                      }
                    }
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer inline-flex items-center gap-1 ${
                    previewMode === 'cover-letter' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                  }`}
                >
                  <Crown className="h-3 w-3 text-amber-400" /> Cover Letter
                </button>
              </div>

              <div className="hidden sm:flex items-center gap-1 rounded-lg border border-[var(--border)] px-2 py-1">
                {[0.75, 0.9, 1].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoom(z)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      zoom === z ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                    }`}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
              <label className="hidden md:flex items-center gap-1 text-[11px] text-[var(--muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPageGuide}
                  onChange={(e) => setShowPageGuide(e.target.checked)}
                />
                A4 Fold
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" onClick={handleSaveCurrent} disabled={saving}>
                <CheckCircle2 className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (!proUnlocked) {
                    showToast('Enable Pro (Demo) to share a public resume link.', 'warning');
                    return;
                  }
                  if (!resumeData.publicSlug) {
                    const slugBase = resumeData.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'candidate';
                    setResumeData((p) => ({
                      ...p,
                      publicSlug: `${slugBase}-${String(Date.now()).slice(-4)}`,
                      isPublic: true,
                    }));
                  }
                  setShareModalOpen(true);
                }}
              >
                <Share2 className="h-3.5 w-3.5" /> Share
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportDocx}>
                <Download className="h-3.5 w-3.5" /> DOC
              </Button>
            </div>
          </Card>

          <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-slate-200/70 dark:bg-slate-800/50 p-3 sm:p-5">
            <div
              id="resume-print-sheet"
              className="relative mx-auto max-w-[794px] overflow-hidden rounded-lg bg-white shadow-lg origin-top transition-transform"
              style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
            >
              {previewMode === 'resume' ? (
                <>
                  <ResumeTemplateRenderer templateId={selectedTemplate} data={resumeData} />
                  {showPageGuide && (
                    <div
                      className="no-print pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-amber-400/80 flex justify-end pr-3"
                      style={{ top: '1122px' }}
                    >
                      <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-b">
                        A4 Page 1 Fold
                      </span>
                    </div>
                  )}
                </>
              ) : (
                (() => {
                  const { font, primary } = resolveDesignTokens(resumeData, activeTpl.accent);
                  return (
                    <div style={{ fontFamily: font.bodyFont }} className="p-10 bg-white text-slate-900 min-h-[840px] space-y-6">
                      <header className="border-b-2 pb-4" style={{ borderColor: primary }}>
                        <h2 style={{ fontFamily: font.headingFont, color: primary }} className="text-2xl font-extrabold">
                          {resumeData.fullName}
                        </h2>
                        <p className="text-xs font-semibold text-slate-600">{resumeData.headline}</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {[resumeData.phone, resumeData.email, resumeData.district].filter(Boolean).join(' · ')}
                        </p>
                      </header>
                      {aiBusy === 'cover-letter' ? (
                        <p className="text-xs text-slate-500">Drafting tailored Cover Letter...</p>
                      ) : coverLetter ? (
                        <div className="space-y-4 text-xs leading-relaxed">
                          <p className="font-bold text-slate-800">Subject: {coverLetter.subject}</p>
                          <p>{coverLetter.salutation}</p>
                          <textarea
                            rows={11}
                            value={coverLetter.body}
                            onChange={(e) => setCoverLetter({ ...coverLetter, body: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 p-3 text-xs leading-relaxed text-slate-800"
                          />
                          <p className="whitespace-pre-line font-semibold">{coverLetter.signOff}</p>
                        </div>
                      ) : null}
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Share Public Resume Modal */}
      <Modal open={shareModalOpen} onClose={() => setShareModalOpen(false)} title="Share Public Resume Link">
        <div className="space-y-3 text-xs">
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(resumeData.isPublic)}
              onChange={(e) => setResumeData({ ...resumeData, isPublic: e.target.checked })}
            />
            Enable Public Web Link (Save Resume to publish changes)
          </label>
          <Input
            label="Custom URL Slug"
            value={resumeData.publicSlug || ''}
            onChange={(e) =>
              setResumeData({
                ...resumeData,
                publicSlug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
              })
            }
          />
          {resumeData.publicSlug && (
            <div className="rounded-xl bg-[var(--surface-muted)] p-3 space-y-2">
              <p className="font-mono text-[11px] break-all">
                {window.location.origin}/r/{resumeData.publicSlug}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={async () => {
                    await handleSaveCurrent();
                    navigator.clipboard?.writeText(`${window.location.origin}/r/${resumeData.publicSlug}`);
                    showToast('Saved & public link copied!', 'success');
                  }}
                >
                  Save & Copy Link
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(`/r/${resumeData.publicSlug}`, '_blank')}
                >
                  Open Preview
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Version History Modal */}
      <Modal open={versionModalOpen} onClose={() => setVersionModalOpen(false)} title="Resume Version History">
        <div className="space-y-2 text-xs">
          {(activeResume?.versions || []).map((v) => (
            <div key={v.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
              <div>
                <p className="font-bold">{v.label}</p>
                <p className="text-[11px] text-[var(--muted)]">{v.savedAt.slice(0, 19).replace('T', ' ')}</p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setUndoSnapshot(resumeData);
                  setResumeData(normalizeResumeData(v.data, user));
                  setVersionModalOpen(false);
                  showToast(`Restored "${v.label}"`, 'info');
                }}
              >
                Restore
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      {/* AI Import CV Text Modal */}
      <Modal open={importModalOpen} onClose={() => setImportModalOpen(false)} title="AI Import from CV / Bio Text">
        <div className="space-y-3 text-xs">
          <p className="text-[var(--muted)]">
            Paste your existing resume text or WhatsApp bio. AI will extract your name, headline, summary, and skills into the editor.
          </p>
          <textarea
            rows={7}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste resume text here..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportModalOpen(false)}>Cancel</Button>
            <Button onClick={handleImportFromText} disabled={aiBusy === 'import'}>
              <Sparkles className="h-3.5 w-3.5" /> {aiBusy === 'import' ? 'Extracting...' : 'Extract into Editor'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
