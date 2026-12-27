import { useEffect, useState } from 'react';
import {
  Bookmark,
  Calendar,
  Edit3,
  Grid,
  Heart,
  List,
  MapPin,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isValidImageUrl } from '../lib/media';
import type { FeedPost, NavSection, PhotoPost, Playlist, SectionCounts } from '../types';
import { Avatar } from './Avatar';
import { FeedView } from './FeedView';
import { MentionText } from './MentionText';
import { ProfileCustomLinksList, ProfileMusicCard, ProfileSummaryBar } from './ProfileExtras';

const DEFAULT_COVER = '/src/assets/images/hero_workspace_studio_1797915994662.jpg';

interface ProfileViewProps {
  feedPosts: FeedPost[];
  photoPosts: PhotoPost[];
  playlists?: Playlist[];
  sectionCounts?: SectionCounts;
  feedLoading: boolean;
  initialUid?: string | null;
  onClearInitialUid?: () => void;
  onEditProfile?: () => void;
  onNavigate?: (section: NavSection) => void;
}

type ProfileTab = 'publicaciones' | 'guardados' | 'acerca' | 'fotos';

export function ProfileView({
  feedPosts,
  photoPosts,
  playlists = [],
  sectionCounts,
  feedLoading,
  initialUid,
  onClearInitialUid,
  onEditProfile,
  onNavigate,
}: ProfileViewProps) {
  const { user, privateAccount, profile, profiles } = useAuth();
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [tab, setTab] = useState<ProfileTab>('publicaciones');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialUid) {
      setSelectedUid(initialUid);
      setTab('publicaciones');
      onClearInitialUid?.();
    }
  }, [initialUid, onClearInitialUid]);

  const viewedProfile =
    profiles.find((p) => p.uid === selectedUid) ?? profile ?? profiles[0] ?? null;
  const isMine = viewedProfile?.uid === user?.uid;

  function openEdit() {
    onEditProfile?.();
  }

  if (!viewedProfile) {
    return (
      <div className="bg-white border border-[#F2DCE5] rounded-2xl p-10 text-center text-sm text-[#7D6472]">
        Cargando perfil...
      </div>
    );
  }

  const myPhotos = photoPosts.filter((p) => p.authorId === viewedProfile.uid);
  const coverSrc = isValidImageUrl(viewedProfile.coverURL)
    ? viewedProfile.coverURL!
    : DEFAULT_COVER;

  return (
    <div className="space-y-6">

      {/* Partner switcher if multiple profiles exist */}
      {profiles.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-mono text-[#8C6A7B] shrink-0">Perfiles:</span>
          {profiles.map((p) => (
            <button
              key={p.uid}
              type="button"
              onClick={() => {
                setSelectedUid(p.uid);
                setTab('publicaciones');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-full border cursor-pointer shrink-0 transition-colors ${
                viewedProfile.uid === p.uid
                  ? 'bg-[#E86F9A] border-[#E86F9A] text-white'
                  : 'bg-[#FFF5F8] border-[#F2DCE5] text-[#6E5A65] hover:bg-[#FDEBF2]'
              }`}
            >
              <Avatar name={p.displayName} src={p.avatarURL} size="xs" />
              <span>{p.displayName}</span>
            </button>
          ))}
        </div>
      )}

      {/* Facebook-style Cover + Avatar Header */}
      <div className="bg-white border border-[#F2DCE5] rounded-2xl overflow-hidden">
        <div className="h-44 sm:h-60 relative bg-[#FCE5EE] overflow-hidden">
          <img
            src={coverSrc}
            alt="Portada de perfil"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="px-5 sm:px-8 pb-5 flex flex-col items-center text-center">
          <div className="-mt-12 sm:-mt-14 relative z-10 rounded-full ring-4 ring-white bg-white">
            <Avatar
              name={viewedProfile.displayName}
              src={viewedProfile.avatarURL}
              size="xl"
              frame={viewedProfile.avatarFrame}
            />
          </div>
          <div className="mt-2.5 space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#2A1F26]">
              {viewedProfile.displayName}
            </h1>
            <p className="text-sm font-mono text-[#8C6A7B]">
              @{viewedProfile.handle}
            </p>
            {viewedProfile.quote && (
              <p className="inline-block mt-1 px-2.5 py-0.5 text-xs italic bg-[#FDEEF4] text-[#9E4668] rounded-full">
                “{viewedProfile.quote}”
              </p>
            )}
          </div>

          {isMine && onEditProfile && (
            <button
              type="button"
              onClick={openEdit}
              className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#FFF0F5] hover:bg-[#FDE2EC] text-[#B84872] border border-[#F2DCE5] rounded-full cursor-pointer transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar perfil</span>
            </button>
          )}

          {viewedProfile.customLinks && viewedProfile.customLinks.length > 0 && (
            <div className="mt-3 w-full max-w-lg">
              <ProfileCustomLinksList links={viewedProfile.customLinks} centered />
            </div>
          )}

          <div className="mt-3 w-full">
            <ProfileMusicCard
              profile={viewedProfile}
              playlists={playlists}
              compact
              onOpenPlaylist={onNavigate ? () => onNavigate('playlist') : undefined}
            />
          </div>

          {sectionCounts && (
            <div className="mt-3 w-full max-w-2xl">
              <ProfileSummaryBar counts={sectionCounts} onNavigate={onNavigate} compact />
            </div>
          )}

          {/* Sub-navigation Tabs */}
          <div className="flex items-center gap-5 sm:gap-6 mt-5 pt-3 border-t border-[#F7E8EE] text-sm font-medium overflow-x-auto">
            {(
              [
                { id: 'publicaciones', label: 'Publicaciones' },
                ...(isMine ? [{ id: 'guardados', label: 'Guardados' }] : []),
                { id: 'acerca', label: 'Acerca de' },
                { id: 'fotos', label: 'Fotos' },
              ] as { id: ProfileTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`pb-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  tab === item.id
                    ? 'border-[#E86F9A] text-[#D94D81]'
                    : 'border-transparent text-[#6E5A65] hover:text-[#2A1F26]'
                }`}
              >
                {item.id === 'guardados' && <Bookmark className="w-3.5 h-3.5" />}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Two-Column Facebook Intro + Posts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Intro Card */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#F2DCE5] rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-base text-[#2A1F26]">Intro</h2>
            <p className="text-sm text-[#4A3842] leading-relaxed whitespace-pre-wrap">
              {viewedProfile.bio ? <MentionText text={viewedProfile.bio} /> : 'Sin presentación todavía.'}
            </p>

            <div className="space-y-2 pt-2 border-t border-[#F7E8EE] text-xs text-[#6E5A65]">
              {viewedProfile.partnerLabel && (
                <p className="flex items-center gap-2">
                  <Heart className="w-3.5 h-3.5 text-[#E86F9A] shrink-0" />
                  <span>{viewedProfile.partnerLabel}</span>
                </p>
              )}
              {viewedProfile.pronouns && (
                <p className="flex items-center gap-2">
                  <span className="font-semibold text-[#2A1F26]">Pronombres:</span>
                  <span>{viewedProfile.pronouns}</span>
                </p>
              )}
              {viewedProfile.location && (
                <p className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#9B8FD9] shrink-0" />
                  <span>{viewedProfile.location}</span>
                </p>
              )}
              {viewedProfile.anniversaryDate && (
                <p className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#7FAEDB] shrink-0" />
                  <span>{viewedProfile.anniversaryDate}</span>
                </p>
              )}
            </div>

            {viewedProfile.featuredPhotos.length > 0 && (
              <div className="pt-3 border-t border-[#F7E8EE]">
                <p className="text-[11px] font-semibold text-[#8C6A7B] mb-2">
                  Fotos destacadas
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {viewedProfile.featuredPhotos.slice(0, 6).map((url, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setLightboxUrl(url)}
                      className="aspect-square rounded-lg overflow-hidden border border-[#F2DCE5] bg-[#FFF5F8] cursor-pointer"
                    >
                      <img
                        src={url}
                        alt={`Destacada ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {isMine && privateAccount && (
            <div className="bg-[#FFF9FB] border border-[#F2DCE5] rounded-2xl p-4 text-xs text-[#6E5A65]">
              <p className="font-semibold text-[#2A1F26] mb-1">Información privada</p>
              <p className="truncate">Correo: {privateAccount.email}</p>
              <p className="text-[11px] text-[#8C6A7B] mt-1">
                Solo visible para ti dentro de tu cuenta.
              </p>
            </div>
          )}
        </aside>

        {/* Right Tab Content */}
        <div className="lg:col-span-8 space-y-4">
          {tab === 'publicaciones' && (
            <>
              <div className="flex items-center justify-between bg-white border border-[#F2DCE5] rounded-xl px-4 py-2.5">
                <h2 className="font-display font-bold text-sm text-[#2A1F26]">Publicaciones</h2>
                <div className="inline-flex items-center gap-1 p-0.5 bg-[#FBEAF0] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md cursor-pointer transition-colors ${
                      viewMode === 'list'
                        ? 'bg-white text-[#2A1F26] font-semibold shadow-xs'
                        : 'text-[#6E5A65] hover:text-[#2A1F26]'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Lista</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md cursor-pointer transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white text-[#2A1F26] font-semibold shadow-xs'
                        : 'text-[#6E5A65] hover:text-[#2A1F26]'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" />
                    <span>Cuadrícula</span>
                  </button>
                </div>
              </div>
              <FeedView
                posts={feedPosts}
                loading={feedLoading}
                filterAuthorId={viewedProfile.uid}
                layoutView={viewMode}
              />
            </>
          )}

          {tab === 'guardados' && isMine && (
            <>
              <div className="flex items-center justify-between bg-white border border-[#F2DCE5] rounded-xl px-4 py-2.5">
                <h2 className="font-display font-bold text-sm text-[#2A1F26] inline-flex items-center gap-1.5">
                  <Bookmark className="w-4 h-4 text-[#5B6E96]" />
                  <span>Publicaciones guardadas</span>
                </h2>
              </div>
              <FeedView
                posts={feedPosts}
                loading={feedLoading}
                onlySaved
                layoutView="list"
              />
            </>
          )}

          {tab === 'acerca' && (
            <div className="bg-white border border-[#F2DCE5] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-[#2A1F26]">
                  Sobre {viewedProfile.displayName}
                </h2>
                {isMine && (
                  <button
                    type="button"
                    onClick={openEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FFF0F5] hover:bg-[#FDE2EC] text-[#B84872] border border-[#F2DCE5] rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar datos</span>
                  </button>
                )}
              </div>
              <p className="text-sm text-[#4A3842] leading-relaxed whitespace-pre-wrap">
                {viewedProfile.bio || 'Sin información adicional todavía.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#F7E8EE] text-sm">
                <div>
                  <p className="text-xs text-[#8C6A7B]">Estado / Mood</p>
                  <p className="font-medium text-[#2A1F26] mt-0.5">{viewedProfile.mood}</p>
                </div>
                <div>
                  <p className="text-xs text-[#8C6A7B]">Usuario</p>
                  <p className="font-mono text-[#2A1F26] mt-0.5">@{viewedProfile.handle}</p>
                </div>
                <div>
                  <p className="text-xs text-[#8C6A7B]">En pareja</p>
                  <p className="font-medium text-[#2A1F26] mt-0.5">
                    {viewedProfile.partnerLabel || 'Sin especificar'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#8C6A7B]">Fecha especial</p>
                  <p className="font-medium text-[#2A1F26] mt-0.5">
                    {viewedProfile.anniversaryDate || 'Sin especificar'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'fotos' && (
            <div className="bg-white border border-[#F2DCE5] rounded-2xl p-5">
              <h2 className="font-display font-bold text-base text-[#2A1F26] mb-4">
                Álbum de {viewedProfile.displayName}
              </h2>
              {myPhotos.length === 0 ? (
                <p className="text-sm text-[#8C6A7B] py-6 text-center">
                  Todavía no hay publicaciones en Fotos de este perfil.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {myPhotos.flatMap((post) =>
                    post.items.map((item) => (
                      <button
                        key={`${post.id}_${item.id}`}
                        type="button"
                        onClick={() => setLightboxUrl(item.url)}
                        className="aspect-square rounded-xl overflow-hidden border border-[#F2DCE5] bg-[#FFF5F8] cursor-pointer"
                      >
                        <img
                          src={item.url}
                          alt={item.caption || post.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>



      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1318]/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Cerrar imagen"
            className="absolute top-4 right-4 p-2 bg-white/15 hover:bg-white/25 text-white rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Imagen ampliada"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
