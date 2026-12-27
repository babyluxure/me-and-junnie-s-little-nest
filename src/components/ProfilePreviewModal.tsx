import { Calendar, Heart, MapPin, Music, User, X } from 'lucide-react';
import { useNidoUI } from '../context/NidoUIContext';
import { isValidImageUrl } from '../lib/media';
import type { FeedPost, PhotoPost, Playlist } from '../types';
import { Avatar } from './Avatar';
import { MentionText } from './MentionText';
import { ProfileCustomLinksList, ProfileMusicCard } from './ProfileExtras';

const DEFAULT_PREVIEW_COVER = '/src/assets/images/hero_workspace_studio_1797915994662.jpg';

interface ProfilePreviewModalProps {
  feedPosts: FeedPost[];
  photoPosts: PhotoPost[];
  playlists?: Playlist[];
}

export function ProfilePreviewModal({
  feedPosts,
  photoPosts,
  playlists = [],
}: ProfilePreviewModalProps) {
  const { previewProfile, closeProfilePreview, openFullProfile } = useNidoUI();

  if (!previewProfile) return null;

  const postCount = feedPosts.filter(
    (p) => !p.threadParentId && p.authorId === previewProfile.uid
  ).length;
  const photoCount = photoPosts
    .filter((p) => p.authorId === previewProfile.uid)
    .reduce((acc, p) => acc + p.items.length, 0);
  const coverSrc = isValidImageUrl(previewProfile.coverURL)
    ? previewProfile.coverURL!
    : DEFAULT_PREVIEW_COVER;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vista previa de ${previewProfile.displayName}`}
      onClick={closeProfilePreview}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#2A1F26]/50 backdrop-blur-[1px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm max-h-[90vh] overflow-y-auto bg-white border-[2.5px] border-[#2A1F26] rounded-2xl shadow-2xl"
      >
        {/* Cover */}
        <div className="relative h-24 bg-[#FCE5EE] overflow-hidden rounded-t-[13px]">
          <img
            src={coverSrc}
            alt="Portada"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={closeProfilePreview}
            aria-label="Cerrar vista previa"
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-[#2A1F26]/65 hover:bg-[#2A1F26]/85 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pb-5 flex flex-col items-center text-center">
          {/* Centered Avatar */}
          <div className="-mt-10 relative z-10 rounded-full ring-4 ring-white bg-white shrink-0">
            <Avatar
              name={previewProfile.displayName}
              src={previewProfile.avatarURL}
              size="lg"
              frame={previewProfile.avatarFrame}
            />
          </div>

          {previewProfile.mood && (
            <span className="mt-2 px-2.5 py-0.5 text-[10.5px] font-semibold bg-[#FFF0F5] border border-[#F2CEDC] text-[#B84872] rounded-full truncate max-w-[200px]">
              {previewProfile.mood}
            </span>
          )}

          <div className="mt-2 w-full space-y-2.5">
            <div>
              <h2 className="font-display font-bold text-lg text-[#2A1F26] leading-tight">
                {previewProfile.displayName}
              </h2>
              <p className="text-xs font-mono text-[#8C6A7B]">
                @{previewProfile.handle}
                {previewProfile.pronouns ? ` · ${previewProfile.pronouns}` : ''}
              </p>
            </div>

            {previewProfile.quote && (
              <p className="px-2.5 py-1 text-xs italic bg-[#FFF5F8] text-[#9E4668] rounded-lg">
                “{previewProfile.quote}”
              </p>
            )}

            {previewProfile.bio && (
              <p className="text-xs text-[#4A3842] leading-relaxed whitespace-pre-wrap line-clamp-3">
                <MentionText text={previewProfile.bio} />
              </p>
            )}

            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-[#7D6472]">
              {previewProfile.partnerLabel && (
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 text-[#E86F9A]" />
                  <span>{previewProfile.partnerLabel}</span>
                </span>
              )}
              {previewProfile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#9B8FD9]" />
                  <span>{previewProfile.location}</span>
                </span>
              )}
              {previewProfile.anniversaryDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#7FAEDB]" />
                  <span>{previewProfile.anniversaryDate}</span>
                </span>
              )}
              {previewProfile.moodSong && (
                <span className="inline-flex items-center gap-1">
                  <Music className="w-3 h-3 text-[#E86F9A]" />
                  <span className="truncate max-w-[180px]">{previewProfile.moodSong}</span>
                </span>
              )}
            </div>

            {previewProfile.customLinks && previewProfile.customLinks.length > 0 && (
              <ProfileCustomLinksList links={previewProfile.customLinks} centered compact />
            )}

            <ProfileMusicCard profile={previewProfile} playlists={playlists} compact />

            {previewProfile.featuredPhotos.length > 0 && (
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {previewProfile.featuredPhotos.slice(0, 3).map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`Foto destacada ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-square object-cover rounded-lg border border-[#F2DCE5]"
                  />
                ))}
              </div>
            )}

            <div className="flex items-center justify-center gap-4 pt-2 border-t border-[#F4E6EC] text-xs text-[#7D6472] tabular-nums">
              <span>
                <strong className="text-[#2A1F26]">{postCount}</strong> Posts
              </span>
              <span>
                <strong className="text-[#2A1F26]">{photoCount}</strong> Fotos
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openFullProfile(previewProfile.uid)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-white bg-[#2A1F26] hover:bg-[#44353E] rounded-xl cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>Ver perfil completo</span>
              </button>
              <button
                type="button"
                onClick={closeProfilePreview}
                className="px-4 py-2 text-xs font-semibold text-[#6E5A65] bg-[#FFF5F8] hover:bg-[#FDEBF2] rounded-xl cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
