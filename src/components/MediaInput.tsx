import { useRef, useState, type ChangeEvent } from 'react';
import { Link2, Upload, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyErrorMessage } from '../lib/firebase';
import { isValidImageUrl, uploadImageToStorage } from '../lib/media';

interface MediaInputProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  folder: string;
  placeholder?: string;
  compact?: boolean;
}

export function MediaInput({
  label,
  value,
  onChange,
  folder,
  placeholder = 'https://ejemplo.com/imagen.jpg',
  compact = false,
}: MediaInputProps) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'url' | 'upload'>('url');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !user) return;
    setError(null);
    setUploading(true);
    try {
      const url = await uploadImageToStorage(file, folder, user.uid);
      onChange(url);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        {label && (
          <label className="text-xs font-medium text-[#6E5A65]">{label}</label>
        )}
        <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#FBEAF0] rounded-lg">
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'url'
                ? 'bg-white text-[#2A1F26] shadow-xs'
                : 'text-[#6E5A65] hover:text-[#2A1F26]'
            }`}
          >
            <Link2 className="w-3 h-3" />
            <span>Enlace</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
              mode === 'upload'
                ? 'bg-white text-[#2A1F26] shadow-xs'
                : 'text-[#6E5A65] hover:text-[#2A1F26]'
            }`}
          >
            <Upload className="w-3 h-3" />
            <span>Subir</span>
          </button>
        </div>
      </div>

      {mode === 'url' ? (
        <div className="flex items-center gap-2">
          <input
            type="text"
            inputMode="url"
            value={value ?? ''}
            onChange={(e) => {
              setError(null);
              onChange(e.target.value);
            }}
            maxLength={600}
            placeholder={placeholder}
            className={`flex-1 ${compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'} bg-white border border-[#F2DCE5] rounded-lg text-[#2A1F26] placeholder:text-[#A48E99] focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35 focus:border-[#E86F9A]`}
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Quitar imagen"
              className="p-2 text-[#8C7481] hover:text-[#D14D72] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className={`flex-1 inline-flex items-center justify-center gap-2 ${compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'} border border-dashed border-[#E86F9A]/60 bg-[#FFF9FB] hover:bg-[#FFF0F5] text-[#B84872] font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-60`}
          >
            <Upload className="w-4 h-4" />
            <span>{uploading ? 'Subiendo a la nube...' : 'Elegir imagen (máx. 5 MB)'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              aria-label="Quitar imagen"
              className="p-2 text-[#8C7481] hover:text-[#D14D72] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-[11px] text-[#C0395E] leading-snug">
          {error}
        </p>
      )}

      {!compact && isValidImageUrl(value) && (
        <div className="w-24 h-16 rounded-lg overflow-hidden border border-[#F2DCE5] bg-[#FFF5F8]">
          <img
            src={value}
            alt="Vista previa"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      )}
    </div>
  );
}
