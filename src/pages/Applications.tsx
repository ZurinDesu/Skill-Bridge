import { useEffect, useState } from 'react';
import { FileText, Trash2, BadgeCheck, Clock, ExternalLink, Search } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';

interface ApplicationRow {
  id: string;
  status: string;
  applied_at: string;
  jobs: {
    id: string;
    title: string;
    company: string;
    location: string;
    type: string;
  } | null;
  profiles: {
    portfolio_url: string | null;
    portfolio_text: string | null;
    portfolio_name: string | null;
  } | null;
}

interface SkillBadge {
  id: string;
  verified: boolean;
  name: string;
}

const statusColors: Record<string, string> = {
  Pending: 'bg-amber-100 text-amber-700',
  Reviewed: 'bg-blue-100 text-blue-700',
  Accepted: 'bg-green-100 text-green-700',
  Rejected: 'bg-red-100 text-red-700',
  Resigned: 'bg-slate-200 text-slate-600',
};

// Helper component to render the original document accurately
const DocumentViewer = ({ url }: { url: string | null }) => {
  if (!url) return <p className="text-xs text-slate-400">No portfolio uploaded.</p>;

  const isPdf = url.toLowerCase().split('?')[0].endsWith('.pdf');
  
  return (
    <div className="mt-4 border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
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
      
      <div className="p-2 bg-white border-t border-slate-200 text-center">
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

export function Applications() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [mySkills, setMySkills] = useState<SkillBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  useEffect(() => {
    if (user) fetchApplications();
  }, [user]);

  const fetchApplications = async () => {
    if (!user) return;
    try {
      setLoading(true);
      
      // Fetch applications and the student's profile separately.
      // applications.user_id references auth.users, not public.profiles,
      // so PostgREST cannot embed profiles through that column.
      const [appsResult, profileResult] = await Promise.all([
        supabase
          .from('applications')
          .select(`
            id, status, applied_at,
            jobs ( id, title, company, location, type )
          `)
          .eq('user_id', user.id)
          .order('applied_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('portfolio_url, portfolio_text, portfolio_name')
          .eq('id', user.id)
          .maybeSingle(),
      ]);

      if (appsResult.error) throw appsResult.error;
      const studentProfile = profileResult.error ? null : profileResult.data;
      setApplications(
        ((appsResult.data || []) as any[]).map((application) => ({
          ...application,
          profiles: studentProfile,
        }))
      );

      // Fetch user skills to show verification status.
      const { data: skillsData, error: skillsError } = await supabase
        .from('user_skills')
        .select('id, verified, skills(name)')
        .eq('user_id', user.id);

      if (!skillsError) {
        setMySkills(
          (skillsData || []).map((s: any) => ({
            id: s.id,
            verified: s.verified,
            name: s.skills?.name || 'Unknown',
          }))
        );
      }
    } catch (err) {
      console.error('Applications fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const deleteApplication = async (id: string) => {
    if (!confirm('Remove this application?')) return;
    const { error } = await supabase
      .from('applications')
      .delete()
      .eq('id', id)
      .eq('user_id', user?.id);

    if (error) {
      alert('Delete failed: ' + error.message);
      return;
    }
    setApplications((prev) => prev.filter((a) => a.id !== id));
  };

  const filteredApplications = applications.filter((app) => {
    const q = search.trim().toLowerCase();
    return (statusFilter === 'All' || app.status === statusFilter) && (!q || [app.jobs?.title, app.jobs?.company, app.jobs?.location, app.jobs?.type, app.status].some((v) => String(v || '').toLowerCase().includes(q)));
  });

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-800">Applications</h1>
            <p className="text-slate-500 mt-1">Track the status of every job you applied to</p>
          </div>

          {applications.length > 0 && <div className="mb-5 grid grid-cols-1 sm:grid-cols-[1fr_190px] gap-3">
            <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search job title, company or location..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500" /></div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full px-3 py-3 rounded-xl border border-slate-200 bg-white text-sm"><option value="All">All statuses</option>{Array.from(new Set(applications.map((a) => a.status))).sort().map((status) => <option key={status} value={status}>{status}</option>)}</select>
          </div>}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <div className="bg-indigo-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FileText className="text-indigo-600" size={28} />
              </div>
              <p className="text-slate-500">{applications.length === 0 ? 'No applications yet. Browse Matched Jobs to apply!' : 'No applications match your search or filter.'}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredApplications.map((app) => (
                <div
                  key={app.id}
                  className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-start justify-between gap-4"
                >
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-slate-800">{app.jobs?.title}</h3>
                    <p className="text-sm text-slate-500">
                      {app.jobs?.company} • {app.jobs?.location} • {app.jobs?.type}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Applied {new Date(app.applied_at).toLocaleDateString()}
                    </p>
                    
                    {/* Verification Status of Skills used */}
                    {mySkills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 mt-1 mr-1">
                          Your Skills:
                        </span>
                        {mySkills.slice(0, 5).map((s) => (
                          <span
                            key={s.id}
                            className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium ${
                              s.verified
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {s.verified ? <BadgeCheck size={10} /> : <Clock size={10} />}
                            {s.name}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Render the Document Viewer here */}
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                        Attached Portfolio {app.profiles?.portfolio_name ? `— ${app.profiles.portfolio_name}` : ''}
                      </p>
                      <DocumentViewer url={app.profiles?.portfolio_url || null} />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0 self-start md:self-center">
                    <span
                      className={`text-xs font-medium px-3 py-1.5 rounded-full ${
                        statusColors[app.status]
                      }`}
                    >
                      {app.status}
                    </span>

                    <button
                      onClick={() => deleteApplication(app.id)}
                      className="p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 transition"
                      title="Remove"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}