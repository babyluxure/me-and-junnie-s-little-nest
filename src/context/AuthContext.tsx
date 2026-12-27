import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  extractFriendlyErrorMessage,
  googleProvider,
  handleFirestoreError,
  logFirestoreError,
  OperationType,
} from '../lib/firebase';
import { isValidImageUrl, sanitizeHandle } from '../lib/media';
import type { UserPrivate, UserPublicProfile, WorkspaceMeta } from '../types';

interface AuthContextValue {
  user: User | null;
  privateAccount: UserPrivate | null;
  profile: UserPublicProfile | null;
  profiles: UserPublicProfile[];
  workspaceMeta: WorkspaceMeta | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updatePublicProfile: (patch: Partial<Omit<UserPublicProfile, 'uid' | 'visibility' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  updateStoryDefaults: (name: string, iconUrl: string) => Promise<void>;
  updateWorkspaceMeta: (patch: Partial<Omit<WorkspaceMeta, 'visibility' | 'updatedBy' | 'updatedAt'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEFAULT_META: WorkspaceMeta = {
  visibility: 'workspace',
  headline: 'Bienvenidos a nuestro pequeño nido',
  featuredCaption: 'Un rincón para guardar lo que nos hace felices.',
  activeTrackTitle: 'Elige una canción en Playlist',
  activeTrackArtist: 'our-safe-space',
  updatedBy: 'system',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [privateAccount, setPrivateAccount] = useState<UserPrivate | null>(null);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [profiles, setProfiles] = useState<UserPublicProfile[]>([]);
  const [workspaceMeta, setWorkspaceMeta] = useState<WorkspaceMeta | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const bootstrapUserDocs = useCallback(async (firebaseUser: User) => {
    const email = (firebaseUser.email ?? '').slice(0, 160);
    const fallbackName = (firebaseUser.displayName?.trim() || email.split('@')[0] || 'Usuario').slice(0, 80);
    const fallbackHandle = sanitizeHandle(email.split('@')[0] || fallbackName);
    const photoUrl = isValidImageUrl(firebaseUser.photoURL) ? firebaseUser.photoURL : undefined;

    // 1. Private account document (PII strictly isolated)
    if (email.length >= 3) {
      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          setPrivateAccount(userSnap.data() as UserPrivate);
        } else {
          const payload: Record<string, unknown> = {
            uid: firebaseUser.uid,
            email,
            theme: 'light',
            activeStoryName: fallbackName.slice(0, 60),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (photoUrl) payload.activeStoryIcon = photoUrl;
          await setDoc(userRef, payload);
          setPrivateAccount({
            uid: firebaseUser.uid,
            email,
            theme: 'light',
            activeStoryName: fallbackName.slice(0, 60),
            ...(photoUrl ? { activeStoryIcon: photoUrl } : {}),
          });
        }
      } catch (error) {
        const raw = logFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
        setAuthError(extractFriendlyErrorMessage(raw));
      }
    }

    // 2. Public couple profile (No PII) — always attempt even if private doc had an issue
    try {
      const profileRef = doc(db, 'profiles', firebaseUser.uid);
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        setProfile(profileSnap.data() as UserPublicProfile);
      } else {
        const payload: Record<string, unknown> = {
          uid: firebaseUser.uid,
          visibility: 'workspace',
          displayName: fallbackName,
          handle: fallbackHandle,
          bio: 'Guardando pequeños momentos juntos.',
          quote: 'Nuestro lugar favorito siempre.',
          mood: 'Feliz',
          moodSong: '',
          pronouns: '',
          partnerLabel: '',
          location: '',
          anniversaryDate: '',
          featuredPhotos: [],
          avatarFrame: 'pearl',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (photoUrl) payload.avatarURL = photoUrl;
        await setDoc(profileRef, payload);
        setProfile({
          uid: firebaseUser.uid,
          visibility: 'workspace',
          displayName: fallbackName,
          handle: fallbackHandle,
          bio: 'Guardando pequeños momentos juntos.',
          quote: 'Nuestro lugar favorito siempre.',
          mood: 'Feliz',
          moodSong: '',
          pronouns: '',
          partnerLabel: '',
          location: '',
          anniversaryDate: '',
          featuredPhotos: [],
          avatarFrame: 'pearl',
          ...(photoUrl ? { avatarURL: photoUrl } : {}),
        });
      }
    } catch (error) {
      const raw = logFirestoreError(error, OperationType.WRITE, `profiles/${firebaseUser.uid}`);
      setAuthError(extractFriendlyErrorMessage(raw));
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await bootstrapUserDocs(firebaseUser);
        } catch (err) {
          setAuthError(extractFriendlyErrorMessage(err));
        }
      } else {
        setPrivateAccount(null);
        setProfile(null);
        setProfiles([]);
        setWorkspaceMeta(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [bootstrapUserDocs]);

  // Real-time listener for all public profiles in the couple workspace
  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(
      collection(db, 'profiles'),
      where('visibility', '==', 'workspace'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as UserPublicProfile);
        setProfiles(list);
        const mine = list.find((p) => p.uid === user.uid);
        if (mine) setProfile(mine);
      },
      (err) => {
        const raw = logFirestoreError(err, OperationType.LIST, 'profiles');
        setAuthError(extractFriendlyErrorMessage(raw));
      }
    );
    return unsub;
  }, [authReady, user]);

  // Real-time listener for shared Home notebook metadata
  useEffect(() => {
    if (!authReady || !user) return;
    const metaRef = doc(db, 'workspaceMeta', 'home');
    const unsub = onSnapshot(
      metaRef,
      (snap) => {
        if (snap.exists()) {
          setWorkspaceMeta(snap.data() as WorkspaceMeta);
        } else {
          setWorkspaceMeta({ ...DEFAULT_META, updatedBy: user.uid });
        }
      },
      (err) => {
        if (err.code !== 'permission-denied') {
          const raw = logFirestoreError(err, OperationType.GET, 'workspaceMeta/home');
          setAuthError(extractFriendlyErrorMessage(raw));
        }
      }
    );
    return unsub;
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(extractFriendlyErrorMessage(error));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error) {
      setAuthError(extractFriendlyErrorMessage(error));
    }
  }, []);

  const updatePublicProfile = useCallback(
    async (
      patch: Partial<Omit<UserPublicProfile, 'uid' | 'visibility' | 'createdAt' | 'updatedAt'>>
    ) => {
      if (!user || !profile) return;
      const clean: Record<string, unknown> = {
        displayName: (patch.displayName ?? profile.displayName).trim().slice(0, 80) || 'Usuario',
        handle: sanitizeHandle(patch.handle ?? profile.handle),
        bio: (patch.bio ?? profile.bio).slice(0, 600),
        quote: (patch.quote ?? profile.quote).slice(0, 160),
        mood: (patch.mood ?? profile.mood).slice(0, 60),
        moodSong: (patch.moodSong ?? profile.moodSong ?? '').slice(0, 120),
        pronouns: (patch.pronouns ?? profile.pronouns ?? '').slice(0, 40),
        partnerLabel: (patch.partnerLabel ?? profile.partnerLabel ?? '').slice(0, 80),
        anniversaryDate: (patch.anniversaryDate ?? profile.anniversaryDate ?? '').slice(0, 40),
        location: (patch.location ?? profile.location ?? '').slice(0, 80),
        featuredPhotos: (patch.featuredPhotos ?? profile.featuredPhotos)
          .filter((u) => isValidImageUrl(u))
          .slice(0, 6),
        avatarFrame: patch.avatarFrame ?? profile.avatarFrame ?? 'pearl',
        updatedAt: serverTimestamp(),
      };
      if (patch.avatarURL !== undefined) {
        clean.avatarURL = isValidImageUrl(patch.avatarURL) ? patch.avatarURL.trim() : '';
      } else if (isValidImageUrl(profile.avatarURL)) {
        clean.avatarURL = profile.avatarURL.trim();
      }
      if (patch.coverURL !== undefined) {
        clean.coverURL = isValidImageUrl(patch.coverURL) ? patch.coverURL.trim() : '';
      } else if (isValidImageUrl(profile.coverURL)) {
        clean.coverURL = profile.coverURL.trim();
      }
      if (patch.customLinks !== undefined) {
        clean.customLinks = patch.customLinks
          .map((item) => {
            const label = (item.label ?? '').trim().slice(0, 60);
            const icon = (item.icon ?? '').trim().slice(0, 240) || '✨';
            const rawUrl = (item.url ?? '').trim();
            const safeUrl =
              rawUrl &&
              rawUrl.length <= 600 &&
              (rawUrl.startsWith('https://') || rawUrl.startsWith('http://'))
                ? rawUrl
                : '';
            const entry: Record<string, string> = {
              id: (item.id || `lnk_${Math.random().toString(36).slice(2, 8)}`).slice(0, 64),
              label,
              icon,
            };
            if (safeUrl) entry.url = safeUrl;
            return entry;
          })
          .filter((item) => item.label.length > 0)
          .slice(0, 8);
      } else if (profile.customLinks) {
        clean.customLinks = profile.customLinks.slice(0, 8);
      }
      if (patch.pinnedPlaylistId !== undefined) {
        clean.pinnedPlaylistId = patch.pinnedPlaylistId.trim().slice(0, 128);
      } else if (profile.pinnedPlaylistId) {
        clean.pinnedPlaylistId = profile.pinnedPlaylistId.slice(0, 128);
      }
      if (patch.pinnedSpotifyUrl !== undefined) {
        const rawSpot = patch.pinnedSpotifyUrl.trim();
        clean.pinnedSpotifyUrl =
          rawSpot && (rawSpot.startsWith('https://') || rawSpot.startsWith('http://'))
            ? rawSpot.slice(0, 600)
            : '';
      } else if (profile.pinnedSpotifyUrl) {
        clean.pinnedSpotifyUrl = profile.pinnedSpotifyUrl.slice(0, 600);
      }
      if (patch.pinnedSpotifyLabel !== undefined) {
        clean.pinnedSpotifyLabel = patch.pinnedSpotifyLabel.trim().slice(0, 100);
      } else if (profile.pinnedSpotifyLabel) {
        clean.pinnedSpotifyLabel = profile.pinnedSpotifyLabel.slice(0, 100);
      }

      try {
        await updateDoc(doc(db, 'profiles', user.uid), clean);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `profiles/${user.uid}`);
      }
    },
    [profile, user]
  );

  const updateStoryDefaults = useCallback(
    async (name: string, iconUrl: string) => {
      if (!user) return;
      const cleanName = name.trim().slice(0, 60);
      const patch: Record<string, unknown> = {
        activeStoryName: cleanName,
        updatedAt: serverTimestamp(),
      };
      if (isValidImageUrl(iconUrl)) {
        patch.activeStoryIcon = iconUrl.trim();
      }
      try {
        await updateDoc(doc(db, 'users', user.uid), patch);
        setPrivateAccount((prev) =>
          prev
            ? {
                ...prev,
                activeStoryName: cleanName,
                ...(isValidImageUrl(iconUrl) ? { activeStoryIcon: iconUrl.trim() } : {}),
              }
            : prev
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  const updateWorkspaceMeta = useCallback(
    async (
      patch: Partial<Omit<WorkspaceMeta, 'visibility' | 'updatedBy' | 'updatedAt'>>
    ) => {
      if (!user) return;
      const base = workspaceMeta ?? DEFAULT_META;
      const payload: Record<string, unknown> = {
        visibility: 'workspace',
        headline: (patch.headline ?? base.headline).slice(0, 140),
        featuredCaption: (patch.featuredCaption ?? base.featuredCaption).slice(0, 160),
        activeTrackTitle: (patch.activeTrackTitle ?? base.activeTrackTitle).slice(0, 140),
        activeTrackArtist: (patch.activeTrackArtist ?? base.activeTrackArtist).slice(0, 100),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      const featImg = patch.featuredImageURL !== undefined ? patch.featuredImageURL : base.featuredImageURL;
      if (isValidImageUrl(featImg)) payload.featuredImageURL = featImg.trim();
      const trackUrl = patch.activeTrackUrl !== undefined ? patch.activeTrackUrl : base.activeTrackUrl;
      if (isValidImageUrl(trackUrl)) payload.activeTrackUrl = trackUrl.trim();
      const plistId = patch.activePlaylistId !== undefined ? patch.activePlaylistId : base.activePlaylistId;
      if (plistId && plistId.trim().length > 0 && plistId.trim().length <= 128) {
        payload.activePlaylistId = plistId.trim();
      }

      const ref = doc(db, 'workspaceMeta', 'home');
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, payload);
        } else {
          await setDoc(ref, payload);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'workspaceMeta/home');
      }
    },
    [user, workspaceMeta]
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        privateAccount,
        profile,
        profiles,
        workspaceMeta,
        authReady,
        signingIn,
        authError,
        clearAuthError,
        signInWithGoogle,
        signOutUser,
        updatePublicProfile,
        updateStoryDefaults,
        updateWorkspaceMeta,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider.');
  return ctx;
}
