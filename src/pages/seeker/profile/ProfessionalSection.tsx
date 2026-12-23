import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { User, WorkExperienceItem } from '../../../types';
import { callAiEndpoint } from '../../../services/aiClient';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Badge, Button, Card, EmptyState, Input, Select } from '../../../components/ui';

export function ProfessionalSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const p = user.profile;
  const prof = p?.professionalInfo || {};

  const [headline, setHeadline] = useState(p?.headline || '');
  const [summary, setSummary] = useState(prof.summary || '');
  const [employmentStatus, setEmploymentStatus] = useState<NonNullable<typeof prof.employmentStatus>>(
    prof.employmentStatus || (p?.seekerCategory === 'fresher' ? 'fresher' : 'employed')
  );
  const [expYears, setExpYears] = useState(p?.experienceYears || 0);
  const [currentCompany, setCurrentCompany] = useState(prof.currentCompany || '');
  const [currentDesignation, setCurrentDesignation] = useState(prof.currentDesignation || '');
  const [currentSalary, setCurrentSalary] = useState(prof.currentSalary || 0);
  const [expectedSalary, setExpectedSalary] = useState(prof.expectedSalary || p?.expectedSalaryMin || 20000);
  const [noticePeriod, setNoticePeriod] = useState(p?.noticePeriod || 'Immediate');
  const [industry, setIndustry] = useState(prof.industry || 'IT & Software');
  const [functionalArea, setFunctionalArea] = useState(prof.functionalArea || '');
  const [employmentType, setEmploymentType] = useState<NonNullable<typeof prof.employmentType>>(
    prof.employmentType || 'full-time'
  );
  const [experiences, setExperiences] = useState<WorkExperienceItem[]>(p?.workExperience || []);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);

  // Experience editor state
  const [editingExp, setEditingExp] = useState<WorkExperienceItem | null>(null);
  const [expTechInput, setExpTechInput] = useState('');

  const isFresher = employmentStatus === 'fresher';

  const handleAiAssist = async (task: 'improve_headline' | 'generate_summary') => {
    setAiBusy(task);
    try {
      const res = await callAiEndpoint<{ text: string }>('profile-assist', {
        task,
        context: {
          headline,
          employmentStatus,
          experienceYears: expYears,
          skills: (p?.skills || []).map((s) => s.name),
          education: (p?.educationList || []).map((e) => e.degree || e.qualification),
          experiences: experiences.map((ex) => `${ex.designation} at ${ex.companyName}`),
        },
      });
      if (task === 'improve_headline' && res.text) {
        setHeadline(res.text);
        onDirtyChange?.(true);
      } else if (task === 'generate_summary' && res.text) {
        setSummary(res.text);
        onDirtyChange?.(true);
      }
      showToast('AI suggestion applied — review and save when ready.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI assist unavailable', 'warning');
    } finally {
      setAiBusy(null);
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (headline.trim().length < 5) {
      showToast('Please enter a career headline (at least 5 characters).', 'warning');
      return;
    }
    setSaving(true);
    try {
      await candidateService.saveSection({
        headline: headline.trim(),
        experienceYears: isFresher ? 0 : Number(expYears),
        expectedSalaryMin: Number(expectedSalary),
        noticePeriod,
        seekerCategory: isFresher ? 'fresher' : p?.seekerCategory === 'fresher' ? 'experienced' : p?.seekerCategory,
        professionalInfo: {
          summary,
          employmentStatus,
          totalExperienceMonths: isFresher ? 0 : Number(expYears) * 12,
          currentCompany: isFresher ? '' : currentCompany,
          currentDesignation: isFresher ? '' : currentDesignation,
          currentSalary: isFresher ? 0 : Number(currentSalary),
          expectedSalary: Number(expectedSalary),
          industry,
          functionalArea,
          employmentType,
        },
        workExperience: experiences,
      });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Professional information saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const startNewExp = () => {
    setEditingExp({
      id: `exp-${Date.now()}`,
      companyName: '',
      designation: '',
      employmentType: 'full-time',
      industry: industry || 'IT & Software',
      startMonthYear: '',
      endMonthYear: '',
      currentlyWorking: false,
      responsibilities: '',
      achievements: '',
      skillsUsed: [],
    });
    setExpTechInput('');
  };

  const saveExpItem = () => {
    if (!editingExp) return;
    if (!editingExp.companyName.trim() || !editingExp.designation.trim() || !editingExp.startMonthYear.trim()) {
      showToast('Company name, designation, and start date are required.', 'warning');
      return;
    }
    const exists = experiences.some((x) => x.id === editingExp.id);
    const next = exists
      ? experiences.map((x) => (x.id === editingExp.id ? editingExp : x))
      : [editingExp, ...experiences];
    setExperiences(next);
    setEditingExp(null);
    onDirtyChange?.(true);
  };

  const moveExp = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= experiences.length) return;
    const next = [...experiences];
    [next[idx], next[target]] = [next[target], next[idx]];
    setExperiences(next);
    onDirtyChange?.(true);
  };

  return (
    <div className="space-y-5">
      <Card className="p-5 sm:p-6">
        <div className="mb-4 border-b border-[var(--border)] pb-3">
          <h3 className="text-base font-bold text-[var(--text)]">Professional Information</h3>
          <p className="text-xs text-[var(--muted)]">
            Your headline, summary, current employment status, and compensation expectations.
          </p>
        </div>

        <form onSubmit={handleSaveAll} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--text)]">Career Headline *</label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={aiBusy === 'improve_headline'}
                onClick={() => handleAiAssist('improve_headline')}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                {aiBusy === 'improve_headline' ? 'Improving...' : 'Improve with AI'}
              </Button>
            </div>
            <Input
              value={headline}
              onChange={(e) => { setHeadline(e.target.value); onDirtyChange?.(true); }}
              placeholder="e.g. React & Node.js Developer | 2+ yrs experience in Hyderabad"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--text)]">Professional Summary</label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={aiBusy === 'generate_summary'}
                onClick={() => handleAiAssist('generate_summary')}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                {aiBusy === 'generate_summary' ? 'Generating...' : 'Generate Summary with AI'}
              </Button>
            </div>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => { setSummary(e.target.value); onDirtyChange?.(true); }}
              placeholder="Brief overview of your strengths, tools, and career goals..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label="Current Employment Status"
              value={employmentStatus}
              onChange={(e) => { setEmploymentStatus(e.target.value as typeof employmentStatus); onDirtyChange?.(true); }}
            >
              <option value="fresher">Fresher (No prior work experience required)</option>
              <option value="employed">Currently Employed</option>
              <option value="serving_notice">Serving Notice Period</option>
              <option value="unemployed">Immediately Available / Job Seeking</option>
              <option value="freelancer">Freelancer / Consultant</option>
            </Select>
            {!isFresher && (
              <>
                <Input
                  label="Total Experience (Years)"
                  type="number"
                  min={0}
                  max={45}
                  value={expYears}
                  onChange={(e) => { setExpYears(Number(e.target.value)); onDirtyChange?.(true); }}
                />
                <Input
                  label="Current / Last Company"
                  value={currentCompany}
                  onChange={(e) => { setCurrentCompany(e.target.value); onDirtyChange?.(true); }}
                />
                <Input
                  label="Current / Last Designation"
                  value={currentDesignation}
                  onChange={(e) => { setCurrentDesignation(e.target.value); onDirtyChange?.(true); }}
                />
                <Input
                  label="Current Monthly Salary (₹)"
                  type="number"
                  min={0}
                  step={1000}
                  value={currentSalary}
                  onChange={(e) => { setCurrentSalary(Number(e.target.value)); onDirtyChange?.(true); }}
                />
              </>
            )}
            <Input
              label="Expected Monthly Salary (₹)"
              type="number"
              min={0}
              step={1000}
              value={expectedSalary}
              onChange={(e) => { setExpectedSalary(Number(e.target.value)); onDirtyChange?.(true); }}
            />
            <Select
              label="Notice Period"
              value={noticePeriod}
              onChange={(e) => { setNoticePeriod(e.target.value as typeof noticePeriod); onDirtyChange?.(true); }}
            >
              <option value="Immediate">Immediate</option>
              <option value="15 Days">15 Days</option>
              <option value="30 Days">30 Days</option>
              <option value="60 Days">60 Days</option>
            </Select>
            <Input
              label="Industry"
              value={industry}
              onChange={(e) => { setIndustry(e.target.value); onDirtyChange?.(true); }}
            />
            <Input
              label="Functional Area"
              placeholder="e.g. Engineering, Operations, Sales"
              value={functionalArea}
              onChange={(e) => { setFunctionalArea(e.target.value); onDirtyChange?.(true); }}
            />
            <Select
              label="Employment Type"
              value={employmentType}
              onChange={(e) => { setEmploymentType(e.target.value as typeof employmentType); onDirtyChange?.(true); }}
            >
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
              <option value="daily-wage">Daily Wage / Shift</option>
            </Select>
          </div>

          {/* Work Experience Section */}
          <div className="border-t border-[var(--border)] pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-[var(--text)]">
                  Work Experience ({experiences.length})
                </h4>
                <p className="text-xs text-[var(--muted)]">
                  {isFresher
                    ? 'Fresher selected — work experience is optional.'
                    : 'Add your roles in reverse chronological order.'}
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={startNewExp}>
                <Plus className="h-3.5 w-3.5" /> Add Experience
              </Button>
            </div>

            {editingExp && (
              <Card className="border-2 border-[var(--primary)] p-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    label="Company Name *"
                    value={editingExp.companyName}
                    onChange={(e) => setEditingExp({ ...editingExp, companyName: e.target.value })}
                  />
                  <Input
                    label="Job Designation *"
                    value={editingExp.designation}
                    onChange={(e) => setEditingExp({ ...editingExp, designation: e.target.value })}
                  />
                  <Select
                    label="Employment Type"
                    value={editingExp.employmentType}
                    onChange={(e) =>
                      setEditingExp({
                        ...editingExp,
                        employmentType: e.target.value as WorkExperienceItem['employmentType'],
                      })
                    }
                  >
                    <option value="full-time">Full-time</option>
                    <option value="part-time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                    <option value="freelance">Freelance</option>
                  </Select>
                  <Input
                    label="Industry"
                    value={editingExp.industry}
                    onChange={(e) => setEditingExp({ ...editingExp, industry: e.target.value })}
                  />
                  <Input
                    label="Start Month & Year *"
                    placeholder="e.g. Jun 2023"
                    value={editingExp.startMonthYear}
                    onChange={(e) => setEditingExp({ ...editingExp, startMonthYear: e.target.value })}
                  />
                  {!editingExp.currentlyWorking && (
                    <Input
                      label="End Month & Year"
                      placeholder="e.g. Nov 2025"
                      value={editingExp.endMonthYear || ''}
                      onChange={(e) => setEditingExp({ ...editingExp, endMonthYear: e.target.value })}
                    />
                  )}
                </div>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingExp.currentlyWorking}
                    onChange={(e) =>
                      setEditingExp({ ...editingExp, currentlyWorking: e.target.checked })
                    }
                  />
                  I currently work here
                </label>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Job Responsibilities</label>
                  <textarea
                    rows={3}
                    value={editingExp.responsibilities}
                    onChange={(e) =>
                      setEditingExp({ ...editingExp, responsibilities: e.target.value })
                    }
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
                  />
                </div>
                <Input
                  label="Key Achievements (Optional)"
                  value={editingExp.achievements || ''}
                  onChange={(e) => setEditingExp({ ...editingExp, achievements: e.target.value })}
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">Technologies & Skills Used</label>
                  <div className="flex flex-wrap gap-1.5">
                    {editingExp.skillsUsed.map((sk) => (
                      <Badge key={sk} tone="primary">
                        {sk}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingExp({
                              ...editingExp,
                              skillsUsed: editingExp.skillsUsed.filter((x) => x !== sk),
                            })
                          }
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
                      value={expTechInput}
                      onChange={(e) => setExpTechInput(e.target.value)}
                      placeholder="Add skill/tool used"
                      className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const clean = expTechInput.trim();
                        if (clean && !editingExp.skillsUsed.includes(clean)) {
                          setEditingExp({
                            ...editingExp,
                            skillsUsed: [...editingExp.skillsUsed, clean],
                          });
                        }
                        setExpTechInput('');
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditingExp(null)}>
                    Cancel
                  </Button>
                  <Button type="button" size="sm" onClick={saveExpItem}>
                    Apply Experience
                  </Button>
                </div>
              </Card>
            )}

            {experiences.length === 0 ? (
              <EmptyState
                title={isFresher ? 'Fresher — No experience required' : 'No work experience added'}
                description="Add internships, full-time roles, or trade apprenticeships."
              />
            ) : (
              <div className="space-y-2.5">
                {experiences.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[var(--text)]">
                        {ex.designation} · {ex.companyName}
                      </p>
                      <p className="text-[var(--muted)]">
                        {ex.employmentType} · {ex.startMonthYear} –{' '}
                        {ex.currentlyWorking ? 'Present' : ex.endMonthYear}
                      </p>
                      {ex.responsibilities && (
                        <p className="text-[var(--text)] max-w-2xl">{ex.responsibilities}</p>
                      )}
                      {ex.skillsUsed.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {ex.skillsUsed.map((s) => (
                            <Badge key={s} tone="neutral">{s}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button type="button" size="sm" variant="ghost" onClick={() => moveExp(idx, -1)}>
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => moveExp(idx, 1)}>
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setEditingExp(ex)}>
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setExperiences(experiences.filter((x) => x.id !== ex.id));
                          onDirtyChange?.(true);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save Professional Info'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

