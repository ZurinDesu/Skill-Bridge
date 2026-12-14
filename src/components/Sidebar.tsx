import {
  LayoutDashboard,
  Target,
  Briefcase,
  FileText,
  Users,
  Search,
  Mail,
  BrainCircuit,
  HardHat,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SidebarShell, type NavItem } from './SidebarShell';

const ICON = 18;

const studentItems: NavItem[] = [
  { to: '/', end: true, section: 'Overview', label: 'Dashboard', icon: <LayoutDashboard size={ICON} /> },
  { to: '/jobs', section: 'Job Opportunities', label: 'Matched Jobs', icon: <Briefcase size={ICON} /> },
  { to: '/applications', section: 'Job Opportunities', label: 'Applications', icon: <FileText size={ICON} /> },
  { to: '/offers', section: 'Job Opportunities', label: 'Job Offers', icon: <Mail size={ICON} /> },
  { to: '/job', section: 'Work Management', label: 'My Job', icon: <Building2 size={ICON} /> },
  { to: '/work', section: 'Work Management', label: 'My Work', icon: <HardHat size={ICON} /> },
  { to: '/skills', section: 'Skills & Growth', label: 'My Skills', icon: <Target size={ICON} /> },
  { to: '/development', section: 'Skills & Growth', label: 'Skill Development', icon: <BrainCircuit size={ICON} /> },
];

const employerItems: NavItem[] = [
  { to: '/employer', end: true, section: 'Overview', label: 'Dashboard', icon: <LayoutDashboard size={ICON} /> },
  { to: '/employer/jobs', section: 'Job Management', label: 'Manage Jobs', icon: <Briefcase size={ICON} /> },
  { to: '/employer/applications', section: 'Job Management', label: 'Applicants', icon: <Users size={ICON} /> },
  { to: '/employer/workers', section: 'Talent & Workforce', label: 'My Workers', icon: <HardHat size={ICON} /> },
  { to: '/employer/talent', section: 'Talent & Workforce', label: 'Find Talent', icon: <Search size={ICON} /> },
];

export function Sidebar() {
  const { user } = useAuth();
  const isEmployer = user?.role === 'employer';

  return (
    <SidebarShell
      subtitle={isEmployer ? 'Employer' : 'Student'}
      items={isEmployer ? employerItems : studentItems}
      profilePath={isEmployer ? '/employer/profile' : '/profile'}
      profileLabel={isEmployer ? 'Company Profile' : 'Student Profile'}
    />
  );
}
