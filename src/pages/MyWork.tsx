import { useEffect, useMemo, useState } from 'react';
import { HardHat, CalendarDays, ClipboardList, Send, CheckCircle2, Search, Pencil, X, Save } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { FilePicker } from '../components/FilePicker';
import { TaskFileList } from '../components/TaskFileList';
import { uploadTaskFiles, deleteTaskFiles, parseTaskFiles, type TaskFile } from '../lib/taskFiles';

interface WorkRow {
  id: string; applied_at: string;
  jobs: { id: string; title: string; company: string; location: string; type: string; salary: string | null; description: string | null; workplace_address: string | null; employer_id: string | null; } | null;
  employer: { full_name: string | null; email: string | null; avatar_url: string | null } | null;
}
interface EmployeeTask {
  id: string; job_id: string; title: string; description: string | null; due_date: string | null; status: string;
  submission_text: string | null; submission_url: string | null; submitted_at: string | null; created_at: string;
  attachments: TaskFile[]; submission_files: TaskFile[];
}
interface Draft { text: string; url: string; keptFiles: TaskFile[]; newFiles: File[]; }

const STATUS_OPTIONS = ['All', 'Assigned', 'In Progress', 'Submitted', 'Completed'] as const;
const draftFromTask = (t: EmployeeTask): Draft => ({ text: t.submission_text || '', url: t.submission_url || '', keptFiles: t.submission_files, newFiles: [] });

export function MyWork() {
  const { user } = useAuth();
  const [rows, setRows] = useState<WorkRow[]>([]);
  const [tasks, setTasks] = useState<EmployeeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [taskError, setTaskError] = useState('');
  const [taskNotice, setTaskNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All');
  const [jobFilter, setJobFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'due'>('newest');

  useEffect(() => { if (user) load(); }, [user]);

  const load = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data, error } = await supabase.from('applications').select('id, applied_at, jobs ( id, title, company, location, type, salary, description, workplace_address, employer_id )').eq('user_id', user.id).eq('status', 'Accepted').order('applied_at', { ascending: false });
      if (error) throw error;
      const list = (data || []) as any[];
      const empIds = [...new Set(list.map((r) => r.jobs?.employer_id).filter(Boolean))];
      const empMap = new Map<string, any>();
      if (empIds.length) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', empIds);
        (profs || []).forEach((p: any) => empMap.set(p.id, p));
      }
      setRows(list.map((r) => ({ ...r, employer: empMap.get(r.jobs?.employer_id) || null })));

      const { data: taskData, error: taskErr } = await supabase.from('employee_tasks').select('id, job_id, title, description, due_date, status, submission_text, submission_url, submitted_at, created_at, attachments, submission_files').eq('employee_id', user.id).order('created_at', { ascending: false });
      if (taskErr) {
        setTaskError(taskErr.message.toLowerCase().includes('attachments') || taskErr.message.toLowerCase().includes('submission_files')
          ? 'File attachments are not set up yet. Run the updated index.sql (section 32) in Supabase.'
          : taskErr.message);
      } else {
        setTaskError('');
      }
      const parsed: EmployeeTask[] = (taskData || []).map((t: any) => ({ ...t, attachments: parseTaskFiles(t.attachments), submission_files: parseTaskFiles(t.submission_files) }));
      setTasks(parsed);
      const next: Record<string, Draft> = {};
      parsed.forEach((t) => { next[t.id] = draftFromTask(t); });
      setDrafts(next);
    } catch (err) { console.error('MyWork fetch error:', err); }
    finally { setLoading(false); }
  };

  const jobTitle = (jobId: string) => rows.find((r) => r.jobs?.id === jobId)?.jobs?.title || 'Job';
  const getDraft = (t: EmployeeTask): Draft => drafts[t.id] || draftFromTask(t);
  const patchDraft = (t: EmployeeTask, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [t.id]: { ...(d[t.id] || draftFromTask(t)), ...patch } }));

  const startEdit = (t: EmployeeTask) => {
    setDrafts((d) => ({ ...d, [t.id]: draftFromTask(t) }));
    setEditing((e) => ({ ...e, [t.id]: true }));
    setTaskError(''); setTaskNotice('');
  };
  const cancelEdit = (t: EmployeeTask) => {
    setDrafts((d) => ({ ...d, [t.id]: draftFromTask(t) }));
    setEditing((e) => ({ ...e, [t.id]: false }));
    setTaskError('');
  };

  const submitTask = async (task: EmployeeTask) => {
    if (!user) return;
    const d = getDraft(task);
    const text = d.text.trim();
    const url = d.url.trim();
    if (!text && !url && d.keptFiles.length === 0 && d.newFiles.length === 0) {
      setTaskError('Add a written update, a link, or at least one file before submitting.'); return;
    }
    if (url) { try { new URL(url); } catch { setTaskError('The work link must be a valid URL, e.g. https://...'); return; } }
    setSubmitting(task.id); setTaskError(''); setTaskNotice('');
    let uploaded: TaskFile[] = [];
    try {
      if (d.newFiles.length) uploaded = await uploadTaskFiles(user.id, d.newFiles);
      const files = [...d.keptFiles, ...uploaded];
      const { error } = await supabase.from('employee_tasks').update({
        submission_text: text || null, submission_url: url || null, submission_files: files,
        submitted_at: new Date().toISOString(), status: 'Submitted',
      }).eq('id', task.id).eq('employee_id', user.id);
      if (error) { await deleteTaskFiles(uploaded.map((f) => f.path)); throw error; }
      const removed = task.submission_files.filter((f) => !d.keptFiles.some((k) => k.path === f.path)).map((f) => f.path);
      await deleteTaskFiles(removed);
      setEditing((e) => ({ ...e, [task.id]: false }));
      setTaskNotice(task.status === 'Submitted' ? 'Your changes were saved and your employer was notified.' : 'Task submitted. Your employer was notified.');
      await load();
    } catch (err: any) {
      setTaskError(err?.message || 'Could not submit this task.');
    } finally { setSubmitting(null); }
  };

  const taskStyle = (status: string) => status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : status === 'Submitted' ? 'bg-blue-100 text-blue-700' : status === 'In Progress' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700';

  const jobOptions = useMemo(() => {
    const seen = new Map<string, string>();
    tasks.forEach((t) => { if (!seen.has(t.job_id)) seen.set(t.job_id, jobTitle(t.job_id)); });
    return [...seen.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, rows]);

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (jobFilter !== 'all' && t.job_id !== jobFilter) return false;
      if (!q) return true;
      return [t.title, t.description, t.submission_text, jobTitle(t.job_id), ...t.attachments.map((f) => f.name), ...t.submission_files.map((f) => f.name)].some((v) => v?.toLowerCase().includes(q));
    });
    if (sortBy === 'due') {
      return [...list].sort((a, b) => (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31'));
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, rows, search, statusFilter, jobFilter, sortBy]);

  const renderSubmissionView = (t: EmployeeTask) => (
    <div className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
      <p className="font-semibold">Your submitted work</p>
      {t.submitted_at && <p className="text-xs mt-1">Last submitted {new Date(t.submitted_at).toLocaleString()}</p>}
      {t.submission_url && <a href={t.submission_url} target="_blank" rel="noreferrer" className="underline break-all block mt-2">Open submitted link</a>}
      {t.submission_text && <p className="mt-2 whitespace-pre-wrap">{t.submission_text}</p>}
      <TaskFileList files={t.submission_files} label="Your files" />
    </div>
  );

  const renderSubmissionForm = (t: EmployeeTask, isEdit: boolean) => {
    const d = getDraft(t);
    return (
      <div className="mt-4 border-t border-slate-100 pt-4 space-y-3">
        {isEdit && <p className="text-xs font-semibold text-indigo-700">Editing your submission</p>}
        <label className="block text-xs font-semibold text-slate-600">Work update / description
          <textarea rows={3} value={d.text} onChange={(e) => patchDraft(t, { text: e.target.value })} placeholder="Describe what you completed..." className="w-full mt-1 border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-y" />
        </label>
        <label className="block text-xs font-semibold text-slate-600">Work link (optional)
          <input type="url" value={d.url} onChange={(e) => patchDraft(t, { url: e.target.value })} placeholder="https://..." className="w-full mt-1 border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
        </label>
        {d.keptFiles.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">Files already attached</p>
            <ul className="space-y-1.5">
              {d.keptFiles.map((f) => (
                <li key={f.path} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
                  <span className="truncate">{f.name}</span>
                  <button type="button" onClick={() => patchDraft(t, { keptFiles: d.keptFiles.filter((k) => k.path !== f.path) })} aria-label={`Remove ${f.name}`} className="p-1 rounded hover:bg-slate-200 shrink-0"><X size={13} /></button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <FilePicker files={d.newFiles} onChange={(files) => patchDraft(t, { newFiles: files })} existingCount={d.keptFiles.length} disabled={submitting === t.id} label="Attach your work (PDF, Word, Excel)" />
        <div className="flex flex-wrap gap-2">
          <button disabled={submitting === t.id} onClick={() => submitTask(t)} className="inline-flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-5 py-2.5 rounded-xl disabled:opacity-60">
            {isEdit ? <Save size={15} /> : <Send size={15} />}
            {submitting === t.id ? (isEdit ? 'Saving...' : 'Submitting...') : isEdit ? 'Save changes' : 'Submit task'}
          </button>
          {isEdit && <button disabled={submitting === t.id} onClick={() => cancelEdit(t)} className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50">Cancel</button>}
        </div>
      </div>
    );
  };

  const renderTask = (t: EmployeeTask) => (
    <article key={t.id} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-slate-800">{t.title}</h3>
          <p className="text-xs text-slate-400 mt-1">{jobTitle(t.job_id)} · Assigned {new Date(t.created_at).toLocaleDateString()}</p>
        </div>
        <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${taskStyle(t.status)}`}>{t.status}</span>
      </div>
      {t.description && <p className="text-sm text-slate-600 whitespace-pre-wrap mt-3">{t.description}</p>}
      <TaskFileList files={t.attachments} label="Files from your employer" />
      {t.due_date && <p className="text-xs text-amber-700 mt-3 flex items-center gap-1"><CalendarDays size={13} /> Due {new Date(`${t.due_date}T00:00:00`).toLocaleDateString()}</p>}

      {t.status === 'Completed' ? (
        <>
          <p className="mt-4 text-sm text-emerald-700 flex items-center gap-2"><CheckCircle2 size={16} /> Employer marked this task as completed.</p>
          {(t.submission_text || t.submission_url || t.submission_files.length > 0) && renderSubmissionView(t)}
        </>
      ) : t.status === 'Submitted' && !editing[t.id] ? (
        <>
          {renderSubmissionView(t)}
          <button onClick={() => startEdit(t)} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 border border-indigo-200 rounded-xl px-4 py-2 hover:bg-indigo-50"><Pencil size={14} /> Edit submission</button>
        </>
      ) : renderSubmissionForm(t, t.status === 'Submitted')}
    </article>
  );

  const filtersActive = search.trim() !== '' || statusFilter !== 'All' || jobFilter !== 'all';

  return <div className="flex min-h-screen bg-slate-50"><Sidebar /><main className="flex-1 p-8 overflow-y-auto employee-mywork-page"><div className="max-w-5xl mx-auto">
    <div className="flex items-center gap-3 mb-8"><HardHat className="text-indigo-600" size={32} /><div><h1 className="text-3xl font-bold text-slate-800">My Work</h1><p className="text-slate-500 mt-1">Tasks assigned by your employers</p></div></div>
    <section className="mb-8">
      <div className="flex items-center justify-between gap-3 mb-4"><h2 className="font-bold text-xl text-slate-800 flex items-center gap-2"><ClipboardList size={20} className="text-indigo-600" /> Assigned Tasks</h2><span className="text-xs text-slate-500">{tasks.filter((t) => t.status !== 'Completed').length} active</span></div>

      {tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <label className="flex items-center gap-2 flex-1 min-w-[200px] bg-white border border-slate-200 rounded-xl px-3 py-2 focus-within:ring-2 focus-within:ring-indigo-500">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks, jobs, or file names..." className="w-full bg-transparent text-sm outline-none" />
          </label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number])} aria-label="Filter by status" className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm">
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>)}
          </select>
          {jobOptions.length > 1 && (
            <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} aria-label="Filter by job" className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm">
              <option value="all">All jobs</option>
              {jobOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select>
          )}
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'newest' | 'due')} aria-label="Sort tasks" className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm">
            <option value="newest">Newest first</option>
            <option value="due">Due date (soonest)</option>
          </select>
          {filtersActive && <button onClick={() => { setSearch(''); setStatusFilter('All'); setJobFilter('all'); }} className="text-xs font-semibold text-indigo-600 px-2 py-2">Clear</button>}
          <p className="w-full text-xs text-slate-500">Showing {visibleTasks.length} of {tasks.length} tasks</p>
        </div>
      )}

      {taskNotice && <p className="mb-3 rounded-lg bg-emerald-50 text-emerald-700 p-3 text-sm">{taskNotice}</p>}
      {taskError && <p className="mb-3 rounded-lg bg-red-50 text-red-700 p-3 text-sm">{taskError}</p>}

      {loading ? <div className="bg-white rounded-2xl p-8 text-center text-slate-400">Loading your tasks...</div>
        : tasks.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center"><ClipboardList size={32} className="mx-auto text-slate-300 mb-2" /><p className="font-medium text-slate-600">No tasks assigned yet</p><p className="text-sm text-slate-400 mt-1">Tasks from your employer will appear here.</p></div>
        : visibleTasks.length === 0 ? <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center"><Search size={30} className="mx-auto text-slate-300 mb-2" /><p className="font-medium text-slate-600">No tasks match your search</p><p className="text-sm text-slate-400 mt-1">Try a different keyword or clear the filters.</p></div>
        : <div className="space-y-4">{visibleTasks.map(renderTask)}</div>}
    </section>
  </div></main></div>;
}
