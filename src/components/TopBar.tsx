import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NotificationBell } from './NotificationBell';

/** Shared authenticated header for Student, Employer, and Admin pages. */
export function TopBar() {
  const { user } = useAuth();
  const role = user?.role;
  const isStudent = role === 'student';
  const isEmployer = role === 'employer';

  return (
    <header className="app-topbar" aria-label="Page utilities">
      <div className="app-topbar-actions">
        {(isStudent || isEmployer) && (
          <div
            className={`upgrade-preview ${isStudent ? 'upgrade-preview-student' : 'upgrade-preview-employer'}`}
            aria-label={`${isStudent ? 'Student' : 'Employer'} subscription upgrade coming soon`}
          >
            <span className="upgrade-preview-icon"><Sparkles size={16} /></span>
            <span className="upgrade-preview-copy">
              <span className="upgrade-preview-title">
                {isStudent ? 'Upgrade to Student Plus' : 'Upgrade to Employer Pro'}
              </span>
              <span className="upgrade-preview-subtitle">
                {isStudent ? 'More ways to learn and get hired' : 'More tools to grow your team'}
              </span>
            </span>
            <span className="upgrade-preview-coming">Coming soon</span>
          </div>
        )}
        <div className="app-topbar-notifications">
          <NotificationBell />
        </div>
      </div>
    </header>
  );
}
