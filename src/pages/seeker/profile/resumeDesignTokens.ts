import type { ResumeBuilderData } from '../../../types';

export interface FontPairingMeta {
  id: string;
  name: string;
  label: string;
  headingFont: string;
  bodyFont: string;
  isPro: boolean;
}

export const FONT_PAIRINGS: FontPairingMeta[] = [
  {
    id: 'jakarta-clean',
    name: 'Plus Jakarta Sans',
    label: 'Modern Tech & Startups',
    headingFont: '"Plus Jakarta Sans", "Noto Sans Telugu", sans-serif',
    bodyFont: '"Plus Jakarta Sans", "Noto Sans Telugu", sans-serif',
    isPro: false,
  },
  {
    id: 'inter-swiss',
    name: 'Inter Swiss',
    label: 'Clean Corporate & Product',
    headingFont: '"Inter", sans-serif',
    bodyFont: '"Inter", sans-serif',
    isPro: false,
  },
  {
    id: 'dm-geometric',
    name: 'DM Sans Geometric',
    label: 'Creative & Architecture',
    headingFont: '"DM Sans", sans-serif',
    bodyFont: '"DM Sans", sans-serif',
    isPro: true,
  },
  {
    id: 'poppins-exec',
    name: 'Poppins + Source Sans',
    label: 'Executive Banded & Admin',
    headingFont: '"Poppins", sans-serif',
    bodyFont: '"Source Sans 3", sans-serif',
    isPro: true,
  },
  {
    id: 'playfair-editorial',
    name: 'Playfair + Lato',
    label: 'Editorial Luxury & Consulting',
    headingFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"Lato", sans-serif',
    isPro: true,
  },
  {
    id: 'lora-classic',
    name: 'Lora + Source Sans',
    label: 'Banking, Finance & Academic',
    headingFont: '"Lora", Georgia, serif',
    bodyFont: '"Source Sans 3", sans-serif',
    isPro: true,
  },
  {
    id: 'space-tech',
    name: 'Space Grotesk + Inter',
    label: 'Software, AI & DevOps',
    headingFont: '"Space Grotesk", sans-serif',
    bodyFont: '"Inter", sans-serif',
    isPro: true,
  },
  {
    id: 'telugu-bilingual',
    name: 'Noto Telugu + Jakarta',
    label: 'Bilingual AP & Telangana',
    headingFont: '"Noto Sans Telugu", "Plus Jakarta Sans", sans-serif',
    bodyFont: '"Noto Sans Telugu", "Plus Jakarta Sans", sans-serif',
    isPro: false,
  },
];

export interface ResumeThemeMeta {
  id: string;
  name: string;
  primary: string;
  bandBg: string;
  headerBg: string;
  sidebarBg: string;
  isPro: boolean;
}

export const RESUME_THEMES: ResumeThemeMeta[] = [
  {
    id: 'navy-ice',
    name: 'Navy & Ice',
    primary: '#0F2942',
    bandBg: '#E0F2FE',
    headerBg: '#E5E7EB',
    sidebarBg: '#F8FAFC',
    isPro: false,
  },
  {
    id: 'sage-arch',
    name: 'Sage Architectural',
    primary: '#5B7065',
    bandBg: '#E5E7E4',
    headerBg: '#5B7065',
    sidebarBg: '#E5E7E4',
    isPro: true,
  },
  {
    id: 'exec-ice',
    name: 'Executive Ice',
    primary: '#1E293B',
    bandBg: '#DCE8F5',
    headerBg: '#FFFFFF',
    sidebarBg: '#F1F5F9',
    isPro: false,
  },
  {
    id: 'warm-slate',
    name: 'Warm Slate',
    primary: '#18181B',
    bandBg: '#E5E5E5',
    headerBg: '#FFFFFF',
    sidebarBg: '#F4F4F5',
    isPro: true,
  },
  {
    id: 'hyderabad-indigo',
    name: 'Hyderabad Indigo',
    primary: '#0052CC',
    bandBg: '#EEF2FF',
    headerBg: '#1E1B4B',
    sidebarBg: '#0F172A',
    isPro: false,
  },
  {
    id: 'emerald-ledger',
    name: 'Emerald Ledger',
    primary: '#15803D',
    bandBg: '#DCFCE7',
    headerBg: '#064E3B',
    sidebarBg: '#F0FDF4',
    isPro: true,
  },
  {
    id: 'terracotta-gold',
    name: 'Terracotta Gold',
    primary: '#B45309',
    bandBg: '#FEF3C7',
    headerBg: '#FFFBEB',
    sidebarBg: '#FFFBEB',
    isPro: true,
  },
  {
    id: 'plum-studio',
    name: 'Plum Studio',
    primary: '#7C3AED',
    bandBg: '#F3E8FF',
    headerBg: '#4C1D95',
    sidebarBg: '#FAF5FF',
    isPro: true,
  },
];

export function resolveDesignTokens(data: ResumeBuilderData, defaultAccent: string) {
  const font = FONT_PAIRINGS.find((f) => f.id === data.fontPairingId) || FONT_PAIRINGS[0];
  const theme = RESUME_THEMES.find((t) => t.id === data.themeId);
  const primary = data.accentColor || theme?.primary || defaultAccent;
  const bandBg = theme?.bandBg || `${primary}1A`;
  const headerBg = theme?.headerBg || '#E5E7EB';
  const sidebarBg = theme?.sidebarBg || '#F1F5F9';
  return { font, theme, primary, bandBg, headerBg, sidebarBg };
}

