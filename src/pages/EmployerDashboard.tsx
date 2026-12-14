import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Users, TrendingUp, Plus } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { StatsCard } from '../components/StatsCard';

interface RecentApp {
  id: string;
  status: string;
  applied_at: string;
  jobs: { title: string; company: string } | null;
}

export function EmployerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ jobs: 0, applications: 0, pending: 0 });
  const [recent, setRecent] = useState<RecentApp[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    try {
      setLoading(true);

      const { data: myJobs } = await supabase
        .from('jobs')
        .select('id')
        .eq('employer_id', user.id);

      const jobIds = (myJobs || []).map((j) => j.id);

      let apps: any[] = [];
      if (jobIds.length > 0) {
        const { data } = await supabase
          .from('applications')
          .select('id, status, applied_at, jobs ( title, company )')
          .in('job_id', jobIds)
          .order('applied_at', { ascending: false });
        apps = data || [];
      }

      setStats({
        jobs: myJobs?.length || 0,
        applications: apps.length,
        pending: apps.filter((a) => a.status === 'Pending').length,
      });
      setRecent(apps.slice(0, 5));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Employer Dashboard</h1>
              <p className="text-slate-500 mt-1">Manage your job postings and applicants</p>
            </div>
            <button
              onClick={() => navigate('/employer/jobs')}
              className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-3 rounded-xl font-medium hover:bg-indigo-700 transition"
            >
              <Plus size={20} />
              Post a Job
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <StatsCard
              label="Active Jobs"
              value={loading ? '...' : stats.jobs}
              icon={Briefcase}
              color="bg-indigo-500"
            />
            <StatsCard
              label="Total Applications"
              value={loading ? '...' : stats.applications}
              icon={Users}
              color="bg-purple-500"
            />
            <StatsCard
              label="Pending Review"
              value={loading ? '...' : stats.pending}
              icon={TrendingUp}
              color="bg-amber-500"
            />
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Recent Applications</h2>
            {loading ? (
              <p className="text-slate-400">Loading...</p>
            ) : recent.length === 0 ? (
              <p className="text-slate-400 text-center py-8">
                No applications yet. Post a job to get started!
              </p>
            ) : (
              <div className="space-y-3">
                {recent.map((app) => (
                  <div
                    key={app.id}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-xl"
                  >
                    <div>
                      <p className="font-medium text-slate-800">{app.jobs?.title}</p>
                      <p className="text-xs text-slate-500">
                        {app.jobs?.company} • Applied{' '}
                        {new Date(app.applied_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium px-3 py-1.5 rounded-full ${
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
        </div>
      </main>
    </div>
  );
}