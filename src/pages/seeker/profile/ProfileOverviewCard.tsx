import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  Eye,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import type { User } from '../../../types';
import { candidateService } from '../../../services/api';
import { computeProfileCompleteness } from '../../../utils/domainLogic';
import { useApp } from '../../../store/AppContext';
import { Avatar, Badge, Button, Card, Modal, ProgressBar } from '../../../components/ui';

export function ProfileOverviewCard({
  user,
  onJumpToSection,
}: {
  user: User;
  onJumpToSection: (sectionId: string) => void;
}) {
  const { refreshSession, showToast } = useApp();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const completeness = computeProfileCompleteness(user);
  const p = user.profile;
  const employmentStatus =
    p?.professionalInfo?.employmentStatus ||
    (p?.seekerCategory === 'fresher' ? 'fresher' : 'employed');
  const visibility =
    p?.privacySettings?.profileVisibility || p?.privacyMode || 'all';
  const showPhone = p?.privacySettings?.showPhone !== false;
  const showEmail = p?.privacySettings?.showEmail !== false;
  const contactShared = visibility !== 'hidden' && (showPhone || showEmail);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Please upload a JPG, PNG, or WebP image.', 'warning');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Photo must be under 2 MB.', 'warning');
      return;
    }
    setUploadingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const size = 240;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(String(reader.result));
              return;
            }
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            resolve(canvas.toDataURL('image/jpeg', 0.85));
          };
          img.onerror = () => reject(new Error('Invalid image'));
          img.src = String(reader.result);
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      await candidateService.saveSection({ photoUrl: dataUrl });
      await refreshSession();
      showToast('Profile photo updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Photo upload failed', 'danger');
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="relative shrink-0">
            <Avatar
              initials={user.avatarInitials}
              color={user.avatarColor}
              size="lg"
              src={p?.photoUrl || user.avatarUrl}
              alt={user.name}
            />
            <label
              title="Upload profile photo"
              className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] shadow-sm hover:border-[var(--primary)]"
            >
              <Camera className="h-3.5 w-3.5 text-[var(--primary)]" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                disabled={uploadingPhoto}
                className="hidden"
              />
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-[var(--text)]">{user.name}</h2>
              <Badge tone="info" className="capitalize">
                {employmentStatus.replace('_', ' ')}
              </Badge>
              <button
                type="button"
                onClick={() => onJumpToSection('privacy')}
                className="cursor-pointer"
                title="Click to update visibility & contact sharing settings"
              >
                <Badge tone={visibility === 'all' ? 'success' : visibility === 'applied_only' ? 'warning' : 'neutral'}>
                  <ShieldCheck className="h-3 w-3" />
                  {visibility === 'all'
                    ? 'Visible to Verified Employers'
                    : visibility === 'applied_only'
                      ? 'Applied Employers Only'
                      : 'Private Profile'}
                </Badge>
              </button>
              <button
                type="button"
                onClick={() => onJumpToSection('privacy')}
                className="cursor-pointer"
                title="Click to manage phone & email sharing"
              >
                <Badge tone={contactShared ? 'info' : 'warning'}>
                  {contactShared ? 'Contact Sharing: ON' : 'Contact Details Masked'}
                </Badge>
              </button>
            </div>
            <p className="text-sm font-medium text-[var(--text)]">
              {p?.headline || 'Add a career headline to stand out to recruiters'}
            </p>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {p?.personalInfo?.currentCity || p?.currentDistrict || 'Hyderabad'},{' '}
                {p?.personalInfo?.state || 'TS'}
              </span>
              {p?.updatedAt && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Updated {new Date(p.updatedAt).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-3.5 w-3.5" /> Recruiter Preview
          </Button>
          <Button size="sm" onClick={() => onJumpToSection('personal')}>
            <Edit3 className="h-3.5 w-3.5" /> Edit Profile
          </Button>
        </div>
      </div>

      {/* Dynamic Completeness & Checklist */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[var(--text)]">
              Profile Strength: {completeness.percent}%
            </p>
            <p className="text-[11px] text-[var(--muted)]">
              {completeness.percent === 100
                ? 'All sections complete — your profile is fully optimized for recruiters.'
                : 'Complete the remaining sections below to boost recruiter visibility.'}
            </p>
          </div>
          <Badge tone={completeness.percent >= 80 ? 'success' : completeness.percent >= 50 ? 'warning' : 'danger'}>
            {completeness.percent >= 80 ? 'Strong' : completeness.percent >= 50 ? 'Good' : 'Needs Attention'}
          </Badge>
        </div>
        <ProgressBar value={completeness.percent} />
        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
          {completeness.checklist.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onJumpToSection(item.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                item.completed
                  ? 'border-emerald-200 bg-emerald-50/50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--primary)]'
              }`}
            >
              {item.completed ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Recruiter-Safe Profile Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Recruiter Profile Preview (Privacy-Safe)"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-3 border-b border-[var(--border)] pb-3">
            <Avatar
              initials={user.avatarInitials}
              color={user.avatarColor}
              size="md"
              src={p?.photoUrl || user.avatarUrl}
              alt={user.name}
            />
            <div>
              <p className="text-base font-bold text-[var(--text)]">{user.name}</p>
              <p className="text-[var(--muted)]">{p?.headline}</p>
              <p className="text-[11px] text-[var(--muted)]">
                {p?.personalInfo?.currentCity || p?.currentDistrict}, {p?.personalInfo?.state || 'TS'} ·{' '}
                {p?.experienceYears || 0} yrs exp
              </p>
            </div>
          </div>

          {p?.professionalInfo?.summary && (
            <div>
              <p className="font-bold text-[var(--text)] mb-1">Professional Summary</p>
              <p className="text-[var(--muted)] leading-relaxed">{p.professionalInfo.summary}</p>
            </div>
          )}

          <div>
            <p className="font-bold text-[var(--text)] mb-1">Skills ({(p?.skills || []).length})</p>
            <div className="flex flex-wrap gap-1.5">
              {(p?.skills || []).map((s) => (
                <Badge key={s.name} tone="primary">
                  {s.name} · {s.level}
                </Badge>
              ))}
            </div>
          </div>

          {(p?.workExperience || []).length > 0 && (
            <div>
              <p className="font-bold text-[var(--text)] mb-1">Experience</p>
              <div className="space-y-2">
                {p!.workExperience!.map((ex) => (
                  <div key={ex.id} className="rounded-lg border border-[var(--border)] p-2.5">
                    <p className="font-bold">{ex.designation} — {ex.companyName}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {ex.startMonthYear} – {ex.currentlyWorking ? 'Present' : ex.endMonthYear}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(p?.educationList || []).length > 0 && (
            <div>
              <p className="font-bold text-[var(--text)] mb-1">Education</p>
              {p!.educationList!.map((ed) => (
                <p key={ed.id} className="text-[var(--muted)]">
                  <strong>{ed.degree || ed.qualification}</strong> · {ed.institution} ({ed.passingYear})
                </p>
              ))}
            </div>
          )}

          <p className="text-[11px] text-[var(--muted)] italic">
            Note: Full residential address and hidden contact details are never exposed in recruiter previews.
          </p>
        </div>
      </Modal>
    </Card>
  );
}

