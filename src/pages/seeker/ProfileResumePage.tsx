import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Award,
  Briefcase,
  Compass,
  FolderGit2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useTour } from '../../components/tour/TourProvider';
import { AlertBox, Skeleton } from '../../components/ui';
import { ProfileOverviewCard } from './profile/ProfileOverviewCard';
import { PersonalInfoSection } from './profile/PersonalInfoSection';
import { ProfessionalSection } from './profile/ProfessionalSection';
import { EducationSection } from './profile/EducationSection';
import { SkillsSection } from './profile/SkillsSection';
import { ProjectsSection } from './profile/ProjectsSection';
import { CertsAchievementsSection } from './profile/CertsAchievementsSection';
import { JobPreferencesSection } from './profile/JobPreferencesSection';
import { VisibilityPrivacySection } from './profile/VisibilityPrivacySection';
import { ResumeBuilderTab } from './profile/ResumeBuilderTab';
import { DocumentVaultTab } from './profile/DocumentVaultTab';

type PrimaryTab = 'profile' | 'resume' | 'vault';
type ProfileSectionId =
  | 'personal'
  | 'professional'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certs'
  | 'prefs'
  | 'privacy';

const PROFILE_SECTIONS: { id: ProfileSectionId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'personal', label: 'Personal Info', icon: UserIcon },
  { id: 'professional', label: 'Professional & Experience', icon: Briefcase },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'skills', label: 'Skills', icon: Wrench },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'certs', label: 'Certifications & Awards', icon: Award },
  { id: 'prefs', label: 'Job Preferences', icon: Compass },
  { id: 'privacy', label: 'Visibility & Privacy', icon: ShieldCheck },
];

export function ProfileResumePage() {
  const { user, authLoading } = useApp();
  const { triggerCoachMarkOnce } = useTour();
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');
  const initialSection = searchParams.get('section') as ProfileSectionId | null;
  const [tab, setTab] = useState<PrimaryTab>(
    initialTab === 'resume' ? 'resume' : initialTab === 'vault' ? 'vault' : 'profile'
  );
  const [activeSection, setActiveSection] = useState<ProfileSectionId>(
    initialSection && PROFILE_SECTIONS.some((s) => s.id === initialSection)
      ? initialSection
      : 'personal'
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    document.title = 'Profile, Resume Builder & Document Vault — JobzNext';
  }, []);

  useEffect(() => {
    if (!authLoading && user && tab === 'profile') {
      const t = setTimeout(() => triggerCoachMarkOnce('cm_profile_ats'), 700);
      return () => clearTimeout(t);
    }
  }, [authLoading, user, tab, triggerCoachMarkOnce]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const switchSection = (next: ProfileSectionId) => {
    if (next === activeSection) return;
    if (hasUnsavedChanges && !window.confirm('You have unsaved changes in this section. Switch anyway?')) {
      return;
    }
    setHasUnsavedChanges(false);
    setActiveSection(next);
  };

  const handleJumpFromOverview = (id: string) => {
    if (id === 'resume') {
      setTab('resume');
      return;
    }
    setTab('profile');
    if (PROFILE_SECTIONS.some((s) => s.id === id)) {
      switchSection(id as ProfileSectionId);
    }
  };

  if (authLoading) return <Skeleton className="h-72" />;
  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Header + 3 Primary Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text)]">
            Candidate Profile, Resume Builder & Document Vault
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Maintain your career profile once and reuse it across job applications, AI tailoring, and recruiter discovery.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1">
          {[
            { id: 'profile', label: 'Profile' },
            { id: 'resume', label: 'Resume Builder' },
            { id: 'vault', label: 'Document Vault' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              data-tour={t.id === 'resume' ? 'cm-profile-ats' : undefined}
              onClick={() => setTab(t.id as PrimaryTab)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tab === t.id ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {hasUnsavedChanges && tab === 'profile' && (
        <AlertBox tone="warning">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            You have unsaved edits in this section. Click Save before leaving.
          </span>
        </AlertBox>
      )}

      {tab === 'profile' && (
        <div className="space-y-6">
          <ProfileOverviewCard user={user} onJumpToSection={handleJumpFromOverview} />

          {/* Section Navigation Pills */}
          <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
            {PROFILE_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  data-tour={sec.id === 'privacy' ? 'cm-profile-privacy' : undefined}
                  onClick={() => switchSection(sec.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Profile Section */}
          <div>
            {activeSection === 'personal' && (
              <PersonalInfoSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'professional' && (
              <ProfessionalSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'education' && (
              <EducationSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'skills' && (
              <SkillsSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'projects' && (
              <ProjectsSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'certs' && (
              <CertsAchievementsSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'prefs' && (
              <JobPreferencesSection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
            {activeSection === 'privacy' && (
              <VisibilityPrivacySection user={user} onDirtyChange={setHasUnsavedChanges} />
            )}
          </div>
        </div>
      )}

      {tab === 'resume' && <ResumeBuilderTab user={user} />}
      {tab === 'vault' && <DocumentVaultTab />}
    </div>
  );
}
