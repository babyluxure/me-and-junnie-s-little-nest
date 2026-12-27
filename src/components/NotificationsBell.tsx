import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { useNidoUI } from '../context/NidoUIContext';
import { formatRelativeEs } from '../lib/media';
import { Avatar } from './Avatar';

export function NotificationsBell() {
  const {
    notifications,
    unreadCount,
    markAllNotificationsRead,
    deleteNotification,
    openNotification,
  } = useNidoUI();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notificaciones${unreadCount > 0 ? ` (${unreadCount} sin leer)` : ''}`}
        title="Notificaciones y menciones"
        className="relative p-1.5 text-white hover:bg-white/20 rounded-md cursor-pointer transition-colors shrink-0"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#2A1F26] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums border border-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Centro de notificaciones"
          className="fixed sm:absolute right-2 sm:right-0 top-12 sm:top-full sm:mt-2 w-[calc(100vw-1rem)] sm:w-80 max-h-[70vh] bg-white border-[2.5px] border-[#2A1F26] rounded-2xl shadow-2xl flex flex-col overflow-hidden z-50 text-[#2A1F26]"
        >
          <div className="px-4 py-2.5 bg-[#FFF5F8] border-b border-[#F2DCE5] flex items-center justify-between gap-2">
            <span className="font-display font-bold text-xs text-[#2A1F26]">
              Menciones ({unreadCount} nuevas)
            </span>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  title="Marcar todas como leídas"
                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#B84872] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Leer todo</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar notificaciones"
                className="p-0.5 text-[#8C6A7B] hover:text-[#2A1F26] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-[#F5E8EE]">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-[#8C6A7B]">
                No tienes menciones todavía. Usa <span className="font-mono font-semibold">@usuario</span> en cualquier post, blog, nota o historia.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-3.5 py-3 flex items-start gap-2.5 transition-colors ${
                    n.read ? 'bg-white' : 'bg-[#FFF5F8]'
                  }`}
                >
                  <Avatar name={n.senderName} src={n.senderAvatar} size="sm" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      void openNotification(n);
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <p className="text-xs text-[#2A1F26] leading-snug">
                      <span className="font-bold">{n.senderName}</span>{' '}
                      <span className="font-mono text-[10.5px] text-[#8C6A7B]">
                        @{n.senderHandle}
                      </span>{' '}
                      te mencionó en{' '}
                      <span className="font-bold text-[#C9487A]">{n.sourceLabel}</span>
                    </p>
                    <p className="text-[11px] text-[#5C4752] line-clamp-2 mt-0.5">
                      {n.excerpt}
                    </p>
                    <p className="text-[10px] font-mono text-[#9A8892] mt-1">
                      {formatRelativeEs(n.createdAt)}
                      {!n.read && (
                        <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-[#E86F9A] align-middle" />
                      )}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteNotification(n.id)}
                    aria-label="Eliminar notificación"
                    className="p-1 text-[#A48E99] hover:text-[#D14D72] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
