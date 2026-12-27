import { useCallback, useMemo, useState } from 'react';
import { BlogView } from './components/BlogView';
import { CustomizeView, type CustomizeTab } from './components/CustomizeView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FeedView } from './components/FeedView';
import { HomeView } from './components/HomeView';
import { ListsView } from './components/ListsView';
import { LoginView } from './components/LoginView';
import { NotebookShell } from './components/NotebookShell';
import { NotesView } from './components/NotesView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotosView } from './components/PhotosView';
import { PlannerView } from './components/PlannerView';
import { PlaylistView } from './components/PlaylistView';
import { ProfilePreviewModal } from './components/ProfilePreviewModal';
import { ProfileView } from './components/ProfileView';
import { StoriesView } from './components/StoriesView';
import { AppearanceProvider } from './context/AppearanceContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NidoUIProvider } from './context/NidoUIContext';
import { useWorkspaceCollection } from './hooks/useNidoData';
import { toMillis } from './lib/media';
import type {
  BlogPost,
  FeedPost,
  JournalPage,
  NavSection,
  PhotoPost,
  PlannerEvent,
  Playlist,
  SectionCounts,
  SharedList,
  StoryBook,
  UpdateNewsItem,
} from './types';

function WorkspaceContent({
  activeSection,
  setActiveSection,
  customizeTab,
  setCustomizeTab,
  blogTargetId,
  setBlogTargetId,
  feedTargetId,
  setFeedTargetId,
  storyTargetId,
  setStoryTargetId,
  noteTargetId,
  setNoteTargetId,
  profileTargetUid,
  setProfileTargetUid,
}: {
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  customizeTab: CustomizeTab;
  setCustomizeTab: (t: CustomizeTab) => void;
  blogTargetId: string | null;
  setBlogTargetId: (id: string | null) => void;
  feedTargetId: string | null;
  setFeedTargetId: (id: string | null) => void;
  storyTargetId: string | null;
  setStoryTargetId: (id: string | null) => void;
  noteTargetId: string | null;
  setNoteTargetId: (id: string | null) => void;
  profileTargetUid: string | null;
  setProfileTargetUid: (uid: string | null) => void;
}) {
  const { authReady, user } = useAuth();
  const uid = user?.uid;

  const blogQuery = useWorkspaceCollection<BlogPost>('blogPosts', authReady, uid, 200);
  const feedQuery = useWorkspaceCollection<FeedPost>('feedPosts', authReady, uid, 250);
  const photoQuery = useWorkspaceCollection<PhotoPost>('photoPosts', authReady, uid, 200);
  const notesQuery = useWorkspaceCollection<JournalPage>('journalPages', authReady, uid, 200);
  const listsQuery = useWorkspaceCollection<SharedList>('lists', authReady, uid, 200);
  const plannerQuery = useWorkspaceCollection<PlannerEvent>('plannerEvents', authReady, uid, 250);
  const playlistsQuery = useWorkspaceCollection<Playlist>('playlists', authReady, uid, 150);
  const storiesQuery = useWorkspaceCollection<StoryBook>('storyBooks', authReady, uid, 200);

  const syncError =
    blogQuery.error ||
    feedQuery.error ||
    photoQuery.error ||
    notesQuery.error ||
    listsQuery.error ||
    plannerQuery.error ||
    playlistsQuery.error ||
    storiesQuery.error ||
    null;

  const handleRetrySync = useCallback(() => {
    blogQuery.retry();
    feedQuery.retry();
    photoQuery.retry();
    notesQuery.retry();
    listsQuery.retry();
    plannerQuery.retry();
    playlistsQuery.retry();
    storiesQuery.retry();
  }, [
    blogQuery.retry,
    feedQuery.retry,
    photoQuery.retry,
    notesQuery.retry,
    listsQuery.retry,
    plannerQuery.retry,
    playlistsQuery.retry,
    storiesQuery.retry,
  ]);

  const handleNavigate = useCallback(
    (section: NavSection, targetId?: string) => {
      setActiveSection(section);
      if (section === 'blog' && targetId) setBlogTargetId(targetId);
      if (section === 'feed' && targetId) setFeedTargetId(targetId);
      if (section === 'historias' && targetId) setStoryTargetId(targetId);
      if (section === 'notas' && targetId) setNoteTargetId(targetId);
    },
    [setActiveSection, setBlogTargetId, setFeedTargetId, setNoteTargetId, setStoryTargetId]
  );

  const openCustomize = useCallback(
    (tab: CustomizeTab) => {
      setCustomizeTab(tab);
      setActiveSection('personalizar');
    },
    [setActiveSection, setCustomizeTab]
  );

  const sectionCounts = useMemo<SectionCounts>(
    () => ({
      feed: feedQuery.data.filter((p) => !p.threadParentId).length,
      blog: blogQuery.data.length,
      fotos: photoQuery.data.length,
      notas: notesQuery.data.length,
      listas: listsQuery.data.length,
      planner: plannerQuery.data.length,
      playlist: playlistsQuery.data.length,
      historias: storiesQuery.data.length,
    }),
    [
      blogQuery.data,
      feedQuery.data,
      listsQuery.data,
      notesQuery.data,
      photoQuery.data,
      plannerQuery.data,
      playlistsQuery.data,
      storiesQuery.data,
    ]
  );

  const updates = useMemo<UpdateNewsItem[]>(() => {
    const items: UpdateNewsItem[] = [];

    for (const post of blogQuery.data.slice(0, 6)) {
      items.push({
        id: `blog_${post.id}`,
        section: 'blog',
        label: 'BLOG',
        title: post.title,
        authorName: post.authorName,
        timestampMs: toMillis(post.createdAt),
        targetId: post.id,
      });
    }
    for (const post of feedQuery.data.filter((p) => !p.threadParentId).slice(0, 6)) {
      items.push({
        id: `feed_${post.id}`,
        section: 'feed',
        label: 'FEED',
        title: post.body.trim().slice(0, 68) || `Publicación con ${post.images.length} foto(s)`,
        authorName: post.authorName,
        timestampMs: toMillis(post.createdAt),
        targetId: post.id,
      });
    }
    for (const post of photoQuery.data.slice(0, 6)) {
      items.push({
        id: `photo_${post.id}`,
        section: 'fotos',
        label: 'FOTOS',
        title: post.title,
        authorName: post.authorName,
        timestampMs: toMillis(post.createdAt),
      });
    }
    for (const page of notesQuery.data.slice(0, 5)) {
      items.push({
        id: `note_${page.id}`,
        section: 'notas',
        label: 'NOTAS',
        title: page.title,
        authorName: page.authorName,
        timestampMs: toMillis(page.createdAt),
        targetId: page.id,
      });
    }
    for (const list of listsQuery.data.slice(0, 4)) {
      items.push({
        id: `list_${list.id}`,
        section: 'listas',
        label: 'LISTAS',
        title: list.title,
        authorName: list.authorName,
        timestampMs: toMillis(list.createdAt),
      });
    }
    for (const evt of plannerQuery.data.slice(0, 4)) {
      items.push({
        id: `evt_${evt.id}`,
        section: 'planner',
        label: 'PLAN',
        title: `${evt.title} (${evt.dateKey})`,
        authorName: 'Planner',
        timestampMs: toMillis(evt.createdAt),
      });
    }
    for (const pl of playlistsQuery.data.slice(0, 4)) {
      items.push({
        id: `pl_${pl.id}`,
        section: 'playlist',
        label: 'MÚSICA',
        title: pl.title,
        authorName: pl.authorName,
        timestampMs: toMillis(pl.createdAt),
      });
    }
    for (const book of storiesQuery.data.slice(0, 6)) {
      items.push({
        id: `book_${book.id}`,
        section: 'historias',
        label: 'LIBRO',
        title: book.title,
        authorName: `${book.ownerBannerName} & ${book.partnerBannerName}`,
        timestampMs: toMillis(book.updatedAt ?? book.createdAt),
        targetId: book.id,
      });
    }

    items.sort((a, b) => b.timestampMs - a.timestampMs);
    return items.slice(0, 10);
  }, [
    blogQuery.data,
    feedQuery.data,
    listsQuery.data,
    notesQuery.data,
    photoQuery.data,
    plannerQuery.data,
    playlistsQuery.data,
    storiesQuery.data,
  ]);

  return (
    <>
      <NotebookShell
        activeSection={activeSection}
        activeCustomizeTab={customizeTab}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec !== 'perfil') setProfileTargetUid(null);
        }}
        onOpenCustomize={openCustomize}
        syncError={syncError}
        onRetrySync={handleRetrySync}
      >
        {activeSection === 'inicio' && (
          <HomeView updates={updates} onNavigate={handleNavigate} />
        )}
        {activeSection === 'blog' && (
          <BlogView
            posts={blogQuery.data}
            loading={blogQuery.loading}
            initialPostId={blogTargetId}
            onClearTarget={() => setBlogTargetId(null)}
          />
        )}
        {activeSection === 'feed' && (
          <FeedView
            posts={feedQuery.data}
            loading={feedQuery.loading}
            playlists={playlistsQuery.data}
            sectionCounts={sectionCounts}
            initialThreadId={feedTargetId}
            onClearTarget={() => setFeedTargetId(null)}
            onEditProfile={() => openCustomize('perfil')}
            onNavigate={handleNavigate}
          />
        )}
        {activeSection === 'fotos' && (
          <PhotosView posts={photoQuery.data} loading={photoQuery.loading} />
        )}
        {activeSection === 'notas' && (
          <NotesView
            pages={notesQuery.data}
            loading={notesQuery.loading}
            initialPageId={noteTargetId}
            onClearTarget={() => setNoteTargetId(null)}
          />
        )}
        {activeSection === 'listas' && (
          <ListsView lists={listsQuery.data} loading={listsQuery.loading} />
        )}
        {activeSection === 'planner' && (
          <PlannerView events={plannerQuery.data} loading={plannerQuery.loading} />
        )}
        {activeSection === 'playlist' && (
          <PlaylistView playlists={playlistsQuery.data} loading={playlistsQuery.loading} />
        )}
        {activeSection === 'historias' && (
          <StoriesView
            books={storiesQuery.data}
            loading={storiesQuery.loading}
            initialBookId={storyTargetId}
            onClearTarget={() => setStoryTargetId(null)}
          />
        )}
        {activeSection === 'perfil' && (
          <ProfileView
            feedPosts={feedQuery.data}
            photoPosts={photoQuery.data}
            playlists={playlistsQuery.data}
            sectionCounts={sectionCounts}
            feedLoading={feedQuery.loading}
            initialUid={profileTargetUid}
            onClearInitialUid={() => setProfileTargetUid(null)}
            onEditProfile={() => openCustomize('perfil')}
            onNavigate={handleNavigate}
          />
        )}
        {activeSection === 'personalizar' && (
          <CustomizeView
            playlists={playlistsQuery.data}
            initialTab={customizeTab}
            onSavedProfile={() => setActiveSection('feed')}
          />
        )}
      </NotebookShell>

      <ProfilePreviewModal
        feedPosts={feedQuery.data}
        photoPosts={photoQuery.data}
        playlists={playlistsQuery.data}
      />
    </>
  );
}

function NidoWorkspace() {
  const [activeSection, setActiveSection] = useState<NavSection>('inicio');
  const [customizeTab, setCustomizeTab] = useState<CustomizeTab>('perfil');
  const [blogTargetId, setBlogTargetId] = useState<string | null>(null);
  const [feedTargetId, setFeedTargetId] = useState<string | null>(null);
  const [storyTargetId, setStoryTargetId] = useState<string | null>(null);
  const [noteTargetId, setNoteTargetId] = useState<string | null>(null);
  const [profileTargetUid, setProfileTargetUid] = useState<string | null>(null);

  const handleNavigate = useCallback((section: NavSection, targetId?: string) => {
    setActiveSection(section);
    if (section === 'blog' && targetId) setBlogTargetId(targetId);
    if (section === 'feed' && targetId) setFeedTargetId(targetId);
    if (section === 'historias' && targetId) setStoryTargetId(targetId);
    if (section === 'notas' && targetId) setNoteTargetId(targetId);
  }, []);

  return (
    <NidoUIProvider
      onNavigate={handleNavigate}
      onSelectProfileUid={(uid) => setProfileTargetUid(uid)}
    >
      <WorkspaceContent
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        customizeTab={customizeTab}
        setCustomizeTab={setCustomizeTab}
        blogTargetId={blogTargetId}
        setBlogTargetId={setBlogTargetId}
        feedTargetId={feedTargetId}
        setFeedTargetId={setFeedTargetId}
        storyTargetId={storyTargetId}
        setStoryTargetId={setStoryTargetId}
        noteTargetId={noteTargetId}
        setNoteTargetId={setNoteTargetId}
        profileTargetUid={profileTargetUid}
        setProfileTargetUid={setProfileTargetUid}
      />
    </NidoUIProvider>
  );
}

function AppContent() {
  const { authReady, user } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-pastel-grid gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[#E86F9A]/30 border-t-[#E86F9A] animate-spin" />
        <p className="font-hand text-2xl text-[#8F4866]">
          Abriendo nuestro pequeño nido...
        </p>
      </div>
    );
  }

  return user ? <NidoWorkspace /> : <LoginView />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppearanceProvider>
        <AuthProvider>
          <AppContent />
          <OfflineIndicator />
        </AuthProvider>
      </AppearanceProvider>
    </ErrorBoundary>
  );
}
