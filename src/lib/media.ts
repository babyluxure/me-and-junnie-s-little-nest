import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from './firebase';

export const ALLOWED_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5MB

export function isValidImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.length === 0 || trimmed.length > 600) return false;
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/');
}

export async function uploadImageToStorage(
  file: File,
  folder: string,
  uid: string
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Por favor selecciona un archivo de imagen (JPG, PNG, WebP o GIF).');
  }
  if (file.size > ALLOWED_IMAGE_MAX_BYTES) {
    throw new Error('La imagen supera los 5 MB permitidos.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);
  const path = `nido/${uid}/${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export function getSpotifyEmbedUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (!parsed.hostname.includes('open.spotify.com')) return null;
    const path = parsed.pathname.replace(/^\/embed/, '');
    if (
      path.startsWith('/track/') ||
      path.startsWith('/playlist/') ||
      path.startsWith('/album/')
    ) {
      return `https://open.spotify.com/embed${path}?utm_source=generator&theme=0`;
    }
    return null;
  } catch {
    return null;
  }
}

export function getYouTubeEmbedUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const listId = parsed.searchParams.get('list');
      if (listId && parsed.pathname.includes('/playlist')) {
        return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}`;
      }
      const videoId = parsed.searchParams.get('v');
      if (videoId) {
        return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return rawUrl.trim();
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function getMediaEmbedUrl(rawUrl?: string | null): { type: 'spotify' | 'youtube'; src: string } | null {
  const spotify = getSpotifyEmbedUrl(rawUrl);
  if (spotify) return { type: 'spotify', src: spotify };
  const yt = getYouTubeEmbedUrl(rawUrl);
  if (yt) return { type: 'youtube', src: yt };
  return null;
}

export function formatRelativeEs(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Ahora';
  const date = ts.toDate();
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} h`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} d`;
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

export function formatDateLongEs(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') {
    return new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  return ts.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function toMillis(ts?: { toMillis?: () => number } | null): number {
  if (!ts || typeof ts.toMillis !== 'function') return Date.now();
  return ts.toMillis();
}

export function makeShortId(prefix = 'item'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeHandle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32) || 'nido';
}
