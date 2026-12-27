import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

function BearMascot({ shy }: { shy: boolean }) {
  return (
    <div className="relative flex flex-col items-center select-none my-2">
      {/* Speech bubble */}
      <div
        className={`absolute -left-2 sm:left-6 top-6 px-3.5 py-1.5 rounded-2xl bg-[#F5F1EC] border border-[#E7DDD2] text-sm font-medium text-[#5C493E] shadow-xs transition-all duration-200 ${
          shy ? 'opacity-0 -translate-y-1 scale-95' : 'opacity-100 translate-y-0 scale-100'
        }`}
      >
        ¡Hola!
        <span className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-[#F5F1EC] border-t border-r border-[#E7DDD2] rotate-45" />
      </div>

      <svg
        viewBox="0 0 180 160"
        className="w-40 h-36"
        aria-label="Mascota oso de nuestro pequeño nido"
      >
        {/* Little pastel beanie */}
        <path d="M68 38 C70 20, 110 20, 112 38 Z" fill="#B7B2E8" stroke="#6E5A65" strokeWidth="2.2" />
        <circle cx="90" cy="19" r="5" fill="#9B8FD9" stroke="#6E5A65" strokeWidth="2" />

        {/* Ears */}
        <circle cx="52" cy="52" r="18" fill="#9A7960" stroke="#5A4234" strokeWidth="2.5" />
        <circle cx="52" cy="52" r="9" fill="#C9A88E" />
        <circle cx="128" cy="52" r="18" fill="#9A7960" stroke="#5A4234" strokeWidth="2.5" />
        <circle cx="128" cy="52" r="9" fill="#C9A88E" />

        {/* Head & body */}
        <path
          d="M44 156 L44 90 C44 50, 62 36, 90 36 C118 36, 136 50, 136 90 L136 156 Z"
          fill="#A98569"
          stroke="#5A4234"
          strokeWidth="2.5"
        />

        {/* Fur accents */}
        <path d="M56 76 L61 81 M124 76 L119 81 M90 48 L90 54" stroke="#7E5F47" strokeWidth="2" strokeLinecap="round" opacity="0.55" />

        {/* Cheeks */}
        <ellipse cx="64" cy="96" rx="8" ry="4.5" fill="#F2AFC4" opacity="0.65" />
        <ellipse cx="116" cy="96" rx="8" ry="4.5" fill="#F2AFC4" opacity="0.65" />

        {/* Eyes */}
        <circle cx="68" cy="82" r="4.5" fill="#3B2B23" />
        <circle cx="112" cy="82" r="4.5" fill="#3B2B23" />
        <circle cx="69.5" cy="80.5" r="1.5" fill="#FFFFFF" />
        <circle cx="113.5" cy="80.5" r="1.5" fill="#FFFFFF" />

        {/* Snout */}
        <ellipse cx="90" cy="96" rx="22" ry="18" fill="#C9A88E" />
        <path d="M82 86 Q90 80 98 86 Q95 94 90 95 Q85 94 82 86 Z" fill="#463329" />
        <path d="M90 95 L90 103 M79 102 Q90 112 101 102" stroke="#463329" strokeWidth="2.5" strokeLinecap="round" fill="none" />

        {/* Left paw covering eye */}
        <g
          style={{
            transformOrigin: '60px 156px',
            transform: shy ? 'translate(8px, -10px) rotate(6deg)' : 'translate(-12px, 56px) rotate(-18deg)',
            transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <path
            d="M46 156 L46 76 C46 65, 58 62, 66 66 C74 62, 82 67, 82 78 L82 156 Z"
            fill="#9A7960"
            stroke="#5A4234"
            strokeWidth="2.5"
          />
          <path d="M56 71 L56 80 M67 69 L67 79 M75 72 L75 80" stroke="#5A4234" strokeWidth="1.8" strokeLinecap="round" />
        </g>

        {/* Right paw covering eye */}
        <g
          style={{
            transformOrigin: '120px 156px',
            transform: shy ? 'translate(-8px, -10px) rotate(-6deg)' : 'translate(12px, 56px) rotate(18deg)',
            transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <path
            d="M98 156 L98 78 C98 67, 106 62, 114 66 C122 62, 134 65, 134 76 L134 156 Z"
            fill="#9A7960"
            stroke="#5A4234"
            strokeWidth="2.5"
          />
          <path d="M105 72 L105 80 M113 69 L113 79 M124 71 L124 80" stroke="#5A4234" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}

export function LoginView() {
  const { signInWithGoogle, signingIn, authError, clearAuthError } = useAuth();
  const [shy, setShy] = useState(false);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#FBF7F2] px-4 py-10">
      <div className="w-full max-w-sm bg-white rounded-[32px] border border-[#EFE5D8] shadow-[0_20px_60px_-24px_rgba(90,66,52,0.18)] px-8 pt-10 pb-9 text-center">
        <p className="font-mono text-[11px] tracking-wide text-[#9A8172] mb-1">
          our-safe-space.app
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#8F6F58]">
          nuestro pequeño nido<span className="text-[#E86F9A]">.</span>
        </h1>
        <p className="text-sm text-[#7A6659] mt-2 leading-relaxed">
          Blog, diario, fotos e historias compartidas en tiempo real.
        </p>

        <div className="mt-5 mb-6">
          <BearMascot shy={shy || signingIn} />
        </div>

        {authError && (
          <div
            role="alert"
            className="mb-4 px-3.5 py-2.5 text-xs bg-[#FFF0F4] text-[#B83B64] border border-[#F5C6D6] rounded-2xl text-left flex items-start justify-between gap-2"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="underline shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          onMouseEnter={() => setShy(true)}
          onMouseLeave={() => setShy(false)}
          onFocus={() => setShy(true)}
          onBlur={() => setShy(false)}
          disabled={signingIn}
          className="w-full py-3.5 px-6 rounded-full bg-[#9A7960] hover:bg-[#86664E] active:scale-[0.99] text-white text-sm font-semibold tracking-wide transition-all flex items-center justify-center gap-2.5 shadow-sm cursor-pointer disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#FFFFFF"
              d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z"
            />
            <path
              fill="#FFFFFF"
              d="M12 22c2.7 0 5-.9 6.7-2.5l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.7 8 22 12 22z"
            />
            <path
              fill="#FFFFFF"
              d="M6.2 13.7c-.2-.6-.3-1.1-.3-1.7s.1-1.2.3-1.7V7.7H2.9C2.3 9 2 10.5 2 12s.3 3 .9 4.3l3.3-2.6z"
            />
            <path
              fill="#FFFFFF"
              d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.3 2.9 7.7l3.3 2.6C7 7.8 9.3 6 12 6z"
            />
          </svg>
          <span>{signingIn ? 'Entrando al nido...' : 'Entrar con Google'}</span>
        </button>

        <p className="mt-5 text-[11px] text-[#9A887B] leading-relaxed">
          Acceso protegido con Firebase Auth. Tus correos privados no se muestran en el muro ni en las historias.
        </p>
      </div>
    </div>
  );
}
