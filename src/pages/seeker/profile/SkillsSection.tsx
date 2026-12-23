import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Sparkles } from 'lucide-react';
import type { CandidateSkillItem, User } from '../../../types';
import { POPULAR_SKILLS } from '../../../data/masters';
import { callAiEndpoint } from '../../../services/aiClient';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Badge, Button, Card, Input, Select } from '../../../components/ui';

export function SkillsSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const [skills, setSkills] = useState<CandidateSkillItem[]>(user.profile?.skills || []);
  const [name, setName] = useState('');
  const [level, setLevel] = useState<CandidateSkillItem['level']>('intermediate');
  const [category, setCategory] = useState<NonNullable<CandidateSkillItem['category']>>('technical');
  const [years, setYears] = useState('1');
  const [lastUsed, setLastUsed] = useState('');
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);

  const addSkill = (rawName?: string) => {
    const clean = (rawName || name).trim();
    if (!clean) return;
    if (skills.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
      showToast(`"${clean}" is already in your skills list.`, 'warning');
      return;
    }
    setSkills([
      ...skills,
      {
        name: clean,
        level,
        category,
        years: Number(years) || 0,
        lastUsed: lastUsed || undefined,
      },
    ]);
    if (!rawName) setName('');
    onDirtyChange?.(true);
  };

  const moveSkill = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= skills.length) return;
    const next = [...skills];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSkills(next);
    onDirtyChange?.(true);
  };

  const handleSuggestAi = async () => {
    setAiBusy(true);
    try {
      const res = await callAiEndpoint<{ skills: string[] }>('profile-assist', {
        task: 'suggest_skills',
        context: {
          headline: user.profile?.headline,
          currentSkills: skills.map((s) => s.name),
          industry: user.profile?.professionalInfo?.industry,
        },
      });
      const fresh = (res.skills || []).filter(
        (sk) => !skills.some((existing) => existing.name.toLowerCase() === sk.toLowerCase())
      );
      setAiSuggestions(fresh);
      if (fresh.length === 0) showToast('Your skills already cover the top AI suggestions!', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI skill suggestion unavailable', 'warning');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await candidateService.saveSection({ skills });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Skills saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save skills', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">Skills Management ({skills.length})</h3>
          <p className="text-xs text-[var(--muted)]">
            Add unlimited technical, soft, tool, trade, or industry skills with proficiency and experience.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleSuggestAi} disabled={aiBusy}>
            <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
            {aiBusy ? 'Suggesting...' : 'AI Suggest Skills'}
          </Button>
          <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Skills'}
          </Button>
        </div>
      </div>

      {aiSuggestions.length > 0 && (
        <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)]/30 p-3 space-y-2">
          <p className="text-xs font-bold text-[var(--text)]">AI Suggested Skills (click to add):</p>
          <div className="flex flex-wrap gap-1.5">
            {aiSuggestions.map((sk) => (
              <button
                key={sk}
                type="button"
                onClick={() => {
                  addSkill(sk);
                  setAiSuggestions((prev) => prev.filter((x) => x !== sk));
                }}
                className="rounded-full border border-[var(--primary)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white cursor-pointer"
              >
                + {sk}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Add Skill Form */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
        <div className="lg:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-[var(--text)]">Skill Name</label>
          <input
            type="text"
            list="candidate-skills-datalist"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addSkill();
              }
            }}
            placeholder="Type skill (e.g. React, Tally, Electrician)..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs"
          />
          <datalist id="candidate-skills-datalist">
            {POPULAR_SKILLS.map((ps) => (
              <option key={ps} value={ps} />
            ))}
          </datalist>
        </div>
        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as NonNullable<CandidateSkillItem['category']>)}
        >
          <option value="technical">Technical</option>
          <option value="soft">Soft Skill</option>
          <option value="tools">Tools & Tech</option>
          <option value="trade">Trade-Specific</option>
          <option value="industry">Industry-Specific</option>
        </Select>
        <Select
          label="Proficiency"
          value={level}
          onChange={(e) => setLevel(e.target.value as CandidateSkillItem['level'])}
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
          <option value="expert">Expert</option>
        </Select>
        <Input
          label="Years Exp"
          type="number"
          min={0}
          max={40}
          value={years}
          onChange={(e) => setYears(e.target.value)}
        />
        <Button type="button" size="sm" onClick={() => addSkill()}>
          <Plus className="h-3.5 w-3.5" /> Add Skill
        </Button>
      </div>

      {/* Skills List */}
      <div className="space-y-2 pt-2">
        {skills.map((s, idx) => (
          <div
            key={s.name}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">{s.name}</Badge>
              <span className="text-[var(--muted)] capitalize">{s.category || 'technical'}</span>
              {s.years !== undefined && <span className="text-[var(--muted)]">· {s.years} yrs</span>}
              {s.lastUsed && <span className="text-[var(--muted)]">· Last used {s.lastUsed}</span>}
            </div>
            <div className="flex items-center gap-2">
              <select
                value={s.level}
                onChange={(e) => {
                  const next = skills.map((x) =>
                    x.name === s.name
                      ? { ...x, level: e.target.value as CandidateSkillItem['level'] }
                      : x
                  );
                  setSkills(next);
                  onDirtyChange?.(true);
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
              <Button type="button" size="sm" variant="ghost" onClick={() => moveSkill(idx, -1)}>
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => moveSkill(idx, 1)}>
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSkills(skills.filter((x) => x.name !== s.name));
                  onDirtyChange?.(true);
                }}
              >
                ×
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

