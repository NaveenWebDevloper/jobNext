import React, { useState } from 'react';
import { Edit3, ExternalLink, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { ProjectItem, User } from '../../../types';
import { callAiEndpoint } from '../../../services/aiClient';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Badge, Button, Card, EmptyState, Input } from '../../../components/ui';

export function ProjectsSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const [projects, setProjects] = useState<ProjectItem[]>(user.profile?.projects || []);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [techInput, setTechInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const startNew = () => {
    setEditing({
      id: `proj-${Date.now()}`,
      title: '',
      description: '',
      technologies: [],
      startDate: '',
      endDate: '',
      githubUrl: '',
      liveUrl: '',
      attachmentName: '',
    });
    setTechInput('');
  };

  const applyProject = () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      showToast('Project title is required.', 'warning');
      return;
    }
    const exists = projects.some((x) => x.id === editing.id);
    const next = exists
      ? projects.map((x) => (x.id === editing.id ? editing : x))
      : [editing, ...projects];
    setProjects(next);
    setEditing(null);
    onDirtyChange?.(true);
  };

  const handleAiDescription = async () => {
    if (!editing || !editing.title.trim()) {
      showToast('Enter a project title first.', 'warning');
      return;
    }
    setAiBusy(true);
    try {
      const res = await callAiEndpoint<{ text: string }>('profile-assist', {
        task: 'project_description',
        context: {
          title: editing.title,
          technologies: editing.technologies,
          draft: editing.description,
        },
      });
      if (res.text) {
        setEditing({ ...editing, description: res.text });
        showToast('AI project description generated — review before saving.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI assist unavailable', 'warning');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await candidateService.saveSection({ projects });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Projects saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save projects', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">Projects & Portfolio ({projects.length})</h3>
          <p className="text-xs text-[var(--muted)]">
            Showcase academic, freelance, or production projects with technologies and links.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={startNew}>
            <Plus className="h-3.5 w-3.5" /> Add Project
          </Button>
          <Button type="button" size="sm" onClick={handleSaveAll} disabled={saving}>
            {saving ? 'Saving...' : 'Save Projects'}
          </Button>
        </div>
      </div>

      {editing && (
        <Card className="border-2 border-[var(--primary)] p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Project Title *"
              value={editing.title}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
            <Input
              label="Attachment / Demo File Name (Optional)"
              placeholder="e.g. architecture-diagram.pdf"
              value={editing.attachmentName || ''}
              onChange={(e) => setEditing({ ...editing, attachmentName: e.target.value })}
            />
            <Input
              label="Start Date"
              placeholder="e.g. Jan 2025"
              value={editing.startDate}
              onChange={(e) => setEditing({ ...editing, startDate: e.target.value })}
            />
            <Input
              label="End Date"
              placeholder="e.g. Apr 2025 or Ongoing"
              value={editing.endDate || ''}
              onChange={(e) => setEditing({ ...editing, endDate: e.target.value })}
            />
            <Input
              label="GitHub URL"
              type="url"
              placeholder="https://github.com/..."
              value={editing.githubUrl || ''}
              onChange={(e) => setEditing({ ...editing, githubUrl: e.target.value })}
            />
            <Input
              label="Live Project URL"
              type="url"
              placeholder="https://..."
              value={editing.liveUrl || ''}
              onChange={(e) => setEditing({ ...editing, liveUrl: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold">Project Description</label>
              <Button type="button" size="sm" variant="ghost" onClick={handleAiDescription} disabled={aiBusy}>
                <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" />
                {aiBusy ? 'Generating...' : 'Generate with AI'}
              </Button>
            </div>
            <textarea
              rows={3}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold">Technologies Used</label>
            <div className="flex flex-wrap gap-1.5">
              {editing.technologies.map((t) => (
                <Badge key={t} tone="primary">
                  {t}
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        technologies: editing.technologies.filter((x) => x !== t),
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
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                placeholder="Add technology (e.g. React, MongoDB, PLC)"
                className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const clean = techInput.trim();
                  if (clean && !editing.technologies.includes(clean)) {
                    setEditing({ ...editing, technologies: [...editing.technologies, clean] });
                  }
                  setTechInput('');
                }}
              >
                Add
              </Button>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={applyProject}>
              Apply Project
            </Button>
          </div>
        </Card>
      )}

      {projects.length === 0 ? (
        <EmptyState
          title="No projects added yet"
          description="Adding projects helps freshers and experienced candidates stand out."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {projects.map((pr) => (
            <div key={pr.id} className="rounded-xl border border-[var(--border)] p-4 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[var(--text)]">{pr.title}</p>
                  <p className="text-[11px] text-[var(--muted)]">
                    {pr.startDate} {pr.endDate ? `– ${pr.endDate}` : ''}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditing(pr)}>
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setProjects(projects.filter((x) => x.id !== pr.id));
                      onDirtyChange?.(true);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                  </Button>
                </div>
              </div>
              {pr.description && <p className="text-[var(--text)] leading-relaxed">{pr.description}</p>}
              {pr.technologies.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {pr.technologies.map((t) => (
                    <Badge key={t} tone="neutral">{t}</Badge>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-3 pt-1">
                {pr.githubUrl && (
                  <a href={pr.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline">
                    GitHub <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {pr.liveUrl && (
                  <a href={pr.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline">
                    Live Demo <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

