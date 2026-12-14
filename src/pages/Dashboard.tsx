import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, Briefcase, FileText, TrendingUp, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { StatsCard } from '../components/StatsCard';
import { rankJobs } from '../lib/matching';
import type { JobWithSkills, UserSkill, MatchedJob } from '../types';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    skills: 0,
    jobs: 0,
    applications: 0,
    avgProficiency: '0',
  });
  const [topMatches, setTopMatches] = useState<MatchedJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    try {
      setLoading(true);

      const [jobsRes, appsRes, userSkillsRes] = await Promise.all([
        supabase
          .from('jobs')
          .select('*, job_skills ( id, job_id, skill_id, weight, skills ( id, name, category ) )'),
        supabase
          .from('applications')
          .select('id')
          .eq('user_id', user.id),   // ⭐ only my applications
        supabase
          .from('user_skills')
          .select('id, user_id, skill_id, proficiency, created_at, skills ( id, name, category )')
          .eq('user_id', user.id),   // ⭐ only my skills
      ]);

      const mySkills = (userSkillsRes.data as any) as UserSkill[];
      const avg =
        mySkills.length > 0
          ? Math.round(
              (mySkills.reduce((a, s) => a + s.proficiency, 0) / (mySkills.length * 5)) * 100
            )
          : 0;

      setStats({
        skills: mySkills.length,
        jobs: jobsRes.data?.length || 0,
        applications: appsRes.data?.length || 0,
        avgProficiency: String(avg),
      });

      const ranked = rankJobs(
        (jobsRes.data as any) as JobWithSkills[],
        mySkills
      ).slice(0, 3);

      setTopMatches(ranked);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const goToJob = (jobId: string) => {
    navigate(`/jobs?highlight=${jobId}`);
  };

  return (
    <div className="student-dashboard-page flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-[1440px] mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-800">Welcome back 👋</h1>
            <p className="text-slate-500 mt-1">Here's your SkillBridge summary</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatsCard
              label="My Skills"
              value={loading ? '...' : stats.skills}
              icon={Target}
              color="bg-indigo-500"
            />
            <StatsCard
              label="Avg. Proficiency"
              value={loading ? '...' : `${stats.avgProficiency}%`}
              icon={TrendingUp}
              color="bg-purple-500"
            />
            <StatsCard
              label="Jobs Available"
              value={loading ? '...' : stats.jobs}
              icon={Briefcase}
              color="bg-blue-500"
            />
            <StatsCard
              label="Applications"
              value={loading ? '...' : stats.applications}
              icon={FileText}
              color="bg-amber-500"
            />
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="text-indigo-600" size={22} />
              <h2 className="text-lg font-bold text-slate-800">Your Top Matches</h2>
            </div>

            {loading ? (
              <p className="text-slate-400">Loading...</p>
            ) : stats.skills === 0 ? (
              <div className="text-center py-8">
                <p className="text-slate-500 mb-4">
                  Add some skills to unlock personalized job matches!
                </p>
                <button
                  onClick={() => navigate('/skills')}
                  className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition"
                >
                  Add Skills Now
                </button>
              </div>
            ) : topMatches.length === 0 ? (
              <p className="text-slate-400 text-center py-8">No jobs available yet.</p>
            ) : (
              <div className="space-y-3">
                {topMatches.map((job) => (
                  <div
                    key={job.id}
                    onClick={() => goToJob(job.id)}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-indigo-50 cursor-pointer transition border border-transparent hover:border-indigo-200"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{job.title}</p>
                      <p className="text-xs text-slate-500">
                        {job.company} • {job.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-bold px-3 py-1.5 rounded-lg ${
                          job.matchScore >= 70
                            ? 'bg-green-100 text-green-700'
                            : job.matchScore >= 40
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {job.matchScore}%
                      </span>
                      <span className="text-indigo-600 text-sm font-medium">View →</span>
                    </div>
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