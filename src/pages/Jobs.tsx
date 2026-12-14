import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Briefcase, Search, Filter, X } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { JobCard } from '../components/JobCard';
import { rankJobs } from '../lib/matching';
import type { JobWithSkills, UserSkill, MatchedJob } from '../types';

type SortKey = 'match' | 'newest' | 'title';

export function Jobs() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<MatchedJob[]>([]);
  const [appliedJobs, setAppliedJobs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  // ---- Filters ----
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [jobType, setJobType] = useState<string>('All');
  const [location, setLocation] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortKey>('match');
  const [showFilters, setShowFilters] = useState(false);

  const highlightId = searchParams.get('highlight');

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  useEffect(() => {
    if (highlightId && !loading) {
      setTimeout(() => {
        const el = document.getElementById(`job-${highlightId}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 300);
    }
  }, [highlightId, loading]);

  const fetchData = async () => {
    if (!user) return;
    try {
      setLoading(true);

      const [jobsRes, userSkillsRes, appsRes] = await Promise.all([
        supabase
          .from('jobs')
          .select('*, job_skills ( id, job_id, skill_id, weight, skills ( id, name, category ) )')
          .order('created_at', { ascending: false }),
        supabase
          .from('user_skills')
          .select('id, user_id, skill_id, proficiency, created_at, skills ( id, name, category )')
          .eq('user_id', user.id),
        supabase
          .from('applications')
          .select('job_id')
          .eq('user_id', user.id),
      ]);

      if (jobsRes.error) throw jobsRes.error;
      if (userSkillsRes.error) throw userSkillsRes.error;
      if (appsRes.error) throw appsRes.error;

      const eligibleJobs = (jobsRes.data || []).filter((job: any) => ['Tandag', 'Tago'].includes(job.workplace_municipality) && job.location_verified === true);
      const ranked = rankJobs(
        eligibleJobs as any as JobWithSkills[],
        userSkillsRes.data as any as UserSkill[]
      );

      setJobs(ranked);
      setAppliedJobs(new Set((appsRes.data || []).map((a: any) => a.job_id)));
    } catch (err) {
      console.error('Jobs fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (jobId: string) => {
    if (!user) return;

    const target = jobs.find((j) => j.id === jobId);
    if (target && target.matchScore < (target.min_match_rate ?? 0)) {
      alert(
        `This job requires at least ${target.min_match_rate}% match. Your match is ${target.matchScore}%.`
      );
      return;
    }

    const { error } = await supabase
      .from('applications')
      .insert([{ user_id: user.id, job_id: jobId, status: 'Pending' }]);

    if (error) {
      alert(error.message);
      return;
    }

    setAppliedJobs(new Set([...appliedJobs, jobId]));
  };

  // ---- Derive filter options from data ----
  const jobTypes = useMemo(
    () => ['All', ...Array.from(new Set(jobs.map((j) => j.type))).sort()],
    [jobs]
  );

  const locations = useMemo(
    () => ['All', ...Array.from(new Set(jobs.map((j) => j.location))).sort()],
    [jobs]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) =>
      j.job_skills?.forEach((js) => {
        if (js.skills?.category) set.add(js.skills.category);
      })
    );
    return ['All', ...Array.from(set).sort()];
  }, [jobs]);

  // ---- Filter + Sort ----
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();

    const list = jobs.filter((j) => {
      if (q) {
        const hay =
          `${j.title} ${j.company} ${j.location} ${j.type} ${j.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (jobType !== 'All' && j.type !== jobType) return false;
      if (location !== 'All' && j.location !== location) return false;
      if (category !== 'All') {
        const hasCat = j.job_skills?.some((js) => js.skills?.category === category);
        if (!hasCat) return false;
      }
      return true;
    });

    if (sortBy === 'match') list.sort((a, b) => b.matchScore - a.matchScore);
    else if (sortBy === 'newest')
      list.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    else if (sortBy === 'title')
      list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [jobs, search, jobType, location, category, sortBy]);

  const activeFilterCount =
    (category !== 'All' ? 1 : 0) +
    (jobType !== 'All' ? 1 : 0) +
    (location !== 'All' ? 1 : 0);

  const clearFilters = () => {
    setCategory('All');
    setJobType('All');
    setLocation('All');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-slate-800">Matched Jobs</h1>
            <p className="text-slate-500 mt-1">
              Ranked by how well your skills match each opportunity
            </p>
          </div>

          {/* Search + Sort + Filter toolbar */}
          <div className="mb-6 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={20}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, company, location..."
                className="w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-4 py-3 border border-slate-300 rounded-xl bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="match">Sort: Best Match</option>
              <option value="newest">Sort: Newest</option>
              <option value="title">Sort: Title (A-Z)</option>
            </select>

            <button
              onClick={() => setShowFilters((v) => !v)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl border font-medium text-sm transition ${
                showFilters || activeFilterCount > 0
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Filter size={16} />
              Filters
              {activeFilterCount > 0 && (
                <span className="bg-white text-indigo-600 text-xs font-bold px-2 py-0.5 rounded-full">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="mb-6 bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
                  Refine Results
                </h3>
                {activeFilterCount > 0 && (
                  <button
                    onClick={clearFilters}
                    className="text-xs text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg flex items-center gap-1"
                  >
                    <X size={12} /> Clear all
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Job Type
                  </label>
                  <select
                    value={jobType}
                    onChange={(e) => setJobType(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {jobTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Location
                  </label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {locations.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Result counter */}
          {!loading && (
            <p className="text-xs text-slate-500 mb-4">
              Showing <span className="font-semibold">{filtered.length}</span> of{' '}
              <span className="font-semibold">{jobs.length}</span> jobs
            </p>
          )}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <div className="bg-indigo-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Briefcase className="text-indigo-600" size={28} />
              </div>
              <p className="text-slate-500">
                {search || activeFilterCount > 0
                  ? 'No jobs match your filters.'
                  : 'No jobs available right now.'}
              </p>
              {(search || activeFilterCount > 0) && (
                <button
                  onClick={() => {
                    setSearch('');
                    clearFilters();
                  }}
                  className="mt-4 text-sm text-indigo-600 hover:underline font-medium"
                >
                  Clear search & filters
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {filtered.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  applied={appliedJobs.has(job.id)}
                  onApply={handleApply}
                  highlighted={highlightId === job.id}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}