import { useEffect, useState } from 'react';
import { Users, ChevronDown, ChevronUp, Trash2, BadgeCheck, ExternalLink, Search } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { Avatar } from '../components/Avatar';
import { calculateMatchScore } from '../lib/matching';
import type { JobWithSkills, UserSkill } from '../types';

interface EmployerApp {
  id: string;
  status: string;
  applied_at: string;
  user_id: string;
  job_id: string;
  jobs: { title: string; company: string; location: string } | null;
  profile: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
    portfolio_name: string | null;
    portfolio_text: string | null;
    portfolio_url: string | null;
  } | null;
  matchScore: number | null;
  matchedSkills: { name: string; userLevel: number; verified?: boolean }[];
  missingSkills: { name: string }[];
}

const statusColors: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-700',
  Reviewed: 'bg-blue-100 text-blue-700',
  Accepted: 'bg-green-100 text-green-700',
  Rejected: 'bg-red-100 text-red-700',
  Resigned: 'bg-slate-200 text-slate-600',
  Offered: 'bg-violet-100 text-violet-700',
};

const DocumentViewer = ({ url }: { url: string | null }) => {
  if (!url) return <p className="text-xs text-slate-400">No portfolio uploaded.</p>;

  const isPdf = url.toLowerCase().split('?')[0].endsWith('.pdf');
  
  return (
    <div className="mt-2 border border-slate-200 rounded-xl overflow-hidden bg-white">
      {isPdf ? (
        <iframe 
          src={`${url}#toolbar=0&navpanes=0`} 
          className="w-full h-96" 
          title="Portfolio PDF"
        />
      ) : (
        <iframe 
          src={`https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`} 
          className="w-full h-96" 
          title="Portfolio Document"
        />
      )}
      
      <div className="p-2 bg-slate-50 border-t border-slate-200 text-center">
        <a 
          href={url} 
          target="_blank" 
          rel="noopener noreferrer" 
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
        >
          Open full document <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
};

export function EmployerApplications() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<EmployerApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (user) fetchApplications();
  }, [user]);

  const fetchApplications = async () => {
    if (!user) return;
    try {
      setLoading(true);

      const { data: myJobs } = await supabase
        .from('jobs')
        .select('id')
        .eq('employer_id', user.id);

      const jobIds = (myJobs || []).map((j) => j.id);
      if (jobIds.length === 0) {
        setApplications([]);
        return;
      }

      const { data: appsData, error } = await supabase
        .from('applications')
        .select('id, status, applied_at, user_id, job_id, jobs ( title, company, location )')
        .in('job_id', jobIds)
        .order('applied_at', { ascending: false });

      if (error) throw error;

      const userIds = [...new Set((appsData || []).map((a: any) => a.user_id))];

      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url, portfolio_name, portfolio_text, portfolio_url')
        .in('id', userIds);

      const profileMap = new Map((profilesData || []).map((p) => [p.id, p]));

      const { data: jobsData } = await supabase
        .from('jobs')
        .select('*, job_skills ( id, job_id, skill_id, weight, skills ( id, name, category ) )')
        .in('id', jobIds);

      const jobMap = new Map((jobsData || []).map((j: any) => [j.id, j]));

      const { data: userSkillsData } = await supabase
        .from('user_skills')
        .select('id, user_id, skill_id, proficiency, created_at, verified, skills ( id, name, category )')
        .in('user_id', userIds);

      const userSkillsByUser = new Map<string, UserSkill[]>();
      (userSkillsData || []).forEach((us: any) => {
        if (!userSkillsByUser.has(us.user_id)) userSkillsByUser.set(us.user_id, []);
        userSkillsByUser.get(us.user_id)!.push(us);
      });

      const enriched: EmployerApp[] = (appsData || []).map((a: any) => {
        const profile = profileMap.get(a.user_id) || null;
        const job = jobMap.get(a.job_id) as JobWithSkills | undefined;
        const userSkills = userSkillsByUser.get(a.user_id) || [];

        let matchScore: number | null = null;
        let matchedSkills: { name: string; userLevel: number; verified?: boolean }[] = [];
        let missingSkills: { name: string }[] = [];

        if (job) {
          const result = calculateMatchScore(job, userSkills);
          matchScore = result.score;
          
          matchedSkills = result.matched.map((m) => ({
            name: m.name,
            userLevel: m.userLevel,
            verified: m.verified, 
          }));
          
          missingSkills = result.missing.map((m) => ({ name: m.name }));
        }

        return {
          ...a,
          profile,
          matchScore,
          matchedSkills,
          missingSkills,
        };
      });

      setApplications(enriched);
    } catch (err) {
      console.error('EmployerApplications fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id: string, newStatus: string) => {
    const app = applications.find(a => a.id === id);
    if (!app) return;

    const previousApps = [...applications];
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a))
    );

    const { error } = await supabase
      .from('applications')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      alert(`Failed to update status: ${error.message}`);
      setApplications(previousApps);
    } else {
    }
  };

  const deleteApp = async (id: string) => {
    if (!confirm('Delete this application?')) return;
    
    const previousApps = [...applications];
    setApplications((prev) => prev.filter((a) => a.id !== id));

    const { error } = await supabase.from('applications').delete().eq('id', id);
    
    if (error) {
      alert(`Delete failed: ${error.message}`);
      setApplications(previousApps);
    }
  };

  const filtered = applications.filter((a) => {
    const matchesStatus = filter === 'All' || a.status === filter;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [a.profile?.full_name, a.profile?.email, a.jobs?.title, a.jobs?.company]
      .some((value) => value?.toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto employer-applications-page">
        <div className="max-w-6xl mx-auto employer-applications-content">
          <div className="mb-8 flex items-center gap-3 employer-page-heading">
            <Users className="text-indigo-600" size={32} />
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Applicants</h1>
              <p className="text-slate-500 mt-1">
                Review candidates who applied to your jobs
              </p>
            </div>
          </div>

          <div className="employer-applicant-tools">
            <label className="employer-search-box">
              <Search size={17} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search applicant, email, or job..." />
            </label>
            <div className="flex gap-2 mb-6 flex-wrap employer-status-filters">
            {['All', 'Pending', 'Reviewed', 'Accepted', 'Rejected', 'Offered'].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  filter === s
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {s}
                {s !== 'All' && (
                  <span className="ml-2 text-xs opacity-75">
                    ({applications.filter((a) => a.status === s).length})
                  </span>
                )}
              </button>
            ))}
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <Users className="text-slate-300 mx-auto mb-3" size={48} />
              <p className="text-slate-500">
                {filter === 'All'
                  ? 'No applications yet.'
                  : `No ${filter} applications.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3 employer-applicant-list">
              {filtered.map((app) => (
                <div
                  key={app.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="p-5 flex items-center justify-between gap-4 employer-applicant-summary">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Avatar
                        url={app.profile?.avatar_url || null}
                        name={
                          app.profile?.full_name || app.profile?.email || null
                        }
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">
                          {app.profile?.full_name || 'Unknown'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {app.profile?.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {app.jobs?.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {app.jobs?.company} • {app.jobs?.location}
                      </p>
                    </div>

                    <div className="w-24 text-center">
                      {app.matchScore !== null ? (
                        <span
                          className={`inline-block text-sm font-bold px-3 py-1.5 rounded-lg ${
                            app.matchScore >= 70
                              ? 'bg-green-100 text-green-700'
                              : app.matchScore >= 40
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-red-100 text-red-600'
                          }`}
                        >
                          {app.matchScore}%
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">
                        Match
                      </p>
                    </div>

                    <select
                      value={app.status}
                      onChange={(e) => updateStatus(app.id, e.target.value)}
                      className={`employer-status-select text-xs font-semibold px-3 py-2 rounded-lg border outline-none cursor-pointer ${
                        statusColors[app.status] || statusColors.Pending
                      }`}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Reviewed">Reviewed</option>
                      <option value="Accepted">Accepted</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Offered">Offered</option>
                    </select>

                    <button
                      onClick={() =>
                        setExpanded(expanded === app.id ? null : app.id)
                      }
                      className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                      title="View details"
                    >
                      {expanded === app.id ? (
                        <ChevronUp size={16} />
                      ) : (
                        <ChevronDown size={16} />
                      )}
                    </button>

                    <button
                      onClick={() => deleteApp(app.id)}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  {expanded === app.id && (
                    <div className="border-t border-slate-100 bg-slate-50 p-5 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                            Matched Skills
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {app.matchedSkills.length > 0 ? (
                              app.matchedSkills.map((s) => (
                                <span
                                  key={s.name}
                                  className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${
                                    s.verified 
                                      ? 'bg-blue-50 text-blue-700 border border-blue-200' 
                                      : 'bg-green-50 text-green-700'
                                  }`}
                                >
                                  {s.verified && <BadgeCheck size={12} className="text-blue-600" />}
                                  {s.name} · Lv{s.userLevel}
                                  
                                  <span className={`text-[10px] ml-1 font-bold uppercase tracking-wider ${s.verified ? 'text-blue-600' : 'text-green-600 opacity-70'}`}>
                                    {s.verified ? 'Verified' : 'Unverified'}
                                  </span>
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">None</span>
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                            Missing Skills
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {app.missingSkills.length > 0 ? (
                              app.missingSkills.map((s) => (
                                <span
                                  key={s.name}
                                  className="text-xs bg-red-50 text-red-600 px-2.5 py-1 rounded-full font-medium"
                                >
                                  {s.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-slate-400">None</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                          Portfolio{' '}
                          {app.profile?.portfolio_name
                            ? `— ${app.profile.portfolio_name}`
                            : ''}
                        </p>
                        <DocumentViewer url={app.profile?.portfolio_url || null} />
                      </div>

                      <p className="text-xs text-slate-400">
                        Applied {new Date(app.applied_at).toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}