import { useCallback, useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db, extractFriendlyErrorMessage, logFirestoreError, OperationType } from '../lib/firebase';
import { toMillis } from '../lib/media';
import type { PostComment, TextSuggestion } from '../types';

export function useWorkspaceCollection<T extends { id: string; createdAt?: { toMillis?: () => number } }>(
  collectionName: string,
  authReady: boolean,
  uid: string | undefined,
  maxDocs = 200,
  enabled = true
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const retry = useCallback(() => {
    setRetryCount((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!authReady || !uid || !enabled) {
      if (!enabled) setLoading(false);
      else setData([]);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const q = query(
      collection(db, collectionName),
      where('visibility', '==', 'workspace'),
      limit(maxDocs)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<T, 'id'>),
        })) as T[];
        docs.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setData(docs);
        setError(null);
        setLoading(false);
      },
      (err) => {
        const raw = logFirestoreError(err, OperationType.LIST, collectionName);
        setError(extractFriendlyErrorMessage(raw));
        setLoading(false);
      }
    );

    return unsub;
  }, [authReady, collectionName, enabled, maxDocs, retryCount, uid]);

  return { data, loading, error, retry };
}

export type CommentParentCollection = 'feedPosts' | 'blogPosts' | 'photoPosts' | 'playlists';

export function useComments(
  parentCollection: CommentParentCollection,
  parentId: string | null,
  authReady: boolean,
  uid: string | undefined
) {
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid || !parentId) {
      setComments([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const path = `${parentCollection}/${parentId}/comments`;
    const q = query(
      collection(db, parentCollection, parentId, 'comments'),
      where('parentId', '==', parentId),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PostComment, 'id'>),
        }));
        list.sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
        setComments(list);
        setError(null);
        setLoading(false);
      },
      (err) => {
        const raw = logFirestoreError(err, OperationType.LIST, path);
        setError(extractFriendlyErrorMessage(raw));
        setLoading(false);
      }
    );

    return unsub;
  }, [authReady, parentCollection, parentId, uid]);

  return { comments, loading, error };
}

export function useSuggestions(
  collectionPath: string | null,
  parentId: string | null,
  authReady: boolean,
  uid: string | undefined
) {
  const [suggestions, setSuggestions] = useState<TextSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid || !collectionPath || !parentId) {
      setSuggestions([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const q = query(
      collection(db, collectionPath),
      where('parentId', '==', parentId),
      limit(100)
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TextSuggestion, 'id'>),
        }));
        list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setSuggestions(list);
        setError(null);
        setLoading(false);
      },
      (err) => {
        const raw = logFirestoreError(err, OperationType.LIST, collectionPath);
        setError(extractFriendlyErrorMessage(raw));
        setLoading(false);
      }
    );

    return unsub;
  }, [authReady, collectionPath, parentId, uid]);

  return { suggestions, loading, error };
}
