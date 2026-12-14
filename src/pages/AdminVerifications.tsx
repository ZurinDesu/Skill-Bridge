import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Clock,
  FileText,
  Search,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { AdminSidebar } from '../components/AdminSidebar';
import { Avatar } from '../components/Avatar';

interface VerificationRow {
  id: string;
  user_id: string;
  skill_id: string;
  proficiency: number;
  verified: boolean;
  verification_method: string | null;
  verification_note: string | null;
  verified_at: string | null;
  verification_status: 'none' | 'pending' | 'verified' | 'rejected';
  verification_feedback: string | null;
  skills: { name: string; category: string } | null;
  profile: {
    full_name: string | null;
    email: string | null;
    avatar_url: string | null;
  } | null;
}

const methodLabels: Record<string, string> = {
  assessment: 'Skill Assessment',
  certificate: 'Certificate Upload',
  portfolio: 'Portfolio Submission',
  project: 'Project Experience',
};

type FilterKey = 'pending' | 'verified' | 'rejected' | 'all';

export function AdminVerifications() {
  const [items, setItems] = useState<VerificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('pending');
  const [skillFilter, setSkillFilter] = useState('All');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);

      const { data: usData, error } = await supabase
        .from('user_skills')
        .select(
          'id, user_id, skill_id, proficiency, verified, verification_method, verification_note, verified_at, verification_status, verification_feedback, skills ( name, category )'
        )
        .not('verification_method', 'is', null)
        .order('verified_at', { ascending: false, nullsFirst: true });

      if (error) throw error;

      const userIds = [...new Set((usData || []).map((u: any) => u.user_id))];

      const profileMap = new Map<string, any>();
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, full_name, email, avatar_url')
          .in('id', userIds);
        (profilesData || []).forEach((p) => profileMap.set(p.id, p));
      }

      const enriched: VerificationRow[] = (usData || []).map((u: any) => ({
        ...u,
        profile: profileMap.get(u.user_id) || null,
      }));

      setItems(enriched);
    } catch (err) {
      console.error('AdminVerifications fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const approve = async (id: string) => {
    const { data, error } = await supabase
      .from('user_skills')
      .update({
        verified: true,
        verified_at: new Date().toISOString(),
        verification_status: 'verified',
        verification_feedback: null,
      })
      .eq('id', id)
      .select('id');

    if (error) {
      alert('Approve failed: ' + error.message);
      return;
    }

    if (!data || data.length === 0) {
      alert(
        'Approve failed: no row was updated.\n' +
          'This usually means you are not an admin, or the RLS policy "Admins can update any user_skills" is missing.'
      );
      return;
    }

    setItems((prev) =>
      prev.map((i) =>
        i.id === id
          ? {
              ...i,
              verified: true,
              verified_at: new Date().toISOString(),
              verification_status: 'verified',
              verification_feedback: null,
            }
          : i
      )
    );

  };

  const reject = async (id: string) => {
    const reason = prompt(
      'Why are you rejecting this verification?\nThe student will see this message.',
      ''
    );

    if (reason === null) return;
    const trimmed = reason.trim();

    if (!trimmed) {
      alert('Please provide a reason for the rejection.');
      return;
    }

    const { data, error } = await supabase
      .from('user_skills')
      .update({
        verified: false,
        verified_at: null,
        verification_status: 'rejected',
        verification_feedback: trimmed,
      })
      .eq('id', id)
      .select('id');

    if (error) {
      alert('Reject failed: ' + error.message);
      return;
    }

    if (!data || data.length === 0) {
      alert(
        'Reject failed: no row was updated.\n' +
          'This usually means you are not an admin, or the RLS policy "Admins can update any user_skills" is missing.'
      );
      return;
    }

    setItems((prev) =>
      prev.map((i) =>
        i.id === id
          ? {
              ...i,
              verified: false,
              verified_at: null,
              verification_status: 'rejected',
              verification_feedback: trimmed,
            }
          : i
      )
    );

  };

  const skillOptions = Array.from(new Set(items.map((i) => i.skills?.name).filter(Boolean))).sort() as string[];
  const filtered = items.filter((i) => {
    const statusMatch = filter === 'all' || i.verification_status === filter;
    const skillMatch = skillFilter === 'All' || i.skills?.name === skillFilter;
    const q = search.trim().toLowerCase();
    const searchMatch = !q || [i.skills?.name, i.skills?.category, i.profile?.full_name, i.profile?.email, i.verification_method].some((v) => String(v || '').toLowerCase().includes(q));
    return statusMatch && skillMatch && searchMatch;
  });

  const pendingCount = items.filter(
    (i) => i.verification_status === 'pending'
  ).length;
  const verifiedCount = items.filter(
    (i) => i.verification_status === 'verified'
  ).length;
  const rejectedCount = items.filter(
    (i) => i.verification_status === 'rejected'
  ).length;

  const extractFileUrl = (note: string | null): string | null => {
    if (!note) return null;
    const match = note.match(/File:\s*(https?:\/\/\S+)/);
    return match ? match[1] : null;
  };

  const cleanNote = (note: string | null): string => {
    if (!note) return '';
    return note.replace(/\nFile:\s*https?:\/\/\S+/g, '').trim();
  };

  const tabs: { id: FilterKey; label: string; count: number }[] = [
    { id: 'pending', label: 'Pending', count: pendingCount },
    { id: 'verified', label: 'Verified', count: verifiedCount },
    { id: 'rejected', label: 'Rejected', count: rejectedCount },
    { id: 'all', label: 'All', count: items.length },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="admin-verifications-page flex-1 min-w-0 p-8 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          <div className="admin-verifications-heading mb-8 flex items-center gap-3">
            <div className="bg-purple-100 p-2.5 rounded-xl">
              <BadgeCheck className="text-purple-600" size={26} />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-800">
                Skill Verifications
              </h1>
              <p className="text-slate-500 mt-1">
                Review student submissions and grant Verified badges
              </p>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-3">
            <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student or skill..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-purple-500" /></div>
            <select value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)} className="w-full px-3 py-3 rounded-xl border border-slate-200 bg-white text-sm"><option value="All">All skills</option>{skillOptions.map((skill) => <option key={skill} value={skill}>{skill}</option>)}</select>
          </div>

          <div className="flex gap-2 mb-6 flex-wrap">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  filter === tab.id
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {tab.label}
                <span className="ml-2 text-xs opacity-75">({tab.count})</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <BadgeCheck className="text-slate-300 mx-auto mb-3" size={48} />
              <p className="text-slate-500">
                {filter === 'pending'
                  ? 'No pending verification requests.'
                  : filter === 'verified'
                  ? 'No verified skills yet.'
                  : filter === 'rejected'
                  ? 'No rejected verifications.'
                  : 'No verification requests yet.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const fileUrl = extractFileUrl(item.verification_note);
                const note = cleanNote(item.verification_note);
                const methodLabel =
                  methodLabels[item.verification_method || ''] ||
                  item.verification_method;

                const isVerified = item.verification_status === 'verified';
                const isRejected = item.verification_status === 'rejected';

                return (
                  <div
                    key={item.id}
                    className={`admin-verification-card min-w-0 bg-white rounded-2xl border p-5 transition ${
                      isVerified
                        ? 'border-green-200 bg-green-50/30'
                        : isRejected
                        ? 'border-red-200 bg-red-50/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="admin-verification-card-inner flex items-start gap-4 min-w-0">
                      <Avatar
                        url={item.profile?.avatar_url || null}
                        name={
                          item.profile?.full_name ||
                          item.profile?.email ||
                          null
                        }
                        size="md"
                      />

                      <div className="admin-verification-content flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-800">
                            {item.profile?.full_name || 'Unknown User'}
                          </p>
                          <span className="text-xs text-slate-400">
                            {item.profile?.email}
                          </span>
                        </div>

                        <p className="text-sm mt-1">
                          <span className="font-semibold text-slate-700">
                            {item.skills?.name}
                          </span>{' '}
                          <span className="text-xs text-slate-400">
                            ({item.skills?.category}) · Level {item.proficiency}
                            /5
                          </span>
                        </p>

                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className="text-xs font-medium bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                            {methodLabel}
                          </span>
                          {isVerified ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2 py-1 rounded-full">
                              <CheckCircle2 size={12} /> Verified
                            </span>
                          ) : isRejected ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-1 rounded-full">
                              <XCircle size={12} /> Rejected
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-1 rounded-full">
                              <Clock size={12} /> Pending
                            </span>
                          )}
                        </div>

                        {note && (
                          <div className="mt-3 bg-slate-50 rounded-lg p-3 border border-slate-200">
                            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                              Submission Details
                            </p>
                            <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans break-words">
                              {note}
                            </pre>
                          </div>
                        )}

                        {fileUrl && (
                          <a
                            href={fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="admin-verification-file-link inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-2.5 py-1.5 rounded-lg mt-2 transition"
                          >
                            <FileText size={12} />
                            View uploaded file
                            <ExternalLink size={12} />
                          </a>
                        )}

                        {isRejected && item.verification_feedback && (
                          <div className="mt-3 bg-red-50 rounded-lg p-3 border border-red-200">
                            <p className="text-xs font-semibold text-red-700 uppercase tracking-wider mb-1">
                              Rejection Reason
                            </p>
                            <p className="text-xs text-red-800 whitespace-pre-wrap">
                              {item.verification_feedback}
                            </p>
                          </div>
                        )}

                        {isVerified && item.verified_at && (
                          <p className="text-xs text-slate-400 mt-2">
                            Verified on{' '}
                            {new Date(item.verified_at).toLocaleString()}
                          </p>
                        )}
                      </div>

                      <div className="admin-verification-actions flex flex-col gap-2 flex-shrink-0">
                        {isVerified ? (
                          <button
                            onClick={() => reject(item.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg transition"
                            title="Revoke verification"
                          >
                            <XCircle size={14} /> Revoke
                          </button>
                        ) : isRejected ? (
                          <button
                            onClick={() => approve(item.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 px-3 py-2 rounded-lg transition"
                          >
                            <CheckCircle2 size={14} /> Approve
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => approve(item.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 px-3 py-2 rounded-lg transition"
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
                            <button
                              onClick={() => reject(item.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-lg transition"
                            >
                              <XCircle size={14} /> Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}