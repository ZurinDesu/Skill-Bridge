import { useEffect, useState, type FormEvent } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Settings, ChevronDown, User, Moon, Sun, Bell, BellOff,
  KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabaseClient';

interface SettingsMenuProps {
  profilePath: string;
  profileLabel: string;
  onNavigate?: () => void;
}

const rowClass = 'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left';
const PREFS_KEY = 'skillbridge-notification-preferences';

export interface NotificationPreferences {
  enabled: boolean;
  showRead: boolean;
  showBadge: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: true,
  showRead: true,
  showBadge: true,
};

export function readNotificationPreferences(): NotificationPreferences {
  try {
    const saved = localStorage.getItem(PREFS_KEY);
    if (saved) return { ...DEFAULT_NOTIFICATION_PREFERENCES, ...JSON.parse(saved) };
  } catch { /* use defaults when storage is unavailable */ }
  return DEFAULT_NOTIFICATION_PREFERENCES;
}

function saveNotificationPreferences(value: NotificationPreferences) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(value)); } catch { /* ignore storage errors */ }
  window.dispatchEvent(new CustomEvent('skillbridge-notification-preferences-changed'));
}

export function SettingsMenu({ profilePath, profileLabel, onNavigate }: SettingsMenuProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const [open, setOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationPreferences>(readNotificationPreferences);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const sync = () => setNotifications(readNotificationPreferences());
    window.addEventListener('storage', sync);
    window.addEventListener('skillbridge-notification-preferences-changed', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('skillbridge-notification-preferences-changed', sync);
    };
  }, []);

  const updateNotifications = (patch: Partial<NotificationPreferences>) => {
    const next = { ...notifications, ...patch };
    setNotifications(next);
    saveNotificationPreferences(next);
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The passwords do not match.');
      return;
    }
    setPasswordBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordBusy(false);
    if (error) {
      setPasswordError(error.message || 'Your password could not be changed.');
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPasswordMessage('Your password was updated successfully.');
  };

  const closeMenu = () => {
    setOpen(false);
    setSecurityOpen(false);
    onNavigate?.();
  };

  const toggleClass = (active: boolean) => `relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${active ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'}`;
  const knobClass = (active: boolean) => `inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-4' : 'translate-x-0.5'}`;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="settings-menu-panel"
        className={`settings-menu-trigger ${rowClass} text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white`}
      >
        <Settings size={18} />
        <span className="flex-1">Settings</span>
        <ChevronDown size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id="settings-menu-panel" className="settings-menu-panel mt-2 ml-2 pl-2 border-l border-slate-200 dark:border-slate-700 space-y-1">
          <NavLink to={profilePath} onClick={closeMenu} className={({ isActive }) => `${rowClass} ${isActive ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'}`}>
            <User size={17} />
            <span>{profileLabel}</span>
          </NavLink>

          <button type="button" role="switch" aria-checked={isDark} onClick={toggleTheme} className={`${rowClass} text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800`}>
            {isDark ? <Moon size={17} /> : <Sun size={17} />}
            <span className="flex-1">Dark appearance</span>
            <span className={toggleClass(isDark)}><span className={knobClass(isDark)} /></span>
          </button>

          <div className="px-3 pt-3 pb-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Notifications</p>
          </div>
          <button type="button" role="switch" aria-checked={notifications.enabled} onClick={() => updateNotifications({ enabled: !notifications.enabled })} className={`${rowClass} text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800`}>
            {notifications.enabled ? <Bell size={17} /> : <BellOff size={17} />}
            <span className="flex-1">In-app notifications</span>
            <span className={toggleClass(notifications.enabled)}><span className={knobClass(notifications.enabled)} /></span>
          </button>
          <button type="button" role="switch" aria-checked={notifications.showBadge} disabled={!notifications.enabled} onClick={() => updateNotifications({ showBadge: !notifications.showBadge })} className={`${rowClass} text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800`}>
            <span className="flex-1 pl-8">Unread count badge</span>
            <span className={toggleClass(notifications.showBadge)}><span className={knobClass(notifications.showBadge)} /></span>
          </button>
          <button type="button" role="switch" aria-checked={notifications.showRead} disabled={!notifications.enabled} onClick={() => updateNotifications({ showRead: !notifications.showRead })} className={`${rowClass} text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800`}>
            <span className="flex-1 pl-8">Show read notifications</span>
            <span className={toggleClass(notifications.showRead)}><span className={knobClass(notifications.showRead)} /></span>
          </button>
          <p className="px-3 text-[10px] leading-relaxed text-slate-400">Notification display preferences are saved on this device.</p>

          <div className="px-3 pt-3 pb-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Account security</p>
          </div>
          <button type="button" onClick={() => { setSecurityOpen((value) => !value); setPasswordError(''); setPasswordMessage(''); }} className={`${rowClass} text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800`}>
            <KeyRound size={17} />
            <span className="flex-1">Change password</span>
            <ChevronDown size={14} className={`transition-transform ${securityOpen ? 'rotate-180' : ''}`} />
          </button>

          {securityOpen && (
            <form onSubmit={changePassword} className="mx-2 mb-2 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 dark:border-slate-700 dark:bg-slate-800/70">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">New password</label>
              <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required placeholder="At least 8 characters" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white" />
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">Confirm new password</label>
              <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required placeholder="Re-enter new password" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white" />
              {passwordError && <p role="alert" className="flex items-start gap-1.5 text-xs text-red-600 dark:text-red-400"><AlertCircle size={14} className="mt-0.5 shrink-0" />{passwordError}</p>}
              {passwordMessage && <p role="status" className="flex items-start gap-1.5 text-xs text-emerald-600 dark:text-emerald-400"><CheckCircle2 size={14} className="mt-0.5 shrink-0" />{passwordMessage}</p>}
              <button type="submit" disabled={passwordBusy} className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{passwordBusy ? 'Updating password…' : 'Update password'}</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
