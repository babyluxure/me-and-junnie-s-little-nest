import { useState } from 'react';
import type { AvatarFrame } from '../types';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'portrait';
  frame?: AvatarFrame;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-24 h-24 text-2xl',
  portrait: 'w-full aspect-square text-4xl',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Avatar({ name, src, size = 'md', frame = 'clean', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  const shape = size === 'portrait' ? 'rounded-none' : 'rounded-full';
  const frameStyle =
    frame === 'pearl'
      ? 'ring-4 ring-[#F9DCE7] border-2 border-dotted border-white shadow-sm'
      : frame === 'pink'
        ? 'ring-2 ring-[#E86F9A] ring-offset-2 ring-offset-white'
        : size === 'portrait'
          ? ''
          : 'border border-[#F2DCE5]';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} ${shape} ${frameStyle} object-cover shrink-0 bg-[#FFF5F8] ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} ${shape} ${frameStyle} bg-gradient-to-br from-[#FDE7F0] to-[#EAE6FA] text-[#7D4B63] font-display font-bold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
