import { useEffect, useState, useRef, useCallback } from 'react';
import { Bell, BellOff, Trash2, CheckCheck } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { readNotificationPreferences, type NotificationPreferences } from './SettingsMenu';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  link: string | null;
}

export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [preferences, setPreferences] = useState<NotificationPreferences>(readNotificationPreferences);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      console.error('Notifications could not be loaded:', error.message);
      setLoadError('Notifications are not available yet. Please run the notification SQL setup.');
      return;
    }
    setLoadError('');
    setNotifications(data || []);
  }, [user]);

  useEffect(() => {
    const syncPreferences = () => setPreferences(readNotificationPreferences());
    window.addEventListener('storage', syncPreferences);
    window.addEventListener('skillbridge-notification-preferences-changed', syncPreferences);
    return () => {
      window.removeEventListener('storage', syncPreferences);
      window.removeEventListener('skillbridge-notification-preferences-changed', syncPreferences);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    fetchNotifications();

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, () => fetchNotifications())
      .subscribe();

    // Fallback refresh keeps the bell current if Realtime is not enabled.
    const refresh = window.setInterval(fetchNotifications, 15000);
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(refresh);
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(channel);
    };
  }, [user, fetchNotifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    const { error } = await supabase.from('notifications')
      .update({ is_read: true }).eq('id', id).eq('user_id', user?.id);
    if (error) {
      console.error('Could not mark notification as read:', error.message);
      return;
    }
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllAsRead = async () => {
    if (!user) return;
    const { error } = await supabase.from('notifications')
      .update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
    if (error) {
      console.error('Could not mark notifications as read:', error.message);
      return;
    }
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const clearAll = async () => {
    if (!user || !window.confirm('Clear all notifications?')) return;
    const { error } = await supabase.from('notifications').delete().eq('user_id', user.id);
    if (error) {
      console.error('Could not clear notifications:', error.message);
      return;
    }
    setNotifications([]);
  };

  const handleNotificationClick = async (n: Notification) => {
    if (!n.is_read) await markAsRead(n.id);
    if (n.link) navigate(n.link);
    setIsOpen(false);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const visibleNotifications = preferences.showRead ? notifications : notifications.filter(n => !n.is_read);

  return (
    <div className="relative notification-bell" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        className="relative p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
      >
        <Bell size={20} className="text-slate-600 dark:text-slate-200" />
        {preferences.enabled && preferences.showBadge && unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white border-2 border-white dark:border-slate-900">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section className="notification-dropdown absolute right-0 mt-2 w-[min(24rem,calc(100vw-2rem))] max-h-[min(75vh,32rem)] flex flex-col whitespace-normal bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-[100]">
          <header className="shrink-0 flex items-center justify-between gap-3 p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm">Notifications</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{unreadCount} unread</p>
            </div>
            <div className="flex items-center gap-3">
              {preferences.enabled && preferences.showBadge && unreadCount > 0 && (
                <button onClick={markAllAsRead} className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-300 hover:underline font-medium">
                  <CheckCheck size={14} /> Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button onClick={clearAll} className="text-red-500 hover:text-red-400 p-1" title="Clear all notifications" aria-label="Clear all notifications">
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          </header>
          <div className="notification-list flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
            {!preferences.enabled ? (
              <div className="p-8 text-center">
                <BellOff className="mx-auto mb-2 text-slate-300 dark:text-slate-600" size={28} />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Notifications are turned off</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">You can turn them back on in Settings.</p>
              </div>
            ) : loadError ? (
              <p className="p-5 text-sm text-amber-700 dark:text-amber-300">{loadError}</p>
            ) : visibleNotifications.length === 0 ? (
              <div className="p-8 text-center">
                <Bell className="mx-auto mb-2 text-slate-300 dark:text-slate-600" size={28} />
                <p className="text-sm text-slate-500 dark:text-slate-400">You're all caught up.</p>
              </div>
            ) : visibleNotifications.map(n => (
              <button
                type="button"
                key={n.id}
                onClick={() => handleNotificationClick(n)}
                className={`block w-full text-left px-4 py-3.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors ${!n.is_read ? 'bg-indigo-50/70 dark:bg-indigo-950/40' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${!n.is_read ? 'bg-indigo-500' : 'bg-transparent'}`} />
                  <div className="min-w-0 flex-1 break-words">
                    <p className={`text-sm ${!n.is_read ? 'font-semibold text-slate-900 dark:text-slate-100' : 'font-medium text-slate-700 dark:text-slate-300'}`}>{n.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{n.message}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2">
                      {new Date(n.created_at).toLocaleDateString()} · {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
