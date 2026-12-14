import { useEffect, useRef, useState } from 'react';
import { Briefcase, Building2, MapPin, Wallet, Clock3, LogOut, Paperclip, X, AlertTriangle, History, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { Avatar } from '../components/Avatar';
import { ResignationLetterList } from '../components/ResignationLetterList';
import { parseTaskFiles, formatBytes, type TaskFile } from '../lib/taskFiles';
import { LETTER_ACCEPT, validateLetter, uploadLetter, deleteLetters } from '../lib/resignationFiles';

interface JobInfo { id: string; title: string; company: string; location: string; type: string; salary: string | null; description: string | null; workplace_address: string | null; employer_id: string | null; }
interface EmployerInfo { full_name: string | null; email: string | null; avatar_url: string | null }
interface JobRow { id: string; applied_at: string; jobs: JobInfo | null; employer: EmployerInfo | null; }
interface PastJob { id: string; reason: string | null; last_working_day: string | null; letter_files: TaskFile[]; created_at: string; jobs: JobInfo | null; }

export function MyJob() {
  const { user } = useAuth();
  const [rows, setRows] = useState<JobRow[]>([]);
  const [past, setPast] = useState<PastJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [pageError, setPageError] = useState('');
  const [search, setSearch] = useState('');
  const [employmentFilter, setEmploymentFilter] = useState('All');
  const visibleRows = rows.filter((r) => { const q = search.trim().toLowerCase(); return (employmentFilter === 'All' || r.jobs?.type === employmentFilter) && (!q || [r.jobs?.title, r.jobs?.company, r.jobs?.location, r.jobs?.workplace_address, r.jobs?.type, r.employer?.full_name, r.employer?.email].some((v) => String(v || '').toLowerCase().includes(q))); });
  const visiblePast = past.filter((r) => { const q = search.trim().toLowerCase(); return !q || [r.jobs?.title, r.jobs?.company, r.jobs?.location, r.jobs?.workplace_address, r.reason].some((v) => String(v || '').toLowerCase().includes(q)); });

  // Resign dialog state
  const [resigning, setResigning] = useState<JobRow | null>(null);
  const [reason, setReason] = useState('');
  const [lastDay, setLastDay] = useState('');
  const [letter, setLetter] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (user) load(); }, [user]);

  const attachEmployers = async (list: any[]): Promise<JobRow[]> => {
    const empIds = [...new Set(list.map((r) => r.jobs?.employer_id).filter(Boolean))];
    const empMap = new Map<string, any>();
    if (empIds.length) {
      const { data: profs } = await supabase.from('profiles').select('id, full_name, email, avatar_url').in('id', empIds);
      (profs || []).forEach((p: any) => empMap.set(p.id, p));
    }
    return list.map((r) => ({ ...r, employer: empMap.get(r.jobs?.employer_id) || null }));
  };

  const load = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const sel = 'id, applied_at, jobs ( id, title, company, location, type, salary, description, workplace_address, employer_id )';
      const { data, error } = await supabase.from('applications').select(sel).eq('user_id', user.id).eq('status', 'Accepted').order('applied_at', { ascending: false });
      if (error) throw error;
      setRows(await attachEmployers((data || []) as any[]));

      // Past employment (from resignation records). Fails quietly if section 33 of index.sql has not been run yet.
      const { data: pastData, error: pastErr } = await supabase.from('job_resignations').select('id, reason, last_working_day, letter_files, created_at, jobs ( id, title, company, location, type, salary, description, workplace_address, employer_id )').eq('employee_id', user.id).order('created_at', { ascending: false });
      if (!pastErr) setPast((pastData || []).map((r: any) => ({ ...r, letter_files: parseTaskFiles(r.letter_files) })));
    } catch (err) { console.error('MyJob fetch error:', err); }
    finally { setLoading(false); }
  };

  const openResign = (row: JobRow) => {
    setResigning(row); setReason(''); setLastDay(''); setLetter(null); setConfirmed(false); setFormError('');
  };
  const closeResign = () => { if (!saving) setResigning(null); };

  const pickLetter = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const problem = validateLetter(file);
    if (problem) { setFormError(problem); return; }
    setFormError(''); setLetter(file);
  };

  const submitResignation = async () => {
    if (!user || !resigning) return;
    if (!confirmed) { setFormError('Please confirm that you understand this will end your employment.'); return; }
    setSaving(true); setFormError('');
    let uploaded: TaskFile | null = null;
    try {
      if (letter) uploaded = await uploadLetter(user.id, letter);
      const { error } = await supabase.rpc('resign_from_job', {
        p_application_id: resigning.id,
        p_reason: reason.trim() || null,
        p_last_working_day: lastDay || null,
        p_letter_files: uploaded ? [uploaded] : [],
      });
      if (error) { if (uploaded) await deleteLetters([uploaded.path]); throw error; }
      setNotice(`You resigned from "${resigning.jobs?.title}". Your employer was notified, and the job is back in Matched Jobs if you ever want to apply again.`);
      setResigning(null);
      await load();
    } catch (err: any) {
      const msg: string = err?.message || 'Could not submit your resignation.';
      setFormError(msg.toLowerCase().includes('resign_from_job') || msg.toLowerCase().includes('bucket')
        ? 'Resignation is not set up yet. Run the updated index.sql (section 33) in Supabase.' : msg);
    } finally { setSaving(false); }
  };

  return <div className="flex min-h-screen bg-slate-50"><Sidebar /><main className="flex-1 p-8 overflow-y-auto employee-mywork-page"><div className="max-w-5xl mx-auto">
    <div className="flex items-center gap-3 mb-8"><Briefcase className="text-indigo-600" size={32} /><div><h1 className="text-3xl font-bold text-slate-800">My Job</h1><p className="text-slate-500 mt-1">Your current employment and resignation</p></div></div>

    {(rows.length > 0 || past.length > 0) && <div className="mb-6 grid grid-cols-1 sm:grid-cols-[1fr_190px] gap-3"><div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search job, company, location or employer..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500" /></div><select value={employmentFilter} onChange={(e) => setEmploymentFilter(e.target.value)} className="w-full px-3 py-3 rounded-xl border border-slate-200 bg-white text-sm"><option value="All">All job types</option>{Array.from(new Set(rows.map((r) => r.jobs?.type).filter(Boolean))).sort().map((type) => <option key={type} value={type}>{type}</option>)}</select></div>}

    {notice && <p className="mb-4 rounded-lg bg-emerald-50 text-emerald-700 p-3 text-sm">{notice}</p>}
    {pageError && <p className="mb-4 rounded-lg bg-red-50 text-red-700 p-3 text-sm">{pageError}</p>}

    <section className="mb-10"><h2 className="font-bold text-xl text-slate-800 mb-4 flex items-center gap-2"><Briefcase size={20} className="text-indigo-600" /> Active Employment</h2>
      {loading ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" /></div>
        : visibleRows.length === 0 ? <div className="bg-white rounded-2xl p-10 text-center border border-slate-200"><Briefcase className="text-slate-300 mx-auto mb-3" size={42} /><p className="text-slate-500">{rows.length === 0 ? "You aren't working anywhere yet. Once an employer accepts your application, it will show up here." : 'No active jobs match your search or filter.'}</p><Link to="/jobs" className="inline-block mt-4 text-sm text-indigo-600 font-medium hover:underline">Browse matched jobs →</Link></div>
        : <div className="space-y-4">{visibleRows.map((r) => r.jobs ? <div key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4"><div className="min-w-0"><h3 className="font-bold text-lg text-slate-800">{r.jobs.title}</h3><div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-slate-500"><span className="flex items-center gap-1"><Building2 size={14} /> {r.jobs.company}</span><span className="flex items-center gap-1"><MapPin size={14} /> {r.jobs.workplace_address || r.jobs.location}</span><span className="flex items-center gap-1"><Briefcase size={14} /> {r.jobs.type}</span>{r.jobs.salary && <span className="flex items-center gap-1"><Wallet size={14} /> {r.jobs.salary}</span>}</div></div><span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-green-100 text-green-700">Working</span></div>
          {r.jobs.description && <p className="text-sm text-slate-600 mb-4">{r.jobs.description}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            {r.employer && <div className="flex items-center gap-2"><Avatar url={r.employer.avatar_url} name={r.employer.full_name || r.employer.email} size="sm" /><div><p className="text-xs text-slate-400">Employer</p><p className="text-sm font-medium text-slate-700">{r.employer.full_name || r.employer.email}</p></div></div>}
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-slate-400 flex items-center gap-1"><Clock3 size={12} /> Accepted {new Date(r.applied_at).toLocaleDateString()}</p>
              <button type="button" onClick={() => openResign(r)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 border border-red-200 rounded-lg px-3 py-1.5 hover:bg-red-50 transition"><LogOut size={13} /> Resign</button>
            </div>
          </div>
        </div> : null)}</div>}
    </section>

    {visiblePast.length > 0 && <section><h2 className="font-bold text-xl text-slate-800 mb-4 flex items-center gap-2"><History size={20} className="text-indigo-600" /> Past Employment</h2>
      <div className="space-y-4">{visiblePast.map((r) => r.jobs ? <div key={r.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-bold text-lg text-slate-800">{r.jobs.title}</h3><div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm text-slate-500"><span className="flex items-center gap-1"><Building2 size={14} /> {r.jobs.company}</span><span className="flex items-center gap-1"><MapPin size={14} /> {r.jobs.workplace_address || r.jobs.location}</span></div></div><span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-200 text-slate-600">Resigned</span></div>
        <div className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-600">
          <p className="text-xs text-slate-400 flex items-center gap-1"><Clock3 size={12} /> Resigned {new Date(r.created_at).toLocaleDateString()}{r.last_working_day && <> · Last working day {new Date(`${r.last_working_day}T00:00:00`).toLocaleDateString()}</>}</p>
          {r.reason && <p className="mt-2 whitespace-pre-wrap">{r.reason}</p>}
          <ResignationLetterList files={r.letter_files} label="Resignation letter" />
          <Link to="/jobs" className="inline-block mt-3 text-xs text-indigo-600 font-medium hover:underline">Apply again in Matched Jobs →</Link>
        </div>
      </div> : null)}</div>
    </section>}
  </div>

  {resigning && <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true" aria-label="Resign from job" onClick={closeResign}>
    <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-xl p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-3 mb-4"><div><h3 className="text-lg font-bold text-slate-800">Resign from this job</h3><p className="text-sm text-slate-500 mt-0.5">{resigning.jobs?.title} · {resigning.jobs?.company}</p></div><button type="button" onClick={closeResign} aria-label="Close" className="p-1.5 rounded-lg hover:bg-slate-100"><X size={18} /></button></div>

      <div className="space-y-4">
        <label className="block text-xs font-semibold text-slate-600">Reason for resigning (optional)
          <textarea rows={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Let your employer know why you're leaving..." className="w-full mt-1 border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500 resize-y" />
        </label>
        <label className="block text-xs font-semibold text-slate-600">Last working day (optional)
          <input type="date" value={lastDay} onChange={(e) => setLastDay(e.target.value)} className="w-full mt-1 border border-slate-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
        </label>
        <div>
          <p className="text-xs font-semibold text-slate-600 mb-1">Resignation letter (optional)</p>
          <input ref={fileRef} type="file" accept={LETTER_ACCEPT} onChange={pickLetter} disabled={saving} className="hidden" />
          {letter ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700"><span className="truncate">{letter.name} <span className="text-slate-400">· {formatBytes(letter.size)}</span></span><button type="button" onClick={() => setLetter(null)} disabled={saving} aria-label="Remove letter" className="p-1 rounded hover:bg-slate-200 shrink-0"><X size={13} /></button></div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} disabled={saving} className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40 transition disabled:opacity-50"><Paperclip size={14} /> Upload PDF or DOCX</button>
          )}
          <p className="text-[11px] text-slate-400 mt-1.5">Only PDF or Word (.docx), up to 10 MB. You can resign without a letter.</p>
        </div>

        <div className="flex gap-2 rounded-xl bg-amber-50 text-amber-800 p-3 text-xs"><AlertTriangle size={16} className="shrink-0 mt-0.5" /><p>Resigning ends your employment right away and notifies your employer. The job returns to Matched Jobs, so you can apply again later, but the employer would have to accept you again.</p></div>
        <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" /> I understand and want to resign from this job.</label>

        {formError && <p className="rounded-lg bg-red-50 text-red-700 p-3 text-sm">{formError}</p>}

        <div className="flex flex-wrap gap-2 justify-end pt-1">
          <button type="button" onClick={closeResign} disabled={saving} className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50">Cancel</button>
          <button type="button" onClick={submitResignation} disabled={saving || !confirmed} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-60"><LogOut size={15} /> {saving ? 'Submitting...' : 'Confirm resignation'}</button>
        </div>
      </div>
    </div>
  </div>}
  </main></div>;
}
