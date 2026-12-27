import { useState, type FormEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { makeShortId } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { ListAccent, SharedList } from '../types';
import { MentionInput } from './MentionField';
import { MentionText } from './MentionText';

interface ListsViewProps {
  lists: SharedList[];
  loading: boolean;
}

const ACCENT_STYLES: Record<ListAccent, string> = {
  pink: 'border-[#F2C6D8] bg-[#FFF8FB]',
  lavender: 'border-[#D7CEF7] bg-[#F8F6FF]',
  blue: 'border-[#C5DAF0] bg-[#F4F9FE]',
  mint: 'border-[#C3E6D6] bg-[#F3FBF7]',
  peach: 'border-[#F5D6C1] bg-[#FFF8F2]',
};

export function ListsView({ lists, loading }: ListsViewProps) {
  const { user, profile, profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [accent, setAccent] = useState<ListAccent>('pink');
  const [draftItems, setDraftItems] = useState<Record<string, string>>({});

  async function createList(e: FormEvent) {
    e.preventDefault();
    if (!user || !title.trim()) return;
    try {
      await addDoc(collection(db, 'lists'), {
        visibility: 'workspace',
        authorId: user.uid,
        authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
        title: title.trim().slice(0, 120),
        category: (category.trim() || 'General').slice(0, 40),
        accent,
        items: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setCategory('General');
      setModalOpen(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'lists');
    }
  }

  async function addItem(list: SharedList) {
    const text = (draftItems[list.id] ?? '').trim();
    if (!text || list.items.length >= 100 || !user) return;
    const next = [
      ...list.items,
      { id: makeShortId('li'), text: text.slice(0, 200), done: false, addedByUid: user.uid },
    ];
    try {
      await updateDoc(doc(db, 'lists', list.id), { items: next, updatedAt: serverTimestamp() });
      if (user) {
        void sendMentionNotifications({
          text,
          senderUid: user.uid,
          senderProfile: profile,
          fallbackName: user.displayName,
          profiles,
          section: 'listas',
          sourceLabel: `Lista: ${list.title.slice(0, 40)}`,
          targetId: list.id,
        });
      }
      setDraftItems((prev) => ({ ...prev, [list.id]: '' }));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lists/${list.id}`);
    }
  }

  async function toggleItem(list: SharedList, itemId: string) {
    const next = list.items.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it));
    try {
      await updateDoc(doc(db, 'lists', list.id), { items: next, updatedAt: serverTimestamp() });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lists/${list.id}`);
    }
  }

  async function removeItem(list: SharedList, itemId: string) {
    const target = list.items.find((it) => it.id === itemId);
    if (!target || !user) return;
    const itemOwner = target.addedByUid || list.authorId;
    if (itemOwner !== user.uid) return;
    const next = list.items.filter((it) => it.id !== itemId);
    try {
      await updateDoc(doc(db, 'lists', list.id), { items: next, updatedAt: serverTimestamp() });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lists/${list.id}`);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#F2DCE5]">
        <div>
          <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase">
            Colecciones compartidas
          </p>
          <h1 className="font-display text-3xl font-bold text-[#2A1F26]">Listas</h1>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva lista</span>
        </button>
      </div>

      {loading ? (
        <div className="h-48 bg-[#FFF5F8] rounded-2xl animate-pulse" />
      ) : lists.length === 0 ? (
        <div className="bg-[#FFF9FB] border border-dashed border-[#EAC5D5] rounded-2xl p-12 text-center">
          <p className="font-display font-bold text-lg text-[#2A1F26] mb-1">
            Sin listas todavía
          </p>
          <p className="text-sm text-[#6E5A65] max-w-md mx-auto mb-5">
            Crea listas de películas pendientes, cafés por visitar, ideas de regalos, metas o viajes.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
          >
            Crear primera lista
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {lists.map((list) => {
            const doneCount = list.items.filter((i) => i.done).length;
            return (
              <section
                key={list.id}
                className={`rounded-2xl border-2 p-5 space-y-3 ${ACCENT_STYLES[list.accent]}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#7D6472]">
                      {list.category} · {doneCount}/{list.items.length} ·{' '}
                      <button
                        type="button"
                        onClick={() => openProfilePreview(list.authorId)}
                        className="hover:underline cursor-pointer normal-case font-semibold"
                      >
                        {list.authorName}
                      </button>
                    </p>
                    <h2 className="font-display font-bold text-lg text-[#2A1F26]">
                      {list.title}
                    </h2>
                  </div>
                  {list.authorId === user?.uid && (
                    <button
                      type="button"
                      onClick={() => void deleteDoc(doc(db, 'lists', list.id))}
                      aria-label="Eliminar lista"
                      className="p-1 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <ul className="space-y-2">
                  {list.items.map((item) => {
                    const canDeleteItem = (item.addedByUid || list.authorId) === user?.uid;
                    return (
                      <li key={item.id} className="flex items-start gap-2.5 group">
                        <button
                          type="button"
                          onClick={() => void toggleItem(list, item.id)}
                          aria-label={item.done ? 'Desmarcar elemento' : 'Marcar como realizado'}
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                            item.done
                              ? 'bg-[#E86F9A] border-[#E86F9A] text-white'
                              : 'bg-white border-[#D6BFC9]'
                          }`}
                        >
                          {item.done && <Check className="w-3 h-3" strokeWidth={2.8} />}
                        </button>
                        <span
                          className={`flex-1 text-sm leading-snug ${
                            item.done ? 'line-through text-[#9A8490]' : 'text-[#2A1F26]'
                          }`}
                        >
                          <MentionText text={item.text} />
                        </span>
                        {canDeleteItem && (
                          <button
                            type="button"
                            onClick={() => void removeItem(list, item.id)}
                            aria-label="Quitar elemento propio"
                            title="Quitar"
                            className="opacity-60 hover:opacity-100 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void addItem(list);
                  }}
                  className="flex gap-2 pt-2 border-t border-black/5"
                >
                  <MentionInput
                    value={draftItems[list.id] ?? ''}
                    onValueChange={(val) => setDraftItems((prev) => ({ ...prev, [list.id]: val }))}
                    maxLength={200}
                    placeholder="Añadir elemento (usa @usuario)..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#EADAE2] rounded-lg"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-semibold bg-[#2A1F26] text-white rounded-lg cursor-pointer"
                  >
                    +
                  </button>
                </form>
              </section>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/45 p-4">
          <div className="w-full max-w-sm bg-white border-2 border-[#E5BACB] rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#FFF5F8] border-b border-[#F2DCE5] flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#2A1F26]">Nueva lista</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#8C6A7B] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void createList(e)} className="p-5 space-y-4">
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Películas para ver juntos"
                className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
              />
              <input
                type="text"
                maxLength={40}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Categoría (Cine, Viajes, Deseos...)"
                className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
              />
              <div className="flex gap-2">
                {(['pink', 'lavender', 'blue', 'mint', 'peach'] as ListAccent[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAccent(c)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${ACCENT_STYLES[c]} ${
                      accent === c ? 'ring-2 ring-[#2A1F26]' : ''
                    }`}
                  />
                ))}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs text-[#6E5A65] cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-[#E86F9A] rounded-lg cursor-pointer">
                  Crear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
