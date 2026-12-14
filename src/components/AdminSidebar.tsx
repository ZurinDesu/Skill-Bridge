import { useEffect, useState } from 'react';
import { LayoutDashboard, Users, FileText, BadgeCheck, Activity, BarChart3, Inbox } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { SidebarShell, type NavItem } from './SidebarShell';

const ICON = 18;

export function AdminSidebar() {
  const [pendingCount, setPendingCount] = useState(0);
  const [newSupportCount, setNewSupportCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const { count, error } = await supabase
        .from('user_skills')
        .select('id', { count: 'exact', head: true })
        .eq('verification_status', 'pending');

      if (!cancelled && !error) setPendingCount(count || 0);

      const support = await supabase
        .from('support_messages')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'New');
      if (!cancelled && !support.error) setNewSupportCount(support.count || 0);
    };

    load();

    // Keep the admin inbox badge synchronized as soon as a support message arrives.
    const channel = supabase
      .channel('admin-sidebar-support-count')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_messages' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_skills' }, load)
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  const items: NavItem[] = [
    { to: '/admin', end: true, section: 'Overview', label: 'Dashboard', icon: <LayoutDashboard size={ICON} /> },
    { to: '/admin/users', section: 'User Management', label: 'Users', icon: <Users size={ICON} /> },
    { to: '/admin/applications', section: 'User Management', label: 'Applications', icon: <FileText size={ICON} /> },
    { to: '/admin/support', section: 'Operations', label: 'Support Messages', icon: <Inbox size={ICON} />, badge: newSupportCount },
    {
      to: '/admin/verifications',
      section: 'Operations',
      label: 'Skill Verifications',
      icon: <BadgeCheck size={ICON} />,
      badge: pendingCount,
    },
    { to: '/admin/analytics', section: 'Reports & Monitoring', label: 'Analytics', icon: <BarChart3 size={ICON} /> },
    { to: '/admin/activity', section: 'Reports & Monitoring', label: 'Activity History', icon: <Activity size={ICON} /> },
  ];

  return <SidebarShell subtitle="Admin" items={items} profilePath="/admin/profile" profileLabel="Admin Profile" />;
}
