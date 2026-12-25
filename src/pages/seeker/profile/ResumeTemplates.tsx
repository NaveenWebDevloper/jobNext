import React from 'react';
import {
  Award,
  Briefcase,
  FolderGit2,
  Globe,
  GraduationCap,
  Languages,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import type { ResumeBuilderData, ResumeSectionId } from '../../../types';
import { resolveDesignTokens } from './resumeDesignTokens';

export interface ResumeTemplateMeta {
  id: string;
  name: string;
  tagline: string;
  layoutType: string;
  accent: string;
  defaultThemeId: string;
  defaultFontId: string;
  blueCollar: boolean;
  isPro?: boolean;
}

export const RESUME_TEMPLATES: ResumeTemplateMeta[] = [
  // 4 Signature Pro Templates
  {
    id: 'pro-geometric-timeline',
    name: 'Geometric Creative Timeline',
    tagline: 'Overlapping Portrait + Timeline Rails',
    layoutType: 'geo-timeline',
    accent: '#0F2942',
    defaultThemeId: 'navy-ice',
    defaultFontId: 'dm-geometric',
    blueCollar: false,
    isPro: true,
  },
  {
    id: 'pro-sage-architectural',
    name: 'Architectural Split',
    tagline: 'Hero Bio Block + Pill Sidebar',
    layoutType: 'arch-split',
    accent: '#5B7065',
    defaultThemeId: 'sage-arch',
    defaultFontId: 'dm-geometric',
    blueCollar: false,
    isPro: true,
  },
  {
    id: 'pro-executive-banded',
    name: 'Executive Clean Banded',
    tagline: 'Tinted Section Bars + 3-Col Skills',
    layoutType: 'exec-banded',
    accent: '#1E293B',
    defaultThemeId: 'exec-ice',
    defaultFontId: 'poppins-exec',
    blueCollar: false,
    isPro: true,
  },
  {
    id: 'pro-portrait-banded',
    name: 'Portrait Executive Banded',
    tagline: 'Portrait Header + Warm Section Bars',
    layoutType: 'portrait-banded',
    accent: '#18181B',
    defaultThemeId: 'warm-slate',
    defaultFontId: 'poppins-exec',
    blueCollar: false,
    isPro: true,
  },
  // 8 Core Templates
  {
    id: 'modern-blue',
    name: 'Modern Hyderabad Tech',
    tagline: '2-Column Dark Sidebar + Timeline',
    layoutType: 'sidebar-left',
    accent: '#0052CC',
    defaultThemeId: 'hyderabad-indigo',
    defaultFontId: 'jakarta-clean',
    blueCollar: false,
  },
  {
    id: 'simple-trade',
    name: 'Simple 1-Page Blue-Collar / ITI',
    tagline: 'High-Clarity Trade & Site Card',
    layoutType: 'trade-card',
    accent: '#0F766E',
    defaultThemeId: 'emerald-ledger',
    defaultFontId: 'jakarta-clean',
    blueCollar: true,
  },
  {
    id: 'classic-clean',
    name: 'Classic Corporate',
    tagline: 'Centered Executive Double-Rule',
    layoutType: 'classic-serif',
    accent: '#1E293B',
    defaultThemeId: 'exec-ice',
    defaultFontId: 'playfair-editorial',
    blueCollar: false,
  },
  {
    id: 'pharma-pro',
    name: 'Pharma & Lab Specialist',
    tagline: 'Split Banner + Competency Grid',
    layoutType: 'split-grid',
    accent: '#0284C7',
    defaultThemeId: 'navy-ice',
    defaultFontId: 'inter-swiss',
    blueCollar: false,
  },
  {
    id: 'banking-edge',
    name: 'Banking & Accounts',
    tagline: 'Right Ledger Sidebar + Metrics',
    layoutType: 'sidebar-right',
    accent: '#15803D',
    defaultThemeId: 'emerald-ledger',
    defaultFontId: 'lora-classic',
    blueCollar: false,
  },
  {
    id: 'fresher-campus',
    name: 'Fresher Campus Pro',
    tagline: 'Gradient Banner + Projects Cards',
    layoutType: 'campus-cards',
    accent: '#7C3AED',
    defaultThemeId: 'plum-studio',
    defaultFontId: 'space-tech',
    blueCollar: false,
  },
  {
    id: 'telugu-bilingual',
    name: 'Telugu States Bilingual',
    tagline: 'EN / తెలుగు Dual-Label Split',
    layoutType: 'bilingual-split',
    accent: '#B45309',
    defaultThemeId: 'terracotta-gold',
    defaultFontId: 'telugu-bilingual',
    blueCollar: true,
  },
  {
    id: 'minimal-slate',
    name: 'Minimal Executive',
    tagline: 'Swiss 2-Column Label Grid',
    layoutType: 'swiss-grid',
    accent: '#334155',
    defaultThemeId: 'warm-slate',
    defaultFontId: 'inter-swiss',
    blueCollar: false,
  },
];

const TELUGU_LABELS: Record<ResumeSectionId, string> = {
  summary: 'Summary · పరిచయం',
  experience: 'Experience · అనుభవం',
  education: 'Education · విద్య',
  projects: 'Projects · ప్రాజెక్టులు',
  certifications: 'Certifications · సర్టిఫికెట్లు',
  skills: 'Skills · నైపుణ్యాలు',
  languages: 'Languages · భాషలు',
};

const EN_LABELS: Record<ResumeSectionId, string> = {
  summary: 'Summary',
  experience: 'Work Experience',
  education: 'Education',
  projects: 'Projects',
  certifications: 'Certifications',
  skills: 'Key Skills',
  languages: 'Languages',
};

function initialsFromName(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('') || 'JN'
  );
}

function renderLines(text: string): React.ReactNode {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) {
    return <p className="mt-1 leading-relaxed text-slate-700">{text}</p>;
  }
  return (
    <ul className="mt-1 space-y-0.5 pl-4 list-disc text-slate-700 leading-relaxed">
      {lines.map((line, i) => (
        <li key={i}>{line.replace(/^[•\-*]\s*/, '')}</li>
      ))}
    </ul>
  );
}

function getVisibleSections(data: ResumeBuilderData): ResumeSectionId[] {
  const hidden = new Set(data.hiddenSections || []);
  const order: ResumeSectionId[] = data.sectionOrder?.length
    ? data.sectionOrder
    : ['summary', 'experience', 'education', 'projects', 'certifications', 'skills', 'languages'];
  return order.filter((s) => !hidden.has(s));
}

function renderAvatar(
  data: ResumeBuilderData,
  sizeClass: string,
  ringColor: string,
  fallbackBg: string
) {
  const shapeClass =
    data.photoShape === 'square'
      ? 'rounded-none'
      : data.photoShape === 'rounded'
        ? 'rounded-2xl'
        : 'rounded-full';
  if (data.photoUrl) {
    return (
      <img
        src={data.photoUrl}
        alt={data.fullName}
        className={`${sizeClass} ${shapeClass} object-cover shrink-0 bg-white`}
        style={{ border: `4px solid ${ringColor}` }}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} ${shapeClass} flex items-center justify-center text-2xl font-extrabold text-white shrink-0`}
      style={{ backgroundColor: fallbackBg, border: `4px solid ${ringColor}` }}
    >
      {initialsFromName(data.fullName)}
    </div>
  );
}

function renderContactItems(data: ResumeBuilderData, lightText = false, darkBadges = false) {
  const cls = lightText ? 'text-slate-200' : 'text-slate-600';
  const wrap = (icon: React.ReactNode, text: string) => (
    <span className={`inline-flex items-center gap-2 ${cls}`}>
      {darkBadges ? (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-900 text-white shrink-0">
          {icon}
        </span>
      ) : (
        icon
      )}
      <span className="break-all">{text}</span>
    </span>
  );
  return (
    <>
      {data.phone && wrap(<Phone className="h-3 w-3 shrink-0" />, data.phone)}
      {data.email && wrap(<Mail className="h-3 w-3 shrink-0" />, data.email)}
      {data.district && wrap(<MapPin className="h-3 w-3 shrink-0" />, data.district)}
      {data.linkedinUrl && wrap(<Linkedin className="h-3 w-3 shrink-0" />, data.linkedinUrl.replace(/^https?:\/\//, ''))}
      {(data.githubUrl || data.portfolioUrl) &&
        wrap(<Globe className="h-3 w-3 shrink-0" />, (data.githubUrl || data.portfolioUrl || '').replace(/^https?:\/\//, ''))}
    </>
  );
}

function renderSkillsList(skills: string[], accent: string, style: ResumeBuilderData['skillStyle']) {
  if (skills.length === 0) return <p className="text-slate-500 italic">Add key skills.</p>;
  if (style === 'grid3') {
    return (
      <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 pl-4 list-disc text-slate-800">
        {skills.map((s, i) => (
          <li key={`${s}-${i}`}>{s}</li>
        ))}
      </ul>
    );
  }
  if (style === 'dots') {
    return (
      <div className="space-y-1.5">
        {skills.map((s, i) => (
          <div key={`${s}-${i}`} className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-800">{s}</span>
            <span className="flex gap-1">
              {[0, 1, 2, 3, 4].map((dot) => (
                <span
                  key={dot}
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: dot < (i % 2 === 0 ? 5 : 4) ? accent : '#cbd5e1' }}
                />
              ))}
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (style === 'plain') {
    return <p className="text-slate-800 leading-relaxed">{skills.join(' · ')}</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((s, i) => (
        <span
          key={`${s}-${i}`}
          className="rounded px-2 py-0.5 text-[11px] font-semibold"
          style={{ backgroundColor: `${accent}18`, color: accent }}
        >
          {s}
        </span>
      ))}
    </div>
  );
}

function renderSectionBody(
  sec: ResumeSectionId,
  data: ResumeBuilderData,
  accent: string,
  options?: {
    skillStyle?: ResumeBuilderData['skillStyle'];
    timelineRail?: boolean;
    cardProjects?: boolean;
  }
): React.ReactNode {
  if (sec === 'summary') {
    return (
      <p className="leading-relaxed text-slate-700">
        {data.summary || 'Add a crisp 2–3 sentence summary highlighting your role, strengths, and career goal.'}
      </p>
    );
  }

  if (sec === 'experience') {
    const items = data.experience || [];
    if (items.length === 0) {
      return <p className="text-slate-500 italic">Fresher / Entry-level candidate — open to internships and full-time roles.</p>;
    }
    return (
      <div
        className={options?.timelineRail ? 'border-l-2 pl-4 space-y-3.5' : 'space-y-3'}
        style={options?.timelineRail ? { borderColor: `${accent}55` } : undefined}
      >
        {items.map((ex, idx) => (
          <div key={ex.id || idx} className="relative">
            {options?.timelineRail && (
              <span
                className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: accent }}
              />
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold text-slate-900">
                {ex.role || 'Role'}{' '}
                <span className="font-semibold text-slate-600">· {ex.company || 'Company'}</span>
                {ex.location ? <span className="font-normal text-slate-500"> ({ex.location})</span> : null}
              </p>
              <span className="text-[11px] font-semibold text-slate-600 shrink-0">{ex.duration}</span>
            </div>
            {ex.details && renderLines(ex.details)}
          </div>
        ))}
      </div>
    );
  }

  if (sec === 'education') {
    const items = data.education || [];
    if (items.length === 0) return <p className="text-slate-500 italic">Add your degree, ITI, Diploma, or school qualification.</p>;
    return (
      <div
        className={options?.timelineRail ? 'border-l-2 pl-4 space-y-3' : 'space-y-2.5'}
        style={options?.timelineRail ? { borderColor: `${accent}55` } : undefined}
      >
        {items.map((ed, idx) => (
          <div key={ed.id || idx} className="relative flex flex-wrap items-baseline justify-between gap-2">
            {options?.timelineRail && (
              <span
                className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: accent }}
              />
            )}
            <div>
              <p className="font-bold text-slate-900">{ed.degree}</p>
              <p className="text-slate-600">
                {ed.institution}
                {ed.location ? `, ${ed.location}` : ''}
                {ed.score ? ` · ${ed.score}` : ''}
              </p>
            </div>
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">{ed.year}</span>
          </div>
        ))}
      </div>
    );
  }

  if (sec === 'projects') {
    const items = data.projects || [];
    if (items.length === 0) return <p className="text-slate-500 italic">No projects listed yet.</p>;
    return (
      <div className={options?.cardProjects ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2.5'}>
        {items.map((pr, idx) => (
          <div
            key={pr.id || idx}
            className={options?.cardProjects ? 'rounded-lg border border-slate-200 bg-slate-50/70 p-2.5' : ''}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-1">
              <p className="font-bold text-slate-900">{pr.title}</p>
              {pr.link && <span className="text-[10px] text-slate-500">{pr.link.replace(/^https?:\/\//, '')}</span>}
            </div>
            {pr.technologies?.length > 0 && (
              <p className="text-[10px] font-semibold mt-0.5" style={{ color: accent }}>
                {pr.technologies.join(' · ')}
              </p>
            )}
            {pr.details && <p className="mt-1 text-slate-700 leading-relaxed">{pr.details}</p>}
          </div>
        ))}
      </div>
    );
  }

  if (sec === 'certifications') {
    const items = data.certifications || [];
    if (items.length === 0) return <p className="text-slate-500 italic">No certifications added yet.</p>;
    return (
      <div className="space-y-1.5">
        {items.map((cert, idx) => (
          <div key={cert.id || idx} className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-slate-800">
              <strong>{cert.name}</strong> {cert.issuer ? `— ${cert.issuer}` : ''}
            </p>
            {cert.year && <span className="text-[11px] text-slate-500">{cert.year}</span>}
          </div>
        ))}
      </div>
    );
  }

  if (sec === 'skills') {
    return renderSkillsList(data.skills || [], accent, options?.skillStyle ?? data.skillStyle ?? 'pills');
  }

  const langs = data.languages || [];
  return <p className="text-slate-800">{langs.join(' · ') || 'Telugu · English'}</p>;
}

export function ResumeTemplateRenderer({
  templateId,
  data,
}: {
  templateId: string;
  data: ResumeBuilderData;
}) {
  const tpl = RESUME_TEMPLATES.find((t) => t.id === templateId) || RESUME_TEMPLATES[0];
  const { font, primary, bandBg, headerBg, sidebarBg } = resolveDesignTokens(data, tpl.accent);
  const sections = getVisibleSections(data);
  const densityClass =
    data.fontScale === 'compact'
      ? 'text-[11px]'
      : data.fontScale === 'comfortable'
        ? 'text-[13px]'
        : 'text-[12px]';
  const nameCaseClass = data.headingCase === 'uppercase' ? 'uppercase tracking-wider' : '';

  const hasContent = (sec: ResumeSectionId) => {
    if (sec === 'projects') return (data.projects?.length || 0) > 0;
    if (sec === 'certifications') return (data.certifications?.length || 0) > 0;
    return true;
  };
  const activeSections = sections.filter(hasContent);

  const rootStyle: React.CSSProperties = {
    fontFamily: font.bodyFont,
  };
  const headingStyle: React.CSSProperties = {
    fontFamily: font.headingFont,
  };

  // PRO 1: GEOMETRIC CREATIVE TIMELINE (Ref 1)
  if (templateId === 'pro-geometric-timeline') {
    const leftSecs = activeSections.filter((s) => ['summary', 'skills', 'languages'].includes(s));
    const rightSecs = activeSections.filter((s) => !['summary', 'skills', 'languages'].includes(s));
    const iconFor = (sec: ResumeSectionId) => {
      if (sec === 'summary') return <UserIcon className="h-3.5 w-3.5" />;
      if (sec === 'education') return <GraduationCap className="h-3.5 w-3.5" />;
      if (sec === 'experience') return <Briefcase className="h-3.5 w-3.5" />;
      if (sec === 'projects') return <FolderGit2 className="h-3.5 w-3.5" />;
      if (sec === 'certifications') return <Award className="h-3.5 w-3.5" />;
      if (sec === 'languages') return <Languages className="h-3.5 w-3.5" />;
      return <Wrench className="h-3.5 w-3.5" />;
    };

    return (
      <div style={rootStyle} className={`relative overflow-hidden bg-white text-slate-900 min-h-[840px] ${densityClass}`}>
        {/* Top Geometric Corner Accent */}
        <svg className="pointer-events-none absolute right-0 top-0 h-28 w-44" viewBox="0 0 180 110" fill="none">
          <polygon points="90,0 180,0 180,90 130,90" fill={primary} />
          <polygon points="50,0 115,0 80,45 30,45" fill={bandBg} />
        </svg>

        {/* Header Band */}
        <div className="px-8 py-6 grid grid-cols-12 items-center gap-6" style={{ backgroundColor: headerBg }}>
          <div className="col-span-4 flex justify-center">
            {renderAvatar(data, 'h-28 w-28', '#FFFFFF', primary)}
          </div>
          <div className="col-span-8">
            <h2 style={headingStyle} className={`text-3xl font-bold leading-tight text-slate-900 ${nameCaseClass}`}>
              {data.fullName}
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-600">{data.headline}</p>
          </div>
        </div>

        {/* 2-Column Body */}
        <div className="grid grid-cols-12 gap-6 px-8 py-6">
          <div className="col-span-5 space-y-5">
            {leftSecs.includes('summary') && (
              <section>
                <h3 style={headingStyle} className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2">
                  {iconFor('summary')} <span>About Me</span>
                </h3>
                {renderSectionBody('summary', data, primary)}
              </section>
            )}

            <section>
              <h3 style={headingStyle} className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2">
                <Phone className="h-3.5 w-3.5" /> <span>Contact</span>
              </h3>
              <div className="flex flex-col gap-2 text-[11px]">{renderContactItems(data, false, true)}</div>
            </section>

            {leftSecs.filter((s) => s !== 'summary').map((sec) => (
              <section key={sec}>
                <h3 style={headingStyle} className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2">
                  {iconFor(sec)} <span>{EN_LABELS[sec]}</span>
                </h3>
                {renderSectionBody(sec, data, primary, { skillStyle: data.skillStyle || 'plain' })}
              </section>
            ))}
          </div>

          <div className="col-span-7 space-y-5">
            {rightSecs.map((sec) => (
              <section key={sec}>
                <h3 style={headingStyle} className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-2.5">
                  {iconFor(sec)} <span>{EN_LABELS[sec]}</span>
                </h3>
                {renderSectionBody(sec, data, primary, {
                  timelineRail: sec === 'experience' || sec === 'education',
                  cardProjects: true,
                })}
              </section>
            ))}
          </div>
        </div>

        {/* Bottom-Left Geometric Accent */}
        <svg className="pointer-events-none absolute left-0 bottom-0 h-20 w-44" viewBox="0 0 180 80" fill="none">
          <polygon points="0,35 120,35 90,80 0,80" fill={primary} />
          <polygon points="105,35 160,35 130,80 85,80" fill={bandBg} />
        </svg>
      </div>
    );
  }

  // PRO 2: ARCHITECTURAL SPLIT (Ref 2 — Sage Architectural)
  if (templateId === 'pro-sage-architectural') {
    const leftSecs = activeSections.filter((s) => ['skills', 'languages', 'education', 'certifications'].includes(s));
    const rightSecs = activeSections.filter((s) => !['summary', 'skills', 'languages', 'education', 'certifications'].includes(s));

    return (
      <div style={rootStyle} className={`relative bg-white text-slate-900 min-h-[840px] ${densityClass}`}>
        {/* Top Split Hero */}
        <div className="grid grid-cols-12 items-stretch">
          <div className="col-span-4 flex items-center justify-center p-5" style={{ backgroundColor: sidebarBg }}>
            {renderAvatar(data, 'h-32 w-32', primary, primary)}
          </div>
          <div className="col-span-8 p-6 text-white flex flex-col justify-center" style={{ backgroundColor: primary }}>
            <h2 style={headingStyle} className="text-3xl font-bold uppercase tracking-wider leading-tight">
              {data.fullName}
            </h2>
            <p className="mt-1 text-xs font-medium uppercase tracking-widest text-white/85">{data.headline}</p>
            <div className="mt-4 pt-3 border-t border-white/25">
              <p className="text-[11px] font-bold uppercase tracking-wider mb-1">About Me</p>
              <p className="text-[11px] leading-relaxed text-white/90">
                {data.summary || 'Add a concise professional bio highlighting your expertise and career focus.'}
              </p>
            </div>
          </div>
        </div>

        {/* 2-Column Body */}
        <div className="grid grid-cols-12 min-h-[600px]">
          <aside className="col-span-4 p-5 space-y-5" style={{ backgroundColor: sidebarBg }}>
            {leftSecs.map((sec) => (
              <section key={sec}>
                <h3
                  style={{ ...headingStyle, color: primary }}
                  className="bg-white px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider mb-2.5 shadow-2xs"
                >
                  {EN_LABELS[sec]}
                </h3>
                {renderSectionBody(sec, data, primary, { skillStyle: data.skillStyle || 'plain' })}
              </section>
            ))}

            <section>
              <h3
                style={{ ...headingStyle, color: primary }}
                className="bg-white px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider mb-2.5 shadow-2xs"
              >
                Contact
              </h3>
              <div className="flex flex-col gap-1.5 text-[11px]">{renderContactItems(data)}</div>
            </section>
          </aside>

          <main className="col-span-8 p-6 space-y-5 pb-14">
            {rightSecs.map((sec) => (
              <section key={sec}>
                <h3
                  style={{ ...headingStyle, backgroundColor: primary }}
                  className="text-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider mb-3 inline-block min-w-[72%]"
                >
                  {EN_LABELS[sec]}
                </h3>
                {renderSectionBody(sec, data, primary, { cardProjects: true })}
              </section>
            ))}
          </main>
        </div>

        {/* Bottom-Right Subtle Geometric Bar */}
        <div className="pointer-events-none absolute right-0 bottom-0 flex items-center gap-1.5">
          <span className="h-5 w-3 -skew-x-12" style={{ backgroundColor: primary }} />
          <span className="h-5 w-3 -skew-x-12" style={{ backgroundColor: primary }} />
          <span className="h-5 w-28" style={{ backgroundColor: primary }} />
        </div>
      </div>
    );
  }

  // PRO 3 & PRO 4: EXECUTIVE BANDED (Ref 3) & PORTRAIT EXECUTIVE BANDED (Ref 4)
  if (templateId === 'pro-executive-banded' || templateId === 'pro-portrait-banded') {
    const withPortrait = templateId === 'pro-portrait-banded';
    return (
      <div style={rootStyle} className={`p-8 bg-white text-slate-900 space-y-4 min-h-[840px] ${densityClass}`}>
        {withPortrait ? (
          <header className="space-y-3 pb-2">
            <div className="flex items-center gap-6">
              {renderAvatar(data, 'h-22 w-22', bandBg, primary)}
              <div>
                <h2 style={{ ...headingStyle, color: primary }} className="text-3xl font-extrabold uppercase tracking-wide">
                  {data.fullName}
                </h2>
                <p className="text-sm font-semibold text-slate-700 mt-0.5">{data.headline}</p>
              </div>
            </div>
            <p className="text-center text-[11px] text-slate-600 border-t border-slate-200 pt-2.5">
              {[data.email, data.phone, data.district, data.linkedinUrl?.replace(/^https?:\/\//, '')]
                .filter(Boolean)
                .join('  |  ')}
            </p>
          </header>
        ) : (
          <header className="text-center space-y-1.5 pb-2">
            <h2 style={{ ...headingStyle, color: primary }} className="text-3xl font-extrabold uppercase tracking-wide">
              {data.fullName}
            </h2>
            <p className="text-sm font-semibold text-slate-700">{data.headline}</p>
            <p className="text-[11px] text-slate-600 border-t border-slate-200 pt-2.5 mt-2">
              {[data.email, data.phone, data.district, data.linkedinUrl?.replace(/^https?:\/\//, '')]
                .filter(Boolean)
                .join('  |  ')}
            </p>
          </header>
        )}

        <div className="space-y-4">
          {activeSections.map((sec) => (
            <section key={sec}>
              <h3
                style={{ ...headingStyle, backgroundColor: bandBg, color: primary }}
                className="px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider mb-2"
              >
                {EN_LABELS[sec]}
              </h3>
              {renderSectionBody(sec, data, primary, {
                skillStyle: sec === 'skills' ? data.skillStyle || 'grid3' : undefined,
              })}
            </section>
          ))}
        </div>
      </div>
    );
  }

  // CORE 1: MODERN HYDERABAD TECH — 2-Column Left Dark Sidebar
  if (templateId === 'modern-blue') {
    const sidebarSecs = activeSections.filter((s) => ['skills', 'languages', 'certifications'].includes(s));
    const mainSecs = activeSections.filter((s) => !['skills', 'languages', 'certifications'].includes(s));
    return (
      <div style={rootStyle} className={`grid grid-cols-12 min-h-[780px] bg-white text-slate-900 ${densityClass}`}>
        <aside className="col-span-4 bg-slate-900 text-white p-6 flex flex-col gap-5">
          <div className="flex flex-col items-start gap-3 border-b border-slate-700 pb-4">
            {data.showPhoto && renderAvatar(data, 'h-16 w-16', primary, primary)}
            <div>
              <h2 style={headingStyle} className={`text-xl font-extrabold leading-tight tracking-tight ${nameCaseClass}`}>
                {data.fullName}
              </h2>
              <p className="mt-1 text-xs font-medium text-sky-300">{data.headline}</p>
            </div>
          </div>

          <div className="space-y-2 text-[11px]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contact</p>
            <div className="flex flex-col gap-1.5">{renderContactItems(data, true)}</div>
          </div>

          {sidebarSecs.map((sec) => (
            <div key={sec} className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 pb-1">
                {EN_LABELS[sec]}
              </p>
              {sec === 'skills' ? (
                <div className="flex flex-wrap gap-1.5">
                  {(data.skills || []).map((sk, i) => (
                    <span key={i} className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-100 border border-slate-700">
                      {sk}
                    </span>
                  ))}
                </div>
              ) : sec === 'languages' ? (
                <p className="text-[11px] text-slate-200">{(data.languages || []).join(' · ')}</p>
              ) : (
                <div className="text-[11px] text-slate-200 space-y-1">
                  {(data.certifications || []).map((c, i) => (
                    <p key={i}><strong>{c.name}</strong> {c.year ? `(${c.year})` : ''}</p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </aside>

        <main className="col-span-8 p-7 space-y-5">
          {mainSecs.map((sec) => (
            <section key={sec} className="space-y-2">
              <h3 style={{ ...headingStyle, color: primary, borderColor: `${primary}30` }} className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider border-b pb-1">
                {EN_LABELS[sec]}
              </h3>
              {renderSectionBody(sec, data, primary, { timelineRail: sec === 'experience', cardProjects: true })}
            </section>
          ))}
        </main>
      </div>
    );
  }

  // CORE 2: SIMPLE 1-PAGE BLUE-COLLAR / ITI
  if (templateId === 'simple-trade') {
    return (
      <div style={rootStyle} className={`p-7 bg-white text-slate-900 space-y-4 ${densityClass}`}>
        <div className="rounded-xl border-2 p-4 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: primary, backgroundColor: `${primary}08` }}>
          <div>
            <h2 style={headingStyle} className={`text-2xl font-extrabold text-slate-900 ${nameCaseClass}`}>{data.fullName}</h2>
            <p className="text-sm font-bold mt-0.5" style={{ color: primary }}>{data.headline}</p>
          </div>
          <div className="text-right text-xs space-y-0.5 font-semibold text-slate-700">
            {data.phone && <p>Mobile: {data.phone}</p>}
            {data.district && <p>Location: {data.district}</p>}
            {data.email && <p>{data.email}</p>}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center text-[11px]">
          <div><span className="text-slate-500 block">Experience</span><strong>{data.experience.length > 0 ? `${data.experience.length} Roles` : 'Fresher / Trainee'}</strong></div>
          <div><span className="text-slate-500 block">Qualification</span><strong>{data.education[0]?.degree || 'ITI / 10th / Diploma'}</strong></div>
          <div><span className="text-slate-500 block">Languages</span><strong>{(data.languages || []).join(', ')}</strong></div>
        </div>

        <div className="space-y-3.5">
          {activeSections.filter((s) => s !== 'languages').map((sec) => (
            <div key={sec} className="rounded-lg border border-slate-200 p-3.5">
              <h3 style={{ ...headingStyle, color: primary }} className="text-xs font-extrabold uppercase tracking-wider mb-1.5">
                {EN_LABELS[sec]}
              </h3>
              {renderSectionBody(sec, data, primary)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // CORE 3: CLASSIC CORPORATE
  if (templateId === 'classic-clean') {
    return (
      <div style={rootStyle} className={`p-8 bg-white text-slate-900 space-y-5 ${densityClass}`}>
        <header className="text-center border-b-4 border-double pb-4" style={{ borderColor: primary }}>
          <h2 style={{ ...headingStyle, color: primary }} className="text-2xl font-bold tracking-wide uppercase">
            {data.fullName}
          </h2>
          <p className="mt-1 text-sm italic text-slate-700">{data.headline}</p>
          <p className="mt-2 text-[11px] text-slate-600">
            {[data.phone, data.email, data.district, data.linkedinUrl?.replace(/^https?:\/\//, '')].filter(Boolean).join('  |  ')}
          </p>
        </header>

        <div className="space-y-4">
          {activeSections.map((sec) => (
            <section key={sec}>
              <h3 style={{ ...headingStyle, color: primary }} className="text-xs font-bold uppercase tracking-widest border-b border-slate-300 pb-1 mb-2">
                {EN_LABELS[sec]}
              </h3>
              {renderSectionBody(sec, data, primary, { skillStyle: data.skillStyle || 'plain' })}
            </section>
          ))}
        </div>
      </div>
    );
  }

  // CORE 4: PHARMA & LAB SPECIALIST
  if (templateId === 'pharma-pro') {
    const topGridSecs = activeSections.filter((s) => s === 'skills' || s === 'certifications');
    const bodySecs = activeSections.filter((s) => s !== 'skills' && s !== 'certifications');
    return (
      <div style={rootStyle} className={`p-7 bg-white text-slate-900 space-y-5 ${densityClass}`}>
        <header className="grid grid-cols-12 gap-4 rounded-xl p-4 text-white" style={{ backgroundColor: primary }}>
          <div className="col-span-7">
            <h2 style={headingStyle} className={`text-2xl font-extrabold ${nameCaseClass}`}>{data.fullName}</h2>
            <p className="text-xs font-semibold text-white/90 mt-1">{data.headline}</p>
          </div>
          <div className="col-span-5 flex flex-col justify-center gap-1 text-[11px] border-l border-white/25 pl-4">
            {renderContactItems(data, true)}
          </div>
        </header>

        {topGridSecs.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            {topGridSecs.map((sec) => (
              <div key={sec}>
                <h3 style={{ ...headingStyle, color: primary }} className="text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                  {EN_LABELS[sec]}
                </h3>
                {renderSectionBody(sec, data, primary)}
              </div>
            ))}
          </div>
        )}

        <div className="space-y-4">
          {bodySecs.map((sec) => (
            <section key={sec}>
              <h3 style={{ ...headingStyle, color: primary }} className="text-xs font-extrabold uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs inline-block" style={{ backgroundColor: primary }} />
                {EN_LABELS[sec]}
              </h3>
              {renderSectionBody(sec, data, primary)}
            </section>
          ))}
        </div>
      </div>
    );
  }

  // CORE 5: BANKING & ACCOUNTS
  if (templateId === 'banking-edge') {
    const rightSecs = activeSections.filter((s) => ['skills', 'certifications', 'languages'].includes(s));
    const leftSecs = activeSections.filter((s) => !['skills', 'certifications', 'languages'].includes(s));
    return (
      <div style={rootStyle} className={`p-7 bg-white text-slate-900 space-y-5 ${densityClass}`}>
        <header className="border-l-4 pl-4 py-1 flex flex-wrap items-end justify-between gap-3" style={{ borderColor: primary }}>
          <div>
            <h2 style={{ ...headingStyle, color: primary }} className={`text-2xl font-extrabold tracking-tight ${nameCaseClass}`}>{data.fullName}</h2>
            <p className="text-sm font-semibold text-slate-700">{data.headline}</p>
          </div>
          <div className="flex flex-wrap gap-3 text-[11px]">{renderContactItems(data)}</div>
        </header>

        <div className="grid grid-cols-12 gap-5 pt-2 border-t border-slate-200">
          <div className="col-span-8 space-y-4">
            {leftSecs.map((sec) => (
              <section key={sec}>
                <h3 style={headingStyle} className="text-xs font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-200 pb-1 mb-2">
                  {EN_LABELS[sec]}
                </h3>
                {renderSectionBody(sec, data, primary)}
              </section>
            ))}
          </div>
          <aside className="col-span-4 rounded-xl border border-slate-200 p-4 space-y-4" style={{ backgroundColor: sidebarBg }}>
            {rightSecs.map((sec) => (
              <div key={sec}>
                <h3 style={{ ...headingStyle, color: primary }} className="text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                  {EN_LABELS[sec]}
                </h3>
                {renderSectionBody(sec, data, primary)}
              </div>
            ))}
          </aside>
        </div>
      </div>
    );
  }

  // CORE 6: FRESHER CAMPUS PRO
  if (templateId === 'fresher-campus') {
    const campusOrder: ResumeSectionId[] = [
      'summary',
      'education',
      'projects',
      'skills',
      'experience',
      'certifications',
      'languages',
    ].filter((s) => activeSections.includes(s as ResumeSectionId)) as ResumeSectionId[];

    return (
      <div style={rootStyle} className={`bg-white text-slate-900 ${densityClass}`}>
        <div
          className="p-6 text-white flex flex-wrap items-center justify-between gap-4"
          style={{ background: `linear-gradient(135deg, ${primary}, #4338CA)` }}
        >
          <div className="flex items-center gap-3.5">
            {renderAvatar(data, 'h-13 w-13', 'rgba(255,255,255,0.4)', 'rgba(255,255,255,0.2)')}
            <div>
              <h2 style={headingStyle} className={`text-2xl font-extrabold ${nameCaseClass}`}>{data.fullName}</h2>
              <p className="text-xs font-medium text-white/90">{data.headline}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1 text-[11px]">
            {renderContactItems(data, true)}
          </div>
        </div>

        <div className="p-7 space-y-4">
          {campusOrder.map((sec) => (
            <section key={sec}>
              <h3 style={{ ...headingStyle, color: primary }} className="text-xs font-extrabold uppercase tracking-wider mb-2">
                {EN_LABELS[sec]}
              </h3>
              {renderSectionBody(sec, data, primary, { cardProjects: true })}
            </section>
          ))}
        </div>
      </div>
    );
  }

  // CORE 7: TELUGU STATES BILINGUAL
  if (templateId === 'telugu-bilingual') {
    return (
      <div style={rootStyle} className={`bg-white text-slate-900 ${densityClass}`}>
        <div className="h-2.5 w-full" style={{ backgroundColor: primary }} />
        <div className="p-7 space-y-5">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4" style={{ borderColor: `${primary}35` }}>
            <div>
              <h2 style={headingStyle} className={`text-2xl font-extrabold text-slate-900 ${nameCaseClass}`}>{data.fullName}</h2>
              <p className="text-sm font-semibold mt-0.5" style={{ color: primary }}>{data.headline}</p>
            </div>
            <div className="flex flex-wrap gap-2.5 text-[11px] max-w-xs justify-end">
              {renderContactItems(data)}
            </div>
          </header>

          <div className="space-y-4">
            {activeSections.map((sec) => (
              <section key={sec}>
                <h3 style={{ ...headingStyle, color: primary }} className="text-xs font-extrabold tracking-wide pb-1 mb-1.5 border-b border-dashed border-slate-200">
                  {TELUGU_LABELS[sec]}
                </h3>
                {renderSectionBody(sec, data, primary)}
              </section>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // CORE 8: MINIMAL EXECUTIVE — Swiss Typographic 2-Column Label Grid
  return (
    <div style={rootStyle} className={`p-8 bg-white text-slate-900 space-y-6 ${densityClass}`}>
      <header className="space-y-1.5 pb-4 border-b border-slate-200">
        <h2 style={headingStyle} className={`text-3xl font-light tracking-tight text-slate-900 ${nameCaseClass}`}>{data.fullName}</h2>
        <p className="text-sm font-medium text-slate-500">{data.headline}</p>
        <div className="flex flex-wrap gap-4 pt-1 text-[11px]">{renderContactItems(data)}</div>
      </header>

      <div className="space-y-4">
        {activeSections.map((sec) => (
          <div key={sec} className="grid grid-cols-12 gap-4 items-start border-b border-slate-100 pb-3.5 last:border-b-0">
            <div className="col-span-3">
              <h3 style={headingStyle} className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pt-0.5">
                {EN_LABELS[sec]}
              </h3>
            </div>
            <div className="col-span-9">
              {renderSectionBody(sec, data, primary, { skillStyle: data.skillStyle || 'plain' })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
