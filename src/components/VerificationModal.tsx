import { useState, useEffect } from 'react';
import {
  X,
  Upload,
  FileCheck,
  BadgeCheck,
  FileText,
  FolderGit2,
  ClipboardCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import type { Skill } from '../types';

interface VerificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  skill: Skill | null;
  userSkillId: string | null;
  existingMethod?: string | null;
  existingNote?: string | null;
  onSubmitted: () => void;
}

type Method = 'assessment' | 'certificate' | 'portfolio' | 'project';

const methods: { id: Method; label: string; icon: any; hint: string }[] = [
  {
    id: 'assessment',
    label: 'Skill Assessment',
    icon: ClipboardCheck,
    hint: 'e.g. Scored 90% on the JavaScript assessment on HackerRank',
  },
  {
    id: 'certificate',
    label: 'Certificate Upload',
    icon: FileCheck,
    hint: 'Upload a PDF, JPG, or PNG certificate',
  },
  {
    id: 'portfolio',
    label: 'Portfolio Submission',
    icon: FileText,
    hint: 'e.g. https://myportfolio.com/projects/js-app',
  },
  {
    id: 'project',
    label: 'Project Experience',
    icon: FolderGit2,
    hint: 'e.g. Built a full-stack app — https://github.com/...',
  },
];

export function VerificationModal({
  isOpen,
  onClose,
  skill,
  userSkillId,
  existingMethod,
  existingNote,
  onSubmitted,
}: VerificationModalProps) {
  const { user } = useAuth();
  const [method, setMethod] = useState<Method>('assessment');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Prefill from existing submission when modal opens (for resubmits)
  useEffect(() => {
    if (!isOpen) return;

    const validMethods: Method[] = [
      'assessment',
      'certificate',
      'portfolio',
      'project',
    ];

    if (existingMethod && validMethods.includes(existingMethod as Method)) {
      setMethod(existingMethod as Method);
    } else {
      setMethod('assessment');
    }

    // Strip the "File: https://..." line (it gets re-added on submit)
    const cleanedNote = (existingNote || '')
      .replace(/\nFile:\s*https?:\/\/\S+/g, '')
      .trim();

    setNote(cleanedNote);
    setFile(null);
    setError('');
  }, [isOpen, existingMethod, existingNote]);

  if (!isOpen || !skill || !userSkillId) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const resetState = () => {
    setMethod('assessment');
    setNote('');
    setFile(null);
    setError('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (method === 'certificate' && !file) {
      setError('Please upload a certificate file.');
      return;
    }
    if (method !== 'certificate' && !note.trim()) {
      setError('Please provide details for your verification.');
      return;
    }

    setSubmitting(true);

    try {
      let fileUrl: string | null = null;

      if (method === 'certificate' && file && user) {
        const ext = file.name.split('.').pop();
        const path = `${user.id}/${userSkillId}-${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from('certificates')
          .upload(path, file, { upsert: true });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from('certificates')
          .getPublicUrl(path);
        fileUrl = urlData.publicUrl;
      }

      const fullNote = fileUrl
        ? `${note.trim()}\nFile: ${fileUrl}`.trim()
        : note.trim();

      const { error: updateError } = await supabase
        .from('user_skills')
        .update({
          verification_method: method,
          verification_note: fullNote,
          verified: false,
          verified_at: null,
          verification_status: 'pending',
          verification_feedback: null,
        })
        .eq('id', userSkillId)
        .eq('user_id', user!.id);

      if (updateError) throw updateError;

      onSubmitted();
      handleClose();
    } catch (err: any) {
      console.error('Verification submit error:', err);
      setError(err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const activeHint = methods.find((m) => m.id === method)?.hint || '';

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <div className="bg-blue-100 p-2 rounded-lg">
              <BadgeCheck className="text-blue-600" size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">Verify Skill</h2>
              <p className="text-sm text-slate-500">{skill.name}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-2 rounded-lg hover:bg-slate-100 transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-red-600 text-sm border border-red-200">
              {error}
            </div>
          )}

          {/* Method picker */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Verification Method
            </label>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m) => {
                const Icon = m.icon;
                const selected = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium border transition ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Icon size={14} />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Certificate upload */}
          {method === 'certificate' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Upload Certificate
              </label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/30 transition">
                {file ? (
                  <div className="flex items-center gap-2 text-indigo-600">
                    <FileCheck size={20} />
                    <span className="text-sm font-medium truncate max-w-[220px]">
                      {file.name}
                    </span>
                  </div>
                ) : (
                  <>
                    <Upload className="text-slate-400 mb-2" size={24} />
                    <p className="text-sm text-slate-600">
                      Click to upload (PDF, JPG, PNG)
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Max 5 MB recommended
                    </p>
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Note / details textarea */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              {method === 'assessment'
                ? 'Assessment Details'
                : method === 'portfolio'
                ? 'Portfolio Link / Description'
                : method === 'project'
                ? 'Project Description & Link'
                : 'Additional Notes (optional)'}
            </label>
            <textarea
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={activeHint}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-sm"
            />
          </div>

          {/* Info note */}
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3">
            <p className="text-xs text-blue-700">
              Your submission will be reviewed by an admin. Once approved, a
              <span className="font-semibold"> Verified</span> badge will appear
              on this skill.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium hover:shadow-lg disabled:opacity-50 transition"
            >
              {submitting ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}