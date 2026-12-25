import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import type { CandidatePrivacySettings, User } from '../../../types';
import { candidateService } from '../../../services/api';
import { useApp } from '../../../store/AppContext';
import { AlertBox, Badge, Button, Card, Select } from '../../../components/ui';

export function VisibilityPrivacySection({
  user,
  onDirtyChange,
}: {
  user: User;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const ps = user.profile?.privacySettings || {};

  const [profileVisibility, setProfileVisibility] = useState<
    NonNullable<CandidatePrivacySettings['profileVisibility']>
  >(ps.profileVisibility || user.profile?.privacyMode || 'all');
  const [showPhone, setShowPhone] = useState(ps.showPhone ?? true);
  const [showEmail, setShowEmail] = useState(ps.showEmail ?? true);
  const [showResume, setShowResume] = useState(ps.showResume ?? true);
  const [allowDocumentSharing, setAllowDocumentSharing] = useState(
    ps.allowDocumentSharing ?? true
  );
  const [saving, setSaving] = useState(false);

  const contactSharingEnabled = profileVisibility !== 'hidden' && (showPhone || showEmail);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await candidateService.saveSection({
        privacyMode: profileVisibility,
        privacySettings: {
          profileVisibility,
          showPhone,
          showEmail,
          showResume,
          allowDocumentSharing,
        },
      });
      await refreshSession();
      onDirtyChange?.(false);
      showToast('Privacy & visibility settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'danger');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[var(--primary)]" />
          <div>
            <h3 className="text-base font-bold text-[var(--text)]">Profile Visibility & Privacy</h3>
            <p className="text-xs text-[var(--muted)]">
              DPDP-aligned controls over who can discover your profile, contact info, and documents.
            </p>
          </div>
        </div>
        <Badge tone={contactSharingEnabled ? 'success' : 'warning'}>
          {contactSharingEnabled ? 'Contact Sharing: Allowed' : 'Contact Sharing: Restricted'}
        </Badge>
      </div>

      <AlertBox tone="info">
        Sensitive identity documents in your Document Vault are always private by default and never shared unless you explicitly authorize them.
      </AlertBox>

      <form onSubmit={handleSave} className="space-y-4">
        <Select
          label="Who can see my profile?"
          value={profileVisibility}
          onChange={(e) => {
            setProfileVisibility(
              e.target.value as NonNullable<CandidatePrivacySettings['profileVisibility']>
            );
            onDirtyChange?.(true);
          }}
        >
          <option value="all">Visible to all verified employers</option>
          <option value="applied_only">Visible only when applying for jobs</option>
          <option value="hidden">Private profile (Hidden from recruiter search)</option>
        </Select>

        <div className="space-y-2.5 rounded-xl border border-[var(--border)] p-4 text-xs">
          <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[var(--primary)]" /> Contact & Document Permissions
          </p>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showPhone}
              onChange={(e) => { setShowPhone(e.target.checked); onDirtyChange?.(true); }}
            />
            <span>Allow verified employers to view my phone number</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showEmail}
              onChange={(e) => { setShowEmail(e.target.checked); onDirtyChange?.(true); }}
            />
            <span>Allow verified employers to view my email address</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showResume}
              onChange={(e) => { setShowResume(e.target.checked); onDirtyChange?.(true); }}
            />
            <span>Allow recruiters to download my default resume</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={allowDocumentSharing}
              onChange={(e) => { setAllowDocumentSharing(e.target.checked); onDirtyChange?.(true); }}
            />
            <span>Allow sharing vault documents marked as &ldquo;Shared with Applied Employers&rdquo;</span>
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save Privacy Settings'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

