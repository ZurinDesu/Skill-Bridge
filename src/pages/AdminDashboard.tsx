import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  FileText,
  Shield,
  TrendingUp,
  Briefcase,
  BadgeCheck,
  Activity,
  ArrowRight,
  BrainCircuit, // <-- ADDED
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { AdminSidebar } from '../components/AdminSidebar';
import { StatsCard } from '../components/StatsCard';
import { Avatar } from '../components/Avatar';

interface RecentApp {
  id: string;
  status: string;
  applied_at: string;
  user_id: string;
  jobs: { title: string; company: string } | null;
  profile: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
}

interface ActivityLogRow {
  id: string;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  description: string;
  created_at: string;
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    users: 0,
    admins: 0,
    jobs: 0,
    applications: 0,
    pending: 0,
    verifiedSkills: 0,
    pendingVerifications: 0,
    totalAssessments: 0, // <-- ADDED
  });
  const [recent, setRecent] = useState<RecentApp[]>([]);
  const [activity, setActivity] = useState<ActivityLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);

      const [profilesRes, appsRes, jobsRes, userSkillsRes, activityRes, quizRes] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('id, email, full_name, role, avatar_url, created_at'),
          supabase
            .from('applications')
            .select('id, status, applied_at, user_id, jobs ( title, company )')
            .order('applied_at', { ascending: false })
            .limit(10),
          supabase.from('jobs').select('id'),
          supabase.from('user_skills').select('id, verified, verification_status'),
          supabase
            .from('activity_logs')
            .select('id, actor_name, actor_email, action, description, created_at')
            .order('created_at', { ascending: false })
            .limit(8),
          supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }), // <-- ADDED
        ]);

      const profiles = profilesRes.data || [];
      const apps = appsRes.data || [];
      const jobs = jobsRes.data || [];
      const userSkills = userSkillsRes.data || [];

      const profileMap = new Map(profiles.map((p) => [p.id, p]));

      setStats({
        users: profiles.length,
        admins: profiles.filter((p) => p.role === 'admin').length,
        jobs: jobs.length,
        applications: apps.length,
        pending: apps.filter((a: any) => a.status === 'Pending').length,
        verifiedSkills: userSkills.filter((us: any) => us.verified).length,
        pendingVerifications: userSkills.filter(
          (us: any) => us.verification_status === 'pending'
        ).length,
        totalAssessments: quizRes.count || 0, // <-- ADDED
      });

      const enriched = apps.slice(0, 5).map((a: any) => ({
        ...a,
        profile: profileMap.get(a.user_id) || null,
      }));

      setRecent(enriched);
      setActivity(activityRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8 flex items-center gap-3">
            <Shield className="text-purple-600" size={32} />
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Admin Dashboard</h1>
              <p className="text-slate-500 mt-1">Overview of the SkillBridge platform</p>
            </div>
          </div>

          {/* Changed grid to lg:grid-cols-5 to fit the new card */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            <StatsCard
              label="Total Users"
              value={loading ? '...' : stats.users}
              icon={Users}
              color="bg-indigo-500"
            />
            <StatsCard
              label="Active Jobs"
              value={loading ? '...' : stats.jobs}
              icon={Briefcase}
              color="bg-blue-500"
            />
            <StatsCard
              label="Applications"
              value={loading ? '...' : stats.applications}
              icon={FileText}
              color="bg-purple-500"
            />
            <StatsCard
              label="Pending Verifications"
              value={loading ? '...' : stats.pendingVerifications}
              icon={BadgeCheck}
              color="bg-amber-500"
            />
            {/* ADDED: Assessments Card */}
            <StatsCard
              label="Skill Assessments"
              value={loading ? '...' : stats.totalAssessments}
              icon={BrainCircuit}
              color="bg-pink-500"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Recent Applications */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-800">Recent Applications</h2>
                <button
                  onClick={() => navigate('/admin/applications')}
                  className="text-xs font-medium text-purple-600 hover:bg-purple-50 px-3 py-1.5 rounded-lg flex items-center gap-1"
                >
                  View all <ArrowRight size={12} />
                </button>
              </div>
              {loading ? (
                <p className="text-slate-400">Loading...</p>
              ) : recent.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No applications yet.</p>
              ) : (
                <div className="space-y-3">
                  {recent.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between p-3 bg-slate-50 rounded-xl"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          url={app.profile?.avatar_url || null}
                          name={app.profile?.full_name || app.profile?.email || null}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 text-sm truncate">
                            {app.profile?.full_name || 'Unknown User'}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            → {app.jobs?.title} at {app.jobs?.company}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0 ${
                          app.status === 'Pending'
                            ? 'bg-amber-100 text-amber-700'
                            : app.status === 'Accepted'
                            ? 'bg-green-100 text-green-700'
                            : app.status === 'Rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}
                      >
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="text-purple-600" size={18} />
                  <h2 className="text-lg font-bold text-slate-800">Recent Activity</h2>
                </div>
                <button
                  onClick={() => navigate('/admin/activity')}
                  className="text-xs font-medium text-purple-600 hover:bg-purple-50 px-3 py-1.5 rounded-lg flex items-center gap-1"
                >
                  View all <ArrowRight size={12} />
                </button>
              </div>
              {loading ? (
                <p className="text-slate-400">Loading...</p>
              ) : activity.length === 0 ? (
                <p className="text-slate-400 text-center py-8">No activity yet.</p>
              ) : (
                <div className="space-y-3">
                  {activity.slice(0, 5).map((log) => (
                    <div key={log.id} className="flex items-start gap-3 p-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-2 flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-700 break-words">
                          {log.description}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {timeAgo(log.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Analytics Link */}
          <div className="bg-indigo-600 hover:bg-indigo-700 rounded-2xl p-6 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-white/20 backdrop-blur p-3 rounded-xl">
                <TrendingUp className="text-white" size={26} />
              </div>
              <div>
                <h3 className="text-white font-bold text-lg">Deep Dive Analytics</h3>
                <p className="text-white/80 text-sm">
                  Application trends, top skills, and job insights
                </p>
              </div>
            </div>
            <button
              onClick={() => navigate('/admin/analytics')}
              className="bg-white text-purple-700 font-semibold px-5 py-2.5 rounded-xl hover:bg-purple-50 transition flex items-center gap-2"
            >
              Open Analytics <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}