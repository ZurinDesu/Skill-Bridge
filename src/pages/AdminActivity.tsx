import { useEffect, useState } from 'react';
import {
  Activity,
  FileText,
  BadgeCheck,
  UserPlus,
  XCircle,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Search,
  Lock,
  KeyRound,
  BrainCircuit, // <-- ADDED
  ShieldCheck,  // <-- ADDED
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { AdminSidebar } from '../components/AdminSidebar';
import { Avatar } from '../components/Avatar';

interface ActivityRow {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  description: string;
  metadata: any;
  created_at: string;
}

const actionMeta: Record<string, { icon: any; color: string; label: string }> = {
  'application.created': { icon: FileText, color: 'bg-blue-100 text-blue-700', label: 'Applied' },
  'application.status_changed': { icon: RefreshCw, color: 'bg-amber-100 text-amber-700', label: 'Status Change' },
  'application.deleted': { icon: Trash2, color: 'bg-red-100 text-red-700', label: 'Deleted' },
  'verification.submitted': { icon: BadgeCheck, color: 'bg-indigo-100 text-indigo-700', label: 'Submitted' },
  'verification.approved': { icon: CheckCircle2, color: 'bg-green-100 text-green-700', label: 'Approved' },
  'verification.rejected': { icon: XCircle, color: 'bg-red-100 text-red-700', label: 'Rejected' },
  'user.registered': { icon: UserPlus, color: 'bg-purple-100 text-purple-700', label: 'New User' },
  'user.deleted': { icon: Trash2, color: 'bg-red-100 text-red-700', label: 'User Deleted' },
  'user.restored': { icon: RefreshCw, color: 'bg-green-100 text-green-700', label: 'User Restored' },
  'password.changed': { icon: Lock, color: 'bg-slate-100 text-slate-700', label: 'Password Changed' },
  'password.admin_reset': { icon: KeyRound, color: 'bg-amber-100 text-amber-700', label: 'Password Reset' },
  // ADDED:
  'assessment.passed': { icon: ShieldCheck, color: 'bg-green-100 text-green-700', label: 'Assessment Passed' },
  'assessment.failed': { icon: BrainCircuit, color: 'bg-red-100 text-red-700', label: 'Assessment Failed' },
};

export function AdminActivity() {
  const [logs, setLogs] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300);

      if (error) throw error;
      setLogs(data || []);
    } catch (err) {
      console.error('Activity fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();

    if (!autoRefresh) return;
    const interval = setInterval(fetchLogs, 15000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const filtered = logs.filter((l) => {
    if (filter !== 'All' && l.action !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        l.description.toLowerCase().includes(q) ||
        (l.actor_name || '').toLowerCase().includes(q) ||
        (l.actor_email || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const uniqueActions = ['All', ...Array.from(new Set(logs.map((l) => l.action)))];

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-5xl mx-auto">
          <div className="mb-8 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="bg-purple-100 p-2.5 rounded-xl">
                <Activity className="text-purple-600" size={26} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-slate-800">Activity History</h1>
                <p className="text-slate-500 mt-1">
                  Full audit trail of everything happening in the system
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2.5 cursor-pointer hover:bg-slate-50">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="accent-purple-600"
              />
              <span className="text-sm font-medium text-slate-700">Auto-refresh (15s)</span>
            </label>
          </div>

          <div className="mb-6 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search activity by description or user..."
                className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-4 py-3 border border-slate-300 rounded-xl bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              {uniqueActions.map((a) => (
                <option key={a} value={a}>
                  {a === 'All' ? 'All Actions' : actionMeta[a]?.label || a}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <Activity className="text-slate-300 mx-auto mb-3" size={48} />
              <p className="text-slate-500">No activity recorded yet.</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="divide-y divide-slate-100">
                {filtered.map((log) => {
                  const meta = actionMeta[log.action] || {
                    icon: Activity,
                    color: 'bg-slate-100 text-slate-700',
                    label: log.action,
                  };
                  const Icon = meta.icon;

                  return (
                    <div
                      key={log.id}
                      className="p-5 flex items-start gap-4 hover:bg-slate-50 transition"
                    >
                      <Avatar
                        url={null}
                        name={log.actor_name || log.actor_email || '?'}
                        size="sm"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-800">
                            {log.actor_name || log.actor_email || 'System'}
                          </span>
                          {log.actor_role && (
                            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                              {log.actor_role}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${meta.color}`}
                          >
                            <Icon size={10} />
                            {meta.label}
                          </span>
                        </div>

                        <p className="text-sm text-slate-600 mt-1 break-words">
                          {log.description}
                        </p>

                        {log.metadata && Object.keys(log.metadata).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {Object.entries(log.metadata).map(([k, v]) => (
                              <span
                                key={k}
                                className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono"
                              >
                                {k}: {String(v)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="text-right flex-shrink-0">
                        <p className="text-xs font-medium text-slate-500">
                          {timeAgo(log.created_at)}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(log.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}