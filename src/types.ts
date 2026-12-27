import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'inicio'
  | 'blog'
  | 'feed'
  | 'fotos'
  | 'notas'
  | 'listas'
  | 'planner'
  | 'playlist'
  | 'historias'
  | 'perfil'
  | 'personalizar';

export type ThemeMode = 'light' | 'dark';
export type AvatarFrame = 'pearl' | 'pink' | 'clean';

export interface ProfileCustomLink {
  id: string;
  label: string;
  url?: string;
  icon: string;
}

export interface SectionCounts {
  feed: number;
  blog: number;
  fotos: number;
  notas: number;
  listas: number;
  planner: number;
  playlist: number;
  historias: number;
}

export interface UserPrivate {
  uid: string;
  email: string;
  activeStoryName?: string;
  activeStoryIcon?: string;
  theme: ThemeMode;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPublicProfile {
  uid: string;
  visibility: 'workspace';
  displayName: string;
  handle: string;
  avatarURL?: string;
  coverURL?: string;
  bio: string;
  quote: string;
  pronouns?: string;
  partnerLabel?: string;
  mood: string;
  moodSong?: string;
  anniversaryDate?: string;
  location?: string;
  featuredPhotos: string[];
  avatarFrame: AvatarFrame;
  customLinks?: ProfileCustomLink[];
  pinnedPlaylistId?: string;
  pinnedSpotifyUrl?: string;
  pinnedSpotifyLabel?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkspaceMeta {
  visibility: 'workspace';
  headline: string;
  featuredImageURL?: string;
  featuredCaption: string;
  activePlaylistId?: string;
  activeTrackTitle: string;
  activeTrackArtist: string;
  activeTrackUrl?: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export type FeedLayout = 'single' | 'row2' | 'grid3' | 'grid4';

export interface FeedPost {
  id: string;
  visibility: 'workspace';
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  body: string;
  images: string[];
  layout: FeedLayout;
  threadParentId?: string;
  pinned: boolean;
  likes: string[];
  savedBy?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BlogPost {
  id: string;
  visibility: 'workspace';
  authorId: string;
  authorName: string;
  title: string;
  subtitle?: string;
  kicker: string;
  coverImageURL?: string;
  body: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PhotoCollageItem {
  id: string;
  url: string;
  caption: string;
  x: number; // percentage 0-80
  y: number; // percentage 0-75
  w: number; // percentage 22-68
  rotate: number; // degrees -18 to 18
  style: 'polaroid' | 'clean' | 'tape';
}

export type PhotoMode = 'template' | 'collage';
export type PhotoTemplate = '1' | '2' | '1+2' | '2x2';

export interface PhotoPost {
  id: string;
  visibility: 'workspace';
  authorId: string;
  authorName: string;
  title: string;
  caption: string;
  mode: PhotoMode;
  template: PhotoTemplate;
  items: PhotoCollageItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PaperTone = 'lined' | 'dots' | 'grid' | 'cream';

export interface JournalBlock {
  id: string;
  type: 'note' | 'photo' | 'sticker';
  numberLabel: string;
  text: string;
  imageURL?: string;
  color: 'pink' | 'lavender' | 'blue' | 'cream' | 'mint' | 'white';
  x: number; // percentage 2-70
  y: number; // percentage 2-72
  w: number; // percentage 24-52
  rotate: number; // degrees -10 to 10
  tape: boolean;
}

export interface JournalPage {
  id: string;
  visibility: 'workspace';
  authorId: string;
  authorName: string;
  title: string;
  dateLabel: string;
  paperTone: PaperTone;
  blocks: JournalBlock[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ListEntryItem {
  id: string;
  text: string;
  done: boolean;
  note?: string;
  addedByUid?: string;
}

export type ListAccent = 'pink' | 'lavender' | 'blue' | 'mint' | 'peach';

export interface SharedList {
  id: string;
  visibility: 'workspace';
  authorId: string;
  authorName: string;
  title: string;
  category: string;
  accent: ListAccent;
  items: ListEntryItem[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type EventKind = 'cita' | 'aniversario' | 'tarea' | 'plan';

export interface PlannerEvent {
  id: string;
  visibility: 'workspace';
  authorId: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  time: string;
  kind: EventKind;
  notes: string;
  done: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  url?: string;
}

export type PlaylistProvider = 'custom' | 'spotify' | 'youtube';

export interface Playlist {
  id: string;
  visibility: 'workspace';
  authorId: string;
  authorName: string;
  title: string;
  description: string;
  coverURL?: string;
  provider: PlaylistProvider;
  externalUrl?: string;
  tracks: PlaylistTrack[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type BookCoverStyle =
  | 'photo'
  | 'polaroid_pink'
  | 'polaroid_blue'
  | 'polaroid_cream'
  | 'pastel_minimal';

export type BookStatus = 'en_curso' | 'completado';
export type SpeakerSlot = 'owner' | 'partner';

export interface StoryBook {
  id: string;
  visibility: 'workspace';
  ownerId: string;
  title: string;
  synopsis: string;
  coverURL?: string;
  coverStyle: BookCoverStyle;
  spineColor: string;
  genre: string;
  status: BookStatus;
  ownerBannerName: string;
  ownerBannerIconURL?: string;
  partnerBannerName: string;
  partnerBannerIconURL?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StoryEntry {
  id: string;
  bookId: string;
  postedByUid: string;
  speakerSlot: SpeakerSlot;
  bannerName: string;
  bannerIconURL?: string;
  accentColor: string;
  highlightQuote?: string;
  content: string;
  orderIndex: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PostComment {
  id: string;
  parentId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  body: string;
  createdAt?: Timestamp;
}

export type SuggestionMode = 'replace' | 'append';
export type SuggestionStatus = 'pendiente' | 'aprobada' | 'rechazada';

export interface TextSuggestion {
  id: string;
  parentId: string;
  parentAuthorId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  mode: SuggestionMode;
  suggestedText: string;
  note?: string;
  status: SuggestionStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UpdateNewsItem {
  id: string;
  section: NavSection;
  label: string;
  title: string;
  authorName: string;
  timestampMs: number;
  targetId?: string;
}

export interface MentionNotification {
  id: string;
  recipientUid: string;
  senderUid: string;
  senderName: string;
  senderHandle: string;
  senderAvatar?: string;
  section: Exclude<NavSection, 'inicio'>;
  sourceLabel: string;
  targetId?: string;
  excerpt: string;
  read: boolean;
  createdAt?: Timestamp;
}
