import { createClient } from '@supabase/supabase-js';
import { formatSupabaseApiKeyDiagnostic, getSupabase, getSupabaseConfig } from './supabaseClient';
import type { User, Session, AuthChangeEvent } from '@supabase/supabase-js';

export interface AuthResponse {
  success: boolean;
  user?: User | null;
  session?: Session | null;
  error?: string;
  emailConfirmationRequired?: boolean;
}

function normalizeAuthError(rawMessage?: string): string {
  const msg = rawMessage || 'Authentication request failed.';
  if (/invalid api key|no api key/i.test(msg)) {
    return formatSupabaseApiKeyDiagnostic(msg);
  }
  return msg;
}

function createEphemeralAuthClient() {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) return null;
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
}

export const supabaseAuth = {
  // Sign Up with Email and Password (for Public Company Registration ONLY)
  async signUp(
    email: string,
    password: string,
    fullName?: string,
    metadata?: Record<string, any>
  ): Promise<AuthResponse> {
    const supabase = getSupabase();
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured. Missing SUPABASE_URL or SUPABASE_ANON_KEY secrets.'
      };
    }

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const displayName = fullName?.trim() || trimmedEmail.split('@')[0];

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/login?mode=signin` : undefined,
          data: {
            full_name: displayName,
            name: displayName,
            ...(metadata || {})
          }
        }
      });

      if (error) {
        return { success: false, error: normalizeAuthError(error.message) };
      }

      if (data.session) {
        return { success: true, user: data.user, session: data.session };
      }

      // Attempt immediate sign in in case email confirmation is disabled
      const signInAttempt = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password
      });

      if (signInAttempt.data?.session) {
        return {
          success: true,
          user: signInAttempt.data.user,
          session: signInAttempt.data.session
        };
      }

      if (data.user) {
        return {
          success: true,
          user: data.user,
          session: null,
          emailConfirmationRequired: true,
          error:
            'Account created! Please check your email inbox to confirm your address before signing in (or ask your Supabase admin to disable "Confirm email" under Authentication → Providers → Email for instant login).'
        };
      }

      return { success: true, user: data.user, session: null };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to sign up.' };
    }
  },

  // Administrator-controlled employee Auth account provisioning using an isolated ephemeral client
  // so the currently logged-in administrator session is never overwritten.
  async provisionAuthUser(
    email: string,
    password: string,
    metadata: { fullName: string; role: string; companyId: number; employeeId?: number }
  ): Promise<AuthResponse> {
    const ephemeral = createEphemeralAuthClient();
    if (!ephemeral) {
      return {
        success: false,
        error: 'Supabase is not configured. Missing SUPABASE_URL or SUPABASE_ANON_KEY secrets.'
      };
    }

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const { data, error } = await ephemeral.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: typeof window !== 'undefined' ? `${window.location.origin}/login?mode=signin` : undefined,
          data: {
            full_name: metadata.fullName,
            name: metadata.fullName,
            role: metadata.role,
            company_id: metadata.companyId,
            employee_id: metadata.employeeId
          }
        }
      });

      if (error) {
        return { success: false, error: normalizeAuthError(error.message) };
      }

      return {
        success: true,
        user: data.user,
        session: data.session,
        emailConfirmationRequired: !data.session
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to provision Supabase Auth user.' };
    }
  },

  // Sign In with Email and Password
  async signIn(email: string, password: string): Promise<AuthResponse> {
    const supabase = getSupabase();
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured. Missing SUPABASE_URL or SUPABASE_ANON_KEY secrets.'
      };
    }

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password
      });

      if (error) {
        return { success: false, error: normalizeAuthError(error.message) };
      }

      return { success: true, user: data.user, session: data.session };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to sign in.' };
    }
  },

  // Send Password Reset Email
  async sendPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) {
      return {
        success: false,
        error: 'Supabase is not configured.'
      };
    }

    try {
      const trimmedEmail = email.trim().toLowerCase();
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login?mode=update_password` : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo
      });
      if (error) {
        return { success: false, error: normalizeAuthError(error.message) };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to send password reset email.' };
    }
  },

  // Update Password (for recovery or authenticated user password change)
  async updatePassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, error: 'Supabase is not configured.' };
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { success: false, error: normalizeAuthError(error.message) };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to update password.' };
    }
  },

  // Sign Out
  async signOut(): Promise<{ success: boolean; error?: string }> {
    const supabase = getSupabase();
    if (!supabase) return { success: true };

    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Sign out failed.' };
    }
  },

  // Get current active session
  async getSession(): Promise<Session | null> {
    const supabase = getSupabase();
    if (!supabase) return null;
    try {
      const { data } = await supabase.auth.getSession();
      return data.session;
    } catch {
      return null;
    }
  },

  // Get current user
  async getUser(): Promise<User | null> {
    const supabase = getSupabase();
    if (!supabase) return null;
    try {
      const { data } = await supabase.auth.getUser();
      return data.user;
    } catch {
      return null;
    }
  },

  // Listen to auth state changes
  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void): { unsubscribe: () => void } {
    const supabase = getSupabase();
    if (!supabase) return { unsubscribe: () => {} };

    try {
      const { data } = supabase.auth.onAuthStateChange(callback);
      return data.subscription;
    } catch (err) {
      console.warn('Error subscribing to auth state change:', err);
      return { unsubscribe: () => {} };
    }
  }
};

