import { supabase } from './supabaseClient';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SERVICE_ROLE_KEY = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string;

/**
 * ⚠️ SECURITY WARNING
 * This calls the Supabase Admin API directly from the browser.
 * The service_role key bypasses ALL Row Level Security.
 * Only use this in trusted/internal apps. For production, move this
 * logic to an edge function so the key never leaves the server.
 */

async function assertAdminCaller() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (error) throw error;
  if (profile?.role !== 'admin') throw new Error('Admin only');
}

/**
 * Set a specific user's password directly (no email, no confirmation link).
 * Admin-only. Uses the Supabase Auth Admin API.
 */
export async function adminSetUserPassword(userId: string, newPassword: string) {
  await assertAdminCaller();

  if (newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({ password: newPassword }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.msg || errBody?.message || 'Failed to update password');
  }

  return true;
}