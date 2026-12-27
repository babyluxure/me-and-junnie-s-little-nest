import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'drawer';
}

export function PWAInstallButton({ variant = 'sidebar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Already running as an installed app
  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  const buttonClass =
    variant === 'drawer'
      ? 'w-full flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold rounded-xl bg-[#FFF0F5] text-[#B83B64] border-2 border-[#E5BACB] hover:bg-[#FFE0EC] cursor-pointer'
      : 'inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-display font-bold tracking-wide rounded-r-xl border-y-[2.5px] border-r-[2.5px] bg-white border-[#2A1F26] text-[#B83B64] hover:bg-[#FF7EA5] hover:text-white transition-colors cursor-pointer whitespace-nowrap shadow-[2px_2px_0px_rgba(42,31,38,0.12)]';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        title="Instalar en este dispositivo"
        className={buttonClass}
      >
        {isIOS && !isInstallable ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{variant === 'drawer' ? 'Instalar app' : 'App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2A1F26]/45 backdrop-blur-[1px] p-4"
        >
          <div className="w-full max-w-sm bg-white border-[2.5px] border-[#2A1F26] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#FFF0F5] border-b-2 border-[#2A1F26] flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#2A1F26]">
                Instalar nuestro pequeño nido
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar"
                className="p-1 text-[#8C6A7B] hover:text-[#2A1F26] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-[#3C2D36] leading-relaxed">
              {isIOS ? (
                <>
                  <p className="font-semibold text-[#2A1F26]">En iPhone / iPad (Safari):</p>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>
                      Abre el enlace publicado en <strong>Safari</strong>.
                    </li>
                    <li>
                      Toca el botón <strong>Compartir</strong> (cuadro con flecha hacia arriba).
                    </li>
                    <li>
                      Elige <strong>Agregar a pantalla de inicio</strong> y pulsa <strong>Agregar</strong>.
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-semibold text-[#2A1F26]">En Android, Mac o PC (Chrome / Edge):</p>
                  <ol className="list-decimal list-inside space-y-1.5">
                    <li>
                      Abre el enlace publicado (no el modo vista previa).
                    </li>
                    <li>
                      En Android, abre el menú <strong>⋮</strong> y toca <strong>Instalar app</strong> o <strong>Agregar a pantalla principal</strong>.
                    </li>
                    <li>
                      En computadora, pulsa el icono de <strong>instalar</strong> en la barra de direcciones del navegador.
                    </li>
                  </ol>
                </>
              )}
              <p className="p-2.5 rounded-xl bg-[#FFF5F8] border border-[#F2DCE5] text-[11px] text-[#7D4B63]">
                Cada vez que publiques cambios aquí, la app instalada se actualizará automáticamente al volver a abrirla.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 mt-1 rounded-xl bg-[#FF7EA5] hover:bg-[#EE6891] text-white text-xs font-semibold cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
