import { useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { useComments, type CommentParentCollection } from '../hooks/useNidoData';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatRelativeEs, isValidImageUrl } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { NavSection } from '../types';
import { Avatar } from './Avatar';
import { MentionInput } from './MentionField';
import { MentionText } from './MentionText';

interface CommentsBlockProps {
  parentCollection: CommentParentCollection;
  parentId: string;
  section: Exclude<NavSection, 'inicio'>;
  sourceLabel: string;
  title?: string;
  compact?: boolean;
  defaultOpen?: boolean;
}

export function CommentsBlock({
  parentCollection,
  parentId,
  section,
  sourceLabel,
  title = 'Comentarios',
  compact = false,
  defaultOpen = false,
}: CommentsBlockProps) {
  const { user, profile, profiles, authReady } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [open, setOpen] = useState(defaultOpen);
  const { comments, loading } = useComments(
    parentCollection,
    open ? parentId : null,
    authReady,
    user?.uid
  );
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user || !body.trim()) return;
    setSending(true);
    const cleanBody = body.trim().slice(0, 2000);
    const payload: Record<string, unknown> = {
      parentId,
      authorId: user.uid,
      authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
      body: cleanBody,
      createdAt: serverTimestamp(),
    };
    if (isValidImageUrl(profile?.avatarURL)) {
      payload.authorAvatar = profile!.avatarURL!.trim();
    }
    try {
      await addDoc(collection(db, parentCollection, parentId, 'comments'), payload);
      void sendMentionNotifications({
        text: cleanBody,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section,
        sourceLabel,
        targetId: parentId,
      });
      setBody('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `${parentCollection}/${parentId}/comments`);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={compact ? 'pt-2.5 border-t border-black/5' : 'mt-4 pt-3 border-t border-black/10'}>
      {!defaultOpen && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E5A65] hover:text-[#2A1F26] cursor-pointer transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{open ? `Ocultar ${title.toLowerCase()}` : `${title}${comments.length > 0 ? ` (${comments.length})` : ''}`}</span>
        </button>
      )}

      {open && (
        <div className={`${defaultOpen ? '' : 'mt-3'} space-y-2.5`}>
          {loading ? (
            <p className="text-[11px] text-[#8C7481]">Cargando comentarios...</p>
          ) : comments.length === 0 ? (
            <p className="text-[11px] text-[#9A8490]">Aún no hay comentarios. ¡Sé el primero en escribir!</p>
          ) : (
            <ul className="space-y-2">
              {comments.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start gap-2 bg-[#FAF8FA] border border-[#EFE6EB] rounded-xl px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => openProfilePreview(c.authorId)}
                    className="rounded-full shrink-0 cursor-pointer"
                    title="Ver perfil"
                  >
                    <Avatar name={c.authorName} src={c.authorAvatar} size="xs" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => openProfilePreview(c.authorId)}
                        className="font-semibold text-[#2A1F26] hover:underline truncate cursor-pointer"
                      >
                        {c.authorName}
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[10px] text-[#96838D]">
                          {formatRelativeEs(c.createdAt)}
                        </span>
                        {c.authorId === user?.uid && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteDoc(
                                doc(db, parentCollection, parentId, 'comments', c.id)
                              )
                            }
                            aria-label="Borrar comentario"
                            title="Borrar comentario"
                            className="text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#3F3038] mt-0.5 whitespace-pre-wrap break-words">
                      <MentionText text={c.body} />
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={(e) => void submit(e)} className="flex items-center gap-2">
            <MentionInput
              value={body}
              onValueChange={setBody}
              maxLength={2000}
              placeholder="Escribe un comentario (usa @usuario)..."
              className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5DADF] rounded-full focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/30"
            />
            <button
              type="submit"
              disabled={sending || !body.trim()}
              aria-label="Enviar comentario"
              title="Enviar comentario"
              className="p-2 bg-[#2A1F26] hover:bg-[#42323C] text-white rounded-full cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
