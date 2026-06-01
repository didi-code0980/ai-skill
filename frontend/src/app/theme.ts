export interface Theme {
  bg: string;
  card: string;
  cardHover: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  inputBg: string;
  sky: string;
  skyBg: string;
  isDark: boolean;
}

// Clean corporate palette
// Light: White #FFFFFF · Gray #F1F5F9 · Blue #2563EB
// Dark:  Navy #0F172A · Slate #1E293B · Blue #3B82F6

export function getTheme(isDark: boolean): Theme {
  return {
    isDark,

    bg:        isDark ? '#0F172A' : '#F1F5F9',
    card:      isDark ? '#1E293B' : '#FFFFFF',
    cardHover: isDark ? '#263348' : '#F8FAFC',

    border:       isDark ? '#334155' : '#E2E8F0',
    borderStrong: isDark ? '#475569' : '#CBD5E1',

    text:          isDark ? '#F8FAFC' : '#0F172A',
    textSecondary: isDark ? '#94A3B8' : '#475569',
    textMuted:     isDark ? '#64748B' : '#94A3B8',

    accent:       isDark ? '#3B82F6' : '#2563EB',
    accentHover:  isDark ? '#2563EB' : '#1D4ED8',
    accentBg:     isDark ? 'rgba(59,130,246,0.12)' : 'rgba(37,99,235,0.07)',
    accentBorder: isDark ? 'rgba(59,130,246,0.35)' : 'rgba(37,99,235,0.2)',
    accentText:   isDark ? '#3B82F6' : '#2563EB',

    sky:   isDark ? '#60A5FA' : '#3B82F6',
    skyBg: isDark ? 'rgba(96,165,250,0.12)' : 'rgba(59,130,246,0.08)',

    inputBg: isDark ? '#1E293B' : '#FFFFFF',
  };
}

export const FONT_SANS = "'Inter', system-ui, sans-serif";
export const FONT_MONO = "'JetBrains Mono', monospace";
