import { useState, useEffect, useMemo } from 'react';
import { Search, User, BadgeCheck, FileText, X, Send, ExternalLink, Filter, Award } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { Avatar } from '../components/Avatar';
import type { UserProfile, UserSkill, Job } from '../types';

const DocumentViewer = ({ url }: { url: string | null }) => {
  if (!url) return <p className="text-slate-400 text-sm">No portfolio document uploaded.</p>;

  const isPdf = url.toLowerCase().split('?')[0].endsWith('.pdf');

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
      {isPdf ? (
        <iframe
          src={`${url}#toolbar=0&navpanes=0`}
          className="w-full h-[450px] portfolio-frame"
          title="Portfolio PDF"
        />
      ) : (
        <iframe
          src={`https://docs.google.com/viewer?url=${encodeURIComponent(url)}&embedded=true`}
          className="w-full h-[450px] portfolio-frame"
          title="Portfolio Document"
        />
      )}

      <div className="p-3 bg-slate-50 border-t border-slate-200 text-center">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
        >
          Open original file in new tab <ExternalLink size={14} />
        </a>
      </div>
    </div>
  );
};

interface RecommendedStudent extends UserProfile {
  verifiedCount: number;
  skillCount: number;
}

export function EmployerTalentSearch() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [students, setStudents] = useState<RecommendedStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<UserProfile | null>(null);

  const [allSkills, setAllSkills] = useState<{ id: string; name: string }[]>([]);
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string>('All');

  const [studentSkills, setStudentSkills] = useState<UserSkill[]>([]);
  const [myJobs, setMyJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [sendingOffer, setSendingOffer] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchInitialData();
  }, [user]);

  const fetchInitialData = async () => {
    if (!user) return;
    try {
      setLoading(true);

      const { data: jobsData } = await supabase.from('jobs').select('*').eq('employer_id', user.id);
      setMyJobs(jobsData || []);

      const { data: skillsData } = await supabase.from('skills').select('id, name').order('name');
      setAllSkills(skillsData || []);

      const { data: profilesData } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .eq('is_deleted', false);

      if (!profilesData) {
        setLoading(false);
        return;
      }

      const { data: userSkillsData } = await supabase
        .from('user_skills')
        .select('user_id, verified, skill_id, proficiency, skills(name, category)');

      const statsMap = new Map<string, { verifiedCount: number; skillCount: number }>();

      (userSkillsData || []).forEach((us) => {
        if (!statsMap.has(us.user_id)) {
          statsMap.set(us.user_id, { verifiedCount: 0, skillCount: 0 });
        }
        const stats = statsMap.get(us.user_id)!;
        stats.skillCount++;
        if (us.verified) stats.verifiedCount++;
      });

      const enrichedStudents = profilesData
        .map((p) => {
          const stats = statsMap.get(p.id) || { verifiedCount: 0, skillCount: 0 };
          return {
            ...p,
            verifiedCount: stats.verifiedCount,
            skillCount: stats.skillCount,
          };
        })
        .sort((a, b) => {
          if (b.verifiedCount !== a.verifiedCount) {
            return b.verifiedCount - a.verifiedCount;
          }
          return b.skillCount - a.skillCount;
        });

      setStudents(enrichedStudents);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openProfile = async (student: UserProfile) => {
    setSelectedStudent(student);
    setMessage('');
    setSelectedJobId('');

    const { data } = await supabase
      .from('user_skills')
      .select('*, skills(name, category)')
      .eq('user_id', student.id);

    setStudentSkills((data as any) || []);
  };

  const sendOffer = async () => {
    if (!selectedJobId) {
      setMessage('Please select a job to offer.');
      return;
    }
    setSendingOffer(true);

    const { error } = await supabase.from('job_offers').insert([
      {
        employer_id: user?.id,
        student_id: selectedStudent?.id,
        job_id: selectedJobId,
        status: 'pending',
      },
    ]);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage('Offer sent successfully! The student will be notified.');
    }
    setSendingOffer(false);
  };

  const handleSearch = async (e?: React.FormEvent, skillFilter = selectedSkillFilter) => {
    if (e) e.preventDefault();

    if (!searchQuery.trim() && skillFilter === 'All') {
      fetchInitialData();
      return;
    }

    setLoading(true);

    try {
      let query = supabase
        .from('profiles')
        .select('*')
        .eq('role', 'student')
        .eq('is_deleted', false);

      if (searchQuery.trim()) {
        query = query.or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`);
      }

      const { data: profilesData, error } = await query;

      if (error) throw error;

      let filteredProfiles = profilesData || [];

      if (skillFilter !== 'All') {
        const { data: usersWithSkill } = await supabase
          .from('user_skills')
          .select('user_id')
          .eq('skill_id', skillFilter);

        const allowedUserIds = new Set((usersWithSkill || []).map((u) => u.user_id));

        filteredProfiles = filteredProfiles.filter((p) => allowedUserIds.has(p.id));
      }

      const { data: userSkillsData } = await supabase
        .from('user_skills')
        .select('user_id, verified')
        .in('user_id', filteredProfiles.map((p) => p.id));

      const statsMap = new Map<string, number>();
      (userSkillsData || []).forEach((us) => {
        if (us.verified) {
          statsMap.set(us.user_id, (statsMap.get(us.user_id) || 0) + 1);
        }
      });

      const enriched = filteredProfiles
        .map((p) => ({
          ...p,
          verifiedCount: statsMap.get(p.id) || 0,
          skillCount: 0,
        }))
        .sort((a, b) => b.verifiedCount - a.verifiedCount);

      setStudents(enriched);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedSkillFilter('All');
    fetchInitialData();
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto employer-talent-page">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8 flex justify-between items-end talent-header">
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Talent Search</h1>
              <p className="text-slate-500 mt-1">
                Find top students by verified skills and send direct job offers.
              </p>
            </div>
            <div className="bg-indigo-50 text-indigo-700 px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 border border-indigo-100">
              <Award size={18} /> Top Recommended First
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-8 flex flex-col md:flex-row gap-3 talent-search-tools">
            <form onSubmit={handleSearch} className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  size={20}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </form>

            <div className="relative md:w-64">
              <Filter
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={16}
              />
              <select
                value={selectedSkillFilter}
                onChange={(e) => {
                  const value = e.target.value;
                  setSelectedSkillFilter(value);
                  handleSearch(undefined, value);
                }}
                className="w-full pl-9 pr-8 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white appearance-none font-medium text-slate-700 cursor-pointer"
              >
                <option value="All">All Skills</option>
                {allSkills.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!loading && (
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Showing <span className="font-bold text-slate-800">{students.length}</span>{' '}
                students
                {selectedSkillFilter !== 'All' &&
                  ` with ${allSkills.find((s) => s.id === selectedSkillFilter)?.name}`}
              </p>
              {(searchQuery || selectedSkillFilter !== 'All') && (
                <button
                  onClick={resetFilters}
                  className="text-xs text-indigo-600 hover:underline font-medium"
                >
                  Clear Filters
                </button>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" />
            </div>
          ) : students.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <p className="text-slate-500">No students found matching your criteria.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 talent-student-grid">
              {students.map((student) => (
                <div
                  key={student.id}
                  className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-4 hover:shadow-md transition relative overflow-hidden talent-card"
                >
                  <Avatar
                    url={student.avatar_url}
                    name={student.full_name || student.email}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-800 truncate">
                      {student.full_name || 'Unnamed Student'}
                    </h3>
                    <p className="text-sm text-slate-500 truncate">{student.email}</p>

                    {student.verifiedCount > 0 && (
                      <div className="flex items-center gap-1 mt-1.5 text-xs font-semibold text-blue-700 bg-blue-50 w-fit px-2 py-0.5 rounded-full border border-blue-100">
                        <BadgeCheck size={12} />
                        {student.verifiedCount} Verified Skills
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => openProfile(student)}
                    className="text-sm font-medium text-indigo-600 bg-indigo-50 px-4 py-2 rounded-lg hover:bg-indigo-100 transition whitespace-nowrap"
                  >
                    View Profile
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedStudent && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 talent-profile-overlay">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col talent-profile-modal">
              <div className="flex items-center justify-between p-6 border-b border-slate-200 bg-slate-50 rounded-t-2xl">
                <div className="flex items-center gap-4">
                  <Avatar
                    url={selectedStudent.avatar_url}
                    name={selectedStudent.full_name || selectedStudent.email}
                    size="lg"
                  />
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">
                      {selectedStudent.full_name || 'Unnamed Student'}
                    </h2>
                    <p className="text-slate-500">{selectedStudent.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="p-2 hover:bg-slate-200 rounded-full transition"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto flex-1 space-y-6">
                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                    <User size={16} /> About
                  </h3>
                  <p className="text-slate-700 whitespace-pre-wrap">
                    {selectedStudent.bio || 'No bio provided.'}
                  </p>
                  {selectedStudent.education && (
                    <p className="text-sm text-slate-500 mt-2">
                      🎓 {selectedStudent.education}
                    </p>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <BadgeCheck size={16} /> Skills & Verifications
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {studentSkills.map((us) => (
                      <div
                        key={us.id}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium border ${
                          us.verified
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {us.verified && <BadgeCheck size={14} className="text-blue-600" />}
                        {(us as any).skills?.name || 'Skill'}
                        <span className="text-xs opacity-60 ml-1">Lv{us.proficiency}</span>

                        <span
                          className={`text-[10px] ml-1.5 font-bold uppercase tracking-wider ${
                            us.verified ? 'text-blue-600' : 'text-slate-400'
                          }`}
                        >
                          {us.verified ? 'Verified' : 'Unverified'}
                        </span>
                      </div>
                    ))}
                    {studentSkills.length === 0 && (
                      <p className="text-slate-400 text-sm">No skills added.</p>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <FileText size={16} /> Portfolio
                  </h3>
                  <DocumentViewer url={selectedStudent.portfolio_url || null} />
                </div>
              </div>

              <div className="p-6 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                <h3 className="text-sm font-bold text-slate-800 mb-3">
                  Send a Direct Job Offer
                </h3>
                {myJobs.length === 0 ? (
                  <p className="text-sm text-amber-600 bg-amber-50 p-3 rounded-lg">
                    You need to post a job first before you can offer it to a student.
                  </p>
                ) : (
                  <div className="flex items-center gap-3 offer-controls">
                    <select
                      value={selectedJobId}
                      onChange={(e) => setSelectedJobId(e.target.value)}
                      className="flex-1 px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">-- Select one of your jobs --</option>
                      {myJobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.title} ({j.company})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={sendOffer}
                      disabled={sendingOffer || !selectedJobId}
                      className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-indigo-700 transition disabled:opacity-50"
                    >
                      <Send size={18} />
                      {sendingOffer ? 'Sending...' : 'Send Offer'}
                    </button>
                  </div>
                )}
                {message && (
                  <p
                    className={`text-sm mt-3 ${
                      message.includes('success') ? 'text-green-600' : 'text-red-600'
                    }`}
                  >
                    {message}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}