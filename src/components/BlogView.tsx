import { useEffect, useState, type FormEvent } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { ArrowLeft, Pencil, Plus, Send, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { useComments } from '../hooks/useNidoData';
import { db, extractFriendlyErrorMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDateLongEs, formatRelativeEs, isValidImageUrl } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { BlogPost } from '../types';
import { MediaInput } from './MediaInput';
import { MentionInput, MentionTextarea } from './MentionField';
import { MentionText } from './MentionText';
import { SuggestionsPanel } from './SuggestionsPanel';

const DEFAULT_BLOG_COVER = '/src/assets/images/hero_workspace_studio_1797915994662.jpg';

interface BlogViewProps {
  posts: BlogPost[];
  loading: boolean;
  initialPostId?: string | null;
  onClearTarget?: () => void;
}

function BlogComments({ postId }: { postId: string }) {
  const { user, profile, profiles, authReady } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const { comments, loading } = useComments('blogPosts', postId, authReady, user?.uid);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!user || !body.trim()) return;
    setSending(true);
    const cleanBody = body.trim().slice(0, 2000);
    const payload: Record<string, unknown> = {
      parentId: postId,
      authorId: user.uid,
      authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
      body: cleanBody,
      createdAt: serverTimestamp(),
    };
    if (isValidImageUrl(profile?.avatarURL)) payload.authorAvatar = profile!.avatarURL;
    try {
      await addDoc(collection(db, 'blogPosts', postId, 'comments'), payload);
      void sendMentionNotifications({
        text: cleanBody,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section: 'blog',
        sourceLabel: 'Comentario en Blog',
        targetId: postId,
      });
      setBody('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `blogPosts/${postId}/comments`);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-10 pt-8 border-t border-[#E8DFE3] space-y-4">
      <h3 className="font-editorial text-xl font-semibold text-[#2A1F26]">
        Notas al margen ({comments.length})
      </h3>
      {loading ? (
        <p className="text-xs text-[#8C6A7B]">Cargando comentarios...</p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="bg-[#FFF9FB] border border-[#F2DCE5] rounded-xl px-4 py-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#7D6472]">
                <button
                  type="button"
                  onClick={() => openProfilePreview(c.authorId)}
                  className="font-semibold text-[#2A1F26] hover:underline cursor-pointer"
                >
                  {c.authorName}
                </button>
                <div className="flex items-center gap-2">
                  <span className="font-mono">{formatRelativeEs(c.createdAt)}</span>
                  {c.authorId === user?.uid && (
                    <button
                      type="button"
                      onClick={() => void deleteDoc(doc(db, 'blogPosts', postId, 'comments', c.id))}
                      aria-label="Borrar comentario"
                      className="text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-[#3F3038] mt-1 whitespace-pre-wrap">
                <MentionText text={c.body} />
              </p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => void send(e)} className="flex gap-2">
        <MentionInput
          value={body}
          onValueChange={setBody}
          maxLength={2000}
          placeholder="Deja un comentario (usa @usuario)..."
          className="w-full px-3.5 py-2 text-sm border border-[#E8DFE3] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/30"
        />
        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2A1F26] hover:bg-[#463640] rounded-lg cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Enviar</span>
        </button>
      </form>
    </div>
  );
}

export function BlogView({ posts, loading, initialPostId, onClearTarget }: BlogViewProps) {
  const { user, profile, profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [kicker, setKicker] = useState('DIARIO');
  const [coverImageURL, setCoverImageURL] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialPostId) {
      setSelectedId(initialPostId);
      onClearTarget?.();
    }
  }, [initialPostId, onClearTarget]);

  const activePost = posts.find((p) => p.id === selectedId) ?? null;

  function openNew() {
    setEditingPost(null);
    setTitle('');
    setSubtitle('');
    setKicker('DIARIO');
    setCoverImageURL('');
    setBody('');
    setErrorMsg(null);
    setEditorOpen(true);
  }

  function openEdit(post: BlogPost) {
    setEditingPost(post);
    setTitle(post.title ?? '');
    setSubtitle(post.subtitle ?? '');
    setKicker(post.kicker || 'DIARIO');
    setCoverImageURL(post.coverImageURL ?? '');
    setBody(post.body ?? '');
    setErrorMsg(null);
    setEditorOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!title.trim() || !body.trim()) {
      setErrorMsg('El título y el texto del artículo son obligatorios.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingPost) {
        const patch: Record<string, unknown> = {
          title: title.trim().slice(0, 160),
          subtitle: subtitle.trim().slice(0, 240),
          kicker: (kicker.trim() || 'DIARIO').slice(0, 40),
          body: body.trim().slice(0, 100000),
          updatedAt: serverTimestamp(),
        };
        if (isValidImageUrl(coverImageURL)) patch.coverImageURL = coverImageURL.trim();
        await updateDoc(doc(db, 'blogPosts', editingPost.id), patch);
      } else {
        const payload: Record<string, unknown> = {
          visibility: 'workspace',
          authorId: user.uid,
          authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
          title: title.trim().slice(0, 160),
          subtitle: subtitle.trim().slice(0, 240),
          kicker: (kicker.trim() || 'DIARIO').slice(0, 40),
          body: body.trim().slice(0, 100000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (isValidImageUrl(coverImageURL)) payload.coverImageURL = coverImageURL.trim();
        const ref = await addDoc(collection(db, 'blogPosts'), payload);
        void sendMentionNotifications({
          text: `${title.trim()} ${subtitle.trim()} ${body.trim()}`,
          senderUid: user.uid,
          senderProfile: profile,
          fallbackName: user.displayName,
          profiles,
          section: 'blog',
          sourceLabel: `Blog: ${title.trim().slice(0, 40)}`,
          targetId: ref.id,
        });
        setSelectedId(ref.id);
      }
      setEditorOpen(false);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, editingPost ? OperationType.UPDATE : OperationType.CREATE, 'blogPosts');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(postId: string) {
    try {
      await deleteDoc(doc(db, 'blogPosts', postId));
      setConfirmDeleteId(null);
      if (selectedId === postId) setSelectedId(null);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.DELETE, `blogPosts/${postId}`);
    }
  }

  if (activePost) {
    const cover = isValidImageUrl(activePost.coverImageURL)
      ? activePost.coverImageURL!
      : DEFAULT_BLOG_COVER;
    const isAuthor = user?.uid === activePost.authorId;
    return (
      <article className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5A65] hover:text-[#2A1F26] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al índice del blog</span>
          </button>

          {isAuthor && (
            <div className="flex items-center gap-2">
              {confirmDeleteId === activePost.id ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleDelete(activePost.id)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#D14D72] rounded-lg cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="px-2 py-1 text-xs text-[#6E5A65] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openEdit(activePost)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#5C4752] border border-[#E8DFE3] rounded-lg hover:bg-[#FFF5F8] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activePost.id)}
                    className="p-1.5 text-[#8C6A7B] hover:text-[#D14D72] cursor-pointer"
                    aria-label="Eliminar artículo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#EAE2E5] shadow-sm">
          <div className="relative h-72 sm:h-96 overflow-hidden bg-[#F5F2F3]">
            <img
              src={cover}
              alt={activePost.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-0 left-8 bg-white px-2.5 pt-4 pb-5 shadow-md flex flex-col items-center gap-2">
              <span className="w-2 h-2 border border-[#2A1F26] rotate-45 block" />
              <span
                className="text-[10px] font-mono tracking-[0.25em] text-[#2A1F26] uppercase"
                style={{ writingMode: 'vertical-rl' }}
              >
                {activePost.kicker || 'DIARIO'}
              </span>
            </div>
          </div>

          <div className="p-8 sm:p-12">
            <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase text-center">
              {formatDateLongEs(activePost.createdAt)} ·{' '}
              <button
                type="button"
                onClick={() => openProfilePreview(activePost.authorId)}
                className="hover:text-[#D94D81] underline underline-offset-2 cursor-pointer uppercase"
              >
                {activePost.authorName}
              </button>
            </p>
            <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#2A1F26] text-center tracking-wide mt-3 leading-tight">
              {activePost.title}
            </h1>
            {activePost.subtitle && (
              <p className="font-editorial italic text-lg text-[#6E5A65] text-center mt-2">
                {activePost.subtitle}
              </p>
            )}

            <div className="max-w-2xl mx-auto mt-10 font-serif text-[16px] leading-[1.9] text-[#352A30] whitespace-pre-wrap drop-cap">
              <MentionText text={activePost.body} />
            </div>

            <div className="max-w-2xl mx-auto mt-10 pt-8 border-t border-[#E8DFE3]">
              <SuggestionsPanel
                collectionPath={`blogPosts/${activePost.id}/suggestions`}
                parentId={activePost.id}
                parentAuthorId={activePost.authorId}
                currentText={activePost.body}
                section="blog"
                sourceLabel={`Blog: ${activePost.title.slice(0, 35)}`}
                targetId={activePost.id}
                title="Sugerencias al texto"
                onApplySuggestion={async (nextText) => {
                  await updateDoc(doc(db, 'blogPosts', activePost.id), {
                    body: nextText,
                    updatedAt: serverTimestamp(),
                  });
                }}
              />
            </div>

            <div className="max-w-2xl mx-auto">
              <BlogComments postId={activePost.id} />
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#F2DCE5]">
        <div>
          <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase">
            Editorial
          </p>
          <h1 className="font-editorial text-4xl font-semibold text-[#2A1F26] tracking-wide">
            Blog
          </h1>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#2A1F26] hover:bg-[#463640] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva entrada</span>
        </button>
      </div>

      {loading ? (
        <div className="h-72 bg-[#F7F1F3] rounded-lg animate-pulse" />
      ) : posts.length === 0 ? (
        <div className="bg-[#FAF7F8] border border-dashed border-[#DFCFD5] rounded-xl p-12 text-center">
          <p className="font-editorial text-2xl text-[#2A1F26] mb-2">
            La primera página está en blanco
          </p>
          <p className="text-sm text-[#6E5A65] max-w-md mx-auto mb-5">
            Escribe artículos largos, cartas o crónicas de viaje en formato de libro abierto editorial.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
          >
            Escribir primera entrada
          </button>
        </div>
      ) : (
        <div className="space-y-8 bg-[#EAECEF]/55 p-4 sm:p-8 rounded-xl">
          {posts.map((post) => {
            const cover = isValidImageUrl(post.coverImageURL)
              ? post.coverImageURL!
              : DEFAULT_BLOG_COVER;
            const excerpt = post.body.length > 360 ? `${post.body.slice(0, 360)}...` : post.body;
            return (
              <article
                key={post.id}
                className="grid grid-cols-1 md:grid-cols-2 bg-white shadow-[0_8px_28px_-14px_rgba(42,31,38,0.22)] overflow-hidden"
              >
                {/* Left Photo Page with vertical bookmark tag */}
                <div className="relative min-h-[260px] bg-[#F2F4F6] overflow-hidden">
                  <img
                    src={cover}
                    alt={post.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-0 left-7 bg-white px-2 pt-3 pb-4 shadow-sm flex flex-col items-center gap-2">
                    <span className="w-1.5 h-1.5 border border-[#2A1F26] rotate-45 block" />
                    <span
                      className="text-[9px] font-mono tracking-[0.22em] text-[#2A1F26] uppercase"
                      style={{ writingMode: 'vertical-rl' }}
                    >
                      {post.kicker || 'DIARIO'}
                    </span>
                  </div>
                </div>

                {/* Right Editorial Serif Page */}
                <div className="p-8 sm:p-11 flex flex-col justify-center">
                  <p className="text-[11px] font-mono tracking-[0.16em] text-[#A69AA0] uppercase text-center">
                    {formatDateLongEs(post.createdAt)}
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#2A1F26] tracking-[0.04em] uppercase text-center mt-2 mb-6 leading-snug">
                    {post.title}
                  </h2>

                  <p className="font-serif text-[14px] leading-[1.85] text-[#40353B] drop-cap line-clamp-6">
                    <MentionText text={excerpt} />
                  </p>

                  <div className="mt-7 text-center">
                    <button
                      type="button"
                      onClick={() => setSelectedId(post.id)}
                      className="text-[11px] font-mono font-semibold tracking-[0.22em] text-[#2A1F26] hover:text-[#D94D81] uppercase transition-colors cursor-pointer"
                    >
                      Continuar leyendo...
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Blog Composer Modal */}
      {editorOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/45 p-4"
        >
          <div className="w-full max-w-2xl max-h-[90vh] bg-white border-2 border-[#E5BACB] rounded-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#FFF5F8] border-b border-[#F2DCE5] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#2A1F26]">
                {editingPost ? 'Editar entrada de blog' : 'Nueva entrada de blog'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 text-[#8C6A7B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-4 overflow-y-auto">
              {errorMsg && (
                <p role="alert" className="text-xs text-[#C0395E] bg-[#FFF0F4] px-3 py-2 rounded-lg">
                  {errorMsg}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                    Título
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nuestro viaje de otoño"
                    className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                    Marcapáginas
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={kicker}
                    onChange={(e) => setKicker(e.target.value)}
                    placeholder="DIARIO"
                    className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Subtítulo (opcional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
              </div>

              <MediaInput
                label="Fotografía de portada (página izquierda)"
                value={coverImageURL}
                onChange={setCoverImageURL}
                folder="blog"
              />

              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Texto del artículo (sin límite corto de palabras)
                </label>
                <MentionTextarea
                  required
                  rows={10}
                  maxLength={100000}
                  value={body}
                  onValueChange={setBody}
                  placeholder="Escribe libremente (puedes mencionar con @usuario)..."
                  wrapperClassName="w-full"
                  className="w-full px-3.5 py-2.5 text-sm font-serif leading-relaxed border border-[#F2DCE5] rounded-lg resize-y"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F2DCE5]">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#6E5A65] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#2A1F26] hover:bg-[#463640] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Publicando...' : editingPost ? 'Guardar cambios' : 'Publicar en el blog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
