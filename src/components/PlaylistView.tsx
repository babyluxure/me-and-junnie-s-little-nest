import { useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Disc3, ExternalLink, Music, Pin, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { getMediaEmbedUrl, isValidImageUrl, makeShortId } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { Playlist, PlaylistProvider, PlaylistTrack } from '../types';
import { CommentsBlock } from './CommentsBlock';
import { MediaInput } from './MediaInput';
import { MentionTextarea } from './MentionField';
import { MentionText } from './MentionText';

interface PlaylistViewProps {
  playlists: Playlist[];
  loading: boolean;
}

export function PlaylistView({ playlists, loading }: PlaylistViewProps) {
  const { user, profile, profiles, workspaceMeta, updateWorkspaceMeta } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [coverURL, setCoverURL] = useState('');
  const [provider, setProvider] = useState<PlaylistProvider>('spotify');
  const [externalUrl, setExternalUrl] = useState('');
  const [tracks, setTracks] = useState<PlaylistTrack[]>([]);
  const [trackTitle, setTrackTitle] = useState('');
  const [trackArtist, setTrackArtist] = useState('');
  const [saving, setSaving] = useState(false);
  const [appendDrafts, setAppendDrafts] = useState<Record<string, { title: string; artist: string }>>({});

  function addTrack() {
    if (!trackTitle.trim() || tracks.length >= 50) return;
    setTracks((prev) => [
      ...prev,
      { id: makeShortId('tr'), title: trackTitle.trim().slice(0, 120), artist: (trackArtist.trim() || 'Varios').slice(0, 80) },
    ]);
    setTrackTitle('');
    setTrackArtist('');
  }

  async function savePlaylist(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    const payload: Record<string, unknown> = {
      visibility: 'workspace',
      authorId: user.uid,
      authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
      title: title.trim().slice(0, 120),
      description: description.trim().slice(0, 600),
      provider,
      tracks,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (isValidImageUrl(coverURL)) payload.coverURL = coverURL.trim();
    if (isValidImageUrl(externalUrl)) payload.externalUrl = externalUrl.trim();
    try {
      const ref = await addDoc(collection(db, 'playlists'), payload);
      await sendMentionNotifications({
        text: `${title.trim()} ${description.trim()}`.trim(),
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section: 'playlist',
        sourceLabel: `Playlist: ${title.trim().slice(0, 35)}`,
        targetId: ref.id,
      });
      setTitle('');
      setDescription('');
      setCoverURL('');
      setExternalUrl('');
      setTracks([]);
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'playlists');
    } finally {
      setSaving(false);
    }
  }

  async function pinToHome(plist: Playlist) {
    await updateWorkspaceMeta({
      activePlaylistId: plist.id,
      activeTrackTitle: plist.title,
      activeTrackArtist:
        plist.provider === 'custom'
          ? plist.tracks[0]?.artist || plist.authorName
          : plist.provider === 'spotify'
            ? 'Spotify'
            : 'YouTube',
      activeTrackUrl: plist.externalUrl ?? '',
    });
  }

  async function appendTrackToPlaylist(plist: Playlist) {
    const draft = appendDrafts[plist.id];
    const cleanTitle = (draft?.title ?? '').trim();
    if (!cleanTitle || plist.tracks.length >= 50 || plist.provider !== 'custom') return;
    const cleanArtist = ((draft?.artist ?? '').trim() || 'Varios').slice(0, 80);
    const nextTracks: PlaylistTrack[] = [
      ...plist.tracks,
      { id: makeShortId('tr'), title: cleanTitle.slice(0, 120), artist: cleanArtist },
    ];
    try {
      await updateDoc(doc(db, 'playlists', plist.id), {
        tracks: nextTracks,
        updatedAt: serverTimestamp(),
      });
      setAppendDrafts((prev) => ({ ...prev, [plist.id]: { title: '', artist: '' } }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `playlists/${plist.id}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#F2DCE5]">
        <div>
          <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase">
            Banda sonora
          </p>
          <h1 className="font-display text-3xl font-bold text-[#2A1F26]">Playlist</h1>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#7FAEDB] hover:bg-[#6A9CCB] rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva playlist</span>
        </button>
      </div>

      {loading ? (
        <div className="h-52 bg-[#F2F7FD] rounded-2xl animate-pulse" />
      ) : playlists.length === 0 ? (
        <div className="bg-[#F4F9FE] border border-dashed border-[#C5DAF0] rounded-2xl p-12 text-center">
          <Music className="w-8 h-8 text-[#7FAEDB] mx-auto mb-3" />
          <p className="font-display font-bold text-lg text-[#2A1F26] mb-1">
            La estantería musical está vacía
          </p>
          <p className="text-sm text-[#5C7288] max-w-md mx-auto mb-5">
            Pega enlaces de playlists de Spotify o YouTube, o arma tus propias listas personalizadas y fíjalas en el vinilo de Inicio.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#7FAEDB] hover:bg-[#6A9CCB] rounded-lg cursor-pointer"
          >
            Añadir primera playlist
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {playlists.map((plist) => {
            const embed = getMediaEmbedUrl(plist.externalUrl);
            const isPinned = workspaceMeta?.activePlaylistId === plist.id;
            return (
              <article key={plist.id} className="bg-white border-2 border-[#C5DAF0] rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {isValidImageUrl(plist.coverURL) ? (
                      <img src={plist.coverURL} alt={plist.title} referrerPolicy="no-referrer" className="w-14 h-14 rounded-xl object-cover border border-[#C5DAF0] shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-[#2A1F26] flex items-center justify-center shrink-0">
                        <Disc3 className="w-7 h-7 text-[#F9C6D8]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="font-display font-bold text-lg text-[#2A1F26] truncate">
                        {plist.title}
                      </h2>
                      <p className="text-xs font-mono text-[#5C7288]">
                        {plist.provider === 'custom' ? 'Lista propia' : plist.provider} ·{' '}
                        <button
                          type="button"
                          onClick={() => openProfilePreview(plist.authorId)}
                          className="hover:text-[#D94D81] hover:underline cursor-pointer"
                        >
                          {plist.authorName}
                        </button>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void pinToHome(plist)}
                      title="Fijar en el vinilo de Inicio"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                        isPinned
                          ? 'bg-[#7FAEDB] border-[#7FAEDB] text-white'
                          : 'bg-[#F2F7FD] border-[#C5DAF0] text-[#46729E]'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                      <span>{isPinned ? 'En Inicio' : 'Fijar'}</span>
                    </button>
                    {plist.authorId === user?.uid && (
                      <button
                        type="button"
                        onClick={() => void deleteDoc(doc(db, 'playlists', plist.id))}
                        className="p-1.5 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                        aria-label="Eliminar playlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {plist.description && (
                  <p className="text-xs text-[#5C7288] leading-relaxed">
                    <MentionText text={plist.description} />
                  </p>
                )}

                {embed ? (
                  <div className="rounded-xl overflow-hidden border border-[#C5DAF0]">
                    <iframe
                      src={embed.src}
                      title={plist.title}
                      className={`w-full ${embed.type === 'spotify' ? 'h-40' : 'h-56'}`}
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                    />
                  </div>
                ) : plist.externalUrl ? (
                  <a
                    href={plist.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#46729E] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir enlace externo</span>
                  </a>
                ) : null}

                {plist.tracks.length > 0 && (
                  <ul className="divide-y divide-[#EDF4FA] border-t border-[#EDF4FA] pt-2">
                    {plist.tracks.map((tr, i) => (
                      <li key={tr.id} className="py-1.5 flex items-center gap-2 text-xs">
                        <span className="font-mono text-[#7FAEDB] w-5 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                        <span className="font-medium text-[#2A1F26] flex-1 truncate">{tr.title}</span>
                        <span className="text-[#6E7E8F] truncate max-w-[140px]">{tr.artist}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {plist.provider === 'custom' && plist.tracks.length < 50 && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void appendTrackToPlaylist(plist);
                    }}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 pt-2 border-t border-[#EDF4FA]"
                  >
                    <input
                      type="text"
                      maxLength={120}
                      value={appendDrafts[plist.id]?.title ?? ''}
                      onChange={(e) =>
                        setAppendDrafts((prev) => ({
                          ...prev,
                          [plist.id]: { title: e.target.value, artist: prev[plist.id]?.artist ?? '' },
                        }))
                      }
                      placeholder="Añadir canción..."
                      className="flex-1 min-w-[120px] px-2.5 py-1.5 text-xs bg-[#F7FBFF] border border-[#C5DAF0] rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={appendDrafts[plist.id]?.artist ?? ''}
                      onChange={(e) =>
                        setAppendDrafts((prev) => ({
                          ...prev,
                          [plist.id]: { title: prev[plist.id]?.title ?? '', artist: e.target.value },
                        }))
                      }
                      placeholder="Artista"
                      className="w-28 sm:w-32 px-2.5 py-1.5 text-xs bg-[#F7FBFF] border border-[#C5DAF0] rounded-lg"
                    />
                    <button
                      type="submit"
                      aria-label="Añadir canción"
                      className="px-2.5 py-1.5 text-xs font-semibold bg-[#7FAEDB] hover:bg-[#6A9CCB] text-white rounded-lg cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </form>
                )}

                <CommentsBlock
                  parentCollection="playlists"
                  parentId={plist.id}
                  section="playlist"
                  sourceLabel={`Playlist: ${plist.title.slice(0, 35)}`}
                  title="Comentarios"
                  compact
                />
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/45 p-4">
          <div className="w-full max-w-lg max-h-[90vh] bg-white border-2 border-[#C5DAF0] rounded-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#F2F7FD] border-b border-[#C5DAF0] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#2A1F26]">Añadir playlist</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#5C7288] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void savePlaylist(e)} className="p-6 space-y-4 overflow-y-auto">
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Título de la playlist"
                className="w-full px-3 py-2 text-sm border border-[#C5DAF0] rounded-lg"
              />
              <div className="flex gap-2">
                {(['spotify', 'youtube', 'custom'] as PlaylistProvider[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setProvider(p)}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-lg border capitalize cursor-pointer ${
                      provider === p ? 'bg-[#7FAEDB] text-white border-[#7FAEDB]' : 'border-[#C5DAF0] text-[#5C7288]'
                    }`}
                  >
                    {p === 'custom' ? 'Propia' : p}
                  </button>
                ))}
              </div>
              {provider !== 'custom' ? (
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  maxLength={600}
                  placeholder={`Enlace de ${provider === 'spotify' ? 'Spotify' : 'YouTube'}`}
                  className="w-full px-3 py-2 text-sm border border-[#C5DAF0] rounded-lg"
                />
              ) : (
                <div className="space-y-2 bg-[#F4F9FE] p-3 rounded-xl border border-[#C5DAF0]">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={trackTitle}
                      onChange={(e) => setTrackTitle(e.target.value)}
                      placeholder="Canción"
                      className="px-2.5 py-1.5 text-xs bg-white border border-[#C5DAF0] rounded-lg"
                    />
                    <input
                      type="text"
                      value={trackArtist}
                      onChange={(e) => setTrackArtist(e.target.value)}
                      placeholder="Artista"
                      className="px-2.5 py-1.5 text-xs bg-white border border-[#C5DAF0] rounded-lg"
                    />
                  </div>
                  <button type="button" onClick={addTrack} className="text-xs font-semibold text-[#46729E] cursor-pointer">
                    + Añadir canción
                  </button>
                  <ul className="space-y-1 text-xs">
                    {tracks.map((tr) => (
                      <li key={tr.id} className="flex justify-between gap-2 bg-white px-2.5 py-1 rounded">
                        <span className="truncate">{tr.title} — {tr.artist}</span>
                        <button type="button" onClick={() => setTracks((prev) => prev.filter((t) => t.id !== tr.id))} className="text-[#C0395E] cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <MediaInput label="Portada opcional" value={coverURL} onChange={setCoverURL} folder="playlists" />
              <MentionTextarea
                rows={2}
                maxLength={600}
                value={description}
                onValueChange={setDescription}
                placeholder="¿Cuándo escuchamos esta playlist? (usa @ para mencionar)"
                className="w-full px-3 py-2 text-sm border border-[#C5DAF0] rounded-lg"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs text-[#5C7288] cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#7FAEDB] rounded-lg cursor-pointer">
                  {saving ? 'Guardando...' : 'Guardar playlist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
