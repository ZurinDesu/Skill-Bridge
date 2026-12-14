import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { UserProfile } from '../types';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isEmployer: boolean;
  signUp: (email: string, password: string, role?: 'student' | 'employer') => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (userId: string, email: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Profile load error:', error);
    }

    if (data) {
      setUser({
        id: data.id,
        email: data.email || email,
        full_name: data.full_name,
        bio: data.bio,
        education: data.education,
        avatar_url: data.avatar_url,
        role: data.role || 'student',
        portfolio_url: data.portfolio_url || null,
        portfolio_name: data.portfolio_name || null,
        portfolio_type: data.portfolio_type || null,
        portfolio_text: data.portfolio_text || null,
        course: data.course || null,
        year_level: data.year_level || null,
        experience: data.experience || null,
        availability: data.availability || null,
        contact_number: data.contact_number || null,
        contact_email: data.contact_email || null,
      });
    } else {
      const { data: created } = await supabase
        .from('profiles')
        .insert([{ id: userId, email, full_name: email.split('@')[0], role: 'student' }])
        .select()
        .single();

      setUser({
        id: userId,
        email,
        full_name: created?.full_name || email.split('@')[0],
        bio: null,
        education: null,
        avatar_url: null,
        role: 'student',
        portfolio_url: null,
        portfolio_name: null,
        portfolio_type: null,
        portfolio_text: null,
        course: null,
        year_level: null,
        experience: null,
        availability: null,
        contact_number: null,
        contact_email: null,
      });
    }
  };

  const refreshProfile = async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user) {
      await loadProfile(session.user.id, session.user.email || '');
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        await loadProfile(session.user.id, session.user.email || '');
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        await loadProfile(session.user.id, session.user.email || '');
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (
    email: string,
    password: string,
    role: 'student' | 'employer' = 'student'
  ) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;

    if (data.user) {
      await supabase
        .from('profiles')
        .update({ role })
        .eq('id', data.user.id);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === 'admin',
        isEmployer: user?.role === 'employer',
        signUp,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}