import { Fragment } from 'react';
import { useAppearance } from '../context/AppearanceContext';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';

interface MentionTextProps {
  text: string;
  className?: string;
}

function renderBionicSegment(segment: string, keyPrefix: string) {
  const parts = segment.split(/(\s+)/);
  return parts.map((part, i) => {
    if (!part || /^\s+$/.test(part)) return <Fragment key={`${keyPrefix}_${i}`}>{part}</Fragment>;
    if (part.length === 1) return <Fragment key={`${keyPrefix}_${i}`}>{part}</Fragment>;
    const boldLen = part.length <= 3 ? 1 : Math.ceil(part.length * 0.45);
    return (
      <Fragment key={`${keyPrefix}_${i}`}>
        <strong className="font-bold">{part.slice(0, boldLen)}</strong>
        {part.slice(boldLen)}
      </Fragment>
    );
  });
}

export function MentionText({ text, className = '' }: MentionTextProps) {
  const { profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const { settings } = useAppearance();

  if (!text) return null;

  const tokenRegex = /(@[a-zA-Z0-9._-]{1,32})/g;
  const segments = text.split(tokenRegex);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.startsWith('@') && seg.length > 1) {
          const handle = seg.slice(1).toLowerCase();
          const matched = profiles.find((p) => p.handle.toLowerCase() === handle);
          if (matched) {
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openProfilePreview(matched);
                }}
                className="nido-mention inline font-semibold text-[#C9487A] bg-[#FFEBF2] hover:bg-[#FFD8E6] px-1 rounded-md cursor-pointer transition-colors"
              >
                {seg}
              </button>
            );
          }
          return (
            <span
              key={idx}
              className="nido-mention font-semibold text-[#5B6E96]"
            >
              {seg}
            </span>
          );
        }
        if (settings.bionicReading) {
          return <Fragment key={idx}>{renderBionicSegment(seg, `b_${idx}`)}</Fragment>;
        }
        return <Fragment key={idx}>{seg}</Fragment>;
      })}
    </span>
  );
}
