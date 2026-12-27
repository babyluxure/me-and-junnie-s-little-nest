import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Heart,
  Highlighter,
  Lightbulb,
  Plus,
  ScrollText,
  Settings2,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNidoUI } from '../context/NidoUIContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDateLongEs, isValidImageUrl, toMillis } from '../lib/media';
import { sendMentionNotifications } from '../lib/mentions';
import type {
  BookCoverStyle,
  BookStatus,
  SpeakerSlot,
  StoryBook,
  StoryEntry,
} from '../types';
import { MediaInput } from './MediaInput';
import { MentionTextarea } from './MentionField';
import { MentionText } from './MentionText';
import { SuggestionsPanel } from './SuggestionsPanel';

interface StoriesViewProps {
  books: StoryBook[];
  loading: boolean;
  initialBookId?: string | null;
  onClearTarget?: () => void;
}

type ReaderMode = 'book' | 'readonly';
type ReaderTextSize = 'sm' | 'md' | 'lg' | 'xl';
type ReaderFont = 'serif' | 'sans' | 'hand';
type ReaderLineHeight = 'compact' | 'comfy' | 'airy';
type ReaderPaperTone = 'white' | 'cream' | 'blush' | 'night';

interface ReaderPrefs {
  size: ReaderTextSize;
  font: ReaderFont;
  leading: ReaderLineHeight;
  paper: ReaderPaperTone;
}

const PREFS_KEY = 'nido_reader_prefs';

const DEFAULT_PREFS: ReaderPrefs = {
  size: 'md',
  font: 'serif',
  leading: 'comfy',
  paper: 'cream',
};

function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReaderPrefs>;
    return {
      size: parsed.size && ['sm', 'md', 'lg', 'xl'].includes(parsed.size) ? parsed.size : 'md',
      font: parsed.font && ['serif', 'sans', 'hand'].includes(parsed.font) ? parsed.font : 'serif',
      leading:
        parsed.leading && ['compact', 'comfy', 'airy'].includes(parsed.leading)
          ? parsed.leading
          : 'comfy',
      paper:
        parsed.paper && ['white', 'cream', 'blush', 'night'].includes(parsed.paper)
          ? parsed.paper
          : 'cream',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const COVER_OPTIONS: {
  id: BookCoverStyle;
  label: string;
  bg: string;
  ribbon: string;
  defaultSpine: string;
}[] = [
  {
    id: 'polaroid_pink',
    label: 'Polaroid rosa',
    bg: 'bg-[#FFF5F8]',
    ribbon: '#EBC8D4',
    defaultSpine: '#E8B8CA',
  },
  {
    id: 'polaroid_blue',
    label: 'Polaroid cielo',
    bg: 'bg-[#F2F7FB]',
    ribbon: '#C8DCEB',
    defaultSpine: '#BDD3E6',
  },
  {
    id: 'polaroid_cream',
    label: 'Polaroid crema',
    bg: 'bg-[#FBF8F2]',
    ribbon: '#D8CCE8',
    defaultSpine: '#DFD2EA',
  },
  {
    id: 'pastel_minimal',
    label: 'Pastel suave',
    bg: 'bg-gradient-to-br from-[#FDE7F0] via-[#FFF9FC] to-[#EAE7FB]',
    ribbon: '#E89AB6',
    defaultSpine: '#E8B4C8',
  },
  {
    id: 'photo',
    label: 'Portada llena',
    bg: 'bg-[#2A1F26]',
    ribbon: '#F2C6D8',
    defaultSpine: '#D896B2',
  },
];

const SPINE_COLORS = [
  '#E8B8CA',
  '#F2C4CE',
  '#C9DDF0',
  '#D6C8ED',
  '#CDE6DA',
  '#F5D8C1',
  '#C7B6BE',
];

const ACCENT_OPTIONS = ['#E86F9A', '#9B8FD9', '#6AA8D6', '#5FA98E', '#D98A6C', '#9E7B9B'];

const PAPER_STYLES: Record<
  ReaderPaperTone,
  {
    label: string;
    swatch: string;
    pageBg: string;
    text: string;
    muted: string;
    border: string;
    bubbleSelf: string;
    bubbleOther: string;
    quoteBg: string;
  }
> = {
  white: {
    label: 'Blanco',
    swatch: 'bg-white border-[#E5D8DF]',
    pageBg: 'bg-white',
    text: 'text-[#2A1F26]',
    muted: 'text-[#8C7481]',
    border: 'border-[#F0E2E8]',
    bubbleSelf: 'bg-[#FFF5F8] border-[#F4D3E0]',
    bubbleOther: 'bg-[#F8F7FC] border-[#E4DFF3]',
    quoteBg: 'bg-[#FDE2EC] text-[#5E2841]',
  },
  cream: {
    label: 'Crema',
    swatch: 'bg-[#FBF6EE] border-[#E6DAC8]',
    pageBg: 'bg-[#FBF7F0]',
    text: 'text-[#31261F]',
    muted: 'text-[#8E7D6F]',
    border: 'border-[#EAE0D1]',
    bubbleSelf: 'bg-[#FFF9F2] border-[#EFE0CE]',
    bubbleOther: 'bg-[#F5F2EC] border-[#E3DDD2]',
    quoteBg: 'bg-[#FDE2EC] text-[#5B2A3E]',
  },
  blush: {
    label: 'Rubor',
    swatch: 'bg-[#FFF0F5] border-[#F2CFD9]',
    pageBg: 'bg-[#FFF4F8]',
    text: 'text-[#2E2028]',
    muted: 'text-[#967384]',
    border: 'border-[#F2D8E2]',
    bubbleSelf: 'bg-white/85 border-[#F2CBD9]',
    bubbleOther: 'bg-[#F9F1FB]/85 border-[#E6D4EC]',
    quoteBg: 'bg-[#FCD8E6] text-[#5A243C]',
  },
  night: {
    label: 'Noche',
    swatch: 'bg-[#221D24] border-[#3F3542]',
    pageBg: 'bg-[#221D24]',
    text: 'text-[#EFE6EC]',
    muted: 'text-[#A896A3]',
    border: 'border-[#3A303E]',
    bubbleSelf: 'bg-[#2F2530] border-[#4A384B]',
    bubbleOther: 'bg-[#262332] border-[#3F3A52]',
    quoteBg: 'bg-[#6E344D]/75 text-[#FFE5EE]',
  },
};

function RibbonBow({ color, className = '' }: { color: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 40"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M30 20C22 10 8 6 6 15C4 23 18 25 30 20Z"
        fill={color}
        fillOpacity="0.92"
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
      <path
        d="M34 20C42 10 56 6 58 15C60 23 46 25 34 20Z"
        fill={color}
        fillOpacity="0.92"
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
      <path d="M29 22L20 38L26 35L32 23Z" fill={color} fillOpacity="0.82" />
      <path d="M35 22L44 38L38 35L32 23Z" fill={color} fillOpacity="0.82" />
      <circle cx="32" cy="20" r="4.5" fill="#FFFFFF" fillOpacity="0.9" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

function BannerAvatar({
  iconUrl,
  name,
  accent,
  size = 'md',
}: {
  iconUrl?: string;
  name: string;
  accent: string;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-9 h-9 text-xs';
  const initials = (name.trim().slice(0, 2) || '?').toUpperCase();
  if (isValidImageUrl(iconUrl)) {
    return (
      <img
        src={iconUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${dim} rounded-xl object-cover shrink-0 border-2 border-white shadow-xs bg-[#FFF5F8]`}
      />
    );
  }
  return (
    <span
      className={`${dim} rounded-xl inline-flex items-center justify-center font-display font-bold text-white shrink-0 border-2 border-white shadow-xs`}
      style={{ backgroundColor: accent || '#E86F9A' }}
    >
      {initials}
    </span>
  );
}

function BookCoverCard({
  book,
  onOpen,
  onEdit,
  isOwner,
}: {
  book: StoryBook;
  onOpen: () => void;
  onEdit: () => void;
  isOwner: boolean;
}) {
  const styleCfg =
    COVER_OPTIONS.find((c) => c.id === book.coverStyle) ?? COVER_OPTIONS[0];
  const hasPhoto = isValidImageUrl(book.coverURL);

  return (
    <div className="group flex flex-col">
      <div className="relative">
        <button
          type="button"
          onClick={onOpen}
          className={`relative w-full aspect-[3/4] rounded-r-2xl rounded-l-md overflow-hidden border border-[#EEDCE4] shadow-[0_10px_24px_-12px_rgba(42,31,38,0.28)] hover:shadow-[0_16px_30px_-14px_rgba(232,111,154,0.38)] hover:-translate-y-1 transition-all cursor-pointer text-left ${styleCfg.bg}`}
        >
          {/* Left spine strip */}
          <span
            className="absolute inset-y-0 left-0 w-4 z-10 border-r border-black/5"
            style={{ backgroundColor: book.spineColor || styleCfg.defaultSpine }}
          />
          <span
            className="absolute inset-y-0 left-4 w-2 z-10 pointer-events-none"
            style={{
              background:
                'linear-gradient(to right, rgba(42,31,38,0.08), transparent)',
            }}
          />

          {/* Magnetic clasp detail */}
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-5 h-9 rounded-l-full bg-white/90 border border-r-0 border-[#EEDCE4] shadow-xs z-20 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full border border-[#E2CCD6]" />
          </span>

          {book.coverStyle === 'photo' && hasPhoto ? (
            <>
              <img
                src={book.coverURL}
                alt={book.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover pl-3"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2A1F26]/75 via-[#2A1F26]/15 to-transparent" />
              <div className="absolute bottom-3 left-6 right-5 text-white">
                <p className="font-hand text-xl leading-tight line-clamp-2 drop-shadow-xs">
                  {book.title}
                </p>
                <p className="text-[10px] tracking-wider uppercase text-white/80 mt-0.5 truncate">
                  {book.genre || 'Historia juntos'}
                </p>
              </div>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-between pt-6 pb-5 pl-7 pr-5">
              <div className="text-center w-full">
                <p className="font-hand text-[22px] sm:text-2xl text-[#4A3B43] leading-tight line-clamp-2">
                  {book.title}
                </p>
                {book.genre && (
                  <p className="text-[10px] tracking-[0.12em] uppercase text-[#9A8490] mt-1 truncate">
                    {book.genre}
                  </p>
                )}
              </div>

              {/* Polaroid window with delicate ribbons */}
              <div className="relative w-full max-w-[138px] aspect-square bg-white p-1.5 pb-4 rounded-[4px] shadow-[0_6px_16px_-6px_rgba(42,31,38,0.18)] border border-[#F0E5EA]">
                <div className="w-full h-full overflow-hidden bg-[#F8EFF3] flex items-center justify-center">
                  {hasPhoto ? (
                    <img
                      src={book.coverURL}
                      alt={book.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 text-[#C9A4B5]">
                      <BookOpen className="w-6 h-6" />
                      <span className="font-hand text-sm">nuestro libro</span>
                    </div>
                  )}
                </div>
                <RibbonBow
                  color={styleCfg.ribbon}
                  className="absolute -top-3 -right-4 w-11 h-7 rotate-[18deg] drop-shadow-xs pointer-events-none"
                />
                <RibbonBow
                  color={styleCfg.ribbon}
                  className="absolute -bottom-2 -left-4 w-10 h-6 -rotate-[16deg] drop-shadow-xs pointer-events-none"
                />
              </div>

              <div className="flex items-center gap-1.5 text-[10px] text-[#8C7481]">
                <span className="truncate max-w-[64px]">{book.ownerBannerName}</span>
                <Heart className="w-2.5 h-2.5 text-[#E86F9A] fill-[#E86F9A] shrink-0" />
                <span className="truncate max-w-[64px]">{book.partnerBannerName}</span>
              </div>
            </div>
          )}
        </button>

        {isOwner && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            aria-label={`Editar ${book.title}`}
            className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg bg-white/90 text-[#6E5A65] hover:text-[#E86F9A] border border-[#F2DCE5] shadow-xs opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="mt-2.5 px-1 text-center">
        <button
          type="button"
          onClick={onOpen}
          className="font-display font-semibold text-sm text-[#2A1F26] hover:text-[#C84E7B] transition-colors line-clamp-1 cursor-pointer"
        >
          {book.title}
        </button>
        <p className="text-[11px] text-[#8C7481] mt-0.5">
          {book.status === 'completado' ? 'Completado' : 'En curso'}
        </p>
      </div>
    </div>
  );
}

export function StoriesView({
  books,
  loading,
  initialBookId,
  onClearTarget,
}: StoriesViewProps) {
  const { user, profile, profiles, privateAccount, updateStoryDefaults } = useAuth();
  const { openProfilePreview } = useNidoUI();
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [entries, setEntries] = useState<StoryEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);

  // Reader state
  const [readerMode, setReaderMode] = useState<ReaderMode>('book');
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turnDir, setTurnDir] = useState<'forward' | 'backward'>('forward');
  const [turnKey, setTurnKey] = useState(0);
  const [showReaderPrefs, setShowReaderPrefs] = useState(false);
  const [prefs, setPrefs] = useState<ReaderPrefs>(loadReaderPrefs);

  // Book modal state
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<StoryBook | null>(null);
  const [bTitle, setBTitle] = useState('');
  const [bSynopsis, setBSynopsis] = useState('');
  const [bGenre, setBGenre] = useState('Romance');
  const [bStatus, setBStatus] = useState<BookStatus>('en_curso');
  const [bCoverStyle, setBCoverStyle] = useState<BookCoverStyle>('polaroid_pink');
  const [bCoverUrl, setBCoverUrl] = useState('');
  const [bSpineColor, setBSpineColor] = useState(SPINE_COLORS[0]);
  const [bOwnerName, setBOwnerName] = useState('');
  const [bOwnerIcon, setBOwnerIcon] = useState('');
  const [bPartnerName, setBPartnerName] = useState('');
  const [bPartnerIcon, setBPartnerIcon] = useState('');
  const [bSaving, setBSaving] = useState(false);
  const [bError, setBError] = useState<string | null>(null);
  const [confirmDeleteBook, setConfirmDeleteBook] = useState(false);

  // Entry composer modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<StoryEntry | null>(null);
  const [eSpeakerSlot, setESpeakerSlot] = useState<SpeakerSlot>('owner');
  const [eBannerName, setEBannerName] = useState('');
  const [eBannerIcon, setEBannerIcon] = useState('');
  const [eAccent, setEAccent] = useState(ACCENT_OPTIONS[0]);
  const [eHighlightQuote, setEHighlightQuote] = useState('');
  const [eContent, setEContent] = useState('');
  const [eSaveAsDefault, setESaveAsDefault] = useState(true);
  const [eSaving, setESaving] = useState(false);
  const [eError, setEError] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);
  const [suggestionEntryId, setSuggestionEntryId] = useState<string | null>(null);

  const partnerProfile = useMemo(
    () => profiles.find((p) => p.uid !== user?.uid),
    [profiles, user?.uid]
  );

  const activeBook = useMemo(
    () => books.find((b) => b.id === activeBookId) ?? null,
    [books, activeBookId]
  );

  // Sync deep link from Home "Update news"
  useEffect(() => {
    if (initialBookId && books.some((b) => b.id === initialBookId)) {
      setActiveBookId(initialBookId);
      setSpreadIndex(0);
      onClearTarget?.();
    }
  }, [initialBookId, books, onClearTarget]);

  // Persist reader display preferences in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  // Subscribe to entries of the open book
  useEffect(() => {
    if (!activeBookId || !user) {
      setEntries([]);
      setEntriesLoading(false);
      return;
    }
    setEntriesLoading(true);
    const q = query(
      collection(db, 'storyBooks', activeBookId, 'entries'),
      where('bookId', '==', activeBookId),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StoryEntry, 'id'>),
        }));
        list.sort((a, b) => {
          if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex;
          return toMillis(a.createdAt) - toMillis(b.createdAt);
        });
        setEntries(list);
        setEntriesLoading(false);
      },
      (err) => {
        setEntriesLoading(false);
        handleFirestoreError(err, OperationType.LIST, `storyBooks/${activeBookId}/entries`);
      }
    );
    return unsub;
  }, [activeBookId, user]);

  // Each new entry starts on a new page (2 entries per spread: left & right)
  const totalSpreads = Math.max(1, Math.ceil(entries.length / 2));

  useEffect(() => {
    if (spreadIndex >= totalSpreads) {
      setSpreadIndex(Math.max(0, totalSpreads - 1));
    }
  }, [spreadIndex, totalSpreads]);

  // Arrow-key navigation inside the real book view
  useEffect(() => {
    if (!activeBook || readerMode !== 'book' || bookModalOpen || entryModalOpen) return;
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' && spreadIndex < totalSpreads - 1) {
        setTurnDir('forward');
        setSpreadIndex((s) => Math.min(totalSpreads - 1, s + 1));
        setTurnKey((k) => k + 1);
      } else if (e.key === 'ArrowLeft' && spreadIndex > 0) {
        setTurnDir('backward');
        setSpreadIndex((s) => Math.max(0, s - 1));
        setTurnKey((k) => k + 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeBook, readerMode, bookModalOpen, entryModalOpen, spreadIndex, totalSpreads]);

  function goToSpread(next: number) {
    const clamped = Math.max(0, Math.min(totalSpreads - 1, next));
    if (clamped === spreadIndex) return;
    setTurnDir(clamped > spreadIndex ? 'forward' : 'backward');
    setSpreadIndex(clamped);
    setTurnKey((k) => k + 1);
  }

  function openCreateBookModal() {
    setEditingBook(null);
    setBTitle('');
    setBSynopsis('');
    setBGenre('Romance');
    setBStatus('en_curso');
    setBCoverStyle('polaroid_pink');
    setBCoverUrl('');
    setBSpineColor(SPINE_COLORS[0]);
    setBOwnerName(
      privateAccount?.activeStoryName || profile?.displayName || 'Yo'
    );
    setBOwnerIcon(privateAccount?.activeStoryIcon || profile?.avatarURL || '');
    setBPartnerName(partnerProfile?.displayName || 'Mi pareja');
    setBPartnerIcon(partnerProfile?.avatarURL || '');
    setBError(null);
    setConfirmDeleteBook(false);
    setBookModalOpen(true);
  }

  function openEditBookModal(book: StoryBook) {
    setEditingBook(book);
    setBTitle(book.title ?? '');
    setBSynopsis(book.synopsis ?? '');
    setBGenre(book.genre ?? 'Romance');
    setBStatus(book.status ?? 'en_curso');
    setBCoverStyle(book.coverStyle ?? 'polaroid_pink');
    setBCoverUrl(book.coverURL ?? '');
    setBSpineColor(book.spineColor || SPINE_COLORS[0]);
    setBOwnerName(book.ownerBannerName ?? '');
    setBOwnerIcon(book.ownerBannerIconURL ?? '');
    setBPartnerName(book.partnerBannerName ?? '');
    setBPartnerIcon(book.partnerBannerIconURL ?? '');
    setBError(null);
    setConfirmDeleteBook(false);
    setBookModalOpen(true);
  }

  async function handleSaveBook(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const title = bTitle.trim().slice(0, 120);
    if (!title) {
      setBError('Escribe un título para el libro.');
      return;
    }
    const ownerName = bOwnerName.trim().slice(0, 60) || profile?.displayName || 'Yo';
    const partnerName = bPartnerName.trim().slice(0, 60) || 'Mi pareja';
    setBSaving(true);
    setBError(null);

    try {
      if (editingBook) {
        const patch: Record<string, unknown> = {
          title,
          synopsis: bSynopsis.trim().slice(0, 1000),
          genre: bGenre.trim().slice(0, 40),
          status: bStatus,
          coverStyle: bCoverStyle,
          spineColor: bSpineColor.slice(0, 20),
          ownerBannerName: ownerName,
          partnerBannerName: partnerName,
          updatedAt: serverTimestamp(),
        };
        if (isValidImageUrl(bCoverUrl)) patch.coverURL = bCoverUrl.trim();
        else if (editingBook.coverURL) patch.coverURL = '';
        if (isValidImageUrl(bOwnerIcon)) patch.ownerBannerIconURL = bOwnerIcon.trim();
        else if (editingBook.ownerBannerIconURL) patch.ownerBannerIconURL = '';
        if (isValidImageUrl(bPartnerIcon)) patch.partnerBannerIconURL = bPartnerIcon.trim();
        else if (editingBook.partnerBannerIconURL) patch.partnerBannerIconURL = '';
        await updateDoc(doc(db, 'storyBooks', editingBook.id), patch);
      } else {
        const payload: Record<string, unknown> = {
          visibility: 'workspace',
          ownerId: user.uid,
          title,
          synopsis: bSynopsis.trim().slice(0, 1000),
          coverStyle: bCoverStyle,
          spineColor: bSpineColor.slice(0, 20),
          genre: bGenre.trim().slice(0, 40),
          status: bStatus,
          ownerBannerName: ownerName,
          partnerBannerName: partnerName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (isValidImageUrl(bCoverUrl)) payload.coverURL = bCoverUrl.trim();
        if (isValidImageUrl(bOwnerIcon)) payload.ownerBannerIconURL = bOwnerIcon.trim();
        if (isValidImageUrl(bPartnerIcon)) payload.partnerBannerIconURL = bPartnerIcon.trim();
        const ref = await addDoc(collection(db, 'storyBooks'), payload);
        setActiveBookId(ref.id);
        setSpreadIndex(0);
      }
      setBookModalOpen(false);
    } catch (err) {
      setBError('No se pudo guardar el libro. Intenta de nuevo.');
      handleFirestoreError(err, OperationType.WRITE, 'storyBooks');
    } finally {
      setBSaving(false);
    }
  }

  async function handleDeleteBook() {
    if (!editingBook) return;
    setBSaving(true);
    try {
      await deleteDoc(doc(db, 'storyBooks', editingBook.id));
      if (activeBookId === editingBook.id) setActiveBookId(null);
      setBookModalOpen(false);
      setConfirmDeleteBook(false);
    } catch (err) {
      setBError('No se pudo eliminar el libro.');
      handleFirestoreError(err, OperationType.DELETE, `storyBooks/${editingBook.id}`);
    } finally {
      setBSaving(false);
    }
  }

  function applySlotDefaults(book: StoryBook, slot: SpeakerSlot) {
    setESpeakerSlot(slot);
    if (slot === 'owner') {
      setEBannerName(book.ownerBannerName || 'Autor 1');
      setEBannerIcon(book.ownerBannerIconURL || '');
      setEAccent(ACCENT_OPTIONS[0]);
    } else {
      setEBannerName(book.partnerBannerName || 'Autor 2');
      setEBannerIcon(book.partnerBannerIconURL || '');
      setEAccent(ACCENT_OPTIONS[1]);
    }
  }

  function openNewEntryModal() {
    if (!activeBook || !user) return;
    const mySlot: SpeakerSlot = user.uid === activeBook.ownerId ? 'owner' : 'partner';
    setEditingEntry(null);
    applySlotDefaults(activeBook, mySlot);
    setEHighlightQuote('');
    setEContent('');
    setESaveAsDefault(true);
    setEError(null);
    setEntryModalOpen(true);
  }

  function openEditEntryModal(entry: StoryEntry) {
    setEditingEntry(entry);
    setESpeakerSlot(entry.speakerSlot ?? 'owner');
    setEBannerName(entry.bannerName ?? '');
    setEBannerIcon(entry.bannerIconURL || '');
    setEAccent(entry.accentColor || ACCENT_OPTIONS[0]);
    setEHighlightQuote(entry.highlightQuote || '');
    setEContent(entry.content ?? '');
    setESaveAsDefault(false);
    setEError(null);
    setEntryModalOpen(true);
  }

  async function handleSaveEntry(e: FormEvent) {
    e.preventDefault();
    if (!activeBook || !user) return;
    const content = eContent.trim();
    if (!content) {
      setEError('Escribe el texto de la escena o entrada.');
      return;
    }
    if (content.length > 100000) {
      setEError('La entrada supera el límite de 100,000 caracteres.');
      return;
    }
    const bannerName =
      eBannerName.trim().slice(0, 60) ||
      (eSpeakerSlot === 'owner'
        ? activeBook.ownerBannerName
        : activeBook.partnerBannerName);
    const cleanIcon = isValidImageUrl(eBannerIcon) ? eBannerIcon.trim() : '';
    const cleanQuote = eHighlightQuote.trim().slice(0, 400);

    setESaving(true);
    setEError(null);

    try {
      if (editingEntry) {
        // Updating an existing entry NEVER touches past or future entries
        const patch: Record<string, unknown> = {
          speakerSlot: eSpeakerSlot,
          bannerName,
          accentColor: eAccent.slice(0, 20),
          content,
          orderIndex: editingEntry.orderIndex,
          updatedAt: serverTimestamp(),
        };
        if (cleanIcon) patch.bannerIconURL = cleanIcon;
        else if (editingEntry.bannerIconURL) patch.bannerIconURL = '';
        if (cleanQuote) patch.highlightQuote = cleanQuote;
        else if (editingEntry.highlightQuote) patch.highlightQuote = '';

        await updateDoc(
          doc(db, 'storyBooks', activeBook.id, 'entries', editingEntry.id),
          patch
        );
        await sendMentionNotifications({
          text: `${cleanQuote} ${content}`.trim(),
          senderUid: user.uid,
          senderProfile: profile,
          fallbackName: user.displayName,
          profiles,
          section: 'historias',
          sourceLabel: `Historia: ${activeBook.title.slice(0, 35)}`,
          targetId: activeBook.id,
        });
      } else {
        const nextOrder =
          entries.length > 0
            ? Math.max(...entries.map((it) => it.orderIndex)) + 1
            : 1;
        const payload: Record<string, unknown> = {
          bookId: activeBook.id,
          postedByUid: user.uid,
          speakerSlot: eSpeakerSlot,
          bannerName,
          accentColor: eAccent.slice(0, 20),
          content,
          orderIndex: nextOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanIcon) payload.bannerIconURL = cleanIcon;
        if (cleanQuote) payload.highlightQuote = cleanQuote;

        await addDoc(
          collection(db, 'storyBooks', activeBook.id, 'entries'),
          payload
        );
        await sendMentionNotifications({
          text: `${cleanQuote} ${content}`.trim(),
          senderUid: user.uid,
          senderProfile: profile,
          fallbackName: user.displayName,
          profiles,
          section: 'historias',
          sourceLabel: `Historia: ${activeBook.title.slice(0, 35)}`,
          targetId: activeBook.id,
        });

        // Save new banner name/icon as preset for FUTURE entries ONLY (past entries keep their snapshot!)
        if (eSaveAsDefault) {
          const bookPatch: Record<string, unknown> = {
            updatedAt: serverTimestamp(),
          };
          if (eSpeakerSlot === 'owner') {
            if (bannerName !== activeBook.ownerBannerName) {
              bookPatch.ownerBannerName = bannerName;
            }
            if (cleanIcon && cleanIcon !== (activeBook.ownerBannerIconURL || '')) {
              bookPatch.ownerBannerIconURL = cleanIcon;
            }
          } else {
            if (bannerName !== activeBook.partnerBannerName) {
              bookPatch.partnerBannerName = bannerName;
            }
            if (cleanIcon && cleanIcon !== (activeBook.partnerBannerIconURL || '')) {
              bookPatch.partnerBannerIconURL = cleanIcon;
            }
          }
          if (Object.keys(bookPatch).length > 1) {
            await updateDoc(doc(db, 'storyBooks', activeBook.id), bookPatch);
          }

          const viewerIsOwnSlot =
            (eSpeakerSlot === 'owner' && user.uid === activeBook.ownerId) ||
            (eSpeakerSlot === 'partner' && user.uid !== activeBook.ownerId);
          if (viewerIsOwnSlot) {
            await updateStoryDefaults(bannerName, cleanIcon);
          }
        }

        // Jump straight to the new page spread!
        const newTotal = entries.length + 1;
        const targetSpread = Math.max(0, Math.ceil(newTotal / 2) - 1);
        setTurnDir('forward');
        setSpreadIndex(targetSpread);
        setTurnKey((k) => k + 1);
      }
      setEntryModalOpen(false);
    } catch (err) {
      setEError('No se pudo publicar la entrada. Intenta de nuevo.');
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `storyBooks/${activeBook.id}/entries`
      );
    } finally {
      setESaving(false);
    }
  }

  async function handleDeleteEntry(entry: StoryEntry) {
    if (!activeBook) return;
    try {
      await deleteDoc(doc(db, 'storyBooks', activeBook.id, 'entries', entry.id));
      setConfirmDeleteEntryId(null);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `storyBooks/${activeBook.id}/entries/${entry.id}`
      );
    }
  }

  // Reader Typography Classes
  const textSizeClass: Record<ReaderTextSize, string> = {
    sm: 'text-[13.5px]',
    md: 'text-[15.5px]',
    lg: 'text-[17.5px]',
    xl: 'text-[20px]',
  };
  const fontClass: Record<ReaderFont, string> = {
    serif: 'font-serif',
    sans: 'font-sans',
    hand: 'font-hand text-[1.22em]',
  };
  const leadingClass: Record<ReaderLineHeight, string> = {
    compact: 'leading-relaxed',
    comfy: 'leading-[1.82]',
    airy: 'leading-[2.1]',
  };
  const paper = PAPER_STYLES[prefs.paper];

  // Viewer alignment helper: active user's perspective RIGHT, other participant LEFT
  function isEntryOnRight(book: StoryBook, entry: StoryEntry): boolean {
    if (!user) return entry.speakerSlot === 'owner';
    const viewerIsOwner = user.uid === book.ownerId;
    return (
      (entry.speakerSlot === 'owner' && viewerIsOwner) ||
      (entry.speakerSlot === 'partner' && !viewerIsOwner)
    );
  }

  function renderEntryCard(book: StoryBook, entry: StoryEntry, pageNumber: number, compact = false) {
    const rightSide = isEntryOnRight(book, entry);
    const canModify = user?.uid === entry.postedByUid;
    const isConfirming = confirmDeleteEntryId === entry.id;

    return (
      <article
        className={`flex flex-col h-full ${compact ? '' : 'max-w-2xl w-full'} ${
          rightSide ? 'ml-auto' : 'mr-auto'
        }`}
      >
        {/* Mini Banner identifying who writes this page/part */}
        <div
          className={`flex items-center justify-between gap-2 pb-3 mb-4 border-b ${paper.border} ${
            rightSide ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          <button
            type="button"
            onClick={() => openProfilePreview(entry.postedByUid)}
            className={`flex items-center gap-2.5 min-w-0 hover:opacity-85 transition-opacity cursor-pointer ${
              rightSide ? 'flex-row-reverse text-right' : 'flex-row text-left'
            }`}
          >
            <BannerAvatar
              iconUrl={entry.bannerIconURL}
              name={entry.bannerName}
              accent={entry.accentColor}
              size={compact ? 'sm' : 'md'}
            />
            <div className="min-w-0">
              <div
                className={`flex items-center gap-1.5 ${
                  rightSide ? 'justify-end' : 'justify-start'
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.accentColor || '#E86F9A' }}
                />
                <span className={`font-display font-semibold text-sm truncate hover:underline ${paper.text}`}>
                  {entry.bannerName}
                </span>
              </div>
              <p className={`text-[10.5px] ${paper.muted}`}>
                Página {pageNumber} · {formatDateLongEs(entry.createdAt)}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSuggestionEntryId(entry.id)}
              aria-label={canModify ? 'Ver sugerencias de edición' : 'Sugerir edición al texto'}
              title={canModify ? 'Ver sugerencias' : 'Sugerir cambio'}
              className={`p-1.5 rounded-lg hover:bg-[#FFF5E6] hover:text-[#B86A1B] transition-colors cursor-pointer ${paper.muted}`}
            >
              <Lightbulb className="w-3.5 h-3.5" />
            </button>
            {canModify && (
              <>
                {isConfirming ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleDeleteEntry(entry)}
                      className="px-2 py-1 text-[10px] font-medium bg-[#D14D72] text-white rounded-md cursor-pointer"
                    >
                      Borrar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEntryId(null)}
                      className={`px-1.5 py-1 text-[10px] rounded-md cursor-pointer ${paper.muted}`}
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditEntryModal(entry)}
                      aria-label="Editar entrada"
                      className={`p-1.5 rounded-lg hover:bg-black/5 transition-colors cursor-pointer ${paper.muted}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEntryId(entry.id)}
                      aria-label="Eliminar entrada"
                      className={`p-1.5 rounded-lg hover:text-[#D14D72] hover:bg-[#FDE2EC]/40 transition-colors cursor-pointer ${paper.muted}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Highlighted favorite line (soft pink highlight inspired by book screenshot) */}
        {entry.highlightQuote && (
          <blockquote
            className={`mb-4 px-3 py-2 rounded-lg text-[0.94em] italic ${paper.quoteBg} ${
              rightSide ? 'text-right' : 'text-left'
            }`}
          >
            “<MentionText text={entry.highlightQuote} />”
          </blockquote>
        )}

        {/* Chat-inside-a-book prose body */}
        <div
          className={`flex-1 whitespace-pre-wrap break-words ${fontClass[prefs.font]} ${textSizeClass[prefs.size]} ${leadingClass[prefs.leading]} ${paper.text} ${
            rightSide ? 'pl-3 sm:pl-6' : 'pr-3 sm:pr-6'
          }`}
        >
          <MentionText text={entry.content} />
        </div>
      </article>
    );
  }

  // --- BOOKSHELF VIEW ---
  if (!activeBook) {
    return (
      <section className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C84E7B]">
              Historias compartidas
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#2A1F26] mt-0.5">
              Nuestra estantería
            </h1>
            <p className="text-sm text-[#6E5A65] mt-1 max-w-xl">
              Cuadernos y libros escritos entre los dos, con turnos tipo chat y vista de libro abierto con páginas animadas.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateBookModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E86F9A] hover:bg-[#D45B86] text-white text-sm font-medium rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo libro</span>
          </button>
        </header>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] rounded-2xl bg-[#FBEAF0]/60 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-8">
            {books.map((book) => (
              <BookCoverCard
                key={book.id}
                book={book}
                isOwner={user?.uid === book.ownerId}
                onOpen={() => {
                  setActiveBookId(book.id);
                  setSpreadIndex(0);
                }}
                onEdit={() => openEditBookModal(book)}
              />
            ))}

            {/* "+ Nuevo libro" notebook tile */}
            <button
              type="button"
              onClick={openCreateBookModal}
              className="aspect-[3/4] rounded-r-2xl rounded-l-md border-2 border-dashed border-[#E8B8CA] bg-[#FFF9FB] hover:bg-[#FFF0F5] flex flex-col items-center justify-center gap-2.5 text-[#C84E7B] transition-colors cursor-pointer group"
            >
              <span className="w-12 h-12 rounded-full bg-white border border-[#F2DCE5] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                <Plus className="w-6 h-6" />
              </span>
              <span className="font-hand text-xl">Nuevo libro</span>
              <span className="text-[11px] text-[#8C7481] px-4 text-center">
                Crea un cuaderno para escribir juntos
              </span>
            </button>
          </div>
        )}

        {/* Create / Edit Book Modal */}
        {bookModalOpen && (
          <div className="fixed inset-0 z-50 bg-[#2A1F26]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#F2DCE5] shadow-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-[#2A1F26]">
                  {editingBook ? 'Editar libro' : 'Crear nuevo libro'}
                </h2>
                <button
                  type="button"
                  onClick={() => setBookModalOpen(false)}
                  aria-label="Cerrar"
                  className="p-1.5 text-[#8C7481] hover:text-[#2A1F26] rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={(e) => void handleSaveBook(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                    Título del libro
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={bTitle}
                    onChange={(e) => setBTitle(e.target.value)}
                    placeholder="Ej. Cartas bajo la lluvia"
                    className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                    Sinopsis breve
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={bSynopsis}
                    onChange={(e) => setBSynopsis(e.target.value)}
                    placeholder="De qué trata esta historia..."
                    className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35 resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                      Género / Etiqueta
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={bGenre}
                      onChange={(e) => setBGenre(e.target.value)}
                      placeholder="Romance, Fantasía..."
                      className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                      Estado
                    </label>
                    <select
                      value={bStatus}
                      onChange={(e) => setBStatus(e.target.value as BookStatus)}
                      className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35"
                    >
                      <option value="en_curso">En curso</option>
                      <option value="completado">Completado</option>
                    </select>
                  </div>
                </div>

                {/* Cover style selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#6E5A65]">
                    Estilo de portada
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {COVER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setBCoverStyle(opt.id);
                          setBSpineColor(opt.defaultSpine);
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          bCoverStyle === opt.id
                            ? 'bg-[#E86F9A] text-white border-[#E86F9A]'
                            : 'bg-white text-[#6E5A65] border-[#F2DCE5] hover:bg-[#FFF5F8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#6E5A65]">
                    Color del lomo
                  </label>
                  <div className="flex items-center gap-2">
                    {SPINE_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setBSpineColor(hex)}
                        aria-label={`Color ${hex}`}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                          bSpineColor === hex
                            ? 'border-[#2A1F26] scale-110'
                            : 'border-white shadow-xs'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <MediaInput
                  label="Imagen de portada (opcional)"
                  value={bCoverUrl}
                  onChange={setBCoverUrl}
                  folder="books"
                />

                {/* Default banners & icons for both participants */}
                <div className="pt-2 border-t border-[#F2DCE5] space-y-4">
                  <p className="text-xs font-semibold text-[#2A1F26]">
                    Banners e iconos predeterminados de los participantes
                  </p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="p-3 rounded-xl bg-[#FFF5F8] border border-[#F2DCE5] space-y-2.5">
                      <label className="block text-[11px] font-medium text-[#B84872]">
                        Participante 1 (quien crea el libro)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={bOwnerName}
                        onChange={(e) => setBOwnerName(e.target.value)}
                        placeholder="Nombre o personaje"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#F2DCE5] rounded-lg"
                      />
                      <MediaInput
                        value={bOwnerIcon}
                        onChange={setBOwnerIcon}
                        folder="story-icons"
                        compact
                        placeholder="URL del icono..."
                      />
                    </div>
                    <div className="p-3 rounded-xl bg-[#F5F2FC] border border-[#E2DAF5] space-y-2.5">
                      <label className="block text-[11px] font-medium text-[#6C5CB5]">
                        Participante 2 (pareja)
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={bPartnerName}
                        onChange={(e) => setBPartnerName(e.target.value)}
                        placeholder="Nombre o personaje"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E2DAF5] rounded-lg"
                      />
                      <MediaInput
                        value={bPartnerIcon}
                        onChange={setBPartnerIcon}
                        folder="story-icons"
                        compact
                        placeholder="URL del icono..."
                      />
                    </div>
                  </div>
                </div>

                {bError && (
                  <p role="alert" className="text-xs text-[#C0395E]">
                    {bError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  <div>
                    {editingBook && user?.uid === editingBook.ownerId && (
                      confirmDeleteBook ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleDeleteBook()}
                            disabled={bSaving}
                            className="px-3 py-1.5 text-xs font-medium bg-[#C0395E] text-white rounded-lg cursor-pointer"
                          >
                            Confirmar borrado
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBook(false)}
                            className="text-xs text-[#6E5A65] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBook(true)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#C0395E] hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar libro</span>
                        </button>
                      )
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setBookModalOpen(false)}
                      className="px-4 py-2 text-sm text-[#6E5A65] hover:text-[#2A1F26] rounded-xl cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={bSaving}
                      className="px-5 py-2 bg-[#E86F9A] hover:bg-[#D45B86] text-white text-sm font-medium rounded-xl cursor-pointer disabled:opacity-60"
                    >
                      {bSaving ? 'Guardando...' : editingBook ? 'Guardar cambios' : 'Crear libro'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>
    );
  }

  // --- OPEN BOOK READER VIEW ---
  const leftEntry = entries[spreadIndex * 2];
  const rightEntry = entries[spreadIndex * 2 + 1];
  const leftPageNum = spreadIndex * 2 + 1;
  const rightPageNum = spreadIndex * 2 + 2;

  return (
    <section className="space-y-4">
      {/* Reader Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F2DCE5]">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveBookId(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#6E5A65] bg-white hover:bg-[#FFF5F8] border border-[#F2DCE5] rounded-xl cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Estantería</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#2A1F26] truncate">
              {activeBook.title}
            </h1>
            <p className="text-[11px] text-[#8C7481] truncate">
              {entries.length} {entries.length === 1 ? 'página' : 'páginas'} ·{' '}
              {activeBook.ownerBannerName} &amp; {activeBook.partnerBannerName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View mode toggle: Real 2-page Book vs Read-only continuous */}
          <div className="inline-flex items-center p-0.5 bg-[#FBEAF0] rounded-xl">
            <button
              type="button"
              onClick={() => setReaderMode('book')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                readerMode === 'book'
                  ? 'bg-white text-[#2A1F26] shadow-xs'
                  : 'text-[#6E5A65] hover:text-[#2A1F26]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Libro real</span>
            </button>
            <button
              type="button"
              onClick={() => setReaderMode('readonly')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                readerMode === 'readonly'
                  ? 'bg-white text-[#2A1F26] shadow-xs'
                  : 'text-[#6E5A65] hover:text-[#2A1F26]'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>Solo lectura</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowReaderPrefs((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
              showReaderPrefs
                ? 'bg-[#2A1F26] text-white border-[#2A1F26]'
                : 'bg-white text-[#6E5A65] border-[#F2DCE5] hover:bg-[#FFF5F8]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Texto</span>
          </button>

          {user?.uid === activeBook.ownerId && (
            <button
              type="button"
              onClick={() => openEditBookModal(activeBook)}
              aria-label="Configurar libro"
              className="p-2 bg-white text-[#6E5A65] hover:text-[#E86F9A] border border-[#F2DCE5] rounded-xl cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={openNewEntryModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#E86F9A] hover:bg-[#D45B86] text-white text-xs font-medium rounded-xl shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva entrada</span>
          </button>
        </div>
      </div>

      {/* Text Display Editor Panel (inspired by e-reader settings sheet) */}
      {showReaderPrefs && (
        <div className="p-4 rounded-2xl bg-white border border-[#F2DCE5] shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#8C7481]">
              Tamaño de texto
            </span>
            <div className="flex items-center gap-1">
              {(['sm', 'md', 'lg', 'xl'] as ReaderTextSize[]).map((sz, idx) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, size: sz }))}
                  className={`flex-1 py-1.5 rounded-lg border font-serif transition-colors cursor-pointer ${
                    prefs.size === sz
                      ? 'bg-[#E86F9A] text-white border-[#E86F9A]'
                      : 'bg-[#FFF9FB] text-[#2A1F26] border-[#F2DCE5]'
                  }`}
                  style={{ fontSize: 12 + idx * 2 }}
                >
                  A
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#8C7481]">
              Tipografía
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  ['serif', 'Serif'],
                  ['sans', 'Moderna'],
                  ['hand', 'Manuscrita'],
                ] as [ReaderFont, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, font: id }))}
                  className={`flex-1 py-1.5 px-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                    prefs.font === id
                      ? 'bg-[#E86F9A] text-white border-[#E86F9A]'
                      : 'bg-[#FFF9FB] text-[#6E5A65] border-[#F2DCE5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#8C7481]">
              Interlineado
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  ['compact', 'Fino'],
                  ['comfy', 'Cómodo'],
                  ['airy', 'Amplio'],
                ] as [ReaderLineHeight, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, leading: id }))}
                  className={`flex-1 py-1.5 px-2 text-xs rounded-lg border transition-colors cursor-pointer ${
                    prefs.leading === id
                      ? 'bg-[#E86F9A] text-white border-[#E86F9A]'
                      : 'bg-[#FFF9FB] text-[#6E5A65] border-[#F2DCE5]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#8C7481]">
              Tono de papel
            </span>
            <div className="flex items-center gap-1.5">
              {(Object.keys(PAPER_STYLES) as ReaderPaperTone[]).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, paper: tone }))}
                  title={PAPER_STYLES[tone].label}
                  className={`flex-1 h-8 rounded-lg border-2 text-[10px] font-medium cursor-pointer transition-transform ${
                    PAPER_STYLES[tone].swatch
                  } ${
                    tone === 'night' ? 'text-white' : 'text-[#2A1F26]'
                  } ${
                    prefs.paper === tone
                      ? 'ring-2 ring-[#E86F9A] scale-[1.03]'
                      : ''
                  }`}
                >
                  {PAPER_STYLES[tone].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      {entriesLoading ? (
        <div className="h-[460px] rounded-2xl bg-[#FBEAF0]/60 animate-pulse" />
      ) : entries.length === 0 ? (
        <div className={`rounded-2xl border ${paper.border} ${paper.pageBg} p-12 text-center space-y-3`}>
          <BookOpen className="w-10 h-10 mx-auto text-[#E86F9A]/70" />
          <h2 className={`font-display text-lg font-semibold ${paper.text}`}>
            Este libro aún tiene páginas en blanco
          </h2>
          <p className={`text-sm max-w-md mx-auto ${paper.muted}`}>
            {activeBook.synopsis || 'Escribe la primera escena o capítulo y cada nueva entrada empezará en una nueva página.'}
          </p>
          <button
            type="button"
            onClick={openNewEntryModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#E86F9A] hover:bg-[#D45B86] text-white text-sm font-medium rounded-xl cursor-pointer mt-2"
          >
            <Plus className="w-4 h-4" />
            <span>Escribir primera página</span>
          </button>
        </div>
      ) : readerMode === 'book' ? (
        /* --- REAL HORIZONTAL 2-PAGE BOOK VIEW --- */
        <div className="space-y-4">
          <div className="flex items-start gap-2.5">
            {/* Quick jump page tabs (inspired by vertical date/chapter rail) */}
            {totalSpreads > 1 && (
              <div className="hidden md:flex flex-col gap-1.5 pt-4 shrink-0 max-h-[540px] overflow-y-auto pr-1">
                {Array.from({ length: totalSpreads }).map((_, idx) => {
                  const active = idx === spreadIndex;
                  const p1 = idx * 2 + 1;
                  const p2 = idx * 2 + 2;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => goToSpread(idx)}
                      className={`w-12 py-1.5 rounded-l-lg border text-[10px] font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E86F9A] text-white border-[#E86F9A] shadow-xs'
                          : 'bg-white text-[#8C7481] border-[#F2DCE5] hover:bg-[#FFF5F8]'
                      }`}
                    >
                      {p2 <= entries.length ? `${p1}-${p2}` : `${p1}`}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Open Book Hardcover Frame */}
            <div
              className="flex-1 book-stage rounded-2xl p-2 sm:p-3 shadow-[0_22px_50px_-24px_rgba(42,31,38,0.45)]"
              style={{ backgroundColor: activeBook.spineColor || '#E8B8CA' }}
            >
              <div
                key={turnKey}
                className={`relative grid grid-cols-1 lg:grid-cols-2 rounded-xl overflow-hidden shadow-inner min-h-[520px] ${
                  turnDir === 'forward' ? 'book-leaf-forward' : 'book-leaf-backward'
                } ${paper.pageBg}`}
              >
                {/* Center Spine Shadow on Desktop */}
                <div
                  className="hidden lg:block absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 pointer-events-none z-10"
                  style={{
                    background:
                      prefs.paper === 'night'
                        ? 'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0.42) 50%, rgba(0,0,0,0) 100%)'
                        : 'linear-gradient(to right, rgba(42,31,38,0) 0%, rgba(42,31,38,0.12) 48%, rgba(42,31,38,0.18) 50%, rgba(42,31,38,0.06) 54%, rgba(42,31,38,0) 100%)',
                  }}
                />

                {/* Left Page */}
                <div
                  className={`flex flex-col p-6 sm:p-8 lg:pr-10 border-b lg:border-b-0 lg:border-r ${paper.border} min-h-[420px] max-h-[680px] overflow-y-auto`}
                >
                  <p className={`text-center font-serif text-[11px] tracking-wide mb-5 ${paper.muted}`}>
                    {activeBook.title}
                  </p>
                  <div className="flex-1">
                    {leftEntry && renderEntryCard(activeBook, leftEntry, leftPageNum, true)}
                  </div>
                  <p className={`text-center font-mono text-[11px] tabular-nums mt-6 pt-3 border-t ${paper.border} ${paper.muted}`}>
                    {leftPageNum}
                  </p>
                </div>

                {/* Right Page */}
                <div
                  className={`flex flex-col p-6 sm:p-8 lg:pl-10 min-h-[420px] max-h-[680px] overflow-y-auto`}
                >
                  <p className={`text-center font-serif text-[11px] tracking-wide mb-5 ${paper.muted}`}>
                    {activeBook.genre || activeBook.title}
                  </p>
                  <div className="flex-1">
                    {rightEntry ? (
                      renderEntryCard(activeBook, rightEntry, rightPageNum, true)
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-3">
                        <Heart className="w-6 h-6 text-[#E86F9A]/50" />
                        <p className={`font-hand text-2xl ${paper.muted}`}>
                          Página en blanco para continuar...
                        </p>
                        <button
                          type="button"
                          onClick={openNewEntryModal}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#E86F9A] hover:bg-[#D45B86] text-white rounded-xl cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Escribir aquí</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <p className={`text-center font-mono text-[11px] tabular-nums mt-6 pt-3 border-t ${paper.border} ${paper.muted}`}>
                    {rightEntry ? rightPageNum : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Page Turn Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={spreadIndex === 0}
              onClick={() => goToSpread(spreadIndex - 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-[#F2DCE5] rounded-xl text-[#2A1F26] hover:bg-[#FFF5F8] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>

            <span className="text-xs font-mono tabular-nums text-[#8C7481]">
              Pliego {spreadIndex + 1} de {totalSpreads} · Usa las flechas ← →
            </span>

            <button
              type="button"
              disabled={spreadIndex >= totalSpreads - 1}
              onClick={() => goToSpread(spreadIndex + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-[#F2DCE5] rounded-xl text-[#2A1F26] hover:bg-[#FFF5F8] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* --- CONTINUOUS READ-ONLY CHAT-BOOK MODE --- */
        <div
          className={`rounded-2xl border ${paper.border} ${paper.pageBg} p-5 sm:p-8 space-y-6 shadow-sm`}
        >
          {entries.map((entry, idx) => {
            const rightSide = isEntryOnRight(activeBook, entry);
            return (
              <div
                key={entry.id}
                className={`p-5 rounded-2xl border ${
                  rightSide ? paper.bubbleSelf : paper.bubbleOther
                }`}
              >
                {renderEntryCard(activeBook, entry, idx + 1, false)}
              </div>
            );
          })}
        </div>
      )}

      {/* Entry Composer Modal (supports choosing sender explicitly + persistent icon snapshot) */}
      {entryModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2A1F26]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-[#F2DCE5] shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#2A1F26]">
                  {editingEntry ? 'Editar página' : 'Nueva entrada en el libro'}
                </h2>
                <p className="text-xs text-[#8C7481]">
                  Cada entrada comienza en una nueva página. Los iconos anteriores no cambian si subes uno nuevo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                aria-label="Cerrar"
                className="p-1.5 text-[#8C7481] hover:text-[#2A1F26] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEntry(e)} className="space-y-4">
              {/* Sender selector: can choose self OR the other participant */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#6E5A65]">
                  <UserCheck className="w-3.5 h-3.5 text-[#E86F9A]" />
                  <span>¿Quién envía esta entrada?</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        slot: 'owner' as SpeakerSlot,
                        label: activeBook.ownerBannerName || 'Participante 1',
                        icon: activeBook.ownerBannerIconURL,
                        isMe: user?.uid === activeBook.ownerId,
                      },
                      {
                        slot: 'partner' as SpeakerSlot,
                        label: activeBook.partnerBannerName || 'Participante 2',
                        icon: activeBook.partnerBannerIconURL,
                        isMe: user?.uid !== activeBook.ownerId,
                      },
                    ]
                  ).map((choice) => {
                    const selected = eSpeakerSlot === choice.slot;
                    return (
                      <button
                        key={choice.slot}
                        type="button"
                        onClick={() => applySlotDefaults(activeBook, choice.slot)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#FFF0F5] border-[#E86F9A] text-[#2A1F26]'
                            : 'bg-white border-[#F2DCE5] text-[#6E5A65] hover:bg-[#FFF9FB]'
                        }`}
                      >
                        <BannerAvatar
                          iconUrl={choice.icon}
                          name={choice.label}
                          accent={choice.slot === 'owner' ? '#E86F9A' : '#9B8FD9'}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{choice.label}</p>
                          <p className="text-[10px] text-[#8C7481]">
                            {choice.isMe ? 'Tu lado (derecha)' : 'Otro lado (izquierda)'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Banner Name + Icon (kept persistent until changed) */}
              <div className="p-3.5 rounded-xl bg-[#FFF9FB] border border-[#F2DCE5] space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                      Nombre del mini banner
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={eBannerName}
                      onChange={(e) => setEBannerName(e.target.value)}
                      className="w-full px-3 py-1.5 text-sm bg-white border border-[#F2DCE5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                      Color de acento
                    </label>
                    <div className="flex items-center gap-2 pt-1">
                      {ACCENT_OPTIONS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setEAccent(hex)}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            eAccent === hex ? 'border-[#2A1F26] scale-110' : 'border-white shadow-xs'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <MediaInput
                  label="Icono de esta entrada (se conserva automáticamente)"
                  value={eBannerIcon}
                  onChange={setEBannerIcon}
                  folder="story-icons"
                  compact
                  placeholder="https://... (deja igual para mantener el icono actual)"
                />

                {!editingEntry && (
                  <label className="flex items-center gap-2 text-xs text-[#6E5A65] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eSaveAsDefault}
                      onChange={(e) => setESaveAsDefault(e.target.checked)}
                      className="accent-[#E86F9A] rounded"
                    />
                    <span>
                      Recordar este nombre e icono para futuras entradas (sin cambiar las anteriores)
                    </span>
                  </label>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#6E5A65] mb-1">
                  <Highlighter className="w-3.5 h-3.5 text-[#E86F9A]" />
                  <span>Frase destacada (opcional, subrayada en rosa)</span>
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={eHighlightQuote}
                  onChange={(e) => setEHighlightQuote(e.target.value)}
                  placeholder="Una línea especial de esta escena..."
                  className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-[#6E5A65]">
                    Texto de la entrada
                  </label>
                  <span className="text-[11px] font-mono text-[#A48E99]">
                    {eContent.length.toLocaleString('es-ES')} caracteres
                  </span>
                </div>
                <MentionTextarea
                  rows={10}
                  required
                  maxLength={100000}
                  value={eContent}
                  onValueChange={setEContent}
                  placeholder="Escribe aquí tu parte de la historia... (usa @ para mencionar)"
                  className="w-full px-3.5 py-3 text-sm font-serif leading-relaxed bg-[#FFFDFB] border border-[#F2DCE5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E86F9A]/35 resize-y"
                />
              </div>

              {eError && (
                <p role="alert" className="text-xs text-[#C0395E]">
                  {eError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="px-4 py-2 text-sm text-[#6E5A65] hover:text-[#2A1F26] rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={eSaving}
                  className="px-5 py-2 bg-[#E86F9A] hover:bg-[#D45B86] text-white text-sm font-medium rounded-xl cursor-pointer disabled:opacity-60"
                >
                  {eSaving
                    ? 'Guardando...'
                    : editingEntry
                    ? 'Guardar cambios'
                    : 'Publicar en nueva página'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Book Settings Modal (when editing from inside reader) */}
      {bookModalOpen && editingBook && (
        <div className="fixed inset-0 z-50 bg-[#2A1F26]/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-[#F2DCE5] shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#2A1F26]">
                Configurar libro
              </h2>
              <button
                type="button"
                onClick={() => setBookModalOpen(false)}
                aria-label="Cerrar"
                className="p-1.5 text-[#8C7481] hover:text-[#2A1F26] rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveBook(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Título
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={bTitle}
                  onChange={(e) => setBTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#6E5A65] mb-1">
                  Sinopsis
                </label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={bSynopsis}
                  onChange={(e) => setBSynopsis(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={40}
                  value={bGenre}
                  onChange={(e) => setBGenre(e.target.value)}
                  placeholder="Género"
                  className="px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg"
                />
                <select
                  value={bStatus}
                  onChange={(e) => setBStatus(e.target.value as BookStatus)}
                  className="px-3 py-2 text-sm bg-[#FFF9FB] border border-[#F2DCE5] rounded-lg"
                >
                  <option value="en_curso">En curso</option>
                  <option value="completado">Completado</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                {COVER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBCoverStyle(opt.id)}
                    className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                      bCoverStyle === opt.id
                        ? 'bg-[#E86F9A] text-white border-[#E86F9A]'
                        : 'bg-white text-[#6E5A65] border-[#F2DCE5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <MediaInput
                label="Portada"
                value={bCoverUrl}
                onChange={setBCoverUrl}
                folder="books"
              />
              {bError && (
                <p role="alert" className="text-xs text-[#C0395E]">
                  {bError}
                </p>
              )}
              <div className="flex items-center justify-between pt-2">
                {confirmDeleteBook ? (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDeleteBook()}
                      className="px-3 py-1.5 text-xs font-medium bg-[#C0395E] text-white rounded-lg cursor-pointer"
                    >
                      Confirmar borrado
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBook(false)}
                      className="text-xs text-[#6E5A65] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteBook(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#C0395E] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar libro</span>
                  </button>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setBookModalOpen(false)}
                    className="px-4 py-2 text-sm text-[#6E5A65] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={bSaving}
                    className="px-5 py-2 bg-[#E86F9A] text-white text-sm font-medium rounded-xl cursor-pointer"
                  >
                    Guardar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Story Entry Suggestions Modal */}
      {suggestionEntryId && (() => {
        const targetEntry = entries.find((en) => en.id === suggestionEntryId);
        if (!targetEntry) return null;
        return (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#2A1F26]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-2xl border border-[#F2DCE5] shadow-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#F2DCE5]">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#B86A1B]">
                    {activeBook.title} · {targetEntry.bannerName}
                  </p>
                  <h2 className="font-display font-bold text-lg text-[#2A1F26]">
                    Sugerencias para esta página
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSuggestionEntryId(null)}
                  aria-label="Cerrar"
                  className="p-1.5 text-[#8C7481] hover:text-[#2A1F26] rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <SuggestionsPanel
                collectionPath={`storyBooks/${activeBook.id}/entries/${targetEntry.id}/suggestions`}
                parentId={targetEntry.id}
                parentAuthorId={targetEntry.postedByUid}
                currentText={targetEntry.content}
                section="historias"
                sourceLabel={`Historia: ${activeBook.title.slice(0, 30)}`}
                targetId={activeBook.id}
                title="Propuestas de cambio"
                onApplySuggestion={async (nextText) => {
                  await updateDoc(
                    doc(db, 'storyBooks', activeBook.id, 'entries', targetEntry.id),
                    {
                      content: nextText,
                      updatedAt: serverTimestamp(),
                    }
                  );
                }}
              />
            </div>
          </div>
        );
      })()}
    </section>
  );
}
