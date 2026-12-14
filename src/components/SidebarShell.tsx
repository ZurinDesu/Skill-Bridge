import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Zap, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './Avatar';
import { SettingsMenu } from './SettingsMenu';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  badge?: number;
  section: string;
}

interface SidebarShellProps {
  subtitle: string;
  items: NavItem[];
  profilePath: string;
  profileLabel: string;
}

/** Shared layout for the student, employer and admin sidebars. */
export function SidebarShell({ subtitle, items, profilePath, profileLabel }: SidebarShellProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <>
      <div className="mobile-sidebar-header md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="mobile-menu-button"
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <div className="bg-indigo-600 p-1.5 rounded-lg"><Zap className="text-white" size={17} /></div>
          <div className="leading-tight min-w-0">
            <p className="text-sm font-semibold text-slate-900">SkillBridge</p>
            <p className="text-[10px] text-slate-500">{subtitle}</p>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <button
          type="button"
          className="mobile-sidebar-backdrop md:hidden"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
        />
      )}

    <aside className={`app-sidebar w-60 shrink-0 bg-white border-r border-slate-200 flex flex-col px-4 py-5 sticky top-0 h-screen ${mobileOpen ? 'mobile-sidebar-open' : ''}`}>
      <div className="mobile-sidebar-close md:hidden">
        <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation menu" className="mobile-menu-button"><X size={21} /></button>
      </div>
      <div className="flex items-center gap-2.5 px-2 mb-6">
        <div className="bg-indigo-600 p-1.5 rounded-lg">
          <Zap className="text-white" size={18} />
        </div>
        <div className="leading-tight">
          <h1 className="text-base font-semibold text-slate-900">SkillBridge</h1>
          <p className="text-[11px] text-slate-500">{subtitle}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto">
        {items.map((item, index) => (
          <div key={item.to}>
            {(index === 0 || items[index - 1].section !== item.section) && (
              <p className={`px-3 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase ${index === 0 ? 'pt-1 pb-2' : 'pt-5 pb-2'}`}>
                {item.section}
              </p>
            )}
            <NavLink to={item.to} end={item.end} onClick={() => setMobileOpen(false)} className={linkClass}>
              {item.icon}
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-600 text-white">
                  {item.badge}
                </span>
              ) : null}
            </NavLink>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 pt-3 mt-3 space-y-1">
        <div className="flex items-center gap-3 p-2">
          <Avatar
            url={user?.avatar_url || null}
            name={user?.full_name || user?.email || null}
            size="sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-800 truncate">
              {user?.full_name || 'Your Account'}
            </p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>

        <SettingsMenu
          profilePath={profilePath}
          profileLabel={profileLabel}
          onNavigate={() => setMobileOpen(false)}
        />

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 transition-colors"
        >
          <LogOut size={18} />
          Sign out
        </button>
      </div>
    </aside>
    </>
  );
}
