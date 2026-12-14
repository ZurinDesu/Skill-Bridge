import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { Skill } from '../types';

interface SkillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { skill_id: string; proficiency: number }) => Promise<void>;
  availableSkills: Skill[];
  editingSkillId?: string | null;
  editingProficiency?: number;
}

export function SkillModal({
  isOpen,
  onClose,
  onSave,
  availableSkills,
  editingSkillId,
  editingProficiency,
}: SkillModalProps) {
  const [skillId, setSkillId] = useState('');
  const [proficiency, setProficiency] = useState(3);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingSkillId) {
      setSkillId(editingSkillId);
      setProficiency(editingProficiency || 3);
    } else {
      setSkillId('');
      setProficiency(3);
    }
    setError('');
  }, [editingSkillId, editingProficiency, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillId) {
      setError('Please pick a skill');
      return;
    }
    setSaving(true);
    try {
      await onSave({ skill_id: skillId, proficiency });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <h2 className="text-xl font-bold text-slate-800">
            {editingSkillId ? 'Update Skill' : 'Add a Skill'}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 transition">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-red-600 text-sm border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Select a Skill *</label>
            <select
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              disabled={!!editingSkillId}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
            >
              <option value="">-- Choose a skill --</option>
              {availableSkills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Proficiency: <span className="text-indigo-600 font-bold">{proficiency}/5</span>
            </label>
            <input
              type="range"
              min="1"
              max="5"
              value={proficiency}
              onChange={(e) => setProficiency(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
            <div className="flex justify-between text-xs text-slate-400 mt-1">
              <span>Beginner</span>
              <span>Expert</span>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingSkillId ? 'Update' : 'Add Skill'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}