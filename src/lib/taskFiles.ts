import { supabase } from './supabaseClient';

/** Private storage bucket created in index.sql (section 32). */
export const TASK_FILE_BUCKET = 'task-files';
export const MAX_TASK_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
export const MAX_TASK_FILES = 5;
export const TASK_FILE_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.csv';

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
};

export interface TaskFile {
  name: string;
  path: string;
  size: number;
  type: string;
}

export function fileExt(name: string): string {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i + 1).toLowerCase();
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Safely turn whatever the database returns into a TaskFile[]. */
export function parseTaskFiles(value: unknown): TaskFile[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (f): f is TaskFile => !!f && typeof f.path === 'string' && typeof f.name === 'string'
  );
}

/** Returns an error message, or null when the files are acceptable. */
export function validateTaskFiles(currentCount: number, incoming: File[]): string | null {
  if (currentCount + incoming.length > MAX_TASK_FILES) {
    return `You can attach up to ${MAX_TASK_FILES} files.`;
  }
  for (const f of incoming) {
    if (!MIME_BY_EXT[fileExt(f.name)]) {
      return `"${f.name}" is not allowed. Use PDF, Word (.doc/.docx) or Excel (.xls/.xlsx/.csv).`;
    }
    if (f.size > MAX_TASK_FILE_BYTES) {
      return `"${f.name}" is larger than ${formatBytes(MAX_TASK_FILE_BYTES)}.`;
    }
    if (f.size === 0) return `"${f.name}" is empty.`;
  }
  return null;
}

/** Uploads files to <userId>/... in the task-files bucket. Cleans up if any upload fails. */
export async function uploadTaskFiles(userId: string, files: File[]): Promise<TaskFile[]> {
  const uploaded: TaskFile[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const safe = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
      const path = `${userId}/${Date.now()}-${i}-${safe}`;
      const contentType = MIME_BY_EXT[fileExt(file.name)] || file.type || 'application/octet-stream';
      const { error } = await supabase.storage
        .from(TASK_FILE_BUCKET)
        .upload(path, file, { contentType, upsert: false });
      if (error) throw error;
      uploaded.push({ name: file.name, path, size: file.size, type: contentType });
    }
    return uploaded;
  } catch (err) {
    await deleteTaskFiles(uploaded.map((f) => f.path));
    throw err;
  }
}

export async function deleteTaskFiles(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(TASK_FILE_BUCKET).remove(paths);
  if (error) console.error('Task file cleanup failed:', error);
}

/** Opens/downloads a private file through a short-lived signed link. */
export async function openTaskFile(file: TaskFile): Promise<void> {
  const { data, error } = await supabase.storage
    .from(TASK_FILE_BUCKET)
    .createSignedUrl(file.path, 300, { download: file.name });
  if (error || !data?.signedUrl) throw error || new Error('Could not open file.');
  const a = document.createElement('a');
  a.href = data.signedUrl;
  a.download = file.name;
  a.rel = 'noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
