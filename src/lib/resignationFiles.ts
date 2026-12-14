import { supabase } from './supabaseClient';
import { fileExt, formatBytes, type TaskFile } from './taskFiles';

/** Private storage bucket created in index.sql (section 33). */
export const RESIGNATION_BUCKET = 'resignation-letters';
export const MAX_LETTER_BYTES = 10 * 1024 * 1024; // 10 MB
export const LETTER_ACCEPT = '.pdf,.docx';

const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

/** Returns an error message, or null when the letter is acceptable. */
export function validateLetter(file: File): string | null {
  if (!MIME_BY_EXT[fileExt(file.name)]) return 'The resignation letter must be a PDF or Word (.docx) file.';
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_LETTER_BYTES) return `"${file.name}" is larger than ${formatBytes(MAX_LETTER_BYTES)}.`;
  return null;
}

/** Uploads one letter to <userId>/... in the resignation-letters bucket. */
export async function uploadLetter(userId: string, file: File): Promise<TaskFile> {
  const safe = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
  const path = `${userId}/${Date.now()}-${safe}`;
  const contentType = MIME_BY_EXT[fileExt(file.name)];
  const { error } = await supabase.storage.from(RESIGNATION_BUCKET).upload(path, file, { contentType, upsert: false });
  if (error) throw error;
  return { name: file.name, path, size: file.size, type: contentType };
}

export async function deleteLetters(paths: string[]): Promise<void> {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(RESIGNATION_BUCKET).remove(paths);
  if (error) console.error('Resignation letter cleanup failed:', error);
}

/** Opens/downloads a private letter through a short-lived signed link. */
export async function openLetter(file: TaskFile): Promise<void> {
  const { data, error } = await supabase.storage
    .from(RESIGNATION_BUCKET)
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
