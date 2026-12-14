import { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { Sidebar } from '../components/Sidebar';
import { SkillCard } from '../components/SkillCard';
import { SkillModal } from '../components/SkillModal';
import { VerificationModal } from '../components/VerificationModal';
import type { Skill, UserSkill } from '../types';

export function Skills() {
  const { user } = useAuth();
  const [allSkills, setAllSkills] = useState<Skill[]>([]);
  const [mySkills, setMySkills] = useState<(UserSkill & { skills: Skill })[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingProf, setEditingProf] = useState<number>(3);

  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<{
    skill: Skill;
    userSkillId: string;
    existingMethod?: string | null;
    existingNote?: string | null;
  } | null>(null);

  const [search, setSearch] = useState('');

  useEffect(() => {
    if (user) fetchAll();
  }, [user]);

  const fetchAll = async () => {
    if (!user) return;
    try {
      setLoading(true);

      const [skillsRes, userSkillsRes] = await Promise.all([
        supabase.from('skills').select('*').order('name'),
        supabase
          .from('user_skills')
          .select(
            'id, user_id, skill_id, proficiency, created_at, verified, verification_method, verification_note, verified_at, verification_status, verification_feedback, skills ( id, name, category )'
          )
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
      ]);

      if (skillsRes.error) throw skillsRes.error;
      if (userSkillsRes.error) throw userSkillsRes.error;

      setAllSkills(skillsRes.data || []);
      setMySkills((userSkillsRes.data as any) || []);
    } catch (err) {
      console.error('Skills fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (data: { skill_id: string; proficiency: number }) => {
    if (!user) throw new Error('Not logged in');

    if (editingId) {
      const { error } = await supabase
        .from('user_skills')
        .update({ proficiency: data.proficiency })
        .eq('id', editingId)
        .eq('user_id', user.id);
      if (error) throw error;
    } else {
      const exists = mySkills.find((s) => s.skill_id === data.skill_id);
      if (exists) throw new Error('You already added this skill. Edit it instead.');

      const { error } = await supabase.from('user_skills').insert([
        {
          user_id: user.id,
          skill_id: data.skill_id,
          proficiency: data.proficiency,
        },
      ]);
      if (error) throw error;
    }

    await fetchAll();
  };

  const handleDelete = async (skillId: string) => {
    if (!confirm('Remove this skill from your profile?')) return;
    const target = mySkills.find((s) => s.skill_id === skillId);
    if (!target) return;

    const { error } = await supabase
      .from('user_skills')
      .delete()
      .eq('id', target.id)
      .eq('user_id', user?.id);

    if (error) {
      alert('Delete failed: ' + error.message);
      return;
    }
    setMySkills(mySkills.filter((s) => s.id !== target.id));
  };

  const openEdit = (skillId: string, proficiency: number) => {
    const target = mySkills.find((s) => s.skill_id === skillId);
    setEditingId(target?.id || null);
    setEditingProf(proficiency);
    setModalOpen(true);
  };

  const openAdd = () => {
    setEditingId(null);
    setEditingProf(3);
    setModalOpen(true);
  };

  const openVerify = (userSkillId: string) => {
    const target = mySkills.find((s) => s.id === userSkillId);
    if (!target) return;
    setVerifyTarget({
      skill: target.skills,
      userSkillId,
      existingMethod: target.verification_method || null,
      existingNote: target.verification_note || null,
    });
    setVerifyModalOpen(true);
  };

  const editingUserSkill = editingId
    ? mySkills.find((s) => s.id === editingId)
    : null;

  const mySkillIds = mySkills.map((s) => s.skill_id);
  const available = allSkills.filter(
    (s) => !mySkillIds.includes(s.id) || editingId
  );

  const filtered = mySkills.filter(
    (s) =>
      s.skills?.name.toLowerCase().includes(search.toLowerCase()) ||
      s.skills?.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-800">My Skills</h1>
              <p className="text-slate-500 mt-1">
                Add skills, rate proficiency, and get verified badges.
              </p>
            </div>
            <button
              onClick={openAdd}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl font-medium  transition-all"
            >
              <Plus size={20} />
              Add Skill
            </button>
          </div>

          {mySkills.length > 0 && (
            <div className="mb-6 relative max-w-md">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={20}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your skills..."
                className="w-full pl-11 pr-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-slate-200">
              <div className="bg-indigo-50 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Plus className="text-indigo-600" size={28} />
              </div>
              <p className="text-slate-500">
                {search
                  ? 'No skills match your search.'
                  : "You haven't added any skills yet."}
              </p>
              {!search && (
                <p className="text-sm text-slate-400 mt-1">
                  Click "Add Skill" to get started.
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((us) => (
                <SkillCard
                  key={us.id}
                  skill={us.skills}
                  userSkill={us}
                  onDelete={handleDelete}
                  onEdit={openEdit}
                  onVerify={openVerify}
                />
              ))}
            </div>
          )}
        </div>

        <SkillModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
          availableSkills={available}
          editingSkillId={editingUserSkill?.skill_id}
          editingProficiency={editingProf}
        />

        <VerificationModal
          isOpen={verifyModalOpen}
          onClose={() => setVerifyModalOpen(false)}
          skill={verifyTarget?.skill || null}
          userSkillId={verifyTarget?.userSkillId || null}
          existingMethod={verifyTarget?.existingMethod || null}
          existingNote={verifyTarget?.existingNote || null}
          onSubmitted={fetchAll}
        />
      </main>
    </div>
  );
}