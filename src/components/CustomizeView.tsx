import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Link2,
  Music,
  Palette,
  Plus,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyErrorMessage } from '../lib/firebase';
import { getSpotifyEmbedUrl, isValidImageUrl, makeShortId } from '../lib/media';
import type { AvatarFrame, Playlist, ProfileCustomLink } from '../types';
import { AppearanceSettingsContent } from './AppearancePanel';
import { Avatar } from './Avatar';
import { MediaInput } from './MediaInput';
import { CUSTOM_ICON_PRESETS, ProfileCustomLinksList } from './ProfileExtras';

const DEFAULT_COVER = '/src/assets/images/hero_workspace_studio_1797915994662.jpg';

export type CustomizeTab = 'perfil' | 'apariencia';

interface CustomizeViewProps {
  playlists: Playlist[];
  initialTab?: CustomizeTab;
  onSavedProfile?: () => void;
}

export function CustomizeView({
  playlists,
  initialTab = 'perfil',
  onSavedProfile,
}: CustomizeViewProps) {
  const { user, profile, updatePublicProfile } = useAuth();
  const [tab, setTab] = useState<CustomizeTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Profile fields
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [avatarURL, setAvatarURL] = useState('');
  const [coverURL, setCoverURL] = useState('');
  const [bio, setBio] = useState('');
  const [quote, setQuote] = useState('');
  const [pronouns, setPronouns] = useState('');
  const [partnerLabel, setPartnerLabel] = useState('');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [location, setLocation] = useState('');
  const [avatarFrame, setAvatarFrame] = useState<AvatarFrame>('pearl');
  const [featuredPhotos, setFeaturedPhotos] = useState<string[]>([]);
  const [featuredInput, setFeaturedInput] = useState('');

  // Custom links (text or URL with favicon)
  const [customLinks, setCustomLinks] = useState<ProfileCustomLink[]>([]);
  const [newLinkIcon, setNewLinkIcon] = useState('✨');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');

  // Pinned music / Spotify preview
  const [pinnedPlaylistId, setPinnedPlaylistId] = useState('');
  const [pinnedSpotifyUrl, setPinnedSpotifyUrl] = useState('');
  const [pinnedSpotifyLabel, setPinnedSpotifyLabel] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName ?? '');
    setHandle(profile.handle ?? '');
    setAvatarURL(profile.avatarURL ?? '');
    setCoverURL(profile.coverURL ?? '');
    setBio(profile.bio ?? '');
    setQuote(profile.quote ?? '');
    setPronouns(profile.pronouns ?? '');
    setPartnerLabel(profile.partnerLabel ?? '');
    setAnniversaryDate(profile.anniversaryDate ?? '');
    setLocation(profile.location ?? '');
    setAvatarFrame(profile.avatarFrame ?? 'pearl');
    setFeaturedPhotos(profile.featuredPhotos ?? []);
    setCustomLinks(profile.customLinks ?? []);
    setPinnedPlaylistId(profile.pinnedPlaylistId ?? '');
    setPinnedSpotifyUrl(profile.pinnedSpotifyUrl ?? '');
    setPinnedSpotifyLabel(profile.pinnedSpotifyLabel ?? '');
  }, [profile?.uid, profile?.updatedAt]);

  function addCustomLink() {
    const label = newLinkLabel.trim().slice(0, 60);
    if (!label || customLinks.length >= 8) return;
    const rawUrl = newLinkUrl.trim();
    const safeUrl =
      rawUrl && (rawUrl.startsWith('https://') || rawUrl.startsWith('http://'))
        ? rawUrl.slice(0, 600)
        : undefined;
    setCustomLinks((prev) => [
      ...prev,
      {
        id: makeShortId('lnk'),
        label,
        icon: newLinkIcon.trim().slice(0, 240) || (safeUrl ? '🔗' : '✨'),
        ...(safeUrl ? { url: safeUrl } : {}),
      },
    ]);
    setNewLinkLabel('');
    setNewLinkUrl('');
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    const cleanName = displayName.trim();
    const cleanHandle = handle.trim();
    if (!cleanName) {
      setSaveError('Escribe un nombre visible.');
      return;
    }
    if (!cleanHandle) {
      setSaveError('Escribe un usuario (@handle).');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);

    const nextFeatured = [...featuredPhotos];
    if (isValidImageUrl(featuredInput) && nextFeatured.length < 6) {
      nextFeatured.push(featuredInput.trim());
    }

    // If user typed a pending custom link without clicking "+ Añadir", include it too
    const nextLinks = [...customLinks];
    if (newLinkLabel.trim() && nextLinks.length < 8) {
      const rawUrl = newLinkUrl.trim();
      const safeUrl =
        rawUrl && (rawUrl.startsWith('https://') || rawUrl.startsWith('http://'))
          ? rawUrl.slice(0, 600)
          : undefined;
      nextLinks.push({
        id: makeShortId('lnk'),
        label: newLinkLabel.trim().slice(0, 60),
        icon: newLinkIcon.trim().slice(0, 240) || (safeUrl ? '🔗' : '✨'),
        ...(safeUrl ? { url: safeUrl } : {}),
      });
    }

    try {
      await updatePublicProfile({
        displayName: cleanName,
        handle: cleanHandle,
        avatarURL: avatarURL.trim(),
        coverURL: coverURL.trim(),
        bio: bio.trim(),
        quote: quote.trim(),
        pronouns: pronouns.trim(),
        partnerLabel: partnerLabel.trim(),
        anniversaryDate: anniversaryDate.trim(),
        location: location.trim(),
        avatarFrame,
        featuredPhotos: nextFeatured,
        customLinks: nextLinks,
        pinnedPlaylistId: pinnedPlaylistId.trim(),
        pinnedSpotifyUrl: pinnedSpotifyUrl.trim(),
        pinnedSpotifyLabel: pinnedSpotifyLabel.trim(),
      });
      setCustomLinks(nextLinks);
      setNewLinkLabel('');
      setNewLinkUrl('');
      setFeaturedInput('');
      setSaveNotice('Cambios guardados en tu perfil.');
      window.setTimeout(() => setSaveNotice(null), 3500);
    } catch (err) {
      setSaveError(extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const spotifyPreview = getSpotifyEmbedUrl(pinnedSpotifyUrl);
  const coverSrc = isValidImageUrl(coverURL) ? coverURL : DEFAULT_COVER;

  return (
    <div className="w-full max-w-3xl mx-auto space-y-5">
      {/* Header + 2-tab switcher */}
      <div className="pb-3 border-b border-[#F2DCE5] flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#9A8B92]">
            Ajustes del nido
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2A1F26]">
            Personalizar
          </h1>
        </div>
        <div className="inline-flex p-1 bg-[#FFF0F5] border border-[#F2CEDC] rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setTab('perfil')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              tab === 'perfil'
                ? 'bg-white text-[#D94D81] shadow-xs border border-[#F2DCE5]'
                : 'text-[#7D5E6D] hover:text-[#2A1F26]'
            }`}
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>Editar perfil</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('apariencia')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              tab === 'apariencia'
                ? 'bg-white text-[#D94D81] shadow-xs border border-[#F2DCE5]'
                : 'text-[#7D5E6D] hover:text-[#2A1F26]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Apariencia</span>
          </button>
        </div>
      </div>

      {tab === 'apariencia' ? (
        <div className="bg-white border border-[#F2DCE5] rounded-2xl overflow-hidden shadow-xs">
          <AppearanceSettingsContent showFooterReset />
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(e) => void saveProfile(e)}
          className="space-y-5"
        >
          {/* Live Centered Profile Preview */}
          <div className="bg-white border border-[#E7DCE2] rounded-2xl overflow-hidden shadow-xs">
            <div className="h-28 sm:h-32 bg-[#FCE5EE] relative overflow-hidden">
              <img
                src={coverSrc}
                alt="Vista previa de portada"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="px-4 pb-5 flex flex-col items-center text-center -mt-11 relative z-10 space-y-2">
              <div className="rounded-full ring-4 ring-white bg-white">
                <Avatar
                  name={displayName || user?.displayName || 'Yo'}
                  src={avatarURL}
                  size="xl"
                  frame={avatarFrame}
                />
              </div>
              <div>
                <p className="font-display font-bold text-lg text-[#2A1F26] leading-tight">
                  {displayName || 'Tu nombre'}
                </p>
                <p className="text-xs font-mono text-[#8C6A7B]">
                  @{handle || 'nido'}
                </p>
              </div>
              {customLinks.length > 0 && (
                <ProfileCustomLinksList links={customLinks} centered compact />
              )}
            </div>
          </div>

          {saveError && (
            <p
              role="alert"
              className="px-4 py-2.5 text-xs bg-[#FFF0F4] border border-[#F5C6D6] text-[#B83B64] rounded-xl"
            >
              {saveError}
            </p>
          )}
          {saveNotice && (
            <div
              role="status"
              className="px-4 py-2.5 text-xs font-semibold bg-[#E6F8EE] border border-[#B8E5CC] text-[#246644] rounded-xl flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                {saveNotice}
              </span>
              {onSavedProfile && (
                <button
                  type="button"
                  onClick={onSavedProfile}
                  className="underline cursor-pointer"
                >
                  Ver en Feed →
                </button>
              )}
            </div>
          )}

          {/* Basic Info Card */}
          <section className="bg-white border border-[#F2DCE5] rounded-2xl p-4 sm:p-5 space-y-4">
            <h2 className="font-display font-bold text-sm text-[#2A1F26]">
              Datos básicos e imágenes
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Nombre visible
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Handle (@usuario)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#F2DCE5] rounded-lg"
                />
              </div>
            </div>

            <MediaInput
              label="Foto de perfil (Avatar)"
              value={avatarURL}
              onChange={setAvatarURL}
              folder="avatars"
            />
            <MediaInput
              label="Portada"
              value={coverURL}
              onChange={setCoverURL}
              folder="covers"
            />

            <div>
              <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                Marco del avatar
              </label>
              <div className="flex flex-wrap gap-2">
                {([
                  { id: 'pearl', label: 'Perlas' },
                  { id: 'pink', label: 'Rosa' },
                  { id: 'clean', label: 'Limpio' },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAvatarFrame(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      avatarFrame === f.id
                        ? 'bg-[#E86F9A] text-white border-[#E86F9A]'
                        : 'border-[#F2DCE5] text-[#6E5A65] hover:bg-[#FFF5F8]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                Frase destacada
              </label>
              <input
                type="text"
                maxLength={160}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Una frase corta que te represente..."
                className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                Biografía (puedes usar @menciones)
              </label>
              <textarea
                rows={3}
                maxLength={600}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Relación / Pareja
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={partnerLabel}
                  onChange={(e) => setPartnerLabel(e.target.value)}
                  placeholder="En pareja con..."
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Pronombres
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={pronouns}
                  onChange={(e) => setPronouns(e.target.value)}
                  placeholder="ella / él / elle..."
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Fecha especial / Aniversario
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={anniversaryDate}
                  onChange={(e) => setAnniversaryDate(e.target.value)}
                  placeholder="14 Feb 2024"
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Lugar
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>
            </div>
          </section>

          {/* Custom Links & Badges with Favicon */}
          <section className="bg-white border border-[#F2DCE5] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-sm text-[#2A1F26] inline-flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-[#5B6E96]" />
                  <span>Links y etiquetas personalizadas ({customLinks.length}/8)</span>
                </h2>
                <p className="text-[11px] text-[#7D6472] mt-0.5">
                  La URL es opcional: puedes añadir solo texto con un favicon o emoji al inicio.
                </p>
              </div>
            </div>

            {customLinks.length > 0 && (
              <ul className="space-y-2">
                {customLinks.map((lnk) => (
                  <li
                    key={lnk.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#FAF8FA] border border-[#EDE3E8]"
                  >
                    {isValidImageUrl(lnk.icon) ? (
                      <img
                        src={lnk.icon}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-4 h-4 rounded object-cover shrink-0"
                      />
                    ) : (
                      <span className="text-sm shrink-0">{lnk.icon}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#2A1F26] truncate">
                        {lnk.label}
                      </p>
                      <p className="text-[10.5px] font-mono text-[#8C7481] truncate">
                        {lnk.url || 'Solo texto'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomLinks((prev) => prev.filter((item) => item.id !== lnk.id))
                      }
                      aria-label="Eliminar elemento"
                      className="p-1 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {customLinks.length < 8 && (
              <div className="p-3 rounded-xl bg-[#FFF9FB] border border-dashed border-[#E8CED8] space-y-3">
                <div>
                  <p className="text-[11px] font-medium text-[#6E5A65] mb-1.5">
                    Favicon / icono al inicio
                  </p>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {CUSTOM_ICON_PRESETS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setNewLinkIcon(ic)}
                        className={`w-7 h-7 rounded-lg text-sm flex items-center justify-center border cursor-pointer ${
                          newLinkIcon === ic
                            ? 'bg-[#FFE6F0] border-[#E86F9A]'
                            : 'bg-white border-[#EFE0E6] hover:bg-[#FFF0F5]'
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={240}
                    value={newLinkIcon}
                    onChange={(e) => setNewLinkIcon(e.target.value)}
                    placeholder="Emoji o URL https://... de favicon"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={60}
                    value={newLinkLabel}
                    onChange={(e) => setNewLinkLabel(e.target.value)}
                    placeholder="Texto visible (ej. Mi diario, Carrd, café)..."
                    className="px-3 py-2 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                  />
                  <input
                    type="text"
                    inputMode="url"
                    maxLength={600}
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="Enlace https://... (opcional)"
                    className="px-3 py-2 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2A1F26] hover:bg-[#44353E] text-white rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir al perfil</span>
                </button>
              </div>
            )}
          </section>

          {/* Pinned Playlist / Spotify Song Preview */}
          <section className="bg-white border border-[#F2DCE5] rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="font-display font-bold text-sm text-[#2A1F26] inline-flex items-center gap-1.5">
                <Music className="w-4 h-4 text-[#1DB954]" />
                <span>Playlist o canción de Spotify en tu perfil</span>
              </h2>
              <p className="text-[11px] text-[#7D6472] mt-0.5">
                Fija una playlist de nuestro nido o pega cualquier enlace de canción, álbum o playlist de Spotify para mostrarla en vista previa.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Enlace de Spotify (vista previa directa)
                </label>
                <input
                  type="text"
                  inputMode="url"
                  maxLength={600}
                  value={pinnedSpotifyUrl}
                  onChange={(e) => setPinnedSpotifyUrl(e.target.value)}
                  placeholder="https://open.spotify.com/track/..."
                  className="w-full px-3 py-2 text-xs font-mono border border-[#F2DCE5] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Etiqueta opcional sobre el reproductor
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={pinnedSpotifyLabel}
                  onChange={(e) => setPinnedSpotifyLabel(e.target.value)}
                  placeholder="Ej. Mi canción del momento..."
                  className="w-full px-3 py-2 text-xs border border-[#F2DCE5] rounded-lg"
                />
              </div>

              {spotifyPreview && (
                <div className="rounded-xl overflow-hidden border border-[#E2DCE5]">
                  <iframe
                    src={spotifyPreview}
                    title="Vista previa Spotify"
                    className={`w-full ${spotifyPreview.includes('/track/') ? 'h-[80px]' : 'h-[152px]'} border-0`}
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    loading="lazy"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  O fijar una playlist compartida del nido
                </label>
                <select
                  value={pinnedPlaylistId}
                  onChange={(e) => setPinnedPlaylistId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                >
                  <option value="">Ninguna playlist fijada</option>
                  {playlists.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.title} ({pl.provider === 'custom' ? 'Propia' : pl.provider})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Featured Photos */}
          <section className="bg-white border border-[#F2DCE5] rounded-2xl p-4 sm:p-5 space-y-3">
            <MediaInput
              compact
              label={`Fotos destacadas en tu perfil (${featuredPhotos.length}/6)`}
              value={featuredInput}
              onChange={(url) => {
                setFeaturedInput(url);
                if (url.startsWith('https://firebasestorage.googleapis.com') && featuredPhotos.length < 6) {
                  setFeaturedPhotos((prev) => [...prev, url]);
                  setFeaturedInput('');
                }
              }}
              folder="featured"
            />
            {isValidImageUrl(featuredInput) && featuredPhotos.length < 6 && (
              <button
                type="button"
                onClick={() => {
                  setFeaturedPhotos((prev) => [...prev, featuredInput.trim()]);
                  setFeaturedInput('');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#D94D81] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir a destacadas</span>
              </button>
            )}
            <div className="flex flex-wrap gap-2">
              {featuredPhotos.map((u, idx) => (
                <div
                  key={idx}
                  className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#F2DCE5]"
                >
                  <img
                    src={u}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFeaturedPhotos((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Quitar destacada"
                    className="absolute top-0.5 right-0.5 p-0.5 bg-[#2A1F26]/70 text-white rounded-full cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="flex items-center justify-end gap-2 pt-1">
            {onSavedProfile && (
              <button
                type="button"
                onClick={onSavedProfile}
                className="px-4 py-2 text-xs font-semibold text-[#6E5A65] hover:text-[#2A1F26] cursor-pointer"
              >
                Ir a Feed
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-xs font-bold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-xl cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {saving ? 'Guardando...' : 'Guardar perfil'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
