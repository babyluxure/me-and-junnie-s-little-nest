import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import { db, handleFirestoreError, logFirestoreError, OperationType } from '../lib/firebase';
import { toMillis } from '../lib/media';
import type { MentionNotification, NavSection, UserPublicProfile } from '../types';

interface NidoUIContextValue {
  previewProfile: UserPublicProfile | null;
  openProfilePreview: (target: UserPublicProfile | string | null | undefined) => void;
  closeProfilePreview: () => void;
  openFullProfile: (uid: string) => void;
  appearanceOpen: boolean;
  setAppearanceOpen: (open: boolean) => void;
  notifications: MentionNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  navigateTo: (section: NavSection, targetId?: string) => void;
  openNotification: (notif: MentionNotification) => Promise<void>;
}

const NidoUIContext = createContext<NidoUIContextValue | null>(null);

interface NidoUIProviderProps {
  children: React.ReactNode;
  onNavigate: (section: NavSection, targetId?: string) => void;
  onSelectProfileUid: (uid: string) => void;
}

export function NidoUIProvider({
  children,
  onNavigate,
  onSelectProfileUid,
}: NidoUIProviderProps) {
  const { authReady, user, profiles } = useAuth();
  const [previewProfile, setPreviewProfile] = useState<UserPublicProfile | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [notifications, setNotifications] = useState<MentionNotification[]>([]);
  const [liveToast, setLiveToast] = useState<MentionNotification | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const hydratedRef = useRef(false);

  // Real-time listener for @mention notifications addressed to the active user
  useEffect(() => {
    if (!authReady || !user) {
      setNotifications([]);
      seenIdsRef.current.clear();
      hydratedRef.current = false;
      return;
    }

    const q = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', user.uid),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MentionNotification, 'id'>),
        }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setNotifications(list);

        if (!hydratedRef.current) {
          for (const n of list) seenIdsRef.current.add(n.id);
          hydratedRef.current = true;
        } else {
          const fresh = list.find((n) => !n.read && !seenIdsRef.current.has(n.id));
          for (const n of list) seenIdsRef.current.add(n.id);
          if (fresh) {
            setLiveToast(fresh);
            window.setTimeout(() => {
              setLiveToast((curr) => (curr?.id === fresh.id ? null : curr));
            }, 5500);
          }
        }
      },
      (err) => {
        logFirestoreError(err, OperationType.LIST, 'notifications');
      }
    );

    return unsub;
  }, [authReady, user]);

  const openProfilePreview = useCallback(
    (target: UserPublicProfile | string | null | undefined) => {
      if (!target) return;
      if (typeof target !== 'string') {
        setPreviewProfile(target);
        return;
      }
      const clean = target.replace(/^@/, '').trim().toLowerCase();
      const found =
        profiles.find((p) => p.uid === target) ??
        profiles.find((p) => p.handle.toLowerCase() === clean) ??
        profiles.find((p) => p.displayName.toLowerCase() === clean) ??
        null;
      if (found) setPreviewProfile(found);
    },
    [profiles]
  );

  const closeProfilePreview = useCallback(() => setPreviewProfile(null), []);

  const openFullProfile = useCallback(
    (uid: string) => {
      setPreviewProfile(null);
      onSelectProfileUid(uid);
      onNavigate('perfil');
    },
    [onNavigate, onSelectProfileUid]
  );

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    for (const n of unread) {
      try {
        await updateDoc(doc(db, 'notifications', n.id), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `notifications/${n.id}`);
      }
    }
  }, [notifications]);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
    }
  }, []);

  const openNotification = useCallback(
    async (notif: MentionNotification) => {
      if (!notif.read) {
        void markNotificationRead(notif.id);
      }
      setLiveToast(null);
      onNavigate(notif.section, notif.targetId);
    },
    [markNotificationRead, onNavigate]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NidoUIContext.Provider
      value={{
        previewProfile,
        openProfilePreview,
        closeProfilePreview,
        openFullProfile,
        appearanceOpen,
        setAppearanceOpen,
        notifications,
        unreadCount,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        navigateTo: onNavigate,
        openNotification,
      }}
    >
      {children}

      {/* Gentle real-time toast when someone mentions you */}
      {liveToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-[75] max-w-xs w-[calc(100vw-2rem)] bg-white border-2 border-[#2A1F26] rounded-2xl shadow-xl p-3.5 flex items-start gap-2.5"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#2A1F26]">
              @{liveToast.senderHandle} te mencionó
            </p>
            <p className="text-[11px] font-semibold text-[#D94D81]">
              En {liveToast.sourceLabel}
            </p>
            <p className="text-[11px] text-[#5C4752] line-clamp-2 mt-0.5">
              {liveToast.excerpt}
            </p>
            <button
              type="button"
              onClick={() => void openNotification(liveToast)}
              className="mt-1.5 text-[11px] font-bold text-[#2A1F26] underline cursor-pointer"
            >
              Ir a ver →
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label="Cerrar aviso"
            className="text-xs text-[#8C6A7B] hover:text-[#2A1F26] cursor-pointer px-1"
          >
            ✕
          </button>
        </div>
      )}
    </NidoUIContext.Provider>
  );
}

export function useNidoUI() {
  const ctx = useContext(NidoUIContext);
  if (!ctx) throw new Error('useNidoUI debe usarse dentro de NidoUIProvider.');
  return ctx;
}
