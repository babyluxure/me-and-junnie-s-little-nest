import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Plus, StickyNote, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { db, extractFriendlyErrorMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import { isValidImageUrl, makeShortId } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { JournalBlock, JournalPage, PaperTone } from '../types';
import { MediaInput } from './MediaInput';
import { MentionText } from './MentionText';

interface NotesViewProps {
  pages: JournalPage[];
  loading: boolean;
  initialPageId?: string | null;
  onClearTarget?: () => void;
}

const BLOCK_COLORS: Record<JournalBlock['color'], string> = {
  pink: 'bg-[#FDEBF2] border-[#F2C6D8]',
  lavender: 'bg-[#F2EFFE] border-[#D7CEF7]',
  blue: 'bg-[#EAF4FD] border-[#C5DAF0]',
  cream: 'bg-[#FFF9ED] border-[#EFE0C2]',
  mint: 'bg-[#E9F7F1] border-[#C3E6D6]',
  white: 'bg-white border-[#EAE2E5]',
};

const PAPER_CLASS: Record<PaperTone, string> = {
  lined: 'bg-paper-lined',
  dots: 'bg-paper-dots',
  grid: 'bg-pastel-grid',
  cream: 'bg-[#FFF9EE]',
};

export function NotesView({ pages, loading, initialPageId, onClearTarget }: NotesViewProps) {
  const { user, profile, profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    if (initialPageId) {
      setSelectedId(initialPageId);
      onClearTarget?.();
    }
  }, [initialPageId, onClearTarget]);
  const [editingPage, setEditingPage] = useState<JournalPage | null>(null);

  // Page editor state
  const [title, setTitle] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [paperTone, setPaperTone] = useState<PaperTone>('dots');
  const [blocks, setBlocks] = useState<JournalBlock[]>([]);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const activePage = pages.find((p) => p.id === selectedId) ?? pages[0] ?? null;

  function openNew() {
    setEditingPage(null);
    setTitle('Página de hoy');
    setDateLabel(new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }));
    setPaperTone('dots');
    setBlocks([
      {
        id: makeShortId('nb'),
        type: 'note',
        numberLabel: '01',
        text: 'Escribe tu pensamiento favorito de hoy...',
        color: 'pink',
        x: 6,
        y: 10,
        w: 40,
        rotate: -2,
        tape: true,
      },
    ]);
    setSelectedBlockId(null);
    setErrorMsg(null);
    setEditorOpen(true);
  }

  function openEdit(page: JournalPage) {
    setEditingPage(page);
    setTitle(page.title ?? '');
    setDateLabel(page.dateLabel ?? '');
    setPaperTone(page.paperTone ?? 'dots');
    setBlocks(Array.isArray(page.blocks) ? page.blocks : []);
    setSelectedBlockId(null);
    setErrorMsg(null);
    setEditorOpen(true);
  }

  function addBlock(type: JournalBlock['type']) {
    if (blocks.length >= 20) return;
    const num = String(blocks.length + 1).padStart(2, '0');
    const colors: JournalBlock['color'][] = ['pink', 'lavender', 'blue', 'cream', 'mint'];
    const block: JournalBlock = {
      id: makeShortId('jb'),
      type,
      numberLabel: num,
      text: type === 'note' ? 'Nueva nota...' : type === 'sticker' ? 'Hoy fue mágico' : '',
      color: colors[blocks.length % colors.length],
      x: 10 + (blocks.length % 3) * 20,
      y: 14 + (blocks.length % 4) * 14,
      w: type === 'sticker' ? 28 : 38,
      rotate: blocks.length % 2 === 0 ? -3 : 3,
      tape: true,
    };
    setBlocks((prev) => [...prev, block]);
    setSelectedBlockId(block.id);
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>, block: JournalBlock) {
    if ((e.target as HTMLElement).closest('textarea, input, button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedBlockId(block.id);
    dragRef.current = {
      id: block.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: block.x,
      origY: block.y,
    };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dx = ((e.clientX - drag.startX) / rect.width) * 100;
    const dy = ((e.clientY - drag.startY) / rect.height) * 100;
    setBlocks((prev) =>
      prev.map((b) =>
        b.id === drag.id
          ? { ...b, x: Math.max(2, Math.min(72, drag.origX + dx)), y: Math.max(2, Math.min(75, drag.origY + dy)) }
          : b
      )
    );
  }

  function updateBlock(id: string, patch: Partial<JournalBlock>) {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const allText = `${title.trim()} ${blocks.map((b) => b.text).join(' ')}`;
      if (editingPage) {
        await updateDoc(doc(db, 'journalPages', editingPage.id), {
          title: title.trim().slice(0, 120),
          dateLabel: dateLabel.trim().slice(0, 40),
          paperTone,
          blocks,
          updatedAt: serverTimestamp(),
        });
        void sendMentionNotifications({
          text: allText,
          senderUid: user.uid,
          senderProfile: profile,
          fallbackName: user.displayName,
          profiles,
          section: 'notas',
          sourceLabel: `Nota: ${title.trim().slice(0, 40)}`,
          targetId: editingPage.id,
        });
      } else {
        const ref = await addDoc(collection(db, 'journalPages'), {
          visibility: 'workspace',
          authorId: user.uid,
          authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
          title: title.trim().slice(0, 120),
          dateLabel: dateLabel.trim().slice(0, 40),
          paperTone,
          blocks,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void sendMentionNotifications({
          text: allText,
          senderUid: user.uid,
          senderProfile: profile,
          fallbackName: user.displayName,
          profiles,
          section: 'notas',
          sourceLabel: `Nota: ${title.trim().slice(0, 40)}`,
          targetId: ref.id,
        });
        setSelectedId(ref.id);
      }
      setEditorOpen(false);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, editingPage ? OperationType.UPDATE : OperationType.CREATE, 'journalPages');
    } finally {
      setSaving(false);
    }
  }

  const selBlock = blocks.find((b) => b.id === selectedBlockId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#F2DCE5]">
        <div>
          <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase">
            Journal & Scrapbook
          </p>
          <h1 className="font-display text-3xl font-bold text-[#2A1F26]">Notas</h1>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#9B8FD9] hover:bg-[#8678CC] rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva página journal</span>
        </button>
      </div>

      {loading ? (
        <div className="h-80 bg-[#F7F4FD] rounded-2xl animate-pulse" />
      ) : pages.length === 0 ? (
        <div className="bg-[#FAF8FF] border border-dashed border-[#D7CEF7] rounded-2xl p-12 text-center">
          <StickyNote className="w-8 h-8 text-[#9B8FD9] mx-auto mb-3" />
          <p className="font-display font-bold text-lg text-[#2A1F26] mb-1">
            Tu cuaderno de notas libres está listo
          </p>
          <p className="text-sm text-[#6E5A65] max-w-md mx-auto mb-5">
            Crea páginas con bloques numerados, notas adhesivas pastel, cinta washi y fotos recortadas.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#9B8FD9] hover:bg-[#8678CC] rounded-lg cursor-pointer"
          >
            Crear primera página
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Page Index */}
          <aside className="lg:col-span-3 space-y-2">
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors cursor-pointer ${
                  activePage?.id === p.id
                    ? 'bg-[#F2EFFE] border-[#9B8FD9] text-[#2A1F26]'
                    : 'bg-white border-[#F2DCE5] text-[#6E5A65] hover:bg-[#FFF9FB]'
                }`}
              >
                <p className="text-sm font-semibold truncate">{p.title}</p>
                <p className="text-[11px] font-mono text-[#8C6A7B] mt-0.5">
                  {p.dateLabel} · {p.authorName}
                </p>
              </button>
            ))}
          </aside>

          {/* Active Journal Spread */}
          {activePage && (
            <div className="lg:col-span-9 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#2A1F26]">
                    {activePage.title}
                  </h2>
                  <p className="text-xs font-mono text-[#8C6A7B]">
                    {activePage.dateLabel} ·{' '}
                    <button
                      type="button"
                      onClick={() => openProfilePreview(activePage.authorId)}
                      className="font-semibold hover:underline cursor-pointer"
                    >
                      {activePage.authorName}
                    </button>
                  </p>
                </div>
                {activePage.authorId === user?.uid && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(activePage)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#F2EFFE] text-[#5B4EA0] rounded-lg cursor-pointer"
                    >
                      Editar página
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteDoc(doc(db, 'journalPages', activePage.id))}
                      aria-label="Eliminar página"
                      className="p-1.5 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div
                className={`relative w-full min-h-[460px] rounded-2xl border-2 border-[#D7CEF7] shadow-inner overflow-hidden ${PAPER_CLASS[activePage.paperTone]}`}
              >
                {/* Center spiral crease */}
                <div
                  aria-hidden="true"
                  className="hidden sm:flex absolute left-1/2 top-0 bottom-0 -translate-x-1/2 w-[2px] bg-[#D7CEF7]/70 flex-col justify-evenly items-center z-0 pointer-events-none"
                >
                  {[0, 1, 2, 3].map((r) => (
                    <span key={r} className="w-4 h-2 rounded-full bg-white border border-[#9B8FD9]" />
                  ))}
                </div>

                {(activePage.blocks ?? []).map((block) => (
                  <div
                    key={block.id}
                    style={{
                      left: `${block.x}%`,
                      top: `${block.y}%`,
                      width: `${block.w}%`,
                      transform: `rotate(${block.rotate}deg)`,
                    }}
                    className={`absolute rounded-xl border p-3 shadow-sm ${BLOCK_COLORS[block.color]}`}
                  >
                    {block.tape && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-11 h-4 bg-[#F9C6D8]/80 -rotate-2 rounded-[2px]"
                      />
                    )}
                    {block.numberLabel && block.type === 'note' && (
                      <span className="font-display font-bold text-lg text-[#9B8FD9]/70 leading-none block mb-1">
                        {block.numberLabel}
                      </span>
                    )}
                    {block.type === 'photo' && isValidImageUrl(block.imageURL) && (
                      <img
                        src={block.imageURL}
                        alt={block.text}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] object-cover rounded-lg mb-2 bg-white"
                      />
                    )}
                    {block.text && (
                      <p
                        className={`${
                          block.type === 'sticker'
                            ? 'font-hand text-xl text-center text-[#5B4EA0]'
                            : 'font-hand text-lg leading-snug text-[#3A2E35]'
                        } whitespace-pre-wrap break-words`}
                      >
                        <MentionText text={block.text} />
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Journal Editor Modal */}
      {editorOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/50 p-4">
          <div className="w-full max-w-4xl max-h-[92vh] bg-white border-2 border-[#D7CEF7] rounded-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#F2EFFE] border-b border-[#D7CEF7] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#2A1F26]">
                {editingPage ? 'Editar página journal' : 'Nueva página journal'}
              </h2>
              <button type="button" onClick={() => setEditorOpen(false)} className="p-1 text-[#6E5A65] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSave(e)} className="p-5 space-y-4 overflow-y-auto">
              {errorMsg && <p className="text-xs text-[#C0395E] bg-[#FFF0F4] px-3 py-2 rounded-lg">{errorMsg}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Título de la página"
                  className="px-3 py-2 text-sm border border-[#E5DDF5] rounded-lg"
                />
                <input
                  type="text"
                  maxLength={40}
                  value={dateLabel}
                  onChange={(e) => setDateLabel(e.target.value)}
                  placeholder="Fecha"
                  className="px-3 py-2 text-sm font-mono border border-[#E5DDF5] rounded-lg"
                />
                <select
                  value={paperTone}
                  onChange={(e) => setPaperTone(e.target.value as PaperTone)}
                  className="px-3 py-2 text-sm border border-[#E5DDF5] rounded-lg"
                >
                  <option value="dots">Papel de puntos</option>
                  <option value="lined">Papel rayado</option>
                  <option value="grid">Papel cuadriculado</option>
                  <option value="cream">Papel crema liso</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => addBlock('note')} className="px-3 py-1.5 text-xs font-semibold bg-[#FDEBF2] text-[#B84872] rounded-lg cursor-pointer">
                  + Nota numerada
                </button>
                <button type="button" onClick={() => addBlock('photo')} className="px-3 py-1.5 text-xs font-semibold bg-[#EAF4FD] text-[#356C9E] rounded-lg cursor-pointer">
                  + Recorte de foto
                </button>
                <button type="button" onClick={() => addBlock('sticker')} className="px-3 py-1.5 text-xs font-semibold bg-[#FFF9ED] text-[#A46722] rounded-lg cursor-pointer">
                  + Frase / Sticker
                </button>
              </div>

              {/* Interactive Canvas */}
              <div
                ref={canvasRef}
                className={`relative w-full h-[400px] rounded-xl border-2 border-[#D7CEF7] overflow-hidden touch-none ${PAPER_CLASS[paperTone]}`}
              >
                {blocks.map((block) => (
                  <div
                    key={block.id}
                    onPointerDown={(e) => onPointerDown(e, block)}
                    onPointerMove={onPointerMove}
                    onPointerUp={() => { dragRef.current = null; }}
                    style={{
                      left: `${block.x}%`,
                      top: `${block.y}%`,
                      width: `${block.w}%`,
                      transform: `rotate(${block.rotate}deg)`,
                      zIndex: selectedBlockId === block.id ? 20 : 1,
                    }}
                    className={`absolute rounded-xl border p-2.5 shadow-sm cursor-grab active:cursor-grabbing ${BLOCK_COLORS[block.color]} ${
                      selectedBlockId === block.id ? 'ring-2 ring-[#9B8FD9]' : ''
                    }`}
                  >
                    {block.tape && (
                      <span aria-hidden="true" className="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3.5 bg-[#F9C6D8]/85 rounded-[2px] pointer-events-none" />
                    )}
                    {block.type === 'note' && (
                      <span className="font-display font-bold text-xs text-[#9B8FD9] block mb-1">
                        {block.numberLabel}
                      </span>
                    )}
                    {block.type === 'photo' && isValidImageUrl(block.imageURL) && (
                      <img src={block.imageURL} alt="" referrerPolicy="no-referrer" className="w-full h-24 object-cover rounded mb-1 pointer-events-none" />
                    )}
                    <textarea
                      rows={block.type === 'sticker' ? 1 : 3}
                      value={block.text ?? ''}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                      onFocus={() => setSelectedBlockId(block.id)}
                      placeholder={block.type === 'photo' ? 'Pie de foto...' : 'Escribe aquí...'}
                      className="w-full bg-transparent text-sm font-hand text-[#3A2E35] resize-none focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {selBlock && (
                <div className="bg-[#FAF8FF] border border-[#E5DDF5] rounded-xl p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    {(['pink', 'lavender', 'blue', 'cream', 'mint', 'white'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateBlock(selBlock.id, { color: c })}
                        className={`w-6 h-6 rounded-full border ${BLOCK_COLORS[c]} ${selBlock.color === c ? 'ring-2 ring-[#9B8FD9]' : ''} cursor-pointer`}
                        aria-label={`Color ${c}`}
                      />
                    ))}
                    <label className="flex items-center gap-1.5">
                      <span>Ancho</span>
                      <input type="range" min={22} max={55} value={selBlock.w ?? 38} onChange={(e) => updateBlock(selBlock.id, { w: Number(e.target.value) })} />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span>Giro</span>
                      <input type="range" min={-10} max={10} value={selBlock.rotate ?? 0} onChange={(e) => updateBlock(selBlock.id, { rotate: Number(e.target.value) })} />
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input type="checkbox" checked={Boolean(selBlock.tape)} onChange={(e) => updateBlock(selBlock.id, { tape: e.target.checked })} />
                      <span>Cinta</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setBlocks((prev) => prev.filter((b) => b.id !== selBlock.id));
                        setSelectedBlockId(null);
                      }}
                      className="ml-auto text-[#C0395E] hover:underline cursor-pointer"
                    >
                      Eliminar bloque
                    </button>
                  </div>
                  {selBlock.type === 'photo' && (
                    <MediaInput
                      compact
                      label="Imagen del bloque"
                      value={selBlock.imageURL ?? ''}
                      onChange={(url) => updateBlock(selBlock.id, { imageURL: url })}
                      folder="journal"
                    />
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[#E5DDF5]">
                <button type="button" onClick={() => setEditorOpen(false)} className="px-4 py-2 text-xs text-[#6E5A65] cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#9B8FD9] hover:bg-[#8678CC] rounded-lg cursor-pointer">
                  {saving ? 'Guardando...' : 'Guardar página'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
