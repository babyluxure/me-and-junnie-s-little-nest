import { useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Lightbulb, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { useSuggestions } from '../hooks/useNidoData';
import { db, extractFriendlyErrorMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatRelativeEs, isValidImageUrl } from '../lib/media';
import { sendDirectNotification } from '../lib/mentions';
import type { SuggestionMode, TextSuggestion } from '../types';
import { Avatar } from './Avatar';
import { MentionTextarea } from './MentionField';
import { MentionText } from './MentionText';

interface SuggestionsPanelProps {
  collectionPath: string;
  parentId: string;
  parentAuthorId: string;
  currentText: string;
  section: 'blog' | 'historias';
  sourceLabel: string;
  targetId: string;
  onApplySuggestion: (nextText: string) => Promise<void>;
  /** Optional heading override */
  title?: string;
}

export function SuggestionsPanel({
  collectionPath,
  parentId,
  parentAuthorId,
  currentText,
  section,
  sourceLabel,
  targetId,
  onApplySuggestion,
  title = 'Sugerencias de edición',
}: SuggestionsPanelProps) {
  const { user, profile, authReady } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const { suggestions, loading } = useSuggestions(collectionPath, parentId, authReady, user?.uid);

  const [composerOpen, setComposerOpen] = useState(false);
  const [mode, setMode] = useState<SuggestionMode>('append');
  const [suggestedText, setSuggestedText] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isParentAuthor = user?.uid === parentAuthorId;
  const pendingCount = suggestions.filter((s) => s.status === 'pendiente').length;

  function openComposer(nextMode: SuggestionMode) {
    setMode(nextMode);
    setSuggestedText(nextMode === 'replace' ? (currentText ?? '') : '');
    setNote('');
    setErrorMsg(null);
    setComposerOpen(true);
  }

  async function handleSubmitSuggestion(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const cleanText = suggestedText.trim();
    if (!cleanText) {
      setErrorMsg('Escribe tu sugerencia antes de enviarla.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    const payload: Record<string, unknown> = {
      parentId,
      parentAuthorId,
      authorId: user.uid,
      authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
      mode,
      suggestedText: cleanText.slice(0, 100000),
      status: 'pendiente',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (isValidImageUrl(profile?.avatarURL)) payload.authorAvatar = profile!.avatarURL!.trim();
    if (note.trim()) payload.note = note.trim().slice(0, 400);

    try {
      await addDoc(collection(db, collectionPath), payload);
      void sendDirectNotification({
        recipientUid: parentAuthorId,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        section,
        sourceLabel: `Sugerencia en ${sourceLabel}`.slice(0, 60),
        excerpt: note.trim() || cleanText.slice(0, 180),
        targetId,
      });
      setSuggestedText('');
      setNote('');
      setComposerOpen(false);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.CREATE, collectionPath);
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove(s: TextSuggestion) {
    if (!user || !isParentAuthor || s.status !== 'pendiente') return;
    setResolvingId(s.id);
    setErrorMsg(null);
    try {
      const nextBody =
        s.mode === 'append'
          ? `${currentText.trimEnd()}\n\n${s.suggestedText.trim()}`.slice(0, 100000)
          : s.suggestedText.trim().slice(0, 100000);
      await onApplySuggestion(nextBody);
      await updateDoc(doc(db, collectionPath, s.id), {
        status: 'aprobada',
        updatedAt: serverTimestamp(),
      });
      void sendDirectNotification({
        recipientUid: s.authorId,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        section,
        sourceLabel: `Sugerencia aprobada`,
        excerpt: `Tu sugerencia en ${sourceLabel} fue aprobada y aplicada.`,
        targetId,
      });
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, `${collectionPath}/${s.id}`);
    } finally {
      setResolvingId(null);
    }
  }

  async function handleReject(s: TextSuggestion) {
    if (!user || !isParentAuthor || s.status !== 'pendiente') return;
    setResolvingId(s.id);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, collectionPath, s.id), {
        status: 'rechazada',
        updatedAt: serverTimestamp(),
      });
      void sendDirectNotification({
        recipientUid: s.authorId,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        section,
        sourceLabel: `Sugerencia revisada`,
        excerpt: `Tu sugerencia en ${sourceLabel} no fue aplicada.`,
        targetId,
      });
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, `${collectionPath}/${s.id}`);
    } finally {
      setResolvingId(null);
    }
  }

  async function handleDelete(s: TextSuggestion) {
    try {
      await deleteDoc(doc(db, collectionPath, s.id));
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.DELETE, `${collectionPath}/${s.id}`);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-[#D9822B]" />
          <h3 className="font-display font-bold text-sm sm:text-base text-[#2A1F26]">
            {title}{' '}
            {pendingCount > 0 && (
              <span className="ml-1 px-2 py-0.5 text-[10px] font-semibold bg-[#FFF3DF] text-[#A85F13] border border-[#F2D3A4] rounded-full">
                {pendingCount} pendiente{pendingCount > 1 ? 's' : ''}
              </span>
            )}
          </h3>
        </div>

        {!isParentAuthor && !composerOpen && (
          <button
            type="button"
            onClick={() => openComposer('append')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FFF5E6] hover:bg-[#FFEBD0] text-[#9E5914] border border-[#F2D3A4] rounded-lg cursor-pointer transition-colors"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>Sugerir cambio</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-[#C0395E] bg-[#FFF0F4] px-3 py-2 rounded-lg">
          {errorMsg}
        </p>
      )}

      {composerOpen && (
        <form
          onSubmit={(e) => void handleSubmitSuggestion(e)}
          className="p-4 bg-[#FFFBF4] border border-[#F2DEC0] rounded-xl space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-0.5 bg-white border border-[#EEDAB8] rounded-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('append');
                  setSuggestedText('');
                }}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                  mode === 'append'
                    ? 'bg-[#D9822B] text-white'
                    : 'text-[#6E5A45] hover:text-[#2A1F26]'
                }`}
              >
                Añadir al final
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('replace');
                  setSuggestedText(currentText ?? '');
                }}
                className={`px-3 py-1 rounded-md font-medium cursor-pointer ${
                  mode === 'replace'
                    ? 'bg-[#D9822B] text-white'
                    : 'text-[#6E5A45] hover:text-[#2A1F26]'
                }`}
              >
                Proponer edición
              </button>
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="p-1 text-[#8C7A68] hover:text-[#2A1F26] cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-[#7D6650]">
            Tu propuesta no modificará el texto original hasta que su autor/a la apruebe.
          </p>

          <MentionTextarea
            rows={mode === 'replace' ? 7 : 4}
            maxLength={100000}
            required
            value={suggestedText}
            onValueChange={setSuggestedText}
            placeholder={
              mode === 'append'
                ? 'Escribe el párrafo o línea que sugieres añadir...'
                : 'Edita el texto propuesto...'
            }
            wrapperClassName="w-full"
            className="w-full px-3 py-2 text-sm bg-white border border-[#EEDAB8] rounded-lg font-serif leading-relaxed"
          />

          <input
            type="text"
            maxLength={400}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nota opcional (ej. corregí una tilde o añadí este detalle)..."
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#EEDAB8] rounded-lg"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="px-3.5 py-1.5 text-xs text-[#6E5A45] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-[#D9822B] hover:bg-[#C27120] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Enviando...' : 'Enviar sugerencia'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-xs text-[#8C6A7B]">Cargando sugerencias...</p>
      ) : suggestions.length === 0 ? (
        <p className="text-xs text-[#8C7481]">
          {isParentAuthor
            ? 'Aún no has recibido sugerencias para este texto.'
            : 'Nadie ha sugerido cambios todavía.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {suggestions.map((s) => {
            const canDelete = user?.uid === s.authorId || isParentAuthor;
            return (
              <li
                key={s.id}
                className="bg-white border border-[#EFE2D5] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openProfilePreview(s.authorId)}
                    className="flex items-center gap-2 text-left cursor-pointer group"
                  >
                    <Avatar name={s.authorName} src={s.authorAvatar} size="xs" />
                    <span className="text-xs font-semibold text-[#2A1F26] group-hover:underline">
                      {s.authorName}
                    </span>
                    <span className="text-[10px] font-mono text-[#96838D]">
                      {formatRelativeEs(s.createdAt)}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 text-[10px] font-medium bg-[#F7F2EC] text-[#6E5A45] rounded-full">
                      {s.mode === 'append' ? 'Añadir texto' : 'Reemplazar texto'}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                        s.status === 'aprobada'
                          ? 'bg-[#E6F7EF] text-[#267350]'
                          : s.status === 'rechazada'
                            ? 'bg-[#FDECEF] text-[#B83E5D]'
                            : 'bg-[#FFF3DF] text-[#A85F13]'
                      }`}
                    >
                      {s.status === 'aprobada'
                        ? 'Aprobada'
                        : s.status === 'rechazada'
                          ? 'Rechazada'
                          : 'Pendiente'}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(s)}
                        aria-label="Eliminar sugerencia"
                        title="Eliminar sugerencia"
                        className="p-1 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {s.note && (
                  <p className="text-xs italic text-[#6E5A45]">
                    “{s.note}”
                  </p>
                )}

                <div className="p-3 bg-[#FFFBF4] border border-[#F3E6D3] rounded-lg text-sm font-serif text-[#2A1F26] whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
                  <MentionText text={s.suggestedText} />
                </div>

                {isParentAuthor && s.status === 'pendiente' && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={resolvingId === s.id}
                      onClick={() => void handleReject(s)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#7D6472] hover:text-[#C0395E] hover:bg-[#FFF0F4] border border-[#E8DFE3] rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Rechazar</span>
                    </button>
                    <button
                      type="button"
                      disabled={resolvingId === s.id}
                      onClick={() => void handleApprove(s)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2E7D5B] hover:bg-[#25694C] rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{resolvingId === s.id ? 'Aplicando...' : 'Aprobar y aplicar'}</span>
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
