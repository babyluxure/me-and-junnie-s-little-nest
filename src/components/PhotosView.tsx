import { useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { LayoutGrid, Layers, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { db, extractFriendlyErrorMessage, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDateLongEs, isValidImageUrl, makeShortId } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type { PhotoCollageItem, PhotoMode, PhotoPost, PhotoTemplate } from '../types';
import { CommentsBlock } from './CommentsBlock';
import { MediaInput } from './MediaInput';
import { MentionTextarea } from './MentionField';
import { MentionText } from './MentionText';

interface PhotosViewProps {
  posts: PhotoPost[];
  loading: boolean;
}

function renderTemplate(post: PhotoPost, onOpen: (url: string) => void) {
  const urls = post.items;
  if (urls.length === 0) return null;
  if (post.template === '1' || urls.length === 1) {
    return (
      <button type="button" onClick={() => onOpen(urls[0].url)} className="w-full max-h-[460px] rounded-xl overflow-hidden border border-[#F2DCE5] block cursor-pointer">
        <img src={urls[0].url} alt={urls[0].caption || post.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
      </button>
    );
  }
  if (post.template === '2' || urls.length === 2) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {urls.slice(0, 2).map((item) => (
          <button key={item.id} type="button" onClick={() => onOpen(item.url)} className="aspect-[4/5] rounded-xl overflow-hidden border border-[#F2DCE5] cursor-pointer">
            <img src={item.url} alt={item.caption || post.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    );
  }
  if (post.template === '1+2') {
    return (
      <div className="grid grid-cols-2 grid-rows-2 gap-2 h-80 sm:h-96">
        <button type="button" onClick={() => onOpen(urls[0].url)} className="row-span-2 rounded-xl overflow-hidden border border-[#F2DCE5] cursor-pointer">
          <img src={urls[0].url} alt={urls[0].caption || post.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </button>
        {urls.slice(1, 3).map((item) => (
          <button key={item.id} type="button" onClick={() => onOpen(item.url)} className="rounded-xl overflow-hidden border border-[#F2DCE5] cursor-pointer">
            <img src={item.url} alt={item.caption || post.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {urls.slice(0, 4).map((item) => (
        <button key={item.id} type="button" onClick={() => onOpen(item.url)} className="aspect-square rounded-xl overflow-hidden border border-[#F2DCE5] cursor-pointer">
          <img src={item.url} alt={item.caption || post.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        </button>
      ))}
    </div>
  );
}

function renderCollageCanvas(items: PhotoCollageItem[], onOpen?: (url: string) => void) {
  return (
    <div className="relative w-full h-[380px] sm:h-[460px] bg-paper-dots border border-[#EAE2E5] rounded-xl overflow-hidden">
      {/* Subtle header stamp */}
      <span className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-[#FFF9F2] border border-[#E5D8C8] text-[10px] font-mono tracking-[0.2em] text-[#7D6B5D] uppercase pointer-events-none">
        Con amor · Scrapbook
      </span>
      {items.map((item, idx) => (
        <div
          key={item.id}
          onClick={() => onOpen?.(item.url)}
          style={{
            left: `${item.x}%`,
            top: `${item.y}%`,
            width: `${item.w}%`,
            transform: `rotate(${item.rotate}deg)`,
            zIndex: idx + 1,
          }}
          className={`absolute transition-transform duration-150 ${onOpen ? 'cursor-pointer hover:scale-[1.03]' : ''} ${
            item.style === 'polaroid'
              ? 'bg-white p-2 pb-7 shadow-[0_8px_22px_-8px_rgba(42,31,38,0.28)] border border-[#ECE4E7]'
              : item.style === 'tape'
                ? 'bg-white p-1.5 shadow-md border border-[#F2DCE5]'
                : 'shadow-md rounded-lg overflow-hidden'
          }`}
        >
          {item.style === 'tape' && (
            <span
              aria-hidden="true"
              className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-4 bg-[#F9C6D8]/80 -rotate-2 rounded-[2px] shadow-xs"
            />
          )}
          <img
            src={item.url}
            alt={item.caption || 'Foto de collage'}
            referrerPolicy="no-referrer"
            className={`w-full aspect-[4/3] object-cover ${item.style === 'clean' ? 'rounded-lg' : ''}`}
          />
          {item.style === 'polaroid' && item.caption && (
            <p className="mt-1.5 text-center font-hand text-sm text-[#54404B] leading-tight truncate">
              {item.caption}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function PhotosView({ posts, loading }: PhotosViewProps) {
  const { user, profile, profiles } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Composer state
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [mode, setMode] = useState<PhotoMode>('collage');
  const [template, setTemplate] = useState<PhotoTemplate>('1+2');
  const [items, setItems] = useState<PhotoCollageItem[]>([]);
  const [tempUrl, setTempUrl] = useState('');
  const [tempCap, setTempCap] = useState('');
  const [tempStyle, setTempStyle] = useState<PhotoCollageItem['style']>('polaroid');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  function addItem(urlOverride?: string) {
    const u = (urlOverride ?? tempUrl).trim();
    if (!isValidImageUrl(u) || items.length >= 12) return;
    const offset = (items.length % 4) * 14;
    const nextItem: PhotoCollageItem = {
      id: makeShortId('ph'),
      url: u,
      caption: tempCap.trim().slice(0, 80),
      x: Math.min(60, 8 + offset),
      y: Math.min(55, 14 + (items.length % 3) * 12),
      w: items.length === 0 ? 44 : 32,
      rotate: (items.length % 2 === 0 ? -4 : 5),
      style: tempStyle,
    };
    setItems((prev) => [...prev, nextItem]);
    setSelectedItemId(nextItem.id);
    setTempUrl('');
    setTempCap('');
  }

  function onPointerDownItem(e: PointerEvent<HTMLDivElement>, item: PhotoCollageItem) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedItemId(item.id);
    draggingRef.current = {
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: item.x,
      origY: item.y,
    };
  }

  function onPointerMoveItem(e: PointerEvent<HTMLDivElement>) {
    const drag = draggingRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
    setItems((prev) =>
      prev.map((it) =>
        it.id === drag.id
          ? {
              ...it,
              x: Math.max(0, Math.min(72, drag.origX + dxPct)),
              y: Math.max(0, Math.min(68, drag.origY + dyPct)),
            }
          : it
      )
    );
  }

  function onPointerUpItem() {
    draggingRef.current = null;
  }

  function updateSelected(patch: Partial<PhotoCollageItem>) {
    if (!selectedItemId) return;
    setItems((prev) => prev.map((it) => (it.id === selectedItemId ? { ...it, ...patch } : it)));
  }

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!title.trim() || items.length === 0) {
      setErrorMsg('Añade un título y al menos una imagen.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const ref = await addDoc(collection(db, 'photoPosts'), {
        visibility: 'workspace',
        authorId: user.uid,
        authorName: (profile?.displayName || user.displayName || 'Usuario').slice(0, 80),
        title: title.trim().slice(0, 120),
        caption: caption.trim().slice(0, 2000),
        mode,
        template,
        items: items.slice(0, 12),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void sendMentionNotifications({
        text: `${title.trim()} ${caption.trim()}`,
        senderUid: user.uid,
        senderProfile: profile,
        fallbackName: user.displayName,
        profiles,
        section: 'fotos',
        sourceLabel: `Fotos: ${title.trim().slice(0, 40)}`,
        targetId: ref.id,
      });
      setTitle('');
      setCaption('');
      setItems([]);
      setComposerOpen(false);
    } catch (err) {
      setErrorMsg(extractFriendlyErrorMessage(err));
      handleFirestoreError(err, OperationType.CREATE, 'photoPosts');
    } finally {
      setSaving(false);
    }
  }

  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#F2DCE5]">
        <div>
          <p className="text-[11px] font-mono tracking-[0.18em] text-[#9A8B92] uppercase">
            Galería & Scrapbook
          </p>
          <h1 className="font-display text-3xl font-bold text-[#2A1F26]">Fotos</h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setComposerOpen(true);
            setErrorMsg(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Subir fotos / collage</span>
        </button>
      </div>

      {loading ? (
        <div className="h-72 bg-[#FFF5F8] rounded-2xl animate-pulse" />
      ) : posts.length === 0 ? (
        <div className="bg-[#FFF9FB] border border-dashed border-[#EAC5D5] rounded-2xl p-12 text-center">
          <p className="font-display font-bold text-lg text-[#2A1F26] mb-1">
            Nuestro álbum espera sus primeras fotos
          </p>
          <p className="text-sm text-[#6E5A65] max-w-md mx-auto mb-5">
            Sube recuerdos en plantillas limpias tipo red social o arma un collage libre arrastrando polaroids.
          </p>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer"
          >
            Crear primer post de fotos
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8">
          {posts.map((post) => (
            <article key={post.id} className="bg-white border border-[#F2DCE5] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#2A1F26]">
                    {post.title}
                  </h2>
                  <p className="text-xs font-mono text-[#8C6A7B] mt-0.5">
                    <button
                      type="button"
                      onClick={() => openProfilePreview(post.authorId)}
                      className="font-semibold text-[#6E4A5E] hover:underline cursor-pointer"
                    >
                      {post.authorName}
                    </button>{' '}
                    · {formatDateLongEs(post.createdAt)} ·{' '}
                    {post.mode === 'collage' ? 'Collage libre' : `Plantilla ${post.template}`}
                  </p>
                </div>
                {post.authorId === user?.uid && (
                  <button
                    type="button"
                    onClick={() => void deleteDoc(doc(db, 'photoPosts', post.id))}
                    aria-label="Eliminar álbum"
                    className="p-1.5 text-[#A48E99] hover:text-[#D14D72] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {post.mode === 'collage'
                ? renderCollageCanvas(post.items, setLightboxUrl)
                : renderTemplate(post, setLightboxUrl)}

              {post.caption && (
                <p className="text-sm text-[#4A3842] leading-relaxed whitespace-pre-wrap">
                  <MentionText text={post.caption} />
                </p>
              )}

              <CommentsBlock
                parentCollection="photoPosts"
                parentId={post.id}
                section="fotos"
                sourceLabel={`Fotos: ${post.title.slice(0, 40)}`}
                title="Comentarios"
                compact
              />
            </article>
          ))}
        </div>
      )}

      {/* Composer Modal */}
      {composerOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F26]/50 p-4">
          <div className="w-full max-w-3xl max-h-[92vh] bg-white border-2 border-[#E5BACB] rounded-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-[#FFF5F8] border-b border-[#F2DCE5] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#2A1F26]">
                Crear post fotográfico
              </h2>
              <button type="button" onClick={() => setComposerOpen(false)} className="p-1 text-[#8C6A7B] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handlePublish(e)} className="p-6 space-y-4 overflow-y-auto">
              {errorMsg && <p className="text-xs text-[#C0395E] bg-[#FFF0F4] px-3 py-2 rounded-lg">{errorMsg}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Título del momento (ej. Capítulo N° 1)"
                  className="px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
                />
                <div className="inline-flex p-1 bg-[#FBEAF0] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setMode('collage')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      mode === 'collage' ? 'bg-white text-[#2A1F26]' : 'text-[#6E5A65]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Collage libre</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('template')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                      mode === 'template' ? 'bg-white text-[#2A1F26]' : 'text-[#6E5A65]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Plantilla</span>
                  </button>
                </div>
              </div>

              {mode === 'template' && (
                <div className="flex flex-wrap gap-2">
                  {(['1', '2', '1+2', '2x2'] as PhotoTemplate[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTemplate(t)}
                      className={`px-3 py-1 text-xs font-mono rounded-lg border cursor-pointer ${
                        template === t ? 'bg-[#E86F9A] text-white border-[#E86F9A]' : 'border-[#F2DCE5] text-[#6E5A65]'
                      }`}
                    >
                      {t} fotos
                    </button>
                  ))}
                </div>
              )}

              {/* Add Photo Row */}
              <div className="bg-[#FFF9FB] border border-[#F2DCE5] rounded-xl p-4 space-y-3">
                <MediaInput
                  compact
                  label={`Añadir foto (${items.length}/12)`}
                  value={tempUrl}
                  onChange={(url) => {
                    setTempUrl(url);
                    if (url.startsWith('https://firebasestorage.googleapis.com')) {
                      addItem(url);
                    }
                  }}
                  folder="photos"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    maxLength={80}
                    value={tempCap}
                    onChange={(e) => setTempCap(e.target.value)}
                    placeholder="Pie de foto polaroid (opcional)"
                    className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                  />
                  <select
                    value={tempStyle}
                    onChange={(e) => setTempStyle(e.target.value as PhotoCollageItem['style'])}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                  >
                    <option value="polaroid">Polaroid</option>
                    <option value="tape">Con cinta washi</option>
                    <option value="clean">Sin marco</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => addItem()}
                  className="px-3.5 py-1.5 text-xs font-semibold text-[#B84872] bg-white border border-[#E5BACB] hover:bg-[#FFF0F5] rounded-lg cursor-pointer"
                >
                  + Añadir al lienzo
                </button>
              </div>

              {/* Interactive Draggable Collage Preview */}
              {mode === 'collage' && items.length > 0 && (
                <div className="space-y-3">
                  <p className="text-[11px] text-[#7D6472]">
                    Arrastra las fotos libremente para acomodarlas y pulsa una para ajustar su tamaño o rotación.
                  </p>
                  <div
                    ref={canvasRef}
                    className="relative w-full h-[360px] bg-paper-dots border-2 border-[#E5BACB] rounded-xl overflow-hidden touch-none"
                  >
                    {items.map((item, idx) => (
                      <div
                        key={item.id}
                        onPointerDown={(e) => onPointerDownItem(e, item)}
                        onPointerMove={onPointerMoveItem}
                        onPointerUp={onPointerUpItem}
                        style={{
                          left: `${item.x}%`,
                          top: `${item.y}%`,
                          width: `${item.w}%`,
                          transform: `rotate(${item.rotate}deg)`,
                          zIndex: selectedItemId === item.id ? 20 : idx + 1,
                        }}
                        className={`absolute cursor-grab active:cursor-grabbing select-none ${
                          selectedItemId === item.id ? 'ring-2 ring-[#E86F9A]' : ''
                        } ${
                          item.style === 'polaroid'
                            ? 'bg-white p-1.5 pb-6 shadow-md border border-[#ECE4E7]'
                            : item.style === 'tape'
                              ? 'bg-white p-1 shadow-md border border-[#F2DCE5]'
                              : 'rounded-lg overflow-hidden shadow-md'
                        }`}
                      >
                        <img
                          src={item.url}
                          alt={item.caption}
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover pointer-events-none"
                        />
                        {item.style === 'polaroid' && item.caption && (
                          <p className="text-center font-hand text-xs text-[#54404B] mt-1 truncate">
                            {item.caption}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {selectedItem && (
                    <div className="flex flex-wrap items-center gap-4 px-3 py-2 bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg text-xs">
                      <label className="flex items-center gap-2">
                        <span>Tamaño</span>
                        <input
                          type="range"
                          min={20}
                          max={64}
                          value={selectedItem.w ?? 32}
                          onChange={(e) => updateSelected({ w: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex items-center gap-2">
                        <span>Giro</span>
                        <input
                          type="range"
                          min={-18}
                          max={18}
                          value={selectedItem.rotate ?? 0}
                          onChange={(e) => updateSelected({ rotate: Number(e.target.value) })}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setItems((prev) => prev.filter((it) => it.id !== selectedItem.id));
                          setSelectedItemId(null);
                        }}
                        className="ml-auto text-[#C0395E] hover:underline cursor-pointer"
                      >
                        Quitar seleccionada
                      </button>
                    </div>
                  )}
                </div>
              )}

              {mode === 'template' && items.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {items.map((item) => (
                    <div key={item.id} className="relative aspect-square rounded-lg overflow-hidden border border-[#F2DCE5]">
                      <img src={item.url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
                        className="absolute top-1 right-1 p-1 bg-[#2A1F26]/70 text-white rounded-full cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <MentionTextarea
                rows={2}
                maxLength={2000}
                value={caption}
                onValueChange={setCaption}
                placeholder="Descripción o dedicatoria (usa @usuario para mencionar)..."
                wrapperClassName="w-full"
                className="w-full px-3 py-2 text-sm border border-[#F2DCE5] rounded-lg"
              />

              <div className="flex justify-end gap-2 pt-2 border-t border-[#F2DCE5]">
                <button type="button" onClick={() => setComposerOpen(false)} className="px-4 py-2 text-xs text-[#6E5A65] cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold text-white bg-[#E86F9A] hover:bg-[#D95C88] rounded-lg cursor-pointer disabled:opacity-60">
                  {saving ? 'Publicando...' : 'Publicar fotos'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1318]/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button type="button" onClick={() => setLightboxUrl(null)} className="absolute top-4 right-4 p-2 bg-white/15 text-white rounded-full cursor-pointer">
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Foto ampliada"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
