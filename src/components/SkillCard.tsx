import { Trash2, Edit3, BadgeCheck, Clock, XCircle, RefreshCw } from 'lucide-react';
import { VerificationBadge } from './VerificationBadge';
import type { Skill, UserSkill } from '../types';

interface SkillCardProps {
  skill: Skill;
  userSkill: UserSkill & { skills: Skill };
  onDelete: (skillId: string) => void;
  onEdit: (skillId: string, proficiency: number) => void;
  onVerify: (userSkillId: string) => void;
}

const categoryColors: Record<string, string> = {
  General: 'bg-slate-100 text-slate-700',
  Programming: 'bg-blue-100 text-blue-700',
  Design: 'bg-pink-100 text-pink-700',
  Language: 'bg-green-100 text-green-700',
  Business: 'bg-amber-100 text-amber-700',
  'Soft Skills': 'bg-purple-100 text-purple-700',
};

export function SkillCard({
  skill,
  userSkill,
  onDelete,
  onEdit,
  onVerify,
}: SkillCardProps) {
  const proficiency = userSkill.proficiency;
  const verified = userSkill.verified || false;
  const status = userSkill.verification_status || 'none';
  const feedback = userSkill.verification_feedback || null;

  const isPending = status === 'pending';
  const isRejected = status === 'rejected';

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md transition-all">
      <div className="flex items-start justify-between mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-lg text-slate-800 truncate">
              {skill.name}
            </h3>
            {verified && <VerificationBadge verified />}
          </div>
          <span
            className={`inline-block mt-2 text-xs font-medium px-3 py-1 rounded-full ${
              categoryColors[skill.category] || categoryColors.General
            }`}
          >
            {skill.category}
          </span>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-slate-500">Proficiency</span>
          <span className="text-xs font-bold text-indigo-600">{proficiency}/5</span>
        </div>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-2 flex-1 rounded-full ${
                n <= proficiency ? 'bg-indigo-600' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      {!verified && (
        <div className="mb-3 space-y-2">
          {isPending && (
            <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-100 px-3 py-2 rounded-lg">
              <Clock size={14} />
              <span className="font-medium">Pending admin review</span>
            </div>
          )}

          {isRejected && (
            <>
              <div className="flex items-start gap-2 text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
                <XCircle size={14} className="mt-0.5 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold">Verification rejected</p>
                  {feedback && (
                    <p className="mt-0.5 text-red-700/90 break-words">
                      "{feedback}"
                    </p>
                  )}
                </div>
              </div>
              <button
                onClick={() => onVerify(userSkill.id)}
                className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 px-3 py-2 rounded-lg transition"
              >
                <RefreshCw size={14} />
                Resubmit Verification
              </button>
            </>
          )}

          {status === 'none' && (
            <button
              onClick={() => onVerify(userSkill.id)}
              className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-100 px-3 py-2 rounded-lg transition"
            >
              <BadgeCheck size={14} />
              Verify this skill
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2 pt-3 border-t border-slate-100">
        <button
          onClick={() => onEdit(skill.id, proficiency)}
          className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition"
        >
          <Edit3 size={16} />
          Update
        </button>
        <button
          onClick={() => onDelete(skill.id)}
          className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition"
        >
          <Trash2 size={16} />
          Remove
        </button>
      </div>
    </div>
  );
}