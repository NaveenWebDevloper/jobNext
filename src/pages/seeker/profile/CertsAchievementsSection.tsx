import React, { useState } from 'react';
import { Award, Edit3, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { AchievementItem, CertificationItem, User } from '../../../types';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { Button, Card, EmptyState, Input } from '../../../components/ui';

export function CertsAchievementsSection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const [certs, setCerts] = useState<CertificationItem[]>(user.profile?.certificationsList || []);
  const [achievements, setAchievements] = useState<AchievementItem[]>(
    user.profile?.achievements || []
  );
  const [editingCert, setEditingCert] = useState<CertificationItem | null>(null);
  const [editingAch, setEditingAch] = useState<AchievementItem | null>(null);
  const [saving, setSaving] = useState(false);

  const saveAll = async () => {
    setSaving(true);
    try {
      await candidateService.saveSection({
        certificationsList: certs,
        certifications: certs.map((c) => c.name),
        achievements,
      });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Certifications & achievements saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Certifications */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text)]">Certifications ({certs.length})</h3>
            <p className="text-xs text-[var(--muted)]">
              Add technical, trade, ITI, or industry certifications with credential IDs.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setEditingCert({
                  id: `cert-${Date.now()}`,
                  name: '',
                  issuingOrg: '',
                  issueDate: '',
                  expiryDate: '',
                  credentialId: '',
                  certificateUrl: '',
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Certification
            </Button>
            <Button type="button" size="sm" onClick={saveAll} disabled={saving}>
              {saving ? 'Saving...' : 'Save All'}
            </Button>
          </div>
        </div>

        {editingCert && (
          <Card className="border-2 border-[var(--primary)] p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Certificate Name *"
                value={editingCert.name}
                onChange={(e) => setEditingCert({ ...editingCert, name: e.target.value })}
              />
              <Input
                label="Issuing Organization *"
                value={editingCert.issuingOrg}
                onChange={(e) => setEditingCert({ ...editingCert, issuingOrg: e.target.value })}
              />
              <Input
                label="Issue Date"
                type="month"
                value={editingCert.issueDate}
                onChange={(e) => setEditingCert({ ...editingCert, issueDate: e.target.value })}
              />
              <Input
                label="Expiry Date (Optional)"
                type="month"
                value={editingCert.expiryDate || ''}
                onChange={(e) => setEditingCert({ ...editingCert, expiryDate: e.target.value })}
              />
              <Input
                label="Credential ID"
                value={editingCert.credentialId || ''}
                onChange={(e) => setEditingCert({ ...editingCert, credentialId: e.target.value })}
              />
              <Input
                label="Certificate URL"
                type="url"
                value={editingCert.certificateUrl || ''}
                onChange={(e) => setEditingCert({ ...editingCert, certificateUrl: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditingCert(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!editingCert.name.trim() || !editingCert.issuingOrg.trim()) {
                    showToast('Certificate name and issuing organization are required.', 'warning');
                    return;
                  }
                  const exists = certs.some((x) => x.id === editingCert.id);
                  setCerts(
                    exists
                      ? certs.map((x) => (x.id === editingCert.id ? editingCert : x))
                      : [editingCert, ...certs]
                  );
                  setEditingCert(null);
                  onDirtyChange?.(true);
                }}
              >
                Apply Certification
              </Button>
            </div>
          </Card>
        )}

        {certs.length === 0 ? (
          <EmptyState title="No certifications added" description="Add verified certificates to boost trust." />
        ) : (
          <div className="space-y-2.5">
            {certs.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3.5 text-xs">
                <div>
                  <p className="text-sm font-bold text-[var(--text)]">{c.name}</p>
                  <p className="text-[var(--muted)]">
                    {c.issuingOrg} {c.issueDate ? `· Issued ${c.issueDate}` : ''}{' '}
                    {c.credentialId ? `· ID: ${c.credentialId}` : ''}
                  </p>
                  {c.certificateUrl && (
                    <a href={c.certificateUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline mt-0.5">
                      Verify Certificate <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditingCert(c)}>
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCerts(certs.filter((x) => x.id !== c.id));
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

      {/* Achievements */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="text-base font-bold text-[var(--text)]">Achievements & Awards ({achievements.length})</h3>
            <p className="text-xs text-[var(--muted)]">
              Hackathons, Employee of the Month, sports/academic honors, or trade awards.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setEditingAch({
                id: `ach-${Date.now()}`,
                title: '',
                description: '',
                date: '',
                issuingOrg: '',
              })
            }
          >
            <Plus className="h-3.5 w-3.5" /> Add Achievement
          </Button>
        </div>

        {editingAch && (
          <Card className="border-2 border-[var(--primary)] p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                label="Achievement Title *"
                value={editingAch.title}
                onChange={(e) => setEditingAch({ ...editingAch, title: e.target.value })}
              />
              <Input
                label="Issuing Organization (Optional)"
                value={editingAch.issuingOrg || ''}
                onChange={(e) => setEditingAch({ ...editingAch, issuingOrg: e.target.value })}
              />
              <Input
                label="Date"
                type="month"
                value={editingAch.date}
                onChange={(e) => setEditingAch({ ...editingAch, date: e.target.value })}
              />
            </div>
            <textarea
              rows={2}
              placeholder="Brief description of the achievement..."
              value={editingAch.description}
              onChange={(e) => setEditingAch({ ...editingAch, description: e.target.value })}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditingAch(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (!editingAch.title.trim()) {
                    showToast('Achievement title is required.', 'warning');
                    return;
                  }
                  const exists = achievements.some((x) => x.id === editingAch.id);
                  setAchievements(
                    exists
                      ? achievements.map((x) => (x.id === editingAch.id ? editingAch : x))
                      : [editingAch, ...achievements]
                  );
                  setEditingAch(null);
                  onDirtyChange?.(true);
                }}
              >
                Apply Achievement
              </Button>
            </div>
          </Card>
        )}

        {achievements.length === 0 ? (
          <EmptyState title="No achievements added" description="Highlight awards, recognitions, or competitions." />
        ) : (
          <div className="space-y-2.5">
            {achievements.map((a) => (
              <div key={a.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--border)] p-3.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <Award className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-[var(--text)]">{a.title}</p>
                    <p className="text-[var(--muted)]">
                      {a.issuingOrg ? `${a.issuingOrg} · ` : ''}{a.date}
                    </p>
                    {a.description && <p className="mt-1 text-[var(--text)]">{a.description}</p>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditingAch(a)}>
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setAchievements(achievements.filter((x) => x.id !== a.id));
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
    </div>
  );
}

