import { useRef, useState } from 'react';
import { Paperclip, X } from 'lucide-react';
import {
  MAX_TASK_FILES,
  TASK_FILE_ACCEPT,
  formatBytes,
  validateTaskFiles,
} from '../lib/taskFiles';

interface FilePickerProps {
  files: File[];
  onChange: (files: File[]) => void;
  /** Files already attached (e.g. saved earlier) that count toward the limit. */
  existingCount?: number;
  disabled?: boolean;
  label?: string;
}

/** Choose PDF / Word / Excel files. Validation happens before anything is uploaded. */
export function FilePicker({ files, onChange, existingCount = 0, disabled, label }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = ''; // allow picking the same file again after removing it
    if (!picked.length) return;
    const problem = validateTaskFiles(existingCount + files.length, picked);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    onChange([...files, ...picked]);
  };

  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1">
        {label || 'Attach files (PDF, Word, Excel)'}
      </label>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={TASK_FILE_ACCEPT}
        onChange={handlePick}
        disabled={disabled}
        className="hidden"
      />
      <button
        type="button"
        disabled={disabled || existingCount + files.length >= MAX_TASK_FILES}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40 transition disabled:opacity-50"
      >
        <Paperclip size={14} /> Choose files
      </button>
      <span className="ml-2 text-[11px] text-slate-400">
        Max {MAX_TASK_FILES} files, 10 MB each
      </span>

      {files.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
            >
              <span className="truncate">
                {f.name} <span className="text-slate-400">· {formatBytes(f.size)}</span>
              </span>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, idx) => idx !== i))}
                aria-label={`Remove ${f.name}`}
                className="p-1 rounded hover:bg-slate-200 shrink-0"
              >
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
