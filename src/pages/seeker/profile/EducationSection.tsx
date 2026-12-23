import React, { useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import type { EducationItem, QualificationLevel, User } from '../../../types';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Badge, Button, Card, EmptyState, Input, Select } from '../../../components/ui';

export function EducationSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const [list, setList] = useState<EducationItem[]>(user.profile?.educationList || []);
  const [editing, setEditing] = useState<EducationItem | null>(null);
  const [saving, setSaving] = useState(false);

  const startNew = () => {
    setEditing({
      id: `edu-${Date.now()}`,
      qualification: 'Graduation',
      degree: '',
      specialization: '',
      institution: '',
      location: '',
      courseType: 'Full-time',
      startYear: '',
      passingYear: '',
      score: '',
      status: 'Completed',
    });
  };

  const applyItem = () => {
    if (!editing) return;
    if (!editing.institution.trim() || !editing.passingYear.trim()) {
      showToast('University/College and Passing Year are required.', 'warning');
      return;
    }
    const exists = list.some((x) => x.id === editing.id);
    const next = exists ? list.map((x) => (x.id === editing.id ? editing : x)) : [editing, ...list];
    setList(next);
    setEditing(null);
    onDirtyChange?.(true);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const topQual = list[0]?.qualification;
      const mappedQual: QualificationLevel =
        topQual === 'Postgraduation'
          ? 'PG'
          : topQual === 'Graduation'
            ? 'Degree'
            : topQual === '10th' || topQual === 'Intermediate' || topQual === 'Diploma' || topQual === 'ITI'
              ? topQual
              : user.profile?.qualification || 'Degree';

      await candidateService.saveSection({
        educationList: list,
        qualification: mappedQual,
      });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Education details saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">Education Details ({list.length})</h3>
          <p className="text-xs text-[var(--muted)]">
            Add 10th, Intermediate, ITI, Diploma, Graduation, Postgraduation, or other qualifications.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={startNew}>
            <Plus className="h-3.5 w-3.5" /> Add Education
          </Button>
          <Button type="button" size="sm" onClick={handleSaveAll} disabled={saving}>
            {saving ? 'Saving...' : 'Save Education'}
          </Button>
        </div>
      </div>

      {editing && (
        <Card className="border-2 border-[var(--primary)] p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label="Qualification"
              value={editing.qualification}
              onChange={(e) =>
                setEditing({ ...editing, qualification: e.target.value as EducationItem['qualification'] })
              }
            >
              <option value="10th">10th</option>
              <option value="Intermediate">Intermediate</option>
              <option value="ITI">ITI</option>
              <option value="Diploma">Diploma</option>
              <option value="Graduation">Graduation</option>
              <option value="Postgraduation">Postgraduation</option>
              <option value="Other">Other</option>
            </Select>
            <Input
              label="Degree / Course"
              placeholder="e.g. B.Tech, B.Com, Electrician ITI"
              value={editing.degree}
              onChange={(e) => setEditing({ ...editing, degree: e.target.value })}
            />
            <Input
              label="Specialization"
              placeholder="e.g. Computer Science, Mechanical"
              value={editing.specialization}
              onChange={(e) => setEditing({ ...editing, specialization: e.target.value })}
            />
            <Input
              label="University / College / School *"
              value={editing.institution}
              onChange={(e) => setEditing({ ...editing, institution: e.target.value })}
            />
            <Input
              label="College Location"
              placeholder="e.g. Hyderabad, Vijayawada"
              value={editing.location}
              onChange={(e) => setEditing({ ...editing, location: e.target.value })}
            />
            <Select
              label="Course Type"
              value={editing.courseType}
              onChange={(e) =>
                setEditing({ ...editing, courseType: e.target.value as EducationItem['courseType'] })
              }
            >
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Distance">Distance</option>
            </Select>
            <Input
              label="Start Year"
              placeholder="2020"
              value={editing.startYear}
              onChange={(e) => setEditing({ ...editing, startYear: e.target.value })}
            />
            <Input
              label="Passing Year *"
              placeholder="2024"
              value={editing.passingYear}
              onChange={(e) => setEditing({ ...editing, passingYear: e.target.value })}
            />
            <Input
              label="Percentage / CGPA"
              placeholder="e.g. 8.2 CGPA or 78%"
              value={editing.score}
              onChange={(e) => setEditing({ ...editing, score: e.target.value })}
            />
            <Select
              label="Status"
              value={editing.status}
              onChange={(e) =>
                setEditing({ ...editing, status: e.target.value as EducationItem['status'] })
              }
            >
              <option value="Completed">Completed</option>
              <option value="Pursuing">Pursuing</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={applyItem}>
              Apply Record
            </Button>
          </div>
        </Card>
      )}

      {list.length === 0 ? (
        <EmptyState
          title="No education records added"
          description="Add your 10th, Intermediate, ITI, Diploma, or Degree details."
        />
      ) : (
        <div className="space-y-2.5">
          {list.map((ed) => (
            <div
              key={ed.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5 text-xs"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[var(--text)]">
                    {ed.degree || ed.qualification} {ed.specialization ? `(${ed.specialization})` : ''}
                  </span>
                  <Badge tone={ed.status === 'Completed' ? 'success' : 'info'}>{ed.status}</Badge>
                </div>
                <p className="text-[var(--muted)]">
                  {ed.institution} {ed.location ? `· ${ed.location}` : ''} · {ed.courseType}
                </p>
                <p className="text-[var(--muted)]">
                  {ed.startYear ? `${ed.startYear} – ` : ''}
                  {ed.passingYear} {ed.score ? `· Score: ${ed.score}` : ''}
                </p>
              </div>
              <div className="flex gap-1.5">
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(ed)}>
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setList(list.filter((x) => x.id !== ed.id));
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
    </Card>
  );
}

