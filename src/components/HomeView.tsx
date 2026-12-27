import { useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCw,
  TreePine,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { getMediaEmbedUrl, isValidImageUrl } from '../lib/media';
import type { NavSection, UpdateNewsItem } from '../types';
import { Avatar } from './Avatar';
import { MediaInput } from './MediaInput';
import { MentionText } from './MentionText';
import { FlowerSticker } from './NotebookShell';

const DEFAULT_HERO_BANNER = '/src/assets/images/collab_table_scene_1797915994935.jpg';
const CHRISTMAS_TREE_URL = 'https://wishfultree.com/classic-horse-97?invitation_code=LDMU';

const MOOD_PRESETS = [
  'Feliz',
  'Enamorado/a',
  'Soñando',
  'Escuchando música',
  'Nostálgico/a',
  'Cansado/a',
  'Inspirado/a',
];

interface HomeViewProps {
  updates: UpdateNewsItem[];
  onNavigate: (section: NavSection, targetId?: string) => void;
}

const SECTION_TAG_COLORS: Record<NavSection, string> = {
  inicio: 'bg-[#E57DA3] text-white',
  blog: 'bg-[#9488CF] text-white',
  feed: 'bg-[#6FA3D6] text-white',
  fotos: 'bg-[#EE82A7] text-white',
  notas: 'bg-[#E3A15F] text-white',
  listas: 'bg-[#6CB294] text-white',
  planner: 'bg-[#8691D4] text-white',
  playlist: 'bg-[#6AA8D6] text-white',
  historias: 'bg-[#DB77A5] text-white',
  perfil: 'bg-[#CE7D9E] text-white',
  personalizar: 'bg-[#9488CF] text-white',
};

function RetroFolderIcon({
  tabColor,
  bodyColor,
}: {
  tabColor: string;
  bodyColor: string;
}) {
  return (
    <svg viewBox="0 0 64 52" className="w-12 h-10 drop-shadow-[1px_2px_0px_rgba(42,31,38,0.12)]" aria-hidden="true">
      {/* Back flap & tab */}
      <path
        d="M6 12C6 9.5 8 7.5 10.5 7.5H24L29 13H53.5C56 13 58 15 58 17.5V41C58 43.5 56 45.5 53.5 45.5H10.5C8 45.5 6 43.5 6 41V12Z"
        fill={tabColor}
        stroke="#2A1F26"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Front tilted flap */}
      <path
        d="M4 22.5C4 20 6 18 8.5 18H55.5C58 18 60 20 60 22.5L57 41.5C56.6 43.8 54.6 45.5 52.2 45.5H11.8C9.4 45.5 7.4 43.8 7 41.5L4 22.5Z"
        fill={bodyColor}
        stroke="#2A1F26"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Cute inner paper highlight */}
      <path
        d="M11 22.5H53"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

function PixelHeart({ fill }: { fill: string }) {
  return (
    <svg width="22" height="20" viewBox="0 0 24 22" fill="none" aria-hidden="true">
      <path
        d="M12 19.5C12 19.5 3 13.7 3 7.5C3 4.3 5.5 2 8.4 2C10.2 2 11.4 3 12 4.1C12.6 3 13.8 2 15.6 2C18.5 2 21 4.3 21 7.5C21 13.7 12 19.5 12 19.5Z"
        fill={fill}
        stroke="#2A1F26"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M7.2 6.4C7.5 5.6 8.3 5.1 9.1 5.1"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HomeView({ updates, onNavigate }: HomeViewProps) {
  const { user, profile, workspaceMeta, updatePublicProfile, updateWorkspaceMeta } =
    useAuth();
  const { openProfilePreview } = useNidoUI();
  const [editingBanner, setEditingBanner] = useState(false);
  const [editingMood, setEditingMood] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [treeCollapsed, setTreeCollapsed] = useState(false);
  const [treeExpanded, setTreeExpanded] = useState(false);
  const [treeReloadKey, setTreeReloadKey] = useState(0);

  // Banner draft
  const [headlineDraft, setHeadlineDraft] = useState('');
  const [captionDraft, setCaptionDraft] = useState('');
  const [bannerImgDraft, setBannerImgDraft] = useState('');

  // Mood draft
  const [moodDraft, setMoodDraft] = useState('');
  const [songDraft, setSongDraft] = useState('');
  const [bioDraft, setBioDraft] = useState('');

  const activeName = profile?.displayName || user?.displayName || 'Mi perfil';
  const handle = profile?.handle || 'nido';
  const dateLabel =
    profile?.anniversaryDate ||
    new Date()
      .toLocaleDateString('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
      .replace(/\//g, '.');

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayCount = updates.filter((u) => u.timestampMs >= todayStart.getTime()).length;

  const featuredImg = isValidImageUrl(workspaceMeta?.featuredImageURL)
    ? workspaceMeta!.featuredImageURL!
    : DEFAULT_HERO_BANNER;
  const activeEmbed = getMediaEmbedUrl(workspaceMeta?.activeTrackUrl);

  function openBannerEditor() {
    setHeadlineDraft(workspaceMeta?.headline ?? 'Bienvenidos a nuestro pequeño nido');
    setCaptionDraft(workspaceMeta?.featuredCaption ?? '');
    setBannerImgDraft(workspaceMeta?.featuredImageURL ?? '');
    setEditingBanner(true);
  }

  async function saveBanner(e: FormEvent) {
    e.preventDefault();
    await updateWorkspaceMeta({
      headline: headlineDraft.trim() || 'Bienvenidos a nuestro pequeño nido',
      featuredCaption: captionDraft.trim(),
      featuredImageURL: bannerImgDraft.trim(),
    });
    setEditingBanner(false);
  }

  function openMoodEditor() {
    setMoodDraft(profile?.mood ?? 'Feliz');
    setSongDraft(profile?.moodSong ?? '');
    setBioDraft(profile?.bio ?? '');
    setEditingMood(true);
  }

  async function saveMood(e: FormEvent) {
    e.preventDefault();
    await updatePublicProfile({
      mood: moodDraft.trim() || 'Feliz',
      moodSong: songDraft.trim(),
      bio: bioDraft.trim(),
    });
    setEditingMood(false);
  }

  const visibleUpdates = updates.slice(0, 4);

  return (
    <div className="space-y-3">
      {/* Top Counters & URL + 3 Cute Hearts (matching reference) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-[11px] font-display font-bold tracking-wide text-[#2A1F26] tabular-nums">
          <span>
            TODAY <span className="text-[#E04368]">{String(todayCount).padStart(2, '0')}</span>
          </span>
          <span className="text-[#B597A5]">|</span>
          <span>
            TOTAL <span className="text-[#2A1F26]">{String(updates.length).padStart(3, '0')}</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hidden sm:inline font-serif text-[11px] text-[#3B2B34] truncate">
            https://our-safe-space.app/@{handle}
          </span>
          <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
            <PixelHeart fill="#C7B8F5" />
            <PixelHeart fill="#F9B8CE" />
            <PixelHeart fill="#B8DDF9" />
          </div>
        </div>
      </div>

      {/* Two-Page Open Spiral Diary Layout */}
      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-4 items-stretch">
        {/* LEFT PAGE: Mini Profile */}
        <section className="relative lg:col-span-4 bg-white border-[3px] border-[#2A1F26] rounded-[4px] p-3.5 sm:p-4 flex flex-col justify-between shadow-[0_0_0_3px_#F6B7CE_inset]">
          {/* Cute Flower Sticker peeking on the top-left of avatar frame */}
          <FlowerSticker
            size={42}
            className="nido-sticker absolute top-2 left-2 z-20 -rotate-12 pointer-events-none"
          />

          <div className="space-y-3 pt-1">
            {/* Double-framed Avatar Portrait */}
            <button
              type="button"
              onClick={() => openProfilePreview(profile ?? user?.uid)}
              title="Ver vista previa de tu perfil"
              className="block w-full p-1 bg-white border-[3px] border-[#2A1F26] hover:opacity-95 transition-opacity cursor-pointer"
            >
              <div className="aspect-square sm:aspect-[4/4.2] w-full overflow-hidden bg-[#FFEBF2]">
                <Avatar
                  name={activeName}
                  src={profile?.avatarURL ?? user?.photoURL}
                  size="portrait"
                  frame="clean"
                  className="w-full h-full object-cover"
                />
              </div>
            </button>

            {/* Name + Date + Pink Triangle */}
            <div className="pt-1">
              <div className="flex items-baseline justify-between gap-2 border-b border-[#EADCE2] pb-1">
                <button
                  type="button"
                  onClick={() => openProfilePreview(profile ?? user?.uid)}
                  className="font-serif font-bold text-[15px] text-[#2A1F26] hover:text-[#D94D81] truncate text-left cursor-pointer"
                >
                  {activeName}
                  <span className="font-mono text-[10px] font-normal text-[#7E6873] ml-1.5">
                    _{dateLabel}
                  </span>
                </button>
                <span className="text-[10px] text-[#E86F9A] shrink-0" aria-hidden="true">
                  ♥
                </span>
              </div>

              <div className="flex items-center gap-3 mt-1.5 text-[10.5px] font-display font-bold tracking-wide text-[#3D2E36]">
                <button
                  type="button"
                  onClick={openMoodEditor}
                  className="hover:text-[#E84D85] cursor-pointer"
                >
                  ▸ EDITAR
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('feed')}
                  className="hover:text-[#E84D85] cursor-pointer"
                >
                  ▸ VER FEED
                </button>
              </div>
            </div>

            {/* TODAY IS mood bar */}
            <button
              type="button"
              onClick={openMoodEditor}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 border-[2px] border-[#2A1F26] bg-white hover:bg-[#FFF5F8] transition-colors cursor-pointer text-left"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="font-display font-bold text-[10px] tracking-wide text-[#D4446B] shrink-0">
                  TODAY IS
                </span>
                <span className="w-5 border-b border-[#2A1F26] shrink-0" aria-hidden="true" />
                <Music className="w-3 h-3 text-[#2A1F26] shrink-0" />
                <span className="text-[11px] font-semibold text-[#2A1F26] truncate">
                  {profile?.mood || 'Feliz'}
                </span>
              </span>
            </button>

            {/* Thick divider */}
            <hr className="border-t-[2px] border-[#2A1F26]" />

            {/* Bio note box */}
            <div
              role="button"
              tabIndex={0}
              onClick={openMoodEditor}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openMoodEditor();
                }
              }}
              className="w-full text-left min-h-[76px] p-1 hover:bg-[#FFF9FB] rounded transition-colors cursor-pointer"
            >
              <p className="text-[12px] text-[#3B2B34] font-medium leading-relaxed whitespace-pre-wrap">
                {profile?.bio ? (
                  <MentionText text={profile.bio} />
                ) : (
                  'Escribe una notita breve para tu pareja aquí ♥'
                )}
              </p>
              {profile?.moodSong && (
                <p className="text-[10.5px] font-mono text-[#B84872] mt-1.5 truncate">
                  ♫ {profile.moodSong}
                </p>
              )}
            </div>
          </div>

          {/* Bottom 3 Cute Retro Folder Icons */}
          <div className="mt-4 pt-2 grid grid-cols-3 gap-2">
            {[
              {
                label: 'Blog',
                section: 'blog' as NavSection,
                tabColor: '#F59FBF',
                bodyColor: '#FCD5E3',
              },
              {
                label: 'Fotos',
                section: 'fotos' as NavSection,
                tabColor: '#C5B8F0',
                bodyColor: '#E6E0FB',
              },
              {
                label: 'Historias',
                section: 'historias' as NavSection,
                tabColor: '#98C7F0',
                bodyColor: '#D4E9FC',
              },
            ].map((folder) => (
              <button
                key={folder.label}
                type="button"
                onClick={() => onNavigate(folder.section)}
                className="group flex flex-col items-center justify-center gap-0.5 py-1 hover:-translate-y-0.5 transition-transform cursor-pointer"
                title={`Ir a ${folder.label}`}
              >
                <RetroFolderIcon
                  tabColor={folder.tabColor}
                  bodyColor={folder.bodyColor}
                />
                <span className="text-[10px] font-display font-bold text-[#5E4753] group-hover:text-[#E84D85]">
                  {folder.label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Center Spiral Binder Rings spanning Left <-> Right Page (Desktop) */}
        <div
          aria-hidden="true"
          className="hidden lg:flex flex-col justify-between py-10 pointer-events-none absolute left-[calc((100%-16px)/3+8px)] top-0 bottom-0 -translate-x-1/2 z-30 w-12"
        >
          {[0, 1, 2, 3, 4, 5].map((ring) => (
            <div key={ring} className="relative flex items-center justify-center">
              <span className="w-3 h-3 rounded-full bg-white border-[2px] border-[#C77A98] shrink-0" />
              <span className="flex-1 h-2.5 -mx-1.5 rounded-full bg-gradient-to-b from-white via-[#F9C6D8] to-[#D9789B] border-[1.8px] border-[#B45E80] shadow-xs" />
              <span className="w-3 h-3 rounded-full bg-white border-[2px] border-[#C77A98] shrink-0" />
            </div>
          ))}
        </div>

        {/* Flower peeking right near the spiral gutter bottom (like reference) */}
        <FlowerSticker
          size={40}
          className="nido-sticker hidden lg:block absolute left-[34.5%] bottom-16 z-30 -rotate-12 pointer-events-none drop-shadow-xs"
        />

        {/* RIGHT PAGE: Headline + Update News + Vinyl Player + Featured Banner */}
        <section className="relative lg:col-span-8 bg-white border-[3px] border-[#2A1F26] rounded-[4px] p-4 sm:p-5 lg:pl-8 flex flex-col gap-4 shadow-[0_0_0_3px_#F6B7CE_inset]">
          {/* Headline */}
          <div className="pb-2.5 border-b-[2.5px] border-[#2A1F26] flex items-center justify-between gap-3">
            <h1 className="font-display font-bold text-lg sm:text-2xl text-[#2A1F26] tracking-tight truncate">
              {workspaceMeta?.headline || 'Bienvenidos a nuestro pequeño nido'}{' '}
              <span className="text-[#2A1F26]" aria-hidden="true">
                ♥
              </span>
            </h1>
            <button
              type="button"
              onClick={openBannerEditor}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold bg-[#FFF0F5] hover:bg-[#FFE0EC] text-[#B84872] border border-[#E5BACB] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Editar</span>
            </button>
          </div>

          {/* Update news + Retro Vinyl Player Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Update News List */}
            <div className="md:col-span-7 space-y-2 min-w-0">
              <h2 className="heading-cyworld font-display font-black text-2xl sm:text-[26px] tracking-tight leading-none">
                Update news
              </h2>

              {visibleUpdates.length === 0 ? (
                <div className="p-3 rounded-lg bg-[#FFF9FB] border border-dashed border-[#E5BACB] text-xs text-[#6E5A65] leading-relaxed">
                  Aún no hay noticias. Publica algo en{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('blog')}
                    className="font-semibold text-[#D94D81] underline cursor-pointer"
                  >
                    Blog
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('fotos')}
                    className="font-semibold text-[#D94D81] underline cursor-pointer"
                  >
                    Fotos
                  </button>{' '}
                  o{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('historias')}
                    className="font-semibold text-[#D94D81] underline cursor-pointer"
                  >
                    Historias
                  </button>
                  .
                </div>
              ) : (
                <ul className="space-y-1.5 pt-1">
                  {visibleUpdates.map((item) => (
                    <li key={`${item.section}_${item.id}`}>
                      <button
                        type="button"
                        onClick={() => onNavigate(item.section, item.targetId)}
                        className="w-full flex items-center gap-2 text-left hover:bg-[#FFF5F8] rounded px-1 py-0.5 -mx-1 transition-colors cursor-pointer group"
                      >
                        <span
                          className={`px-1.5 py-[1px] text-[10px] font-bold rounded-[3px] shrink-0 whitespace-nowrap ${SECTION_TAG_COLORS[item.section]}`}
                        >
                          {item.label}
                        </span>
                        <span className="text-[12.5px] font-medium text-[#2A1F26] truncate group-hover:text-[#D94D81] flex-1">
                          {item.title}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Retro Mini Vinyl Player matching screenshot */}
            <div className="md:col-span-5 space-y-1.5">
              {/* Top labels: MUSIC + LIST + equalizer bars */}
              <div className="flex items-end justify-end gap-2">
                <span className="text-[10px] font-mono font-bold text-[#2A1F26] tracking-wider">
                  ♪ MUSIC
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('playlist')}
                  className="px-1.5 py-[1px] text-[10px] font-bold bg-[#9C9C9C] hover:bg-[#7A7A7A] text-white rounded-[2px] cursor-pointer"
                >
                  LISTA
                </button>
                <div className="flex items-end gap-[2px] h-5 pb-0.5" aria-hidden="true">
                  <span
                    className={`w-[3px] bg-[#2A1F26] h-2 ${spinning ? 'eq-bar' : ''}`}
                    style={{ animationDelay: '0s' }}
                  />
                  <span
                    className={`w-[3px] bg-[#2A1F26] h-4 ${spinning ? 'eq-bar' : ''}`}
                    style={{ animationDelay: '0.2s' }}
                  />
                  <span
                    className={`w-[3px] bg-[#2A1F26] h-2.5 ${spinning ? 'eq-bar' : ''}`}
                    style={{ animationDelay: '0.4s' }}
                  />
                  <span
                    className={`w-[3px] bg-[#2A1F26] h-3.5 ${spinning ? 'eq-bar' : ''}`}
                    style={{ animationDelay: '0.1s' }}
                  />
                </div>
              </div>

              {/* Vinyl overlapping sky-blue framed bar */}
              <div className="relative flex items-center">
                {/* Spinning Black Vinyl Record with Pink Center */}
                <button
                  type="button"
                  onClick={() => {
                    setSpinning((prev) => !prev);
                    if (activeEmbed) setShowEmbed((prev) => !prev);
                  }}
                  aria-label={spinning ? 'Pausar vinilo' : 'Reproducir vinilo'}
                  className={`relative z-10 w-16 h-16 rounded-full bg-[#211C1E] border-[2.5px] border-[#2A1F26] flex items-center justify-center shrink-0 shadow-sm cursor-pointer ${
                    spinning ? 'animate-vinyl' : ''
                  }`}
                >
                  {/* Grooves */}
                  <span className="absolute inset-2 rounded-full border border-white/15" />
                  <span className="absolute inset-3.5 rounded-full border border-white/10" />
                  {/* Pink label center */}
                  <span className="w-6 h-6 rounded-full bg-[#F29CB8] border-2 border-[#2A1F26] flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-white border border-[#2A1F26]" />
                  </span>
                </button>

                {/* Blue Frame Track Box */}
                <div className="flex-1 -ml-5 pl-7 pr-2.5 py-1.5 bg-gradient-to-b from-[#DCEBFF] to-[#B7D7F9] border-[2.5px] border-[#2A1F26] rounded-[3px] min-w-0 space-y-1.5 shadow-[1px_2px_0px_#2A1F26]">
                  <p className="text-[11px] font-semibold text-[#2A1F26] truncate leading-tight">
                    {workspaceMeta?.activeTrackTitle || 'Sin canción fijada'}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSpinning((prev) => !prev);
                        if (activeEmbed) setShowEmbed((prev) => !prev);
                      }}
                      className="p-0.5 text-[#2A1F26] hover:text-[#D94D81] cursor-pointer shrink-0"
                      title={activeEmbed ? (showEmbed ? 'Ocultar' : 'Escuchar') : spinning ? 'Pausa' : 'Girar'}
                    >
                      {spinning ? <Pause className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                    </button>
                    <div className="relative flex-1 h-1.5 bg-white border border-[#2A1F26] rounded-full">
                      <span
                        className={`block h-full bg-[#5A8ED6] rounded-full transition-all duration-500 ${
                          spinning ? 'w-3/5' : 'w-1/4'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {showEmbed && activeEmbed && (
                <div className="rounded-lg overflow-hidden border-2 border-[#2A1F26] bg-white mt-2">
                  <iframe
                    src={activeEmbed.src}
                    title="Reproductor fijado"
                    className={`w-full ${activeEmbed.type === 'spotify' ? 'h-20' : 'h-36'}`}
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Big Featured Couple Banner framed top & bottom with bold black bars */}
          <div className="flex-1 min-h-[240px] sm:min-h-[300px] relative border-y-[3px] border-[#2A1F26] bg-[#FFF5F8] overflow-hidden group mt-1">
            <img
              src={featuredImg}
              alt={workspaceMeta?.featuredCaption || 'Portada de nuestro pequeño nido'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            {workspaceMeta?.featuredCaption && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#2A1F26]/75 via-[#2A1F26]/25 to-transparent px-4 pt-10 pb-2.5">
                <p className="text-xs sm:text-sm text-white font-medium drop-shadow-xs">
                  {workspaceMeta.featuredCaption}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Live Interactive Christmas Wishfultree Banner */}
      <section className="relative bg-white border-[3px] border-[#2A1F26] rounded-[4px] overflow-hidden shadow-[0_0_0_3px_#CBE6D4_inset]">
        <div className="px-3.5 sm:px-5 py-2.5 bg-gradient-to-r from-[#EFF8F1] via-[#FFF9F2] to-[#FFF0F4] border-b-[2.5px] border-[#2A1F26] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-full bg-[#2E6F4D] text-white border-2 border-[#2A1F26] flex items-center justify-center shrink-0">
              <TreePine className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-sm sm:text-[15px] text-[#2A1F26] leading-tight truncate">
                Nuestro arbolito de Navidad
              </h2>
              <p className="text-[11px] text-[#5B6B60] truncate">
                Vista en vivo interactiva · Wishfultree
              </p>
            </div>
          </div>

          <div className="flex flex-nowrap items-center gap-1 shrink-0 text-[#3B4A40]">
            {!treeCollapsed && (
              <>
                <button
                  type="button"
                  onClick={() => setTreeReloadKey((k) => k + 1)}
                  aria-label="Recargar arbolito"
                  title="Recargar vista en vivo"
                  className="p-1.5 rounded-full hover:bg-white/80 hover:text-[#2A1F26] cursor-pointer transition-colors"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setTreeExpanded((v) => !v)}
                  aria-label={treeExpanded ? 'Reducir altura' : 'Ampliar arbolito'}
                  title={treeExpanded ? 'Reducir altura' : 'Ampliar altura'}
                  className="p-1.5 rounded-full hover:bg-white/80 hover:text-[#2A1F26] cursor-pointer transition-colors"
                >
                  {treeExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </>
            )}
            <a
              href={CHRISTMAS_TREE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Abrir en pestaña nueva"
              title="Abrir Wishfultree en pestaña nueva"
              className="p-1.5 rounded-full hover:bg-white/80 hover:text-[#2A1F26] transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={() => setTreeCollapsed((v) => !v)}
              aria-label={treeCollapsed ? 'Mostrar arbolito' : 'Minimizar arbolito'}
              title={treeCollapsed ? 'Mostrar vista en vivo' : 'Minimizar'}
              className="p-1.5 rounded-full hover:bg-white/80 hover:text-[#2A1F26] cursor-pointer transition-colors"
            >
              {treeCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {!treeCollapsed && (
          <div className="p-2 sm:p-2.5 bg-[#FFFDFB]">
            <div
              className={`w-full overflow-hidden rounded-[3px] border-2 border-[#2A1F26]/20 bg-[#F7F3EE] transition-all duration-300 ${
                treeExpanded ? 'h-[78vh] min-h-[520px]' : 'h-[460px] sm:h-[520px]'
              }`}
            >
              <iframe
                key={treeReloadKey}
                src={CHRISTMAS_TREE_URL}
                title="Wishfultree - Nuestro arbolito de Navidad"
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; clipboard-write; web-share"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
                referrerPolicy="no-referrer-when-downgrade"
                loading="lazy"
              />
            </div>
          </div>
        )}
      </section>

      {/* Modal: Edit Home Banner */}
      {editingBanner && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/45 p-4"
        >
          <div className="w-full max-w-md bg-white border-[2.5px] border-[#2A1F26] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#FFF0F5] border-b-2 border-[#2A1F26] flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#2A1F26]">
                Personalizar portada de Inicio
              </h3>
              <button
                type="button"
                onClick={() => setEditingBanner(false)}
                className="p-1 text-[#8C6A7B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void saveBanner(e)} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Frase o título principal
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={headlineDraft}
                  onChange={(e) => setHeadlineDraft(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35"
                />
              </div>
              <MediaInput
                label="Foto destacada de portada"
                value={bannerImgDraft}
                onChange={setBannerImgDraft}
                folder="home"
              />
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Pie de foto
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  placeholder="Un pequeño recuerdo..."
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBanner(false)}
                  className="px-4 py-2 text-xs font-medium text-[#6E5A65] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Mood & Mini Bio */}
      {editingMood && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/45 p-4"
        >
          <div className="w-full max-w-md bg-white border-[2.5px] border-[#2A1F26] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 bg-[#FFF0F5] border-b-2 border-[#2A1F26] flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#2A1F26]">
                Editar mini perfil y estado de hoy
              </h3>
              <button
                type="button"
                onClick={() => setEditingMood(false)}
                className="p-1 text-[#8C6A7B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void saveMood(e)} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1.5">
                  Estado de ánimo
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {MOOD_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMoodDraft(preset)}
                      className={`px-2.5 py-1 text-[11px] rounded-full border cursor-pointer ${
                        moodDraft === preset
                          ? 'bg-[#E86F9A] border-[#E86F9A] text-white'
                          : 'bg-[#FFF5F8] border-[#F2DCE5] text-[#6E5A65]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={moodDraft}
                  onChange={(e) => setMoodDraft(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Canción en tu cabeza (opcional)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={songDraft}
                  onChange={(e) => setSongDraft(e.target.value)}
                  placeholder="Artista — Canción"
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Nota breve del mini perfil
                </label>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg resize-y"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMood(false)}
                  className="px-4 py-2 text-xs font-medium text-[#6E5A65] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
