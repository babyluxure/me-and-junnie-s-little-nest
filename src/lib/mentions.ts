import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isValidImageUrl, sanitizeHandle } from './media';
import type { NavSection, UserPublicProfile } from '../types';

const MENTION_REGEX = /@([a-zA-Z0-9._-]{1,32})/g;

export function extractMentionedHandles(text: string): string[] {
  if (!text || !text.includes('@')) return [];
  const found = new Set<string>();
  let match: RegExpExecArray | null;
  MENTION_REGEX.lastIndex = 0;
  while ((match = MENTION_REGEX.exec(text)) !== null) {
    const clean = match[1].toLowerCase().replace(/[.,!?;:]+$/, '');
    if (clean.length >= 1) found.add(clean);
  }
  return Array.from(found);
}

export function findMentionedProfiles(
  text: string,
  profiles: UserPublicProfile[],
  senderUid: string
): UserPublicProfile[] {
  const handles = extractMentionedHandles(text);
  if (handles.length === 0) return [];
  const handleSet = new Set(handles);
  return profiles.filter(
    (p) => p.uid !== senderUid && handleSet.has(p.handle.toLowerCase())
  );
}

interface NotifyParams {
  text: string;
  senderUid: string;
  senderProfile: UserPublicProfile | null;
  fallbackName?: string | null;
  profiles: UserPublicProfile[];
  section: Exclude<NavSection, 'inicio'>;
  sourceLabel: string;
  targetId?: string;
}

export async function sendMentionNotifications({
  text,
  senderUid,
  senderProfile,
  fallbackName,
  profiles,
  section,
  sourceLabel,
  targetId,
}: NotifyParams): Promise<number> {
  const recipients = findMentionedProfiles(text, profiles, senderUid);
  if (recipients.length === 0) return 0;

  const senderName = (
    senderProfile?.displayName ||
    fallbackName ||
    'Alguien'
  ).slice(0, 80);
  const senderHandle = sanitizeHandle(
    senderProfile?.handle || senderName
  ).slice(0, 40);
  const excerpt = text.trim().replace(/\s+/g, ' ').slice(0, 220) || sourceLabel;

  let sent = 0;
  for (const recipient of recipients) {
    const payload: Record<string, unknown> = {
      recipientUid: recipient.uid,
      senderUid,
      senderName,
      senderHandle,
      section,
      sourceLabel: sourceLabel.slice(0, 60),
      excerpt,
      read: false,
      createdAt: serverTimestamp(),
    };
    if (isValidImageUrl(senderProfile?.avatarURL)) {
      payload.senderAvatar = senderProfile!.avatarURL.trim();
    }
    if (targetId && /^[a-zA-Z0-9_-]{1,128}$/.test(targetId)) {
      payload.targetId = targetId;
    }
    try {
      await addDoc(collection(db, 'notifications'), payload);
      sent += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'notifications');
    }
  }
  return sent;
}

interface DirectNotifyParams {
  recipientUid: string;
  senderUid: string;
  senderProfile: UserPublicProfile | null;
  fallbackName?: string | null;
  section: Exclude<NavSection, 'inicio'>;
  sourceLabel: string;
  excerpt: string;
  targetId?: string;
}

export async function sendDirectNotification({
  recipientUid,
  senderUid,
  senderProfile,
  fallbackName,
  section,
  sourceLabel,
  excerpt,
  targetId,
}: DirectNotifyParams): Promise<void> {
  if (!recipientUid || recipientUid === senderUid) return;
  const senderName = (
    senderProfile?.displayName ||
    fallbackName ||
    'Alguien'
  ).slice(0, 80);
  const senderHandle = sanitizeHandle(
    senderProfile?.handle || senderName
  ).slice(0, 40);
  const payload: Record<string, unknown> = {
    recipientUid,
    senderUid,
    senderName,
    senderHandle,
    section,
    sourceLabel: sourceLabel.slice(0, 60),
    excerpt: excerpt.trim().replace(/\s+/g, ' ').slice(0, 220) || sourceLabel,
    read: false,
    createdAt: serverTimestamp(),
  };
  if (isValidImageUrl(senderProfile?.avatarURL)) {
    payload.senderAvatar = senderProfile!.avatarURL.trim();
  }
  if (targetId && /^[a-zA-Z0-9_-]{1,128}$/.test(targetId)) {
    payload.targetId = targetId;
  }
  try {
    await addDoc(collection(db, 'notifications'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}
