import {
  BookOpen,
  Calendar,
  Camera,
  CheckSquare,
  Disc3,
  ExternalLink,
  FileText,
  MessageCircle,
  Music,
  NotebookPen,
} from 'lucide-react';
import { getMediaEmbedUrl, getSpotifyEmbedUrl, isValidImageUrl } from '../lib/media';
import type { NavSection, Playlist, ProfileCustomLink, SectionCounts, UserPublicProfile } from '../types';

export const CUSTOM_ICON_PRESETS = [
  '✨',
  '🔗',
  '💗',
  '🌸',
  '🎧',
  '📷',
  '💌',
  '📖',
  '🌙',
  '☁️',
  '🍓',
  '⭐',
  '🎀',
  '☕',
  '🎮',
  '🎬',
  '🦋',
  '🫧',
];

function FaviconBadge({ icon }: { icon: string }) {
  const trimmed = (icon || '✨').trim();
  const fallbackGlyph = trimmed.slice(0, 4);
  if (isValidImageUrl(trimmed)) {
    return (
      <img
        src={trimmed}
        alt=""
        referrerPolicy="no-referrer"
        className="w-3.5 h-3.5 rounded-[3px] object-cover shrink-0"
      />
    );
  }
  return (
    <span className="text-[13px] leading-none shrink-0" aria-hidden="true">
      {fallbackGlyph}
    </span>
  );
}

interface ProfileCustomLinksListProps {
  links?: ProfileCustomLink[];
  centered?: boolean;
  compact?: boolean;
}

export function ProfileCustomLinksList({
  links,
  centered = false,
  compact = false,
}: ProfileCustomLinksListProps) {
  if (!links || links.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap gap-1.5 ${
        centered ? 'justify-center' : 'justify-start'
      }`}
    >
      {links.map((item) => {
        const cleanUrl = (item.url ?? '').trim();
        const isLink =
          cleanUrl.length > 0 &&
          (cleanUrl.startsWith('https://') || cleanUrl.startsWith('http://'));
        const baseCls = `inline-flex items-center gap-1.5 ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        } rounded-full border max-w-full min-w-0 transition-colors`;

        if (isLink) {
          return (
            <a
              key={item.id}
              href={cleanUrl}
              target="_blank"
              rel="noreferrer"
              className={`${baseCls} bg-[#F5F7FC] hover:bg-[#EBF0FA] border-[#D7E0F0] text-[#3F5378] font-medium`}
            >
              <FaviconBadge icon={item.icon} />
              <span className="truncate">{item.label}</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-65 shrink-0" />
            </a>
          );
        }

        return (
          <span
            key={item.id}
            className={`${baseCls} bg-[#FFF5F8] border-[#F2DCE5] text-[#5C4451] font-medium`}
          >
            <FaviconBadge icon={item.icon} />
            <span className="truncate">{item.label}</span>
          </span>
        );
      })}
    </div>
  );
}

interface ProfileMusicCardProps {
  profile: UserPublicProfile;
  playlists: Playlist[];
  compact?: boolean;
  onOpenPlaylist?: () => void;
}

export function ProfileMusicCard({
  profile,
  playlists,
  compact = false,
  onOpenPlaylist,
}: ProfileMusicCardProps) {
  const spotifyUrl = profile.pinnedSpotifyUrl?.trim();
  const spotifyEmbed = getSpotifyEmbedUrl(spotifyUrl);
  const pinnedPlaylist = profile.pinnedPlaylistId
    ? playlists.find((p) => p.id === profile.pinnedPlaylistId)
    : undefined;

  if (!spotifyEmbed && !pinnedPlaylist) return null;

  const isTrack = spotifyEmbed?.includes('/track/');
  const heightClass = compact
    ? 'h-[80px]'
    : isTrack
      ? 'h-[80px]'
      : 'h-[152px]';

  // Priority 1: Direct Spotify song/playlist/album preview pinned to profile
  if (spotifyEmbed) {
    return (
      <div className="w-full max-w-md mx-auto rounded-2xl border border-[#E6DCE2] bg-[#FCFBFC] p-2.5 space-y-2 text-left">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold text-[#5C4752]">
            <Music className="w-3.5 h-3.5 text-[#1DB954] shrink-0" />
            <span className="truncate">
              {profile.pinnedSpotifyLabel?.trim() ||
                (isTrack ? 'Canción fijada en Spotify' : 'Spotify fijado')}
            </span>
          </div>
          {pinnedPlaylist && onOpenPlaylist && (
            <button
              type="button"
              onClick={onOpenPlaylist}
              className="text-[10.5px] font-semibold text-[#5B6E96] hover:underline shrink-0 cursor-pointer"
            >
              Ver playlist
            </button>
          )}
        </div>
        <div className="rounded-xl overflow-hidden bg-black/5">
          <iframe
            src={spotifyEmbed}
            title={profile.pinnedSpotifyLabel || 'Vista previa de Spotify'}
            className={`w-full ${heightClass} border-0`}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        </div>
      </div>
    );
  }

  // Priority 2: Pinned workspace Playlist
  if (!pinnedPlaylist) return null;
  const plEmbed = getMediaEmbedUrl(pinnedPlaylist.externalUrl);

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl border border-[#D4E2F1] bg-[#F7FAFE] p-2.5 space-y-2 text-left">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          {isValidImageUrl(pinnedPlaylist.coverURL) ? (
            <img
              src={pinnedPlaylist.coverURL}
              alt={pinnedPlaylist.title}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-[#C5DAF0] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-[#2A1F26] flex items-center justify-center shrink-0">
              <Disc3 className="w-4 h-4 text-[#F9C6D8]" />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#5B7A9E]">
              Playlist fijada
            </p>
            <p className="text-xs font-bold text-[#2A1F26] truncate">
              {pinnedPlaylist.title}
            </p>
          </div>
        </div>
        {onOpenPlaylist && (
          <button
            type="button"
            onClick={onOpenPlaylist}
            className="text-[10.5px] font-semibold text-[#46729E] hover:underline shrink-0 cursor-pointer"
          >
            Abrir
          </button>
        )}
      </div>

      {plEmbed ? (
        <div className="rounded-xl overflow-hidden border border-[#C5DAF0]">
          <iframe
            src={plEmbed.src}
            title={pinnedPlaylist.title}
            className={`w-full ${
              plEmbed.type === 'spotify'
                ? compact || plEmbed.src.includes('/track/')
                  ? 'h-[80px]'
                  : 'h-[152px]'
                : compact
                  ? 'h-32'
                  : 'h-44'
            } border-0`}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        </div>
      ) : pinnedPlaylist.tracks.length > 0 ? (
        <ul className="divide-y divide-[#E4EEF8] bg-white rounded-xl border border-[#DCE8F5] px-2.5 py-1">
          {pinnedPlaylist.tracks.slice(0, compact ? 2 : 3).map((tr, i) => (
            <li key={tr.id} className="py-1 flex items-center gap-2 text-[11px]">
              <span className="font-mono text-[#7FAEDB] w-4 tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="font-semibold text-[#2A1F26] truncate flex-1">
                {tr.title}
              </span>
              <span className="text-[#6E7E8F] truncate max-w-[110px]">
                {tr.artist}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

interface ProfileSummaryBarProps {
  counts: SectionCounts;
  onNavigate?: (section: NavSection) => void;
  compact?: boolean;
}

const SUMMARY_ITEMS: Array<{
  key: keyof SectionCounts;
  label: string;
  section: NavSection;
  icon: typeof MessageCircle;
  color: string;
}> = [
  { key: 'feed', label: 'Posts', section: 'feed', icon: MessageCircle, color: 'text-[#5B6E96]' },
  { key: 'blog', label: 'Blog', section: 'blog', icon: FileText, color: 'text-[#8472C4]' },
  { key: 'fotos', label: 'Fotos', section: 'fotos', icon: Camera, color: 'text-[#D95B87]' },
  { key: 'notas', label: 'Notas', section: 'notas', icon: NotebookPen, color: 'text-[#C88442]' },
  { key: 'listas', label: 'Listas', section: 'listas', icon: CheckSquare, color: 'text-[#4B9677]' },
  { key: 'planner', label: 'Planner', section: 'planner', icon: Calendar, color: 'text-[#6673BD]' },
  { key: 'playlist', label: 'Playlist', section: 'playlist', icon: Music, color: 'text-[#4C8CC4]' },
  { key: 'historias', label: 'Libros', section: 'historias', icon: BookOpen, color: 'text-[#C75A8B]' },
];

export function ProfileSummaryBar({
  counts,
  onNavigate,
  compact = false,
}: ProfileSummaryBarProps) {
  return (
    <div
      className={`w-full rounded-xl border border-[#ECE4E9] bg-[#FAF8FA] ${
        compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
      }`}
    >
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        {SUMMARY_ITEMS.map(({ key, label, section, icon: Icon, color }) => {
          const val = counts[key];
          const content = (
            <>
              <Icon className={`w-3 h-3 ${color} shrink-0`} />
              <strong className="text-[#2A1F26] font-bold tabular-nums">{val}</strong>
              <span className="text-[#7D6E77]">{label}</span>
            </>
          );
          if (onNavigate) {
            return (
              <button
                key={key}
                type="button"
                onClick={() => onNavigate(section)}
                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                  compact ? 'text-[10.5px]' : 'text-[11px]'
                } hover:bg-white hover:shadow-xs transition-all cursor-pointer whitespace-nowrap`}
              >
                {content}
              </button>
            );
          }
          return (
            <span
              key={key}
              className={`inline-flex items-center gap-1 ${
                compact ? 'text-[10.5px]' : 'text-[11px]'
              } whitespace-nowrap`}
            >
              {content}
            </span>
          );
        })}
      </div>
    </div>
  );
}
