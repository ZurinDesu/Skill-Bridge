import { useEffect, useState } from 'react';
import { FileText, ChevronDown, ChevronUp, ExternalLink, Search } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { AdminSidebar } from '../components/AdminSidebar';
import { Avatar } from '../components/Avatar';
import { calculateMatchScore } from '../lib/matching';
import type { JobWithSkills, UserSkill } from '../types';

interface AdminApplication {
  id: string;
  status: string;
  applied_at: string;
  user_id: string;
  job_id: string;
  jobs: { title: string; company: string; location: string } | null;
  profile: { full_name: string | null; email: string | null; avatar_url: string | null; portfolio_url: string | null } | null;
  matchScore: number | null;
  matchedSkills: { name: string; userLevel: number }[];
  missingSkills: { name: string }[];
  portfolio_name: string | null;
  portfolio_text: string | null;
  portfolio_url: string | null;
}

const statusColors: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-700',
  Reviewed: 'bg-blue-100 text-blue-700',
  Accepted: 'bg-green-100 text-green-700',
  Rejected: 'bg-red-100 text-red-700',
  Resigned: 'bg-slate-200 text-slate-600',
};

function AdminPortfolioViewer({ url }: { url: string }) {
  const cleanUrl = url.toLowerCase().split('?')[0].split('#')[0];
  const isImage = /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(cleanUrl);
  const isPdf = cleanUrl.endsWith('.pdf');

  return (
    <div className="admin-portfolio-viewer mt-2 w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {isImage ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="block bg-slate-100">
          <img
            src={url}
            alt="Student portfolio"
            className="block max-h-[560px] w-full object-contain"
            loading="lazy"
          />
        </a>
      ) : isPdf ? (
        <iframe
          src={`${url}#toolbar=0&navpanes=0`}
          className="block h-[560px] w-full max-w-full"
          title="Student portfolio PDF"
        />
      ) : (
        <iframe
          src={`https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`}
          className="block h-[560px] w-full max-w-full"
          title="Student portfolio document"
        />
      )}
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-200 bg-slate-50 p-3">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
        >
          Open full portfolio <ExternalLink size={14} />
        </a>
      </div>
    </div>
  );
}

export function AdminApplications() {
  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('All');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      setLoading(true);

      const { data: appsData, error: appsErr } = await supabase
        .from('applications')
        .select('id, status, applied_at, user_id, job_id, jobs ( title, company, location )')
        .order('applied_at', { ascending: false });

      if (appsErr) throw appsErr;

      const { data: profilesData } = await supabase
        .from('profiles')
        .select(
          'id, full_name, email, avatar_url, portfolio_name, portfolio_text, portfolio_url, role'
        );

      const profileMap = new Map((profilesData || []).map((p) => [p.id, p]));

      const { data: jobsData } = await supabase
        .from('jobs')
        .select('*, job_skills ( id, job_id, skill_id, weight, skills ( id, name, category ) )');

      const { data: userSkillsData } = await supabase
        .from('user_skills')
        .select('id, user_id, skill_id, proficiency, created_at, skills ( id, name, category )');

      const jobMap = new Map((jobsData || []).map((j: any) => [j.id, j]));

      const userSkillsByUser = new Map<string, UserSkill[]>();
      (userSkillsData || []).forEach((us: any) => {
        if (!userSkillsByUser.has(us.user_id)) userSkillsByUser.set(us.user_id, []);
        userSkillsByUser.get(us.user_id)!.push(us);
      });

      const enriched = (appsData || []).map((a: any) => {
        const profile = profileMap.get(a.user_id) || null;
        const job = jobMap.get(a.job_id) as JobWithSkills | undefined;
        const userSkills = userSkillsByUser.get(a.user_id) || [];

        let matchScore: number | null = null;
        let matchedSkills: { name: string; userLevel: number }[] = [];
        let missingSkills: { name: string }[] = [];

        if (job) {
          const result = calculateMatchScore(job, userSkills);
          matchScore = result.score;
          matchedSkills = result.matched.map((m) => ({ name: m.name, userLevel: m.userLevel }));
          missingSkills = result.missing.map((m) => ({ name: m.name }));
        }

        return {
          ...a,
          profile,
          matchScore,
          matchedSkills,
          missingSkills,
          portfolio_name: profile?.portfolio_name || null,
          portfolio_text: profile?.portfolio_text || null,
          portfolio_url: profile?.portfolio_url || null,
        };
      });

      setApplications(enriched);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = applications.filter((a) => {
    const statusMatch = filter === 'All' || a.status === filter;
    const q = search.trim().toLowerCase();
    const searchMatch = !q || [a.profile?.full_name, a.profile?.email, a.jobs?.title, a.jobs?.company, a.jobs?.location, a.status].some((v) => String(v || '').toLowerCase().includes(q));
    return statusMatch && searchMatch;
  });

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8 flex items-center gap-3">
            <FileText className="text-purple-600" size={32} />
            <div>
              <h1 className="text-3xl font-bold text-slate-800">View Applications</h1>
              <p className="text-slate-500 mt-1">
                Read-only view of every application across the platform
              </p>
            </div>
          </div>

          <div className="relative mb-4"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student, email, job or company..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-purple-500" /></div>

          <div className="flex gap-2 mb-6 flex-wrap">
            {['All', 'Pending', 'Reviewed', 'Accepted', 'Rejected'].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  filter === s
                    ? 'bg-purple-600 text-white shadow-md'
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

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <FileText className="text-slate-300 mx-auto mb-3" size={48} />
              <p className="text-slate-500">
                {filter === 'All' ? 'No applications yet.' : `No ${filter} applications.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((app) => (
                <div
                  key={app.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
                >
                  <div className="admin-application-summary p-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Avatar
                        url={app.profile?.avatar_url || null}
                        name={app.profile?.full_name || app.profile?.email || null}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">
                          {app.profile?.full_name || 'Unknown'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{app.profile?.email}</p>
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

                    <span
                      className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                        statusColors[app.status]
                      }`}
                    >
                      {app.status}
                    </span>

                    <button
                      onClick={() => setExpanded(expanded === app.id ? null : app.id)}
                      className="p-2 text-slate-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg"
                      title="View details"
                    >
                      {expanded === app.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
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
                                  className="text-xs bg-green-50 text-green-700 px-2.5 py-1 rounded-full font-medium"
                                >
                                  {s.name} · Lv{s.userLevel}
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
                          Portfolio {app.portfolio_name ? `— ${app.portfolio_name}` : ''}
                        </p>
                        {app.portfolio_url ? (
                          <AdminPortfolioViewer url={app.portfolio_url} />
                        ) : app.portfolio_text ? (
                          <div className="bg-white rounded-xl p-4 border border-slate-200 max-h-72 overflow-y-auto">
                            <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans break-words">
                              {app.portfolio_text}
                            </pre>
                          </div>
                        ) : (
                          <p className="text-sm text-slate-400">No portfolio uploaded.</p>
                        )}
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