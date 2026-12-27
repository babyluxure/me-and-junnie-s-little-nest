import { useState } from 'react';
import {
  Accessibility,
  Check,
  Palette,
  RotateCcw,
  Type,
  X,
} from 'lucide-react';
import {
  FONT_OPTIONS,
  TEXT_SCALE_OPTIONS,
  THEME_PRESETS,
  useAppearance,
  type SensoryTintId,
} from '../context/AppearanceContext';

interface AppearancePanelProps {
  open: boolean;
  onClose: () => void;
}

type PanelTab = 'colores' | 'texto' | 'accesibilidad';

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
        checked
          ? 'bg-[#FFF0F5] border-[#E86F9A]'
          : 'bg-white border-[#ECE1E6] hover:bg-[#FAF6F8]'
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#2A1F26]">{label}</p>
        <p className="text-[11px] text-[#7D6472] leading-snug mt-0.5">{description}</p>
      </div>
      <span
        className={`w-10 h-6 rounded-full p-0.5 shrink-0 transition-colors flex items-center ${
          checked ? 'bg-[#E86F9A] justify-end' : 'bg-[#D7CBD1] justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
      </span>
    </button>
  );
}

export function AppearanceSettingsContent({
  showFooterReset = true,
  onDone,
}: {
  showFooterReset?: boolean;
  onDone?: () => void;
}) {
  const { settings, updateSettings, selectPreset, updateColor, resetAll } = useAppearance();
  const [tab, setTab] = useState<PanelTab>('colores');

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Sub-tabs */}
      <div className="flex border-b border-[#EFE3E9] bg-white px-2 pt-2 gap-1 overflow-x-auto">
        {(
          [
            { id: 'colores', label: 'Colores', icon: Palette },
            { id: 'texto', label: 'Texto', icon: Type },
            { id: 'accesibilidad', label: 'Accesibilidad', icon: Accessibility },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 min-w-[92px] inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-bold rounded-t-xl border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'border-[#E86F9A] text-[#2A1F26] bg-[#FFF5F8]'
                  : 'border-transparent text-[#7D6472] hover:text-[#2A1F26]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'colores' && (
          <>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Paletas listas
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {THEME_PRESETS.map((preset) => {
                  const selected = settings.preset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectPreset(preset.id)}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#2A1F26] shadow-[2px_2px_0px_rgba(42,31,38,0.16)] bg-white'
                          : 'border-[#EFE3E9] bg-white hover:border-[#D4BCC8]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span
                          className="w-5 h-5 rounded-full border border-[#2A1F26]/20 shrink-0"
                          style={{ backgroundColor: preset.colors.bar }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-[#2A1F26]/20 shrink-0"
                          style={{ backgroundColor: preset.colors.cover }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-[#2A1F26]/20 shrink-0"
                          style={{ backgroundColor: preset.colors.bg }}
                        />
                        {selected && <Check className="w-3.5 h-3.5 text-[#2A1F26] ml-auto" />}
                      </div>
                      <p className="text-xs font-bold text-[#2A1F26] leading-tight">
                        {preset.label}
                      </p>
                      <p className="text-[10.5px] text-[#7D6472]">{preset.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#F0E3E9]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Editor libre de colores
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(
                  [
                    { key: 'bar', label: 'Barra superior' },
                    { key: 'cover', label: 'Tapa del cuaderno' },
                    { key: 'accent', label: 'Acentos y botones' },
                    { key: 'bg', label: 'Fondo exterior' },
                    { key: 'notebookBg', label: 'Papel interior' },
                    { key: 'ink', label: 'Texto principal' },
                  ] as const
                ).map((field) => (
                  <label
                    key={field.key}
                    className="flex items-center justify-between gap-3 px-3 py-2 bg-white border border-[#ECE1E6] rounded-xl cursor-pointer"
                  >
                    <span className="text-xs font-medium text-[#2A1F26]">{field.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-[#7D6472] uppercase">
                        {settings.colors[field.key]}
                      </span>
                      <input
                        type="color"
                        value={settings.colors[field.key]}
                        onChange={(e) => updateColor(field.key, e.target.value)}
                        className="w-8 h-7 rounded border border-[#D7CBD1] cursor-pointer bg-transparent"
                      />
                    </div>
                  </label>
                ))}
              </div>

              <ToggleRow
                label="Modo oscuro suave"
                description="Invierte fondos claros a tonos oscuros amigables para la vista."
                checked={settings.colors.isDark}
                onChange={(next) => updateColor('isDark', next)}
              />
            </div>
          </>
        )}

        {tab === 'texto' && (
          <>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Tamaño de texto
              </h3>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {TEXT_SCALE_OPTIONS.map((opt) => {
                  const active = settings.textScale === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ textScale: opt.id })}
                      className={`py-2 px-2 rounded-xl border-2 text-center cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#E86F9A] text-white border-[#2A1F26]'
                          : 'bg-white text-[#2A1F26] border-[#ECE1E6] hover:bg-[#FFF5F8]'
                      }`}
                    >
                      <span className="block font-display font-bold text-sm">{opt.label}</span>
                      <span className={`text-[10px] font-mono ${active ? 'text-white/90' : 'text-[#7D6472]'}`}>
                        {opt.pct}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#F0E3E9]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Tipografía (Fuente)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {FONT_OPTIONS.map((font) => {
                  const active = settings.font === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => updateSettings({ font: font.id })}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#FFF0F5] border-[#2A1F26]'
                          : 'bg-white border-[#ECE1E6] hover:bg-[#FAF6F8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p
                          className="text-sm font-semibold text-[#2A1F26] truncate"
                          style={{ fontFamily: font.stack }}
                        >
                          {font.label}
                        </p>
                        <p className="text-[10.5px] text-[#7D6472]">
                          Ejemplo claro: b d p q · 123
                        </p>
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-white border border-[#E5D2DB] text-[#7D6472] shrink-0">
                        {font.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#F0E3E9]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Espaciado de lectura
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#5C4752] mb-1.5">
                    Entre letras
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['normal', 'Normal'],
                        ['wide', 'Amplio'],
                        ['extra', 'Extra'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateSettings({ letterSpacing: id })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          settings.letterSpacing === id
                            ? 'bg-[#2A1F26] text-white border-[#2A1F26]'
                            : 'bg-white text-[#5C4752] border-[#ECE1E6]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5C4752] mb-1.5">
                    Interlineado
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['normal', 'Normal'],
                        ['relaxed', 'Cómodo'],
                        ['loose', 'Amplio'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateSettings({ lineHeight: id })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          settings.lineHeight === id
                            ? 'bg-[#2A1F26] text-white border-[#2A1F26]'
                            : 'bg-white text-[#5C4752] border-[#ECE1E6]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5C4752] mb-1.5">
                    Entre palabras
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['normal', 'Normal'],
                        ['wide', 'Separado'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => updateSettings({ wordSpacing: id })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                          settings.wordSpacing === id
                            ? 'bg-[#2A1F26] text-white border-[#2A1F26]'
                            : 'bg-white text-[#5C4752] border-[#ECE1E6]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'accesibilidad' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Opciones para neurodivergencia
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ToggleRow
                  label="Enfoque de lectura (Bionic)"
                  description="Resalta el inicio de cada palabra para ayudar al cerebro con TDAH o dislexia."
                  checked={settings.bionicReading}
                  onChange={(next) => updateSettings({ bionicReading: next })}
                />
                <ToggleRow
                  label="Regla guía de lectura"
                  description="Una banda suave sigue tu cursor o dedo para no perder la línea al leer."
                  checked={settings.readingRuler}
                  onChange={(next) => updateSettings({ readingRuler: next })}
                />
                <ToggleRow
                  label="Modo calma sensorial"
                  description="Oculta cuadrículas de fondo y stickers decorativos para reducir ruido visual."
                  checked={settings.calmMode}
                  onChange={(next) => updateSettings({ calmMode: next })}
                />
                <ToggleRow
                  label="Reducir movimiento"
                  description="Pausa giros del vinilo, animaciones de libro y transiciones."
                  checked={settings.reducedMotion}
                  onChange={(next) => updateSettings({ reducedMotion: next })}
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#F0E3E9]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Filtro visual suave
              </h3>
              <p className="text-[11px] text-[#7D6472]">
                Reduce el brillo y la fatiga ocular (útil para fotofobia o migraña).
              </p>
              <div className="grid grid-cols-5 gap-1.5 max-w-md">
                {(
                  [
                    { id: 'none', label: 'Off', swatch: 'bg-white' },
                    { id: 'warm', label: 'Cálido', swatch: 'bg-[#FFE4B5]' },
                    { id: 'amber', label: 'Ámbar', swatch: 'bg-[#FFD07F]' },
                    { id: 'rose', label: 'Rosa', swatch: 'bg-[#FFD1DC]' },
                    { id: 'cool', label: 'Frío', swatch: 'bg-[#CBE8F6]' },
                  ] as Array<{ id: SensoryTintId; label: string; swatch: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateSettings({ sensoryTint: opt.id })}
                    className={`p-1.5 rounded-xl border-2 flex flex-col items-center gap-1 cursor-pointer ${
                      settings.sensoryTint === opt.id
                        ? 'border-[#2A1F26] bg-[#FFF5F8]'
                        : 'border-[#ECE1E6] bg-white'
                    }`}
                  >
                    <span className={`w-6 h-6 rounded-full border border-black/15 ${opt.swatch}`} />
                    <span className="text-[10px] font-semibold text-[#2A1F26]">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#F0E3E9]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#7D6472]">
                Accesibilidad general
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ToggleRow
                  label="Alto contraste"
                  description="Aumenta el contraste y marca mejor los bordes de botones y campos."
                  checked={settings.highContrast}
                  onChange={(next) => updateSettings({ highContrast: next })}
                />
                <ToggleRow
                  label="Subrayar enlaces y @menciones"
                  description="Facilita distinguir elementos interactivos sin depender solo del color."
                  checked={settings.underlineLinks}
                  onChange={(next) => updateSettings({ underlineLinks: next })}
                />
                <ToggleRow
                  label="Contorno de teclado visible"
                  description="Resalta con claridad el botón o campo activo al navegar con Tab."
                  checked={settings.focusOutline}
                  onChange={(next) => updateSettings({ focusOutline: next })}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {showFooterReset && (
        <div className="px-4 py-3 border-t border-[#EFE3E9] bg-white flex items-center justify-between gap-2 rounded-b-2xl">
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#7D6472] hover:text-[#2A1F26] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer</span>
          </button>
          {onDone && (
            <button
              type="button"
              onClick={onDone}
              className="px-4 py-2 text-xs font-bold text-white bg-[#2A1F26] hover:bg-[#44353E] rounded-xl cursor-pointer"
            >
              Listo
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function AppearancePanel({ open, onClose }: AppearancePanelProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Editor de apariencia y accesibilidad"
      className="fixed inset-0 z-[80] flex justify-end"
    >
      <div
        className="fixed inset-0 bg-[#2A1F26]/40 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="relative w-full max-w-sm h-full bg-[#FFFDFB] border-l-[3px] border-[#2A1F26] flex flex-col shadow-2xl">
        <div className="px-5 py-4 nido-bar-bg border-b-[2.5px] border-[#2A1F26] flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 shrink-0" />
            <div>
              <h2 className="font-display font-bold text-sm leading-tight">
                Colores y Accesibilidad
              </h2>
              <p className="text-[11px] text-white/90">
                Personaliza cómo ves nuestro pequeño nido
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel"
            className="p-1.5 rounded-lg hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <AppearanceSettingsContent onDone={onClose} />
      </aside>
    </div>
  );
}
