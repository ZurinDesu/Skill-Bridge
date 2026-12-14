import { useState } from 'react';
import { FileText, Download } from 'lucide-react';
import { formatBytes, type TaskFile } from '../lib/taskFiles';
import { openLetter } from '../lib/resignationFiles';

interface Props { files: TaskFile[]; label?: string; }

/** Clickable list of resignation letters stored in the private resignation-letters bucket. */
export function ResignationLetterList({ files, label }: Props) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  if (!files.length) return null;

  const open = async (file: TaskFile) => {
    setError(''); setBusy(file.path);
    try { await openLetter(file); }
    catch (err: any) { setError(err?.message || 'Could not open this file.'); }
    finally { setBusy(null); }
  };

  return (
    <div className="mt-3">
      {label && <p className="text-xs font-semibold text-slate-500 mb-1.5">{label}</p>}
      <ul className="flex flex-wrap gap-2">
        {files.map((f) => (
          <li key={f.path}>
            <button type="button" onClick={() => open(f)} disabled={busy === f.path} className="inline-flex items-center gap-2 max-w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 transition disabled:opacity-60">
              <FileText size={14} className="text-indigo-600 shrink-0" />
              <span className="truncate max-w-[180px] font-medium">{f.name}</span>
              <span className="text-slate-400 shrink-0">{formatBytes(f.size)}</span>
              <Download size={13} className="text-slate-400 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
    </div>
  );
}
