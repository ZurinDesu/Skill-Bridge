import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, Inbox, Loader2, MessageCircle, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { AdminSidebar } from '../components/AdminSidebar';
import { supabase } from '../lib/supabaseClient';

type SupportStatus = 'New' | 'In Progress' | 'Resolved';
interface SupportMessage {
  id: string;
  sender_id: string | null;
  sender_name: string | null;
  sender_email: string | null;
  subject: string;
  message: string;
  status: SupportStatus;
  created_at: string;
  updated_at: string;
}

const statusStyles: Record<SupportStatus, string> = {
  New: 'bg-indigo-100 text-indigo-700',
  'In Progress': 'bg-amber-100 text-amber-700',
  Resolved: 'bg-emerald-100 text-emerald-700',
};

export function AdminSupportMessages() {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'All' | SupportStatus>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase
      .from('support_messages')
      .select('*')
      .order('created_at', { ascending: false });
    if (queryError) {
      console.error('Could not load support messages:', queryError);
      setError('Could not load support messages. Check that the support_messages SQL setup has been run.');
    } else {
      const rows = (data || []) as SupportMessage[];
      setMessages(rows);
      setSelectedId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id || null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadMessages();
    const channel = supabase
      .channel('admin-support-messages')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_messages' }, () => loadMessages())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadMessages]);

  const selected = messages.find((item) => item.id === selectedId) || null;
  const counts = useMemo(() => ({
    all: messages.length,
    new: messages.filter((item) => item.status === 'New').length,
    progress: messages.filter((item) => item.status === 'In Progress').length,
    resolved: messages.filter((item) => item.status === 'Resolved').length,
  }), [messages]);

  const visibleMessages = messages.filter((item) => {
    const matchesFilter = filter === 'All' || item.status === filter;
    const needle = search.trim().toLowerCase();
    const matchesSearch = !needle || [item.subject, item.message, item.sender_name, item.sender_email]
      .some((value) => (value || '').toLowerCase().includes(needle));
    return matchesFilter && matchesSearch;
  });

  const updateStatus = async (status: SupportStatus) => {
    if (!selected) return;
    setSaving(true);
    setError('');
    const { error: updateError } = await supabase
      .from('support_messages')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', selected.id);
    if (updateError) {
      console.error('Could not update support message:', updateError);
      setError('Unable to update this message. Please try again.');
    } else {
      setMessages((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
    }
    setSaving(false);
  };

  const formatDate = (value: string) => new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium', timeStyle: 'short',
  });

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-indigo-100 p-3 text-indigo-600"><Inbox size={25} /></div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Support Messages</h1>
                <p className="mt-1 text-sm text-slate-500">Review and manage messages sent through the Contact page.</p>
              </div>
            </div>
            <button onClick={loadMessages} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>

          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Total messages', value: counts.all, icon: Inbox, color: 'text-indigo-600' },
              { label: 'New', value: counts.new, icon: AlertCircle, color: 'text-indigo-600' },
              { label: 'In progress', value: counts.progress, icon: Clock3, color: 'text-amber-600' },
              { label: 'Resolved', value: counts.resolved, icon: CheckCircle2, color: 'text-emerald-600' },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">{card.label}</span>
                  <card.icon size={18} className={card.color} />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
              </div>
            ))}
          </div>

          {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

          <div className="grid min-h-[560px] grid-cols-1 gap-5 xl:grid-cols-[minmax(320px,0.9fr)_minmax(0,1.5fr)]">
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 p-4">
                <div className="relative">
                  <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(['All', 'New', 'In Progress', 'Resolved'] as const).map((item) => (
                    <button key={item} onClick={() => setFilter(item)} className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${filter === item ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{item}</button>
                  ))}
                </div>
              </div>
              <div className="max-h-[650px] overflow-y-auto">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500"><Loader2 className="animate-spin" size={18} /> Loading messages...</div>
                ) : visibleMessages.length === 0 ? (
                  <div className="p-10 text-center">
                    <MessageCircle className="mx-auto mb-3 text-slate-300" size={30} />
                    <p className="font-semibold text-slate-700">No messages found</p>
                    <p className="mt-1 text-sm text-slate-400">Messages submitted through Contact will appear here.</p>
                  </div>
                ) : visibleMessages.map((item) => (
                  <button key={item.id} onClick={() => setSelectedId(item.id)} className={`block w-full border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 ${selectedId === item.id ? 'bg-indigo-50/70' : ''}`}>
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-sm font-semibold text-slate-900">{item.subject}</p>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${statusStyles[item.status]}`}>{item.status}</span>
                    </div>
                    <p className="text-xs text-slate-500">{item.sender_name || 'Anonymous'}{item.sender_email ? ` · ${item.sender_email}` : ''}</p>
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{item.message}</p>
                    <p className="mt-2 text-[10px] text-slate-400">{formatDate(item.created_at)}</p>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
              {!selected ? (
                <div className="flex h-full min-h-[400px] flex-col items-center justify-center text-center">
                  <ShieldCheck size={36} className="mb-3 text-slate-300" />
                  <p className="font-semibold text-slate-700">Select a message</p>
                  <p className="mt-1 text-sm text-slate-400">Choose a message from the inbox to review its details.</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Support request</p>
                      <h2 className="mt-1 text-xl font-bold text-slate-900">{selected.subject}</h2>
                      <p className="mt-2 text-xs text-slate-500">Received {formatDate(selected.created_at)}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyles[selected.status]}`}>{selected.status}</span>
                  </div>
                  <div className="grid gap-4 border-b border-slate-100 py-5 sm:grid-cols-2">
                    <div><p className="text-xs text-slate-400">Sender name</p><p className="mt-1 text-sm font-semibold text-slate-800">{selected.sender_name || 'Not provided'}</p></div>
                    <div><p className="text-xs text-slate-400">Email address</p><p className="mt-1 break-all text-sm font-semibold text-slate-800">{selected.sender_email || 'Not provided'}</p></div>
                    <div><p className="text-xs text-slate-400">Account</p><p className="mt-1 text-sm font-semibold text-slate-800">{selected.sender_id ? 'Registered user' : 'Guest / anonymous'}</p></div>
                    <div><p className="text-xs text-slate-400">Last updated</p><p className="mt-1 text-sm font-semibold text-slate-800">{formatDate(selected.updated_at)}</p></div>
                  </div>
                  <div className="py-6">
                    <h3 className="mb-3 text-sm font-bold text-slate-800">Message</h3>
                    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-600">{selected.message}</p>
                  </div>
                  <div className="border-t border-slate-100 pt-5">
                    <p className="mb-3 text-sm font-bold text-slate-800">Update message status</p>
                    <div className="flex flex-wrap gap-2">
                      {(['New', 'In Progress', 'Resolved'] as SupportStatus[]).map((status) => (
                        <button key={status} disabled={saving || selected.status === status} onClick={() => updateStatus(status)} className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${status === 'Resolved' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : status === 'In Progress' ? 'bg-amber-500 text-white hover:bg-amber-600' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>
                          {saving && selected.status !== status ? 'Saving...' : status}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
