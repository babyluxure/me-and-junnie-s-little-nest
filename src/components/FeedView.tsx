import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  Edit3,
  Heart,
  Home,
  ImagePlus,
  MapPin,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { useComments } from '../hooks/useNidoData';
import {
  db,
  extractFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { formatRelativeEs, isValidImageUrl } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { FeedLayout, FeedPost, NavSection, Playlist, SectionCounts } from '../types';
import { Avatar } from './Avatar';
import { MediaInput } from './MediaInput';
import { MentionInput, MentionTextarea } from './MentionField';
import { MentionText } from './MentionText';
import { ProfileCustomLinksList, ProfileMusicCard, ProfileSummaryBar } from './ProfileExtras';

const DEFAULT_FEED_COVER = '/src/assets/images/hero_workspace_studio_1797915994662.jpg';

interface FeedViewProps {
  posts: FeedPost[];
  loading: boolean;
  playlists?: Playlist[];
  sectionCounts?: SectionCounts;
  filterAuthorId?: string | null;
  layoutView?: 'list' | 'grid';
  onlySaved?: boolean;
  initialThreadId?: string | null;
  onClearTarget?: () => void;
  onEditProfile?: () => void;
  onNavigate?: (section: NavSection) => void;
}

type FeedTab = 'todos' | 'hilos' | 'fotos' | 'guardados';

function ImageGrid({
  images,
  onOpenImage,
  compact = false,
}: {
  images: string[];
  onOpenImage: (url: string) => void;
  compact?: boolean;
}) {
  if (images.length === 0) return null;
  const maxH = compact ? 'max-h-[180px]' : 'max-h-[380px]';
  const tileH = compact ? 'h-32 sm:h-36' : 'aspect-[4/3.6]';

  if (images.length === 1) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenImage(images[0]);
        }}
        className={`w-full ${maxH} rounded-2xl overflow-hidden border border-[#E7E2E6] block cursor-pointer bg-[#F9F6F8]`}
      >
        <img
          src={images[0]}
          alt="Adjunto"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </button>
    );
  }
  if (images.length === 2) {
    return (
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl overflow-hidden">
        {images.map((url, idx) => (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenImage(url);
            }}
            className={`${tileH} rounded-xl overflow-hidden border border-[#E7E2E6] cursor-pointer bg-[#F9F6F8]`}
          >
            <img
              src={url}
              alt={`Adjunto ${idx + 1}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </button>
        ))}
      </div>
    );
  }
  if (images.length === 3) {
    return (
      <div className={`grid grid-cols-2 grid-rows-2 gap-1.5 ${compact ? 'h-40' : 'h-72'} rounded-2xl overflow-hidden`}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenImage(images[0]);
          }}
          className="row-span-2 rounded-xl overflow-hidden border border-[#E7E2E6] cursor-pointer bg-[#F9F6F8]"
        >
          <img src={images[0]} alt="Adjunto 1" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenImage(images[1]);
          }}
          className="rounded-xl overflow-hidden border border-[#E7E2E6] cursor-pointer bg-[#F9F6F8]"
        >
          <img src={images[1]} alt="Adjunto 2" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenImage(images[2]);
          }}
          className="rounded-xl overflow-hidden border border-[#E7E2E6] cursor-pointer bg-[#F9F6F8]"
        >
          <img src={images[2]} alt="Adjunto 3" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-1.5 rounded-2xl overflow-hidden">
      {images.slice(0, 4).map((url, idx) => (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenImage(url);
          }}
          className={`${compact ? 'h-24' : 'aspect-[4/3]'} rounded-xl overflow-hidden border border-[#E7E2E6] cursor-pointer bg-[#F9F6F8]`}
        >
          <img src={url} alt={`Adjunto ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </button>
      ))}
    </div>
  );
}

function QuickComments({ postId }: { postId: string }) {
  const { user, profile, profiles, authReady } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const { comments, loading } = useComments('feedPosts', postId, authReady, user?.uid);
  const [text, setText] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user || !text.trim()) return;
    const cleanBody = text.trim().slice(0, 2000);
    const payload: Record<string, unknown> = {
      parentId: postId,
      authorId: user.uid,
      authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
      body: cleanBody,
      createdAt: serverTimestamp(),
    };
    if (isValidImageUrl(profile?.avatarURL)) payload.authorAvatar = profile!.avatarURL;
    try {
      await addDoc(collection(db, 'feedPosts', postId, 'comments'), payload);
      void sendMentionNotifications({
        text: cleanBody,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section: 'feed',
        sourceLabel: 'Comentario en Feed',
        targetId: postId,
      });
      setText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `feedPosts/${postId}/comments`);
    }
  }

  return (
    <div className="mt-2.5 pt-2.5 border-t border-[#F0EAEF] space-y-2">
      {loading && <p className="text-[11px] text-[#8C7A84]">Cargando comentarios...</p>}
      {comments.map((c) => (
        <div key={c.id} className="flex items-start gap-2 bg-[#FAF8FA] border border-[#F0E9EE] rounded-xl px-3 py-2">
          <button
            type="button"
            onClick={() => openProfilePreview(c.authorId)}
            className="rounded-full shrink-0 cursor-pointer"
            title="Ver vista previa del perfil"
          >
            <Avatar name={c.authorName} src={c.authorAvatar} size="xs" />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openProfilePreview(c.authorId)}
                className="text-[11.5px] font-semibold text-[#2A1F26] hover:underline truncate cursor-pointer"
              >
                {c.authorName}
              </button>
              <span className="text-[10px] font-mono text-[#96838D] shrink-0">{formatRelativeEs(c.createdAt)}</span>
            </div>
            <p className="text-xs text-[#4A3842] mt-0.5 whitespace-pre-wrap break-words">
              <MentionText text={c.body} />
            </p>
          </div>
          {c.authorId === user?.uid && (
            <button
              type="button"
              onClick={() => void deleteDoc(doc(db, 'feedPosts', postId, 'comments', c.id))}
              aria-label="Eliminar comentario"
              className="text-[#A996A0] hover:text-[#D14D72] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      ))}
      <form onSubmit={(e) => void submit(e)} className="flex items-center gap-2">
        <MentionInput
          value={text}
          onValueChange={setText}
          maxLength={2000}
          placeholder="Nota rápida (usa @usuario)..."
          className="w-full px-3 py-1.5 text-xs bg-[#FAF8FA] border border-[#E5DADF] rounded-full focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/30"
        />
        <button
          type="submit"
          aria-label="Enviar comentario"
          className="p-2 bg-[#2A1F26] hover:bg-[#42323C] text-white rounded-full cursor-pointer shrink-0"
        >
          <Send className="w-3 h-3" />
        </button>
      </form>
    </div>
  );
}

export function FeedView({
  posts,
  loading,
  playlists = [],
  sectionCounts,
  filterAuthorId = null,
  layoutView = 'list',
  onlySaved = false,
  initialThreadId = null,
  onClearTarget,
  onEditProfile,
  onNavigate,
}: FeedViewProps) {
  const { user, profile, profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FeedTab>(onlySaved ? 'guardados' : 'todos');
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  useEffect(() => {
    if (initialThreadId) {
      const target = posts.find((p) => p.id === initialThreadId);
      setActiveThreadId(target?.threadParentId || initialThreadId);
      onClearTarget?.();
    }
  }, [initialThreadId, onClearTarget, posts]);

  // Composer state
  const [body, setBody] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [showImageAdder, setShowImageAdder] = useState(false);
  const [tempImgUrl, setTempImgUrl] = useState('');
  const [replyParentId, setReplyParentId] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const effectiveTab: FeedTab = onlySaved ? 'guardados' : activeTab;

  // Map ALL replies from the full posts list so collaborative threads always show both partners
  const childrenMap = useMemo(() => {
    const map = new Map<string, FeedPost[]>();
    for (const p of posts) {
      if (p.threadParentId) {
        const arr = map.get(p.threadParentId) ?? [];
        arr.push(p);
        map.set(p.threadParentId, arr);
      }
    }
    for (const arr of map.values()) {
      arr.reverse(); // chronological within a thread
    }
    return map;
  }, [posts]);

  const savedCount = useMemo(
    () => (user ? posts.filter((p) => (p.savedBy ?? []).includes(user.uid)).length : 0),
    [posts, user]
  );

  const totalLikes = useMemo(
    () => posts.reduce((acc, p) => acc + p.likes.length, 0),
    [posts]
  );

  const totalRootsCount = useMemo(
    () => posts.filter((p) => !p.threadParentId).length,
    [posts]
  );

  const activeThreadRoot = useMemo(
    () => (activeThreadId ? posts.find((p) => p.id === activeThreadId) ?? null : null),
    [activeThreadId, posts]
  );

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    if (effectiveTab === 'guardados') {
      return posts.filter((p) => {
        if (!user || !(p.savedBy ?? []).includes(user.uid)) return false;
        if (q) {
          const hay = `${p.body} ${p.authorName} ${p.authorHandle}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    let roots = posts.filter((p) => !p.threadParentId);

    if (filterAuthorId) {
      roots = roots.filter((p) => p.authorId === filterAuthorId);
    }

    if (effectiveTab === 'hilos') {
      roots = roots.filter((p) => (childrenMap.get(p.id)?.length ?? 0) > 0);
    } else if (effectiveTab === 'fotos') {
      roots = roots.filter((p) => p.images.length > 0);
    }

    if (q) {
      roots = roots.filter((p) => {
        const childrenText = (childrenMap.get(p.id) ?? [])
          .map((c) => `${c.body} ${c.authorName}`)
          .join(' ');
        const hay = `${p.body} ${p.authorName} ${p.authorHandle} ${childrenText}`.toLowerCase();
        return hay.includes(q);
      });
    }

    roots.sort((a, b) => (a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1));
    return roots;
  }, [childrenMap, effectiveTab, filterAuthorId, posts, searchQuery, user]);

  function addTempImage() {
    if (!isValidImageUrl(tempImgUrl) || images.length >= 4) return;
    setImages((prev) => [...prev, tempImgUrl.trim()]);
    setTempImgUrl('');
  }

  async function publishPost(e: FormEvent, targetParentId: string | null) {
    e.preventDefault();
    if (!user) return;
    if (!body.trim() && images.length === 0) {
      setErrorMsg('Escribe algo o adjunta al menos una imagen.');
      return;
    }
    setPublishing(true);
    setErrorMsg(null);

    const layout: FeedLayout =
      images.length <= 1
        ? 'single'
        : images.length === 2
          ? 'row2'
          : images.length === 3
            ? 'grid3'
            : 'grid4';

    const payload: Record<string, unknown> = {
      visibility: 'workspace',
      authorId: user.uid,
      authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
      authorHandle: (profile?.handle || 'nido').slice(0, 40),
      body: body.trim().slice(0, 100000),
      images: images.slice(0, 4),
      layout,
      pinned: false,
      likes: [],
      savedBy: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (isValidImageUrl(profile?.avatarURL)) payload.authorAvatar = profile!.avatarURL;
    if (targetParentId) payload.threadParentId = targetParentId;

    try {
      const ref = await addDoc(collection(db, 'feedPosts'), payload);
      void sendMentionNotifications({
        text: body.trim(),
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section: 'feed',
        sourceLabel: targetParentId ? 'Respuesta en hilo' : 'Post en Feed',
        targetId: targetParentId || ref.id,
      });
      setBody('');
      setImages([]);
      setShowImageAdder(false);
      setReplyParentId(null);
      if (!targetParentId) setComposerOpen(false);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.CREATE, 'feedPosts');
    } finally {
      setPublishing(false);
    }
  }

  async function toggleLike(post: FeedPost) {
    if (!user) return;
    const liked = post.likes.includes(user.uid);
    try {
      await updateDoc(doc(db, 'feedPosts', post.id), {
        likes: liked ? arrayRemove(user.uid) : arrayUnion(user.uid),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, `feedPosts/${post.id}`);
    }
  }

  async function toggleSave(post: FeedPost) {
    if (!user) return;
    const saved = (post.savedBy ?? []).includes(user.uid);
    try {
      await updateDoc(doc(db, 'feedPosts', post.id), {
        savedBy: saved ? arrayRemove(user.uid) : arrayUnion(user.uid),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, `feedPosts/${post.id}`);
    }
  }

  async function togglePin(post: FeedPost) {
    try {
      await updateDoc(doc(db, 'feedPosts', post.id), {
        pinned: !post.pinned,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, `feedPosts/${post.id}`);
    }
  }

  async function handleDelete(postId: string) {
    try {
      await deleteDoc(doc(db, 'feedPosts', postId));
      setConfirmDeleteId(null);
      if (activeThreadId === postId) setActiveThreadId(null);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.DELETE, `feedPosts/${postId}`);
    }
  }

  function renderComposerForm(targetParentId: string | null, placeholder: string, submitLabel: string) {
    return (
      <form
        noValidate
        onSubmit={(e) => void publishPost(e, targetParentId)}
        className="space-y-3"
      >
        <div className="flex items-start gap-3">
          <Avatar
            name={profile?.displayName || user?.displayName || 'Yo'}
            src={profile?.avatarURL}
            size="md"
          />
          <MentionTextarea
            rows={targetParentId ? 2 : 3}
            value={body}
            onValueChange={setBody}
            maxLength={100000}
            placeholder={placeholder}
            className="w-full bg-[#FAF8FA] border border-[#E6DCE1] rounded-2xl px-3.5 py-2.5 text-sm text-[#2A1F26] placeholder:text-[#9A8A92] focus:outline-none focus:ring-2 focus:ring-[#9AA6C2]/40 resize-y"
          />
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pl-12">
            {images.map((url, idx) => (
              <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-[#E6DCE1]">
                <img src={url} alt={`Vista ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Quitar foto"
                  className="absolute top-1 right-1 p-1 bg-[#2A1F26]/75 text-white rounded-full cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {showImageAdder && images.length < 4 && (
          <div className="pl-12 space-y-2">
            <MediaInput
              compact
              label={`Adjuntar imagen (${images.length}/4)`}
              value={tempImgUrl}
              onChange={(url) => {
                setTempImgUrl(url);
                if (url.startsWith('https://firebasestorage.googleapis.com')) {
                  setImages((prev) => (prev.length < 4 ? [...prev, url] : prev));
                  setTempImgUrl('');
                }
              }}
              folder="feed"
            />
            {isValidImageUrl(tempImgUrl) && (
              <button
                type="button"
                onClick={addTempImage}
                className="text-xs font-semibold text-[#5E6E91] hover:underline cursor-pointer"
              >
                + Añadir esta imagen
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="text-xs text-[#C0395E] pl-12">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-between pt-2 pl-12 border-t border-[#F0EAEF]">
          <button
            type="button"
            onClick={() => setShowImageAdder((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6F626A] hover:text-[#2A1F26] cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Imágenes ({images.length}/4)</span>
          </button>

          <div className="flex items-center gap-2">
            {!targetParentId && (
              <button
                type="button"
                onClick={() => {
                  setComposerOpen(false);
                  setErrorMsg(null);
                }}
                className="px-3 py-1.5 text-xs text-[#7D6E76] hover:text-[#2A1F26] cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={publishing}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#2A1F26] hover:bg-[#44353E] rounded-full cursor-pointer disabled:opacity-60"
            >
              {publishing ? 'Publicando...' : submitLabel}
            </button>
          </div>
        </div>
      </form>
    );
  }

  function renderActionBar(post: FeedPost, isThreadRoot: boolean, repliesCount: number) {
    const liked = user ? post.likes.includes(user.uid) : false;
    const saved = user ? (post.savedBy ?? []).includes(user.uid) : false;
    const isAuthor = user?.uid === post.authorId;
    const commentsOpen = openCommentsId === post.id;
    const replyTitle = isThreadRoot
      ? repliesCount > 0
        ? `Responder en el hilo (${repliesCount})`
        : 'Responder en el hilo'
      : 'Comentar';
    const likeTitle = liked
      ? `Quitar me encanta (${post.likes.length})`
      : post.likes.length > 0
        ? `Me encanta (${post.likes.length})`
        : 'Me encanta';

    return (
      <div className="mt-2.5 flex flex-nowrap items-center justify-between gap-2 text-[#7E7279]">
        <div className="flex flex-nowrap items-center gap-1">
          {/* Reply / Comment */}
          <button
            type="button"
            onClick={() => {
              if (isThreadRoot) {
                setActiveThreadId(post.id);
                setReplyParentId(post.id);
              } else {
                setOpenCommentsId(commentsOpen ? null : post.id);
              }
            }}
            aria-label={replyTitle}
            title={replyTitle}
            className={`p-1.5 rounded-full hover:bg-[#F3F5F9] hover:text-[#5B6E96] cursor-pointer transition-colors shrink-0 ${
              commentsOpen ? 'text-[#5B6E96] bg-[#F3F5F9]' : ''
            }`}
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {/* Like */}
          <button
            type="button"
            onClick={() => void toggleLike(post)}
            aria-label={likeTitle}
            title={likeTitle}
            className={`p-1.5 rounded-full hover:bg-[#FDF0F5] cursor-pointer transition-colors shrink-0 ${
              liked ? 'text-[#E85C8A]' : 'hover:text-[#E85C8A]'
            }`}
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
          </button>

          {/* Save / Bookmark */}
          <button
            type="button"
            onClick={() => void toggleSave(post)}
            aria-label={saved ? 'Quitar de guardados' : 'Guardar publicación'}
            title={saved ? 'Quitar de guardados' : 'Guardar publicación'}
            className={`p-1.5 rounded-full hover:bg-[#F3F5F9] cursor-pointer transition-colors shrink-0 ${
              saved ? 'text-[#5B6E96]' : 'hover:text-[#5B6E96]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Author controls (same single row) */}
        {isAuthor && (
          <div className="flex flex-nowrap items-center gap-1 shrink-0">
            {isThreadRoot && (
              <button
                type="button"
                onClick={() => void togglePin(post)}
                aria-label={post.pinned ? 'Desfijar' : 'Fijar arriba'}
                title={post.pinned ? 'Desfijar' : 'Fijar arriba'}
                className={`p-1.5 rounded-full hover:bg-[#F3F5F9] cursor-pointer transition-colors ${
                  post.pinned ? 'text-[#5B6E96]' : 'text-[#A4959E] hover:text-[#2A1F26]'
                }`}
              >
                <Pin className="w-4 h-4" />
              </button>
            )}
            {confirmDeleteId === post.id ? (
              <div className="inline-flex flex-nowrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleDelete(post.id)}
                  aria-label="Confirmar borrado"
                  title="Confirmar borrado"
                  className="p-1.5 bg-[#D14D72] text-white rounded-full cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  aria-label="Cancelar"
                  title="Cancelar"
                  className="p-1.5 text-[#7E7279] hover:bg-[#F3F0F2] rounded-full cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(post.id)}
                aria-label="Eliminar post"
                title="Eliminar post"
                className="p-1.5 text-[#A4959E] hover:text-[#D14D72] hover:bg-[#FDF0F5] rounded-full cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // --- FULL EXPANDED THREAD READER VIEW (matching Image 3!) ---
  if (activeThreadRoot) {
    const replies = childrenMap.get(activeThreadRoot.id) ?? [];
    const chain = [activeThreadRoot, ...replies];

    return (
      <div className="w-full max-w-3xl mx-auto bg-white border border-[#E5DFE4] rounded-2xl shadow-xs">
        {/* Mini top bar */}
        <div className="px-4 py-3 border-b border-[#EFEAED] rounded-t-2xl flex flex-wrap items-center justify-between gap-2 bg-[#FCFBFC]">
          <button
            type="button"
            onClick={() => {
              setActiveThreadId(null);
              setReplyParentId(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5568] hover:text-[#2A1F26] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al feed</span>
          </button>
          <span className="text-[11px] font-mono text-[#8E828A]">
            Hilo · {chain.length} {chain.length === 1 ? 'post' : 'posts'}
          </span>
        </div>

        {/* Continuous Vertical Connected Thread */}
        <div className="px-4 sm:px-6 py-5">
          {chain.map((node, idx) => {
            const isLast = idx === chain.length - 1;
            const isRoot = idx === 0;
            return (
              <div key={node.id} className="relative flex gap-3.5">
                {/* Round Avatar + thin gray vertical connecting line */}
                <div className="flex flex-col items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openProfilePreview(node.authorId)}
                    title="Ver vista previa del perfil"
                    className="rounded-full cursor-pointer"
                  >
                    <Avatar name={node.authorName} src={node.authorAvatar} size="md" />
                  </button>
                  {!isLast && (
                    <div className="w-[1.5px] flex-1 bg-[#D6D2DA] my-1.5 min-h-[24px]" />
                  )}
                </div>

                {/* Node Content */}
                <div className={`flex-1 min-w-0 ${isLast ? 'pb-2' : 'pb-6'}`}>
                  <div className="flex flex-wrap items-baseline gap-1.5 text-sm">
                    <button
                      type="button"
                      onClick={() => openProfilePreview(node.authorId)}
                      className="font-bold text-[#2A1F26] hover:underline truncate cursor-pointer"
                    >
                      {node.authorName}
                    </button>
                    <button
                      type="button"
                      onClick={() => openProfilePreview(node.authorId)}
                      className="text-xs text-[#918891] hover:text-[#5B6E96] font-mono cursor-pointer"
                    >
                      @{node.authorHandle}
                    </button>
                    <span className="text-[#C4BCC3]" aria-hidden="true">·</span>
                    <span className="text-xs text-[#918891] font-mono">{formatRelativeEs(node.createdAt)}</span>
                  </div>

                  {node.body && (
                    <p className="text-[14.5px] leading-relaxed text-[#2A1F26] mt-1.5 whitespace-pre-wrap break-words">
                      <MentionText text={node.body} />
                    </p>
                  )}

                  {node.images.length > 0 && (
                    <div className="mt-2.5">
                      <ImageGrid images={node.images} onOpenImage={setLightboxUrl} />
                    </div>
                  )}

                  {renderActionBar(node, false, 0)}
                  {openCommentsId === node.id && <QuickComments postId={node.id} />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Reply-to-Thread Composer */}
        <div className="px-4 sm:px-6 py-4 border-t border-[#EFEAED] bg-[#FCFBFC]">
          <p className="text-[11px] font-medium text-[#7C717A] mb-2">
            Responder a <span className="text-[#5B6E96] font-semibold">@{activeThreadRoot.authorHandle}</span> en este hilo
          </p>
          {renderComposerForm(
            replyParentId ?? activeThreadRoot.id,
            'Escribe tu respuesta para continuar este hilo (solo texto o con fotos)...',
            'Responder'
          )}
        </div>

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

  // --- MAIN TWITTER-STYLE FEED STREAM (matching Images 1 & 2!) ---
  const showFullHeader = !filterAuthorId && !onlySaved;
  const coverSrc = isValidImageUrl(profile?.coverURL) ? profile!.coverURL! : DEFAULT_FEED_COVER;

  return (
    <div className={showFullHeader ? 'w-full max-w-3xl mx-auto bg-white border border-[#E5DFE4] rounded-2xl shadow-xs' : 'space-y-4 w-full min-w-0'}>
      {/* Mini Top Search Header */}
      {showFullHeader && (
        <>
          <div className="px-3 sm:px-5 py-2.5 border-b border-[#EFEAED] rounded-t-2xl flex flex-wrap items-center justify-between gap-2 bg-white">
            <button
              type="button"
              onClick={() => {
                setActiveTab('todos');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#465570] cursor-pointer shrink-0"
            >
              <Home className="w-4 h-4 text-[#6A7EA3]" />
              <span>our-safe-space</span>
            </button>

            <div className="relative flex-1 min-w-[140px] max-w-[240px]">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar hilos..."
                className="w-full pl-3.5 pr-8 py-1.5 text-xs bg-[#F7F6F8] border border-[#E2DFE5] rounded-full text-[#2A1F26] placeholder:text-[#9A959E] focus:outline-none focus:ring-2 focus:ring-[#9AA6C2]/40"
              />
              <Search className="w-3.5 h-3.5 text-[#9A959E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Centered Profile Preview Cover + Avatar + Name + Edit + Links + Spotify + Summary */}
          <div>
            <div className="h-28 sm:h-40 bg-[#E9EDF5] relative overflow-hidden">
              <img
                src={coverSrc}
                alt="Portada del feed"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="px-4 sm:px-6 pb-4 flex flex-col items-center text-center">
              {/* Centered Avatar */}
              <div className="-mt-11 sm:-mt-12 relative z-10 rounded-full ring-4 ring-white bg-white shrink-0">
                <Avatar
                  name={profile?.displayName || user?.displayName || 'Yo'}
                  src={profile?.avatarURL}
                  size="xl"
                  frame={profile?.avatarFrame || 'clean'}
                />
              </div>

              {/* Centered Name, Handle & Quote */}
              <div className="mt-2.5 space-y-1 max-w-full">
                <h1 className="font-display font-bold text-lg sm:text-xl text-[#2A1F26] leading-tight break-words">
                  {profile?.displayName || user?.displayName || 'Nuestro Feed'}
                </h1>
                <p className="text-xs font-mono text-[#968D99]">
                  @{profile?.handle || 'nido'}
                </p>
                {profile?.quote && (
                  <p className="inline-block mt-1 px-2.5 py-0.5 text-[11.5px] italic bg-[#FFF5F8] text-[#9E4668] rounded-full max-w-full break-words">
                    “{profile.quote}”
                  </p>
                )}
              </div>

              {/* Centered Action Buttons (no redundant Guardados / Perfil buttons) */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {onEditProfile && (
                  <button
                    type="button"
                    onClick={onEditProfile}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFF0F5] hover:bg-[#FDE2EC] border border-[#F2CEDC] text-[#B84872] text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar perfil</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen((v) => !v);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#2A1F26] hover:bg-[#44353E] text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Publicar</span>
                </button>
              </div>

              {/* Centered Bio & Metadata */}
              {profile?.bio && (
                <p className="mt-3 text-[13.5px] text-[#352C31] leading-relaxed whitespace-pre-wrap break-words max-w-lg">
                  <MentionText text={profile.bio} />
                </p>
              )}

              {(profile?.pronouns || profile?.location || profile?.anniversaryDate || profile?.partnerLabel) && (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11.5px] text-[#8A828F]">
                  {profile?.partnerLabel && (
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3 h-3 text-[#E86F9A]" />
                      <span>{profile.partnerLabel}</span>
                    </span>
                  )}
                  {profile?.pronouns && <span>{profile.pronouns}</span>}
                  {profile?.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      <span>{profile.location}</span>
                    </span>
                  )}
                  {profile?.anniversaryDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      <span>{profile.anniversaryDate}</span>
                    </span>
                  )}
                </div>
              )}

              {/* Custom Links / Text Badges with Favicons */}
              {profile?.customLinks && profile.customLinks.length > 0 && (
                <div className="mt-3 w-full max-w-lg">
                  <ProfileCustomLinksList links={profile.customLinks} centered />
                </div>
              )}

              {/* Pinned Spotify Preview or Shared Playlist */}
              {profile && (
                <div className="mt-3 w-full">
                  <ProfileMusicCard
                    profile={profile}
                    playlists={playlists}
                    compact
                    onOpenPlaylist={onNavigate ? () => onNavigate('playlist') : undefined}
                  />
                </div>
              )}

              {/* Compact Summary Bar (counts of Posts, Blog, Fotos, Notas, Listas, Planner, Playlist, Libros) */}
              {sectionCounts && (
                <div className="mt-3.5 w-full">
                  <ProfileSummaryBar counts={sectionCounts} onNavigate={onNavigate} compact />
                </div>
              )}

              {/* Quick Feed engagement counts */}
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#8A828F] tabular-nums">
                <span>
                  <strong className="text-[#4B5E86] font-bold">{totalRootsCount}</strong> Hilos
                </span>
                <span>
                  <strong className="text-[#4B5E86] font-bold">{savedCount}</strong> Guardados
                </span>
                <span>
                  <strong className="text-[#4B5E86] font-bold">{totalLikes}</strong> Likes
                </span>
              </div>
            </div>
          </div>

          {/* Responsive Scrollable Tab Bar (never clips on narrow screens) */}
          <div className="flex items-center border-y border-[#EFEAED] bg-[#FCFBFC] px-2 overflow-x-auto">
            {(
              [
                ['todos', 'Todos'],
                ['hilos', 'Hilos'],
                ['fotos', 'Fotos'],
                ['guardados', `Guardados (${savedCount})`],
              ] as [FeedTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex-1 min-w-[76px] shrink-0 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === id
                    ? 'border-[#5B6E96] text-[#2A1F26]'
                    : 'border-transparent text-[#8D8491] hover:text-[#2A1F26]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Composer */}
      {(!filterAuthorId || filterAuthorId === user?.uid) &&
        !onlySaved &&
        (composerOpen || !showFullHeader) && (
          <div className={showFullHeader ? 'p-4 border-b border-[#EFEAED] bg-[#FCFBFC]' : 'bg-white border border-[#F2DCE5] rounded-2xl p-4'}>
            {renderComposerForm(
              null,
              'Comparte un hilo, pensamiento o fotos (sin límite de palabras)...',
              'Publicar'
            )}
          </div>
        )}

      {/* Stream Body */}
      {loading ? (
        <div className="p-5 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 bg-[#F6F4F7] rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : visiblePosts.length === 0 ? (
        <div className="p-10 text-center text-sm text-[#8A828F] space-y-2">
          <p>
            {effectiveTab === 'guardados'
              ? 'Todavía no has guardado ninguna publicación. Toca el botón Guardar en cualquier post o hilo.'
              : searchQuery
                ? 'No se encontraron publicaciones con esa búsqueda.'
                : 'Aún no hay publicaciones aquí.'}
          </p>
          {showFullHeader && !composerOpen && effectiveTab === 'todos' && (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="mt-1 px-4 py-1.5 text-xs font-semibold bg-[#2A1F26] text-white rounded-full cursor-pointer"
            >
              Crear primer hilo
            </button>
          )}
        </div>
      ) : layoutView === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {visiblePosts.map((post) => {
            const liked = user ? post.likes.includes(user.uid) : false;
            const saved = user ? (post.savedBy ?? []).includes(user.uid) : false;
            return (
              <div
                key={post.id}
                className="bg-white border border-[#E7DFE5] rounded-2xl p-4 flex flex-col gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => openProfilePreview(post.authorId)}
                  className="flex items-center gap-2 text-left cursor-pointer group"
                >
                  <Avatar name={post.authorName} src={post.authorAvatar} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#2A1F26] group-hover:underline truncate">{post.authorName}</p>
                    <p className="text-[10px] font-mono text-[#918891]">{formatRelativeEs(post.createdAt)}</p>
                  </div>
                </button>
                {post.images.length > 0 && (
                  <ImageGrid images={post.images} onOpenImage={setLightboxUrl} compact />
                )}
                {post.body && (
                  <p className="text-xs text-[#3C2D36] line-clamp-3 whitespace-pre-wrap flex-1">
                    <MentionText text={post.body} />
                  </p>
                )}
                <div className="pt-2 border-t border-[#F0EAEF] space-y-2 text-[#7E7279]">
                  <div className="flex flex-nowrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveThreadId(post.id);
                        setReplyParentId(post.id);
                      }}
                      aria-label="Responder en el hilo"
                      title="Responder en el hilo"
                      className="p-1.5 rounded-full hover:bg-[#F3F5F9] hover:text-[#5B6E96] cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleLike(post)}
                      aria-label={liked ? 'Quitar me encanta' : 'Me encanta'}
                      title={liked ? `Quitar me encanta (${post.likes.length})` : post.likes.length > 0 ? `Me encanta (${post.likes.length})` : 'Me encanta'}
                      className={`p-1.5 rounded-full hover:bg-[#FDF0F5] cursor-pointer transition-colors ${liked ? 'text-[#E85C8A]' : 'hover:text-[#E85C8A]'}`}
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleSave(post)}
                      aria-label={saved ? 'Quitar de guardados' : 'Guardar publicación'}
                      title={saved ? 'Quitar de guardados' : 'Guardar publicación'}
                      className={`p-1.5 rounded-full hover:bg-[#F3F5F9] cursor-pointer transition-colors ${saved ? 'text-[#5B6E96]' : 'hover:text-[#5B6E96]'}`}
                    >
                      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(post.id)}
                    className="inline-flex items-center px-3.5 py-1 text-[11px] font-medium text-[#54627B] border border-[#9FAABB] hover:bg-[#F1F4F9] rounded-full transition-colors cursor-pointer"
                  >
                    Ver hilo / responder
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={showFullHeader ? 'divide-y divide-[#EFEAED]' : 'divide-y divide-[#EFEAED] bg-white border border-[#E7DFE5] rounded-2xl overflow-hidden'}>
          {visiblePosts.map((post) => {
            const replies = childrenMap.get(post.id) ?? [];
            const hasReplies = replies.length > 0 && effectiveTab !== 'guardados';
            const previewReplies = hasReplies ? replies.slice(0, 2) : [];

            return (
              <article key={post.id} className="px-4 sm:px-5 py-4 hover:bg-[#FDFCFD] transition-colors">
                {post.pinned && !post.threadParentId && (
                  <p className="text-[11px] font-medium text-[#8A828F] flex items-center gap-1.5 mb-2 pl-12">
                    <Pin className="w-3 h-3" />
                    <span>Fijado</span>
                  </p>
                )}

                <div className="relative flex gap-3">
                  {/* Left Round Avatar + Vertical Thread Line */}
                  <div className="flex flex-col items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => openProfilePreview(post.authorId)}
                      className="rounded-full cursor-pointer"
                      title="Ver vista previa del perfil"
                    >
                      <Avatar name={post.authorName} src={post.authorAvatar} size="md" />
                    </button>
                    {hasReplies && (
                      <>
                        <div className="w-[1.5px] flex-1 bg-[#D6D2DA] my-1.5 min-h-[24px]" />
                        <div className="flex flex-col items-center gap-1 py-0.5" aria-hidden="true">
                          <span className="w-1 h-1 rounded-full bg-[#C9C3CE]" />
                          <span className="w-1 h-1 rounded-full bg-[#C9C3CE]" />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Right Post Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-1.5 text-sm">
                      <button
                        type="button"
                        onClick={() => openProfilePreview(post.authorId)}
                        className="font-bold text-[#2A1F26] hover:underline truncate cursor-pointer"
                      >
                        {post.authorName}
                      </button>
                      <button
                        type="button"
                        onClick={() => openProfilePreview(post.authorId)}
                        className="text-xs font-mono text-[#918891] hover:text-[#5B6E96] cursor-pointer"
                      >
                        @{post.authorHandle}
                      </button>
                      <span className="text-[#C4BCC3]" aria-hidden="true">·</span>
                      <span className="text-xs font-mono text-[#918891]">{formatRelativeEs(post.createdAt)}</span>
                    </div>

                    {post.body && (
                      <p className="text-[14px] leading-relaxed text-[#2A1F26] mt-1 whitespace-pre-wrap break-words">
                        <MentionText text={post.body} />
                      </p>
                    )}

                    {post.images.length > 0 && (
                      <div className="mt-2.5">
                        <ImageGrid images={post.images} onOpenImage={setLightboxUrl} />
                      </div>
                    )}

                    {/* Nested Quote-Style Thread Continuation Previews (matching Image 2!) */}
                    {previewReplies.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {previewReplies.map((reply) => (
                          <div
                            key={reply.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setActiveThreadId(post.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setActiveThreadId(post.id);
                              }
                            }}
                            className="p-3 rounded-xl border border-[#E4E0E7] bg-white hover:bg-[#FAF8FB] transition-colors cursor-pointer space-y-2"
                          >
                            <div className="flex items-center gap-1.5 text-xs">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openProfilePreview(reply.authorId);
                                }}
                                className="inline-flex items-center gap-1.5 cursor-pointer group"
                              >
                                <Avatar name={reply.authorName} src={reply.authorAvatar} size="xs" />
                                <span className="font-bold text-[#2A1F26] group-hover:underline truncate">{reply.authorName}</span>
                                <span className="text-[#918891] font-mono truncate">@{reply.authorHandle}</span>
                              </button>
                              <span className="text-[#C4BCC3]" aria-hidden="true">·</span>
                              <span className="text-[#918891] font-mono shrink-0">{formatRelativeEs(reply.createdAt)}</span>
                            </div>
                            {reply.body && (
                              <p className="text-[12.5px] text-[#3B3138] line-clamp-2 whitespace-pre-wrap">
                                <MentionText text={reply.body} />
                              </p>
                            )}
                            {reply.images.length > 0 && (
                              <ImageGrid images={reply.images} onOpenImage={setLightboxUrl} compact />
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Bar (Reply, Like, Save, Pin, Delete) */}
                    {renderActionBar(post, !post.threadParentId, replies.length)}

                    {/* Outlined "Ver hilo" pill button (matching Image 1!) */}
                    {!post.threadParentId && (
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => setActiveThreadId(post.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-1 text-xs font-medium text-[#54627B] border border-[#9FAABB] hover:bg-[#F1F4F9] rounded-full transition-colors cursor-pointer"
                        >
                          <span>
                            {replies.length > 0
                              ? `Ver hilo (${replies.length + 1})`
                              : 'Ver hilo / responder'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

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
