import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Plus, Trash2, X, Users, Pencil, MapPin, Search } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { Avatar } from '../components/Avatar';
import { MapLocationPicker, type PickedJobLocation } from '../components/MapLocationPicker';
import type { Skill } from '../types';

interface JobSkillRow {
  skill_id: string;
  weight: number;
}

interface Worker {
  id: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
}

const EMPTY_FORM = {
  title: '',
  company: '',
  type: 'Internship',
  description: '',
  salary: '',
  salaryCurrency: '₱',
  min_match_rate: 50,
  positions: 1,
};

const areaFromMunicipality = (m?: string | null): 'Tandag City' | 'Tago' =>
  m === 'Tago' ? 'Tago' : 'Tandag City';

export function EmployerJobs() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<any[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [workers, setWorkers] = useState<Record<string, Worker[]>>({});
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<PickedJobLocation | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [jobSkills, setJobSkills] = useState<JobSkillRow[]>([{ skill_id: '', weight: 3 }]);
  const [jobSearch, setJobSearch] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('All');
  const visibleJobs = jobs.filter((job) => {
    const q = jobSearch.trim().toLowerCase();
    const matchesSearch = !q || [job.title, job.company, job.location, job.type, job.description, job.salary, ...(job.job_skills || []).map((x: any) => x.skills?.name)].some((v) => String(v || '').toLowerCase().includes(q));
    return matchesSearch && (jobTypeFilter === 'All' || job.type === jobTypeFilter);
  });

  const isEditing = editingId !== null;

  useEffect(() => {
    if (user) fetchAll();
  }, [user]);

  const fetchAll = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const [jobsRes, skillsRes] = await Promise.all([
        supabase
          .from('jobs')
          .select('*, job_skills ( id, weight, skills ( id, name, category ) )')
          .eq('employer_id', user.id)
          .order('created_at', { ascending: false }),
        supabase.from('skills').select('*').order('name'),
      ]);
      if (jobsRes.error) throw jobsRes.error;
      if (skillsRes.error) throw skillsRes.error;

      const jobList = jobsRes.data || [];
      setJobs(jobList);
      setSkills(skillsRes.data || []);

      // Workers = students whose application to one of my jobs is Accepted
      const map: Record<string, Worker[]> = {};
      const jobIds = jobList.map((j: any) => j.id);
      if (jobIds.length > 0) {
        const { data: accepted } = await supabase
          .from('applications')
          .select('user_id, job_id')
          .in('job_id', jobIds)
          .eq('status', 'Accepted');
        const userIds = [...new Set((accepted || []).map((a: any) => a.user_id))];
        if (userIds.length > 0) {
          const { data: profs } = await supabase
            .from('profiles')
            .select('id, full_name, email, avatar_url')
            .in('id', userIds);
          const pm = new Map((profs || []).map((p: any) => [p.id, p]));
          (accepted || []).forEach((a: any) => {
            const p = pm.get(a.user_id);
            if (p) (map[a.job_id] ||= []).push(p as Worker);
          });
        }
      }
      setWorkers(map);
    } catch (err) {
      console.error('EmployerJobs fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  // ---------- modal helpers ----------
  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setJobSkills([{ skill_id: '', weight: 3 }]);
    setPickedLocation(null);
    setModalOpen(true);
  };

  const openEdit = (job: any) => {
    setEditingId(job.id);
    setForm({
      title: job.title || '',
      company: job.company || '',
      type: job.type || 'Internship',
      description: job.description || '',
      salary: (job.salary || '').replace(/^(₱|\\$)\\s*/, ''),
      salaryCurrency: (job.salary || '').match(/^(₱|\\$)/)?.[0] || '₱',
      min_match_rate: job.min_match_rate ?? 0,
      positions: job.positions ?? 1,
    });
    const existing: JobSkillRow[] = (job.job_skills || [])
      .filter((js: any) => js.skills?.id)
      .map((js: any) => ({ skill_id: js.skills.id, weight: js.weight }));
    setJobSkills(existing.length > 0 ? existing : [{ skill_id: '', weight: 3 }]);
    setPickedLocation(
      job.workplace_latitude != null && job.workplace_longitude != null
        ? {
            latitude: job.workplace_latitude,
            longitude: job.workplace_longitude,
            area: areaFromMunicipality(job.workplace_municipality),
            address: job.workplace_address || '',
          }
        : null
    );
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
  };

  const addSkillRow = () => setJobSkills([...jobSkills, { skill_id: '', weight: 3 }]);
  const removeSkillRow = (i: number) => setJobSkills(jobSkills.filter((_, idx) => idx !== i));
  const updateSkillRow = (i: number, patch: Partial<JobSkillRow>) =>
    setJobSkills(jobSkills.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));

  // ---------- save (create or update) ----------
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!pickedLocation) {
      alert('Please pin the workplace inside the clear (non-red) area of Tandag City or Tago.');
      return;
    }

    const validSkills = jobSkills.filter((s) => s.skill_id);
    const uniqueIds = new Set(validSkills.map((s) => s.skill_id));
    if (uniqueIds.size !== validSkills.length) {
      alert('Each required skill can only be added once.');
      return;
    }

    const municipality = pickedLocation.area === 'Tandag City' ? 'Tandag' : 'Tago';
    const payload = {
      title: form.title,
      company: form.company,
      location: municipality,
      workplace_address: pickedLocation.address,
      workplace_municipality: municipality,
      workplace_latitude: pickedLocation.latitude,
      workplace_longitude: pickedLocation.longitude,
      location_verified: true,
      type: form.type,
      description: form.description,
      salary: form.salary.trim()
        ? `${form.salaryCurrency}${form.salary.trim()}`
        : '',
      min_match_rate: form.min_match_rate,
      positions: form.positions,
    };

    setSaving(true);
    try {
      if (isEditing && editingId) {
        const { error: upErr } = await supabase
          .from('jobs')
          .update(payload)
          .eq('id', editingId)
          .eq('employer_id', user.id);
        if (upErr) throw upErr;

        // Upsert the new skill list first, then remove skills that were dropped.
        // (Nothing is deleted until the new rows are safely saved.)
        if (validSkills.length > 0) {
          const { error: jsErr } = await supabase.from('job_skills').upsert(
            validSkills.map((s) => ({ job_id: editingId, skill_id: s.skill_id, weight: s.weight })),
            { onConflict: 'job_id,skill_id' }
          );
          if (jsErr) throw new Error('Failed to save skills: ' + jsErr.message);
        }

        const keepIds = validSkills.map((s) => s.skill_id);
        let del = supabase.from('job_skills').delete().eq('job_id', editingId);
        if (keepIds.length > 0) del = del.not('skill_id', 'in', `(${keepIds.join(',')})`);
        const { error: delErr } = await del;
        if (delErr) throw new Error('Failed to update skills: ' + delErr.message);
      } else {
        const { data: jobData, error: jobErr } = await supabase
          .from('jobs')
          .insert([{ ...payload, employer_id: user.id }])
          .select()
          .single();
        if (jobErr) throw jobErr;

        if (validSkills.length > 0) {
          const { error: jsErr } = await supabase.from('job_skills').insert(
            validSkills.map((s) => ({ job_id: jobData.id, skill_id: s.skill_id, weight: s.weight }))
          );
          if (jsErr) {
            await supabase.from('jobs').delete().eq('id', jobData.id);
            throw new Error('Failed to save skills: ' + jsErr.message);
          }
        }
      }

      closeModal();
      await fetchAll();
    } catch (err: any) {
      alert(err.message || 'Failed to save job');
    } finally {
      setSaving(false);
    }
  };

  const deleteJob = async (id: string) => {
    if (!confirm('Delete this job and all its applications?')) return;
    const { error } = await supabase.from('jobs').delete().eq('id', id).eq('employer_id', user?.id);
    if (error) {
      alert(`Delete failed: ${error.message}`);
      return;
    }
    setJobs(jobs.filter((j) => j.id !== id));
  };

  // ---------- render ----------
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 pt-16 overflow-y-auto employer-jobs-page">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-start justify-between mb-6 jobs-header">
            <div>
              <h1 className="page-title">Manage Jobs</h1>
              <p className="page-subtitle">Create, edit and track the jobs you've posted.</p>
            </div>
            <button onClick={openCreate} className="btn-primary">
              <Plus size={16} /> Post a job
            </button>
          </div>

          {jobs.length > 0 && <div className="mb-5 grid grid-cols-1 sm:grid-cols-[1fr_190px] gap-3">
            <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={jobSearch} onChange={(e) => setJobSearch(e.target.value)} placeholder="Search jobs, company, location or skills..." className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500" /></div>
            <select value={jobTypeFilter} onChange={(e) => setJobTypeFilter(e.target.value)} className="w-full px-3 py-3 rounded-xl border border-slate-200 bg-white text-sm"><option value="All">All job types</option>{Array.from(new Set(jobs.map((j) => j.type).filter(Boolean))).sort().map((t) => <option key={t} value={t}>{t}</option>)}</select>
          </div>}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
            </div>
          ) : visibleJobs.length === 0 ? (
            <div className="card p-16 text-center">
              <Briefcase className="text-slate-300 mx-auto mb-3" size={40} />
              <p className="text-slate-500 text-sm">{jobs.length === 0 ? 'No jobs yet. Click "Post a job" to get started.' : 'No jobs match your search or filter.'}</p>
            </div>
          ) : (
            <div className="space-y-3 job-list-grid">
              {visibleJobs.map((job) => {
                const w = workers[job.id] || [];
                const needed = job.positions ?? 1;
                return (
                  <div key={job.id} className="card p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 truncate">{job.title}</h3>
                        <p className="text-sm text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-3">
                          <span>{job.company}</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} /> {job.location}
                          </span>
                          <span>{job.type}</span>
                          {job.salary && <span>{job.salary}</span>}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => openEdit(job)}
                          className="btn-secondary !px-3 !py-1.5"
                        >
                          <Pencil size={14} /> Edit
                        </button>
                        <button
                          onClick={() => deleteJob(job.id)}
                          className="btn-danger !px-2 !py-1.5"
                          aria-label="Delete job"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 pt-4 border-t border-slate-100 text-sm">
                      <div>
                        <span className="text-slate-500">Min. match </span>
                        <span className="font-semibold text-slate-800">{job.min_match_rate ?? 0}%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users size={14} className="text-slate-400" />
                        <span className="text-slate-500">Employees</span>
                        <span className="font-semibold text-slate-800">
                          {w.length} / {needed}
                        </span>
                        {w.length > 0 && (
                          <div className="flex -space-x-2">
                            {w.slice(0, 4).map((x) => (
                              <Avatar key={x.id} url={x.avatar_url} name={x.full_name || x.email} size="sm" />
                            ))}
                            {w.length > 4 && (
                              <span className="w-8 h-8 rounded-full bg-slate-100 text-xs font-medium text-slate-600 flex items-center justify-center border-2 border-white">
                                +{w.length - 4}
                              </span>
                            )}
                          </div>
                        )}
                        <Link to="/employer/workers" className="text-indigo-600 hover:underline text-xs ml-1">
                          View
                        </Link>
                      </div>
                    </div>

                    {job.job_skills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {job.job_skills.map((js: any) => (
                          <span
                            key={js.id}
                            className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"
                          >
                            {js.skills?.name} · {js.weight}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {modalOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60] job-editor-overlay">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto job-editor-modal">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
                <h2 className="text-lg font-semibold text-slate-900">
                  {isEditing ? 'Edit job' : 'Post a new job'}
                </h2>
                <button
                  onClick={closeModal}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="field-label">Job title *</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="field"
                    />
                  </div>
                  <div>
                    <label className="field-label">Company *</label>
                    <input
                      type="text"
                      required
                      value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })}
                      className="field"
                    />
                  </div>
                  <div>
                    <label className="field-label">Type</label>
                    <select
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                      className="field"
                    >
                      <option value="Internship">Internship</option>
                      <option value="Full-time">Full-time</option>
                      <option value="Part-time">Part-time</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Salary</label>
                    <div className="grid grid-cols-[minmax(112px,0.42fr)_minmax(0,1fr)] gap-2">
                      <select
                        value={form.salaryCurrency}
                        onChange={(e) => setForm({ ...form, salaryCurrency: e.target.value })}
                        className="field"
                        aria-label="Salary currency"
                      >
                        {[
                          ['PHP', '₱'],
                          ['USD', '$'],
                        ].map(([code, symbol]) => (
                          <option key={code} value={symbol}>{symbol} — {code}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={form.salary}
                        onChange={(e) => setForm({ ...form, salary: e.target.value })}
                        placeholder="15,000 / month"
                        className="field min-w-0"
                        aria-label="Salary amount and payment period"
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Choose a currency, then enter the amount and payment period.
                    </p>
                  </div>
                  <div>
                    <label className="field-label">Employees needed *</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={form.positions}
                      onChange={(e) =>
                        setForm({ ...form, positions: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="field"
                    />
                  </div>
                  <div>
                    <label className="field-label">
                      Minimum match to apply:{' '}
                      <span className="font-semibold text-indigo-600">{form.min_match_rate}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={form.min_match_rate}
                      onChange={(e) => setForm({ ...form, min_match_rate: Number(e.target.value) })}
                      className="w-full accent-indigo-600 mt-2"
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label">Description</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="field resize-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="field-label !mb-0">Required skills & importance (1–5)</label>
                    <button
                      type="button"
                      onClick={addSkillRow}
                      className="text-xs text-indigo-600 hover:underline flex items-center gap-1"
                    >
                      <Plus size={12} /> Add skill
                    </button>
                  </div>
                  <div className="space-y-2">
                    {jobSkills.map((row, i) => (
                      <div key={i} className="flex gap-2 items-center skill-row">
                        <select
                          value={row.skill_id}
                          onChange={(e) => updateSkillRow(i, { skill_id: e.target.value })}
                          className="field flex-1"
                        >
                          <option value="">Select skill…</option>
                          {skills.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.category})
                            </option>
                          ))}
                        </select>
                        <input
                          type="range"
                          min="1"
                          max="5"
                          value={row.weight}
                          onChange={(e) => updateSkillRow(i, { weight: Number(e.target.value) })}
                          className="w-28 accent-indigo-600"
                        />
                        <span className="text-sm font-semibold text-indigo-600 w-4 text-center">
                          {row.weight}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeSkillRow(i)}
                          className="p-2 text-slate-400 hover:text-red-500 rounded-lg"
                          aria-label="Remove skill"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="field-label !mb-0">Workplace location *</label>
                  <MapLocationPicker value={pickedLocation} onChange={setPickedLocation} />
                  {!pickedLocation && (
                    <p className="text-xs text-red-600">Click inside the clear area of the map to pin the workplace.</p>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 job-form-actions">
                  <button type="button" onClick={closeModal} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary">
                    {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Post job'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
