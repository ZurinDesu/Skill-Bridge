import { useEffect, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Users,
  FileText,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  XCircle,
  Clock,
  GraduationCap,
  Building2,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { AdminSidebar } from '../components/AdminSidebar';

interface Counts {
  users: number;
  students: number;
  employers: number;
  admins: number;
  jobs: number;
  applications: number;
  appPending: number;
  appReviewed: number;
  appAccepted: number;
  appRejected: number;
  skills: number;
  userSkills: number;
  verificationsPending: number;
  verificationsVerified: number;
  verificationsRejected: number;
}

interface TopSkill {
  name: string;
  count: number;
}

interface TopJob {
  title: string;
  company: string;
  applicants: number;
}

export function AdminAnalytics() {
  const [counts, setCounts] = useState<Counts>({
    users: 0,
    students: 0,
    employers: 0,
    admins: 0,
    jobs: 0,
    applications: 0,
    appPending: 0,
    appReviewed: 0,
    appAccepted: 0,
    appRejected: 0,
    skills: 0,
    userSkills: 0,
    verificationsPending: 0,
    verificationsVerified: 0,
    verificationsRejected: 0,
  });
  const [topSkills, setTopSkills] = useState<TopSkill[]>([]);
  const [topJobs, setTopJobs] = useState<TopJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);

      const [profilesRes, jobsRes, appsRes, skillsRes, userSkillsRes] = await Promise.all([
        supabase.from('profiles').select('id, role'),
        supabase.from('jobs').select('id, title, company'),
        supabase.from('applications').select('id, status, job_id'),
        supabase.from('skills').select('id, name'),
        supabase
          .from('user_skills')
          .select('id, skill_id, verification_status, skills ( id, name )'),
      ]);

      const profiles = profilesRes.data || [];
      const jobs = jobsRes.data || [];
      const apps = appsRes.data || [];
      const skills = skillsRes.data || [];
      const userSkills = userSkillsRes.data || [];

      const appsPerJob = new Map<string, number>();
      apps.forEach((a: any) => {
        appsPerJob.set(a.job_id, (appsPerJob.get(a.job_id) || 0) + 1);
      });

      const topJobsData: TopJob[] = jobs
        .map((j: any) => ({
          title: j.title,
          company: j.company,
          applicants: appsPerJob.get(j.id) || 0,
        }))
        .sort((a, b) => b.applicants - a.applicants)
        .slice(0, 5);

      const skillCount = new Map<string, { name: string; count: number }>();
      userSkills.forEach((us: any) => {
        const name = us.skills?.name || 'Unknown';
        if (!skillCount.has(name)) skillCount.set(name, { name, count: 0 });
        skillCount.get(name)!.count++;
      });

      const topSkillsData: TopSkill[] = Array.from(skillCount.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);

      setCounts({
        users: profiles.length,
        students: profiles.filter((p) => p.role === 'student').length,
        employers: profiles.filter((p) => p.role === 'employer').length,
        admins: profiles.filter((p) => p.role === 'admin').length,
        jobs: jobs.length,
        applications: apps.length,
        appPending: apps.filter((a: any) => a.status === 'Pending').length,
        appReviewed: apps.filter((a: any) => a.status === 'Reviewed').length,
        appAccepted: apps.filter((a: any) => a.status === 'Accepted').length,
        appRejected: apps.filter((a: any) => a.status === 'Rejected').length,
        skills: skills.length,
        userSkills: userSkills.length,
        verificationsPending: userSkills.filter(
          (us: any) => us.verification_status === 'pending'
        ).length,
        verificationsVerified: userSkills.filter(
          (us: any) => us.verification_status === 'verified'
        ).length,
        verificationsRejected: userSkills.filter(
          (us: any) => us.verification_status === 'rejected'
        ).length,
      });

      setTopSkills(topSkillsData);
      setTopJobs(topJobsData);
    } catch (err) {
      console.error('Analytics fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const totalApps =
    counts.appPending + counts.appReviewed + counts.appAccepted + counts.appRejected || 1;
  const pct = (n: number) => Math.round((n / totalApps) * 100);

  const maxSkillCount = Math.max(...topSkills.map((s) => s.count), 1);
  const maxJobApps = Math.max(...topJobs.map((j) => j.applicants), 1);

  const statusBars = [
    { label: 'Pending', value: counts.appPending, color: 'bg-amber-500', pct: pct(counts.appPending) },
    { label: 'Reviewed', value: counts.appReviewed, color: 'bg-blue-500', pct: pct(counts.appReviewed) },
    { label: 'Accepted', value: counts.appAccepted, color: 'bg-green-500', pct: pct(counts.appAccepted) },
    { label: 'Rejected', value: counts.appRejected, color: 'bg-red-500', pct: pct(counts.appRejected) },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8 flex items-center gap-3">
            <div className="bg-purple-100 p-2.5 rounded-xl">
              <BarChart3 className="text-purple-600" size={26} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Analytics</h1>
              <p className="text-slate-500 mt-1">
                Insights into users, jobs, applications, and skills
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                <KPICard
                  icon={Users}
                  label="Total Users"
                  value={counts.users}
                  sub={`${counts.students} students · ${counts.employers} employers`}
                  color="bg-indigo-500"
                />
                <KPICard
                  icon={Briefcase}
                  label="Active Jobs"
                  value={counts.jobs}
                  sub="Open positions"
                  color="bg-blue-500"
                />
                <KPICard
                  icon={FileText}
                  label="Applications"
                  value={counts.applications}
                  sub={`${counts.appPending} pending review`}
                  color="bg-purple-500"
                />
                <KPICard
                  icon={BadgeCheck}
                  label="Verified Skills"
                  value={counts.verificationsVerified}
                  sub={`${counts.verificationsPending} awaiting review`}
                  color="bg-green-500"
                />
              </div>

              <div className="bg-white rounded-2xl p-6 border border-slate-200">
                <div className="flex items-center gap-2 mb-5">
                  <TrendingUp className="text-purple-600" size={20} />
                  <h2 className="text-lg font-bold text-slate-800">
                    Application Status Distribution
                  </h2>
                </div>

                <div className="space-y-4">
                  {statusBars.map((s) => (
                    <div key={s.label}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-medium text-slate-700">
                          {s.label}
                        </span>
                        <span className="text-sm font-bold text-slate-800">
                          {s.value}{' '}
                          <span className="text-xs text-slate-400 font-normal">
                            ({s.pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${s.color} rounded-full transition-all`}
                          style={{ width: `${s.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl p-6 border border-slate-200">
                  <div className="flex items-center gap-2 mb-5">
                    <BadgeCheck className="text-indigo-600" size={20} />
                    <h2 className="text-lg font-bold text-slate-800">
                      Top Skills Added by Users
                    </h2>
                  </div>

                  {topSkills.length === 0 ? (
                    <p className="text-slate-400 text-sm text-center py-8">
                      No skills added yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {topSkills.map((s, i) => (
                        <div key={s.name}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-400 w-4">
                                {i + 1}.
                              </span>
                              <span className="text-sm font-medium text-slate-700">
                                {s.name}
                              </span>
                            </div>
                            <span className="text-xs font-bold text-indigo-600">
                              {s.count} users
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden ml-6">
                            <div
                              className="h-full bg-indigo-500 rounded-full"
                              style={{ width: `${(s.count / maxSkillCount) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl p-6 border border-slate-200">
                  <div className="flex items-center gap-2 mb-5">
                    <Briefcase className="text-blue-600" size={20} />
                    <h2 className="text-lg font-bold text-slate-800">
                      Most Applied Jobs
                    </h2>
                  </div>

                  {topJobs.length === 0 ? (
                    <p className="text-slate-400 text-sm text-center py-8">
                      No jobs posted yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {topJobs.map((j, i) => (
                        <div key={`${j.title}-${i}`}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-bold text-slate-400 w-4">
                                {i + 1}.
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-700 truncate">
                                  {j.title}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {j.company}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-blue-600 flex-shrink-0">
                              {j.applicants} apps
                            </span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden ml-6">
                            <div
                              className="h-full bg-blue-500 rounded-full"
                              style={{ width: `${(j.applicants / maxJobApps) * 100}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl p-6 border border-slate-200">
                  <div className="flex items-center gap-2 mb-5">
                    <Users className="text-purple-600" size={20} />
                    <h2 className="text-lg font-bold text-slate-800">User Breakdown</h2>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <BreakdownTile
                      icon={GraduationCap}
                      label="Students"
                      value={counts.students}
                      color="bg-indigo-50 text-indigo-700"
                    />
                    <BreakdownTile
                      icon={Building2}
                      label="Employers"
                      value={counts.employers}
                      color="bg-blue-50 text-blue-700"
                    />
                    <BreakdownTile
                      icon={Users}
                      label="Admins"
                      value={counts.admins}
                      color="bg-purple-50 text-purple-700"
                    />
                  </div>

                  <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
                    <StatRow label="Total Skills in Catalog" value={counts.skills} />
                    <StatRow label="Total User-Skill Records" value={counts.userSkills} />
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 border border-slate-200">
                  <div className="flex items-center gap-2 mb-5">
                    <BadgeCheck className="text-green-600" size={20} />
                    <h2 className="text-lg font-bold text-slate-800">
                      Verification Overview
                    </h2>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <BreakdownTile
                      icon={Clock}
                      label="Pending"
                      value={counts.verificationsPending}
                      color="bg-amber-50 text-amber-700"
                    />
                    <BreakdownTile
                      icon={CheckCircle2}
                      label="Verified"
                      value={counts.verificationsVerified}
                      color="bg-green-50 text-green-700"
                    />
                    <BreakdownTile
                      icon={XCircle}
                      label="Rejected"
                      value={counts.verificationsRejected}
                      color="bg-red-50 text-red-700"
                    />
                  </div>

                  <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
                    <StatRow
                      label="Verification rate"
                      value={`${
                        counts.userSkills > 0
                          ? Math.round(
                              (counts.verificationsVerified / counts.userSkills) * 100
                            )
                          : 0
                      }%`}
                    />
                    <StatRow
                      label="Avg. applications per job"
                      value={
                        counts.jobs > 0
                          ? (counts.applications / counts.jobs).toFixed(1)
                          : '0'
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function KPICard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: any;
  label: string;
  value: number;
  sub: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-slate-500 font-medium">{label}</p>
        <div className={`p-2.5 rounded-xl ${color}`}>
          <Icon className="text-white" size={18} />
        </div>
      </div>
      <p className="text-3xl font-bold text-slate-800">{value}</p>
      <p className="text-xs text-slate-400 mt-1">{sub}</p>
    </div>
  );
}

function BreakdownTile({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: any;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className={`${color} rounded-xl p-4 text-center`}>
      <Icon size={18} className="mx-auto mb-1.5" />
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-[10px] font-semibold uppercase tracking-wider mt-0.5">
        {label}
      </p>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-slate-600">{label}</span>
      <span className="text-sm font-bold text-slate-800">{value}</span>
    </div>
  );
}