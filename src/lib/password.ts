import { supabase } from './supabaseClient';

export type PasswordChangeMode = 'stay_logged_in' | 'force_relogin';

/**
 * Change the currently logged-in user's password.
 * Works for ALL roles (student, employer, admin) — no edge function needed.
 *
 * mode:
 *   - 'stay_logged_in'  → keeps current session active (default)
 *   - 'force_relogin'   → signs the user out so they must log in with the new password
 */
export async function changeMyPassword(
  newPassword: string,
  mode: PasswordChangeMode = 'stay_logged_in'
) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not logged in');

  // 1. Update the password
  const { error } = await supabase.auth.updateUser({ password: newPassword });

  if (error) {
    await supabase.from('password_change_logs').insert([{
      user_id: user.id,
      method: 'self_change',
      changed_by: user.id,
      success: false,
      error_message: error.message,
    }]);
    throw error;
  }

  // 2. Log success
  await supabase.from('password_change_logs').insert([{
    user_id: user.id,
    method: 'self_change',
    changed_by: user.id,
    success: true,
  }]);

  // 3. Optionally force a re-login
  if (mode === 'force_relogin') {
    await supabase.auth.signOut();
  }

  return true;
}

/**
 * Admin triggers a password reset email for another user.
 * Also no edge function required — uses Supabase's built-in email flow.
 */
export async function adminSendPasswordReset(targetEmail: string, adminId: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
    redirectTo: `${window.location.origin}/login`,
  });

  // Best-effort lookup of the target user id for logging
  const { data: target } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', targetEmail)
    .maybeSingle();

  if (target?.id) {
    await supabase.from('password_change_logs').insert([{
      user_id: target.id,
      method: 'admin_reset_email',
      changed_by: adminId,
      success: !error,
      error_message: error?.message || null,
    }]);
  }

  if (error) throw error;
  return true;
}