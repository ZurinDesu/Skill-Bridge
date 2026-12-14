import { useEffect, useMemo, useState } from 'react';
import { HardHat, Users, Mail, Search, Phone, MapPin, SlidersHorizontal, X, ClipboardList, CalendarDays, Send, ExternalLink, GraduationCap, CheckCircle2, LogOut } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { Avatar } from '../components/Avatar';
import { FilePicker } from '../components/FilePicker';
import { TaskFileList } from '../components/TaskFileList';
import { ResignationLetterList } from '../components/ResignationLetterList';
import { uploadTaskFiles, deleteTaskFiles, parseTaskFiles } from '../lib/taskFiles';

interface Worker {
  application_id: string; user_id: string; since: string; full_name: string | null; email: string | null;
  avatar_url: string | null; contact_number: string | null; contact_email: string | null;
  bio?: string | null; education?: string | null; course?: string | null; year_level?: string | null;
  experience?: string | null; availability?: string | null; portfolio_url?: string | null;
}
interface JobWorkers { id: string; title: string; company: string; location: string; positions: number; workers: Worker[]; }
interface ResignationItem { id: string; job_id: string; employee_id: string; reason: string | null; last_working_day: string | null; letter_files: any[]; created_at: string; full_name: string | null; email: string | null; avatar_url: string | null; }
const emptyTask = { title: '', description: '', due_date: '' };

export function EmployerWorkers() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<JobWorkers[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [jobFilter, setJobFilter] = useState('all');
  const [selected, setSelected] = useState<{ worker: Worker; job: JobWorkers } | null>(null);
  const [taskForm, setTaskForm] = useState(emptyTask);
  const [savingTask, setSavingTask] = useState(false);
  const [taskMessage, setTaskMessage] = useState('');
  const [workerTasks, setWorkerTasks] = useState<any[]>([]);
  const [loadingWorkerTasks, setLoadingWorkerTasks] = useState(false);
  const [taskFilesDraft, setTaskFilesDraft] = useState<File[]>([]);
  const [taskSearch, setTaskSearch] = useState('');
  const [taskStatus, setTaskStatus] = useState('all');
  const [resignations, setResignations] = useState<ResignationItem[]>([]);

  useEffect(() => { if (user) load(); }, [user]);

  const load = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data: myJobs, error } = await supabase.from('jobs').select('id, title, company, location, positions').eq('employer_id', user.id).order('created_at', { ascending: false });
      if (error) throw error;
      const jobIds = (myJobs || []).map((j: any) => j.id);
      let accepted: any[] = [];
      if (jobIds.length) {
        const res = await supabase.from('applications').select('id, user_id, job_id, applied_at').in('job_id', jobIds).eq('status', 'Accepted');
        if (res.error) throw res.error;
        accepted = res.data || [];
      }
      const userIds = [...new Set(accepted.map((a) => a.user_id))];
      const profMap = new Map<string, any>();
      if (userIds.length) {
        const { data: profs, error: profileError } = await supabase.from('profiles').select('id, full_name, email, avatar_url, contact_number, contact_email, bio, education, course, year_level, experience, availability, portfolio_url').in('id', userIds);
        if (profileError) throw profileError;
        (profs || []).forEach((p: any) => profMap.set(p.id, p));
      }
      setJobs((myJobs || []).map((j: any) => ({
        id: j.id, title: j.title, company: j.company, location: j.location, positions: j.positions ?? 1,
        workers: accepted.filter((a) => a.job_id === j.id).map((a) => {
          const p = profMap.get(a.user_id) || {};
          return { application_id: a.id, user_id: a.user_id, since: a.applied_at, ...p } as Worker;
        }),
      })));
      // Resignations (empty if section 33 of index.sql has not been run yet)
      const { data: resData, error: resErr } = await supabase.from('job_resignations').select('id, job_id, employee_id, reason, last_working_day, letter_files, created_at').eq('employer_id', user.id).order('created_at', { ascending: false }).limit(25);
      if (!resErr && resData?.length) {
        const ids = [...new Set(resData.map((r: any) => r.employee_id))];
        const { data: rp } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', ids);
        const rpMap = new Map<string, any>((rp || []).map((p: any) => [p.id, p]));
        setResignations(resData.map((r: any) => ({ ...r, letter_files: parseTaskFiles(r.letter_files), ...(rpMap.get(r.employee_id) ? { full_name: rpMap.get(r.employee_id).full_name, email: rpMap.get(r.employee_id).email, avatar_url: rpMap.get(r.employee_id).avatar_url } : { full_name: null, email: null, avatar_url: null }) })));
      } else { setResignations([]); }
    } catch (err) { console.error('EmployerWorkers fetch error:', err); }
    finally { setLoading(false); }
  };

  const total = jobs.reduce((n, j) => n + j.workers.length, 0);
  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return jobs.filter((job) => jobFilter === 'all' || job.id === jobFilter).map((job) => ({
      ...job,
      workers: job.workers.filter((w) => !query || [w.full_name, w.email, w.contact_email, w.contact_number, job.title].some((v) => v?.toLowerCase().includes(query))),
    }));
  }, [jobs, search, jobFilter]);
  const visibleWorkers = filteredJobs.reduce((n, j) => n + j.workers.length, 0);

  const fetchWorkerTasks = async (workerId: string, jobId: string) => {
    setLoadingWorkerTasks(true);
    const { data, error } = await supabase.from('employee_tasks').select('id, title, description, status, due_date, submission_text, submission_url, submitted_at, created_at, attachments, submission_files').eq('employee_id', workerId).eq('job_id', jobId).order('created_at', { ascending: false });
    if (error) {
      console.error('Worker tasks:', error);
      if (/attachments|submission_files/i.test(error.message)) setTaskMessage('File attachments are not set up yet. Run the updated index.sql (section 32) in Supabase.');
    }
    setWorkerTasks((data || []).map((t: any) => ({ ...t, attachments: parseTaskFiles(t.attachments), submission_files: parseTaskFiles(t.submission_files) })));
    setLoadingWorkerTasks(false);
  };

  const openWorker = async (worker: Worker, job: JobWorkers) => {
    setSelected({ worker, job }); setTaskForm(emptyTask); setTaskMessage(''); setWorkerTasks([]);
    setTaskFilesDraft([]); setTaskSearch(''); setTaskStatus('all');
    await fetchWorkerTasks(worker.user_id, job.id);
  };

  const visibleWorkerTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return workerTasks.filter((t) => {
      if (taskStatus !== 'all' && t.status !== taskStatus) return false;
      if (!q) return true;
      return [t.title, t.description, t.submission_text, ...t.attachments.map((f: any) => f.name), ...t.submission_files.map((f: any) => f.name)].some((v) => v?.toLowerCase().includes(q));
    });
  }, [workerTasks, taskSearch, taskStatus]);

  const markTaskCompleted = async (taskId: string) => {
    const { error } = await supabase.from('employee_tasks').update({ status: 'Completed' }).eq('id', taskId);
    if (error) { setTaskMessage(error.message); return; }
    setWorkerTasks((items) => items.map((t) => t.id === taskId ? { ...t, status: 'Completed' } : t));
  };

  const assignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selected) return;
    setSavingTask(true); setTaskMessage('');
    let uploaded: Awaited<ReturnType<typeof uploadTaskFiles>> = [];
    try {
      if (taskFilesDraft.length) uploaded = await uploadTaskFiles(user.id, taskFilesDraft);
      const { error } = await supabase.from('employee_tasks').insert({
        employer_id: user.id, employee_id: selected.worker.user_id, job_id: selected.job.id,
        title: taskForm.title.trim(), description: taskForm.description.trim() || null,
        due_date: taskForm.due_date || null, status: 'Assigned', attachments: uploaded,
      });
      if (error) { await deleteTaskFiles(uploaded.map((f) => f.path)); throw error; }
      setTaskMessage('Task assigned. The employee has been notified.');
      setTaskForm(emptyTask); setTaskFilesDraft([]);
      await fetchWorkerTasks(selected.worker.user_id, selected.job.id);
    } catch (err: any) {
      const msg = err?.message || 'Could not assign the task.';
      setTaskMessage(/attachments|task-files|bucket/i.test(msg) ? 'File attachments are not set up yet. Run the updated index.sql (section 32) in Supabase.' : msg.includes('employee_tasks') ? 'Task table is not installed yet. Run index.sql in Supabase.' : msg);
    }
    setSavingTask(false);
  };

  return <div className="flex min-h-screen bg-slate-50">
    <Sidebar />
    <main className="flex-1 p-8 overflow-y-auto employer-workers-page">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-7 employer-page-heading">
          <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0"><HardHat size={23} /></div>
          <div className="min-w-0"><h1 className="text-3xl font-bold text-slate-800">My Workers</h1><p className="text-slate-500 mt-1 text-sm">Open an employee profile to view details or assign work</p></div>
        </div>
        <div className="grid grid-cols-2 gap-3 mb-6 employer-worker-stats">
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Total workers</p><p className="text-2xl font-bold text-slate-800 mt-1">{total}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Job postings</p><p className="text-2xl font-bold text-slate-800 mt-1">{jobs.length}</p></div>
        </div>
        <div className="employer-worker-tools mb-6">
          <label className="employer-search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, or contact..." /></label>
          <label className="employer-job-filter"><SlidersHorizontal size={16} /><select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}><option value="all">All job postings</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
          <p className="text-xs text-slate-500 employer-results-count">Showing {visibleWorkers} of {total} workers</p>
        </div>
        {loading ? <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600" /></div> : jobs.length === 0 ? <div className="bg-white rounded-2xl p-10 text-center border border-slate-200"><Users className="text-slate-300 mx-auto mb-3" size={42} /><p className="text-slate-600 font-medium">You haven't posted any jobs yet.</p></div> : visibleWorkers === 0 ? <div className="bg-white rounded-2xl p-10 text-center border border-slate-200"><Search className="text-slate-300 mx-auto mb-3" size={36} /><p className="text-slate-600 font-medium">No workers found</p><p className="text-sm text-slate-400 mt-1">Try another search or job filter.</p></div> :
          <div className="space-y-5 employer-worker-list">{filteredJobs.filter((j) => j.workers.length > 0).map((job) => <section key={job.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden employer-worker-job">
            <header className="p-4 sm:p-5 border-b border-slate-100 employer-worker-job-header"><div className="min-w-0"><h2 className="font-bold text-slate-800 text-base">{job.title}</h2><p className="text-sm text-slate-500 mt-1">{job.company}</p><p className="text-xs text-slate-400 mt-1 flex items-center gap-1"><MapPin size={12} />{job.location}</p></div><span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-full bg-emerald-50 text-emerald-700"><Users size={14} /> {job.workers.length} / {job.positions} employees</span></header>
            <ul className="divide-y divide-slate-100 employer-worker-items">{job.workers.map((w) => <li key={w.application_id}>
              <button type="button" onClick={() => openWorker(w, job)} className="w-full flex items-center gap-3 p-4 sm:p-5 text-left hover:bg-indigo-50/50 transition employer-worker-item">
                <Avatar url={w.avatar_url} name={w.full_name || w.email} size="md" />
                <div className="flex-1 min-w-0"><p className="font-semibold text-slate-800 truncate">{w.full_name || w.email || 'Unknown worker'}</p><p className="text-sm text-slate-500 flex items-center gap-1 min-w-0"><Mail size={13} className="shrink-0" /><span className="truncate">{w.contact_email || w.email || 'No email provided'}</span></p>{w.contact_number && <p className="text-xs text-slate-400 flex items-center gap-1 mt-1"><Phone size={12} />{w.contact_number}</p>}<p className="text-[11px] text-slate-400 mt-1">Accepted {new Date(w.since).toLocaleDateString()}</p></div>
                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 rounded-lg px-3 py-2 shrink-0">View details</span>
              </button>
            </li>)}</ul>
          </section>)}</div>}
      </div>
      {selected && <div className="worker-modal-overlay fixed inset-0 z-[80] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
        <div className="worker-profile-modal bg-white dark:bg-slate-900 w-full sm:max-w-2xl max-h-[94dvh] sm:max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl">
          <div className="worker-profile-header sticky top-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between"><div className="flex items-center gap-3 min-w-0"><Avatar url={selected.worker.avatar_url} name={selected.worker.full_name || selected.worker.email} size="lg" /><div className="min-w-0"><h2 className="font-bold text-lg text-slate-900 truncate">{selected.worker.full_name || 'Employee profile'}</h2><p className="text-xs text-slate-500 truncate">{selected.job.title}</p></div></div><button onClick={() => setSelected(null)} className="p-2 rounded-xl hover:bg-slate-100"><X size={20} /></button></div>
          <div className="p-4 sm:p-6 space-y-5">
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Email</p><p className="text-sm font-medium break-all">{selected.worker.contact_email || selected.worker.email || 'Not provided'}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Phone</p><p className="text-sm font-medium">{selected.worker.contact_number || 'Not provided'}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Education</p><p className="text-sm font-medium">{selected.worker.education || 'Not provided'}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Course / Year</p><p className="text-sm font-medium">{[selected.worker.course, selected.worker.year_level].filter(Boolean).join(' · ') || 'Not provided'}</p></div></section>
            <section><h3 className="font-semibold text-slate-800 flex items-center gap-2 mb-2"><GraduationCap size={17} /> About</h3><p className="text-sm text-slate-600 whitespace-pre-wrap">{selected.worker.bio || 'No bio provided.'}</p></section>
            {selected.worker.experience && <section><h3 className="font-semibold text-slate-800 mb-1">Experience</h3><p className="text-sm text-slate-600 whitespace-pre-wrap">{selected.worker.experience}</p></section>}
            {selected.worker.availability && <section><h3 className="font-semibold text-slate-800 mb-1">Availability</h3><p className="text-sm text-slate-600">{selected.worker.availability}</p></section>}
            {selected.worker.portfolio_url && <a href={selected.worker.portfolio_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-indigo-600 font-semibold"><ExternalLink size={15} /> View portfolio</a>}
            <section className="border-t border-slate-100 pt-5"><h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3"><ClipboardList size={18} /> Assigned task activity</h3>
              {workerTasks.length > 0 && <div className="flex flex-wrap items-center gap-2 mb-3">
                <label className="flex items-center gap-2 flex-1 min-w-[160px] border border-slate-200 rounded-xl px-3 py-2 focus-within:ring-2 focus-within:ring-indigo-500"><Search size={14} className="text-slate-400 shrink-0" /><input value={taskSearch} onChange={(e) => setTaskSearch(e.target.value)} placeholder="Search tasks or files..." className="w-full bg-transparent text-sm outline-none" /></label>
                <select value={taskStatus} onChange={(e) => setTaskStatus(e.target.value)} aria-label="Filter tasks by status" className="border border-slate-200 rounded-xl px-3 py-2 text-sm"><option value="all">All statuses</option><option>Assigned</option><option>In Progress</option><option>Submitted</option><option>Completed</option></select>
                <p className="w-full text-xs text-slate-500">Showing {visibleWorkerTasks.length} of {workerTasks.length} tasks</p>
              </div>}
              {loadingWorkerTasks ? <p className="text-sm text-slate-400">Loading tasks...</p> : workerTasks.length === 0 ? <p className="text-sm text-slate-400">No tasks assigned to this employee for this job yet.</p> : visibleWorkerTasks.length === 0 ? <p className="text-sm text-slate-400">No tasks match your search.</p> : <div className="space-y-2">{visibleWorkerTasks.map((t) => <div key={t.id} className="rounded-xl border border-slate-200 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-sm text-slate-800">{t.title}</p><span className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${t.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : t.status === 'Submitted' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>{t.status}</span></div>{t.due_date && <p className="text-xs text-slate-400 mt-1">Due {new Date(`${t.due_date}T00:00:00`).toLocaleDateString()}</p>}{t.description && <p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap">{t.description}</p>}<TaskFileList files={t.attachments} label="Files you attached" />{(t.submitted_at || t.submission_text || t.submission_url || t.submission_files.length > 0) && <div className="mt-3 rounded-lg bg-blue-50 p-3"><p className="text-xs font-semibold text-blue-800">Employee submission</p>{t.submitted_at && <p className="text-xs text-slate-500 mt-1">Submitted {new Date(t.submitted_at).toLocaleString()}</p>}{t.submission_text && <p className="text-sm text-slate-600 mt-2 whitespace-pre-wrap">{t.submission_text}</p>}{t.submission_url && <a className="text-xs text-indigo-600 underline break-all mt-2 inline-block" href={t.submission_url} target="_blank" rel="noreferrer">Open submitted link</a>}<TaskFileList files={t.submission_files} label="Submitted files" /></div>}{t.status === 'Submitted' && <button onClick={() => markTaskCompleted(t.id)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 text-white rounded-lg px-3 py-2"><CheckCircle2 size={14} /> Mark completed</button>}</div>)}</div>}
            </section>
            <section className="border-t border-slate-100 pt-5"><h3 className="font-bold text-slate-900 flex items-center gap-2 mb-1"><ClipboardList size={18} /> Assign a task</h3><p className="text-xs text-slate-500 mb-4">This task will be assigned to {selected.worker.full_name || 'this employee'} for {selected.job.title}.</p>
              <form onSubmit={assignTask} className="space-y-3"><div><label className="block text-xs font-semibold text-slate-600 mb-1">Task title *</label><input required maxLength={120} value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="e.g. Prepare weekly sales report" /></div><div><label className="block text-xs font-semibold text-slate-600 mb-1">Instructions</label><textarea rows={3} value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none resize-y" placeholder="Describe what the employee needs to complete..." /></div><div><label className="block text-xs font-semibold text-slate-600 mb-1"><CalendarDays size={13} className="inline mr-1" />Due date</label><input type="date" min={new Date().toISOString().slice(0, 10)} value={taskForm.due_date} onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm" /></div><FilePicker files={taskFilesDraft} onChange={setTaskFilesDraft} disabled={savingTask} label="Attach instructions or reference files (PDF, Word, Excel)" /><button disabled={savingTask} className="w-full inline-flex justify-center items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 disabled:opacity-60"><Send size={16} />{savingTask ? 'Assigning...' : 'Assign task & notify employee'}</button></form>
              {taskMessage && <p className={`mt-3 text-sm rounded-lg p-3 ${taskMessage.startsWith('Task assigned') ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{taskMessage}</p>}
            </section>
          </div>
        </div>
      </div>}
      {resignations.length > 0 && <section className="mt-10 max-w-5xl mx-auto"><h2 className="font-bold text-xl text-slate-800 mb-4 flex items-center gap-2"><LogOut size={20} className="text-indigo-600" /> Recent Resignations</h2>
        <div className="space-y-3">{resignations.map((r) => <article key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3 min-w-0"><Avatar url={r.avatar_url} name={r.full_name || r.email} size="sm" /><div className="min-w-0"><p className="font-semibold text-slate-800 truncate">{r.full_name || r.email || 'Former employee'}</p><p className="text-xs text-slate-400">{jobs.find((j) => j.id === r.job_id)?.title || 'Job'} · Resigned {new Date(r.created_at).toLocaleDateString()}{r.last_working_day && <> · Last day {new Date(`${r.last_working_day}T00:00:00`).toLocaleDateString()}</>}</p></div></div></div>
          {r.reason && <p className="text-sm text-slate-600 whitespace-pre-wrap mt-3">{r.reason}</p>}
          <ResignationLetterList files={r.letter_files} label="Resignation letter" />
        </article>)}</div>
      </section>}
    </main>
  </div>;
}
