import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ThemePresetId =
  | 'rosa'
  | 'lavanda'
  | 'cielo'
  | 'menta'
  | 'durazno'
  | 'sepia'
  | 'noche'
  | 'custom';

export type FontOptionId =
  | 'dm-sans'
  | 'atkinson'
  | 'lexend'
  | 'nunito'
  | 'comic-neue'
  | 'lora'
  | 'mono';

export type TextScaleId = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
export type LetterSpacingId = 'normal' | 'wide' | 'extra';
export type LineHeightId = 'normal' | 'relaxed' | 'loose';
export type WordSpacingId = 'normal' | 'wide';
export type SensoryTintId = 'none' | 'warm' | 'amber' | 'rose' | 'cool';

export interface AppearanceColors {
  bar: string;
  cover: string;
  accent: string;
  accentSoft: string;
  bg: string;
  notebookBg: string;
  ink: string;
  border: string;
  shadow: string;
  isDark: boolean;
}

export interface AppearanceSettings {
  preset: ThemePresetId;
  colors: AppearanceColors;
  font: FontOptionId;
  textScale: TextScaleId;
  letterSpacing: LetterSpacingId;
  lineHeight: LineHeightId;
  wordSpacing: WordSpacingId;
  reducedMotion: boolean;
  highContrast: boolean;
  calmMode: boolean;
  underlineLinks: boolean;
  focusOutline: boolean;
  bionicReading: boolean;
  readingRuler: boolean;
  sensoryTint: SensoryTintId;
}

export const THEME_PRESETS: Array<{
  id: Exclude<ThemePresetId, 'custom'>;
  label: string;
  desc: string;
  colors: AppearanceColors;
}> = [
  {
    id: 'rosa',
    label: 'Rosa Nido',
    desc: 'Clásico pastel',
    colors: {
      bar: '#FF7EA5',
      cover: '#FF8BB0',
      accent: '#E86F9A',
      accentSoft: '#FFE7F0',
      bg: '#FFF5F8',
      notebookBg: '#FFFDFE',
      ink: '#2A1F26',
      border: '#2A1F26',
      shadow: '#7E78C9',
      isDark: false,
    },
  },
  {
    id: 'lavanda',
    label: 'Lavanda Calma',
    desc: 'Suave y relajante',
    colors: {
      bar: '#9B8FD9',
      cover: '#B3A7E8',
      accent: '#7D6FC9',
      accentSoft: '#F1EEFD',
      bg: '#F7F5FD',
      notebookBg: '#FCFBFF',
      ink: '#241F33',
      border: '#2F2744',
      shadow: '#E09AB7',
      isDark: false,
    },
  },
  {
    id: 'cielo',
    label: 'Cielo Pastel',
    desc: 'Fresco y sereno',
    colors: {
      bar: '#6BA6D9',
      cover: '#8FBDE6',
      accent: '#4F8EC4',
      accentSoft: '#EAF4FD',
      bg: '#F2F8FD',
      notebookBg: '#FBFDFF',
      ink: '#1E2A33',
      border: '#26394A',
      shadow: '#D98CA8',
      isDark: false,
    },
  },
  {
    id: 'menta',
    label: 'Menta Suave',
    desc: 'Baja estimulación',
    colors: {
      bar: '#5FA88E',
      cover: '#89C4AF',
      accent: '#448D73',
      accentSoft: '#E9F7F1',
      bg: '#F2FBF7',
      notebookBg: '#FBFEFC',
      ink: '#1E2C27',
      border: '#253B33',
      shadow: '#9488CF',
      isDark: false,
    },
  },
  {
    id: 'durazno',
    label: 'Durazno Tibio',
    desc: 'Cálido y acogedor',
    colors: {
      bar: '#E89274',
      cover: '#F2B19A',
      accent: '#D1704F',
      accentSoft: '#FFF0E8',
      bg: '#FFF8F3',
      notebookBg: '#FFFCFA',
      ink: '#332520',
      border: '#422F28',
      shadow: '#7E8EC2',
      isDark: false,
    },
  },
  {
    id: 'sepia',
    label: 'Arena / Sepia',
    desc: 'Anti-deslumbramiento',
    colors: {
      bar: '#B88B68',
      cover: '#CCAA8C',
      accent: '#966A49',
      accentSoft: '#F3EAE0',
      bg: '#F5EFE4',
      notebookBg: '#FAF6EE',
      ink: '#2E241C',
      border: '#3D3025',
      shadow: '#718494',
      isDark: false,
    },
  },
  {
    id: 'noche',
    label: 'Noche Suave',
    desc: 'Oscuro confortable',
    colors: {
      bar: '#3A2E40',
      cover: '#2E2533',
      accent: '#E284A7',
      accentSoft: '#3D3142',
      bg: '#1D1820',
      notebookBg: '#241E28',
      ink: '#F2E8EE',
      border: '#5E4B63',
      shadow: '#7E78C9',
      isDark: true,
    },
  },
];

export const FONT_OPTIONS: Array<{
  id: FontOptionId;
  label: string;
  badge: string;
  stack: string;
}> = [
  { id: 'dm-sans', label: 'DM Sans', badge: 'Por defecto', stack: '"DM Sans", system-ui, sans-serif' },
  {
    id: 'atkinson',
    label: 'Atkinson Hyperlegible',
    badge: 'Baja visión',
    stack: '"Atkinson Hyperlegible", system-ui, sans-serif',
  },
  {
    id: 'lexend',
    label: 'Lexend',
    badge: 'TDAH / Dislexia',
    stack: '"Lexend", system-ui, sans-serif',
  },
  {
    id: 'comic-neue',
    label: 'Comic Neue',
    badge: 'Letras claras',
    stack: '"Comic Neue", system-ui, sans-serif',
  },
  {
    id: 'nunito',
    label: 'Nunito',
    badge: 'Redondeada',
    stack: '"Nunito", system-ui, sans-serif',
  },
  {
    id: 'lora',
    label: 'Lora Serif',
    badge: 'Lectura libro',
    stack: '"Lora", Georgia, serif',
  },
  {
    id: 'mono',
    label: 'JetBrains Mono',
    badge: 'Monoespaciada',
    stack: '"JetBrains Mono", ui-monospace, monospace',
  },
];

export const TEXT_SCALE_OPTIONS: Array<{ id: TextScaleId; label: string; pct: string }> = [
  { id: 'xs', label: 'XS', pct: '90%' },
  { id: 'sm', label: 'S', pct: '95%' },
  { id: 'md', label: 'M', pct: '100%' },
  { id: 'lg', label: 'L', pct: '112%' },
  { id: 'xl', label: 'XL', pct: '124%' },
  { id: 'xxl', label: 'XXL', pct: '136%' },
];

const STORAGE_KEY = 'nido_appearance_v1';

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  preset: 'rosa',
  colors: THEME_PRESETS[0].colors,
  font: 'dm-sans',
  textScale: 'md',
  letterSpacing: 'normal',
  lineHeight: 'normal',
  wordSpacing: 'normal',
  reducedMotion: false,
  highContrast: false,
  calmMode: false,
  underlineLinks: false,
  focusOutline: false,
  bionicReading: false,
  readingRuler: false,
  sensoryTint: 'none',
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(232,111,154,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isHexColor(v: unknown): v is string {
  return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
}

function loadSettings(): AppearanceSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    const rawColors = (parsed.colors ?? {}) as Partial<AppearanceColors>;
    const defColors = DEFAULT_APPEARANCE.colors;
    return {
      ...DEFAULT_APPEARANCE,
      ...parsed,
      reducedMotion: Boolean(parsed.reducedMotion ?? DEFAULT_APPEARANCE.reducedMotion),
      highContrast: Boolean(parsed.highContrast ?? DEFAULT_APPEARANCE.highContrast),
      calmMode: Boolean(parsed.calmMode ?? DEFAULT_APPEARANCE.calmMode),
      underlineLinks: Boolean(parsed.underlineLinks ?? DEFAULT_APPEARANCE.underlineLinks),
      focusOutline: Boolean(parsed.focusOutline ?? DEFAULT_APPEARANCE.focusOutline),
      bionicReading: Boolean(parsed.bionicReading ?? DEFAULT_APPEARANCE.bionicReading),
      readingRuler: Boolean(parsed.readingRuler ?? DEFAULT_APPEARANCE.readingRuler),
      colors: {
        bar: isHexColor(rawColors.bar) ? rawColors.bar : defColors.bar,
        cover: isHexColor(rawColors.cover) ? rawColors.cover : defColors.cover,
        accent: isHexColor(rawColors.accent) ? rawColors.accent : defColors.accent,
        accentSoft: isHexColor(rawColors.accentSoft) ? rawColors.accentSoft : defColors.accentSoft,
        bg: isHexColor(rawColors.bg) ? rawColors.bg : defColors.bg,
        notebookBg: isHexColor(rawColors.notebookBg) ? rawColors.notebookBg : defColors.notebookBg,
        ink: isHexColor(rawColors.ink) ? rawColors.ink : defColors.ink,
        border: isHexColor(rawColors.border) ? rawColors.border : defColors.border,
        shadow: isHexColor(rawColors.shadow) ? rawColors.shadow : defColors.shadow,
        isDark: typeof rawColors.isDark === 'boolean' ? rawColors.isDark : defColors.isDark,
      },
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

interface AppearanceContextValue {
  settings: AppearanceSettings;
  updateSettings: (patch: Partial<AppearanceSettings>) => void;
  selectPreset: (presetId: Exclude<ThemePresetId, 'custom'>) => void;
  updateColor: (key: keyof AppearanceColors, value: string | boolean) => void;
  resetAll: () => void;
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppearanceSettings>(() => loadSettings());
  const [rulerY, setRulerY] = useState<number | null>(null);

  // Persist & apply live CSS variables + accessibility flags to <html>
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }

    const root = document.documentElement;
    const { colors } = settings;
    root.style.setProperty('--nido-bar', colors.bar);
    root.style.setProperty('--nido-cover', colors.cover);
    root.style.setProperty('--nido-accent', colors.accent);
    root.style.setProperty('--nido-accent-soft', colors.accentSoft);
    root.style.setProperty('--nido-bg', colors.bg);
    root.style.setProperty('--nido-notebook-bg', colors.notebookBg);
    root.style.setProperty('--nido-ink', colors.ink);
    root.style.setProperty('--nido-border', colors.border);
    root.style.setProperty('--nido-shadow', colors.shadow);
    root.style.setProperty('--nido-grid-line', hexToRgba(colors.accent, colors.isDark ? 0.16 : 0.14));
    root.style.setProperty('--nido-inner-grid', hexToRgba(colors.cover, colors.isDark ? 0.18 : 0.28));

    const fontObj = FONT_OPTIONS.find((f) => f.id === settings.font) ?? FONT_OPTIONS[0];
    root.style.setProperty('--nido-active-font', fontObj.stack);
    root.setAttribute('data-nido-font-override', settings.font !== 'dm-sans' ? 'true' : 'false');

    const scaleObj = TEXT_SCALE_OPTIONS.find((s) => s.id === settings.textScale) ?? TEXT_SCALE_OPTIONS[2];
    root.style.fontSize = scaleObj.pct;

    root.setAttribute('data-nido-letter', settings.letterSpacing);
    root.setAttribute('data-nido-leading', settings.lineHeight);
    root.setAttribute('data-nido-word', settings.wordSpacing);
    root.setAttribute('data-nido-dark', colors.isDark ? 'true' : 'false');
    root.setAttribute('data-nido-calm', settings.calmMode ? 'true' : 'false');
    root.setAttribute('data-nido-contrast', settings.highContrast ? 'true' : 'false');
    root.setAttribute('data-nido-underline', settings.underlineLinks ? 'true' : 'false');
    root.setAttribute('data-nido-focus', settings.focusOutline ? 'true' : 'false');
    root.setAttribute('data-nido-motion', settings.reducedMotion ? 'reduced' : 'normal');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', colors.bar);
  }, [settings]);

  // Track pointer for Neurodivergent Reading Ruler guide
  useEffect(() => {
    if (!settings.readingRuler) {
      setRulerY(null);
      return;
    }
    const onMove = (e: PointerEvent) => setRulerY(e.clientY);
    const onLeave = () => setRulerY(null);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [settings.readingRuler]);

  const updateSettings = useCallback((patch: Partial<AppearanceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const selectPreset = useCallback((presetId: Exclude<ThemePresetId, 'custom'>) => {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSettings((prev) => ({
      ...prev,
      preset: presetId,
      colors: { ...found.colors },
    }));
  }, []);

  const updateColor = useCallback((key: keyof AppearanceColors, value: string | boolean) => {
    setSettings((prev) => ({
      ...prev,
      preset: 'custom',
      colors: {
        ...prev.colors,
        [key]: value,
      },
    }));
  }, []);

  const resetAll = useCallback(() => {
    setSettings(DEFAULT_APPEARANCE);
  }, []);

  const tintClass =
    settings.sensoryTint === 'warm'
      ? 'nido-tint-warm'
      : settings.sensoryTint === 'amber'
        ? 'nido-tint-amber'
        : settings.sensoryTint === 'rose'
          ? 'nido-tint-rose'
          : settings.sensoryTint === 'cool'
            ? 'nido-tint-cool'
            : '';

  return (
    <AppearanceContext.Provider
      value={{ settings, updateSettings, selectPreset, updateColor, resetAll }}
    >
      {children}

      {/* Optional sensory anti-glare tint overlay */}
      {tintClass && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-[70] pointer-events-none ${tintClass}`}
        />
      )}

      {/* Optional horizontal reading ruler guide for ADHD / Dyslexia */}
      {settings.readingRuler && rulerY !== null && (
        <div
          aria-hidden="true"
          style={{ top: `${Math.max(0, rulerY - 22)}px` }}
          className="fixed inset-x-0 h-11 z-[65] pointer-events-none border-y-2 border-[#E86F9A]/55 bg-[#FFF5A8]/18 transition-[top] duration-75"
        />
      )}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance debe usarse dentro de AppearanceProvider.');
  return ctx;
}
