import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { AdminUser } from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  adminProfile: AdminUser | null;
  isAdmin: boolean;
  pinVerified: boolean;
  pinStatusError: string | null;
  loading: boolean;
  signInWithAdminPin: (pin: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshAdminProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUser | null>(null);
  const [pinVerified, setPinVerified] = useState(false);
  const [pinExpiresAt, setPinExpiresAt] = useState<number | null>(null);
  const [pinStatusError, setPinStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const resolveAdminProfile = useCallback(async (user: User | null): Promise<AdminUser | null> => {
    if (!user || !supabase) return null;

    // 1. Check by bound user_id first
    const { data: byId } = await supabase
      .from('admin_users')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (byId) return byId as AdminUser;

    // 2. If pre-seeded by email with user_id = NULL, bind securely via RPC
    const { data: claimed, error: claimErr } = await supabase.rpc('claim_admin_profile');
    if (!claimErr && claimed) {
      return claimed as AdminUser;
    }

    return null;
  }, []);

  const refreshPinStatus = useCallback(async (profile: AdminUser | null) => {
    if (!profile || !supabase) {
      setPinVerified(false);
      setPinExpiresAt(null);
      setPinStatusError(null);
      return;
    }

    const { data, error } = await supabase.functions.invoke('admin-pin', {
      body: { action: 'status' },
    });

    if (error) {
      setPinVerified(false);
      setPinExpiresAt(null);
      setPinStatusError(
        'The server-side PIN service is unavailable. Admin access remains locked until it is deployed.'
      );
      return;
    }

    const expiresAt = typeof data?.expires_at === 'string' ? Date.parse(data.expires_at) : NaN;
    setPinStatusError(null);
    setPinVerified(data?.verified === true && expiresAt > Date.now());
    setPinExpiresAt(Number.isFinite(expiresAt) ? expiresAt : null);
  }, []);

  const fetchAdminProfile = useCallback(
    async (user: User | null) => {
      const profile = await resolveAdminProfile(user);
      setAdminProfile(profile);
      await refreshPinStatus(profile);
    },
    [refreshPinStatus, resolveAdminProfile]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await fetchAdminProfile(data.session?.user ?? null);
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      await fetchAdminProfile(nextSession?.user ?? null);
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchAdminProfile]);

  useEffect(() => {
    if (!pinVerified || pinExpiresAt === null) return;

    const timeout = window.setTimeout(() => {
      setPinVerified(false);
      setPinStatusError('PIN verification expired. Verify your PIN again to continue.');
    }, Math.max(0, pinExpiresAt - Date.now()));

    return () => window.clearTimeout(timeout);
  }, [pinExpiresAt, pinVerified]);

  const signInWithAdminPin = async (pin: string): Promise<{ error: string | null }> => {
    if (!supabase) {
      return { error: 'Supabase is not configured. Check your .env credentials.' };
    }

    const { data, error } = await supabase.functions.invoke('admin-pin', {
      body: { action: 'verify', pin },
    });

    if (error) {
      return {
        error: 'PIN authentication is unavailable. The server-side PIN service may not be deployed.',
      };
    }

    if (data?.invalid_pin === true) return { error: 'Invalid Admin PIN' };
    if (data?.rate_limited === true) {
      return {
        error: 'Too many attempts. Admin PIN access is temporarily locked.',
      };
    }

    const accessToken = data?.session?.access_token;
    const refreshToken = data?.session?.refresh_token;
    if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') {
      return { error: 'Admin authentication could not establish a Supabase session.' };
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (sessionError || !sessionData.user) {
      return { error: 'Admin authentication could not establish a Supabase session.' };
    }

    setSession(sessionData.session);
    const profile = await resolveAdminProfile(sessionData.user);
    if (!profile?.is_active) {
      await supabase.auth.signOut();
      return { error: 'This account is not an active administrator.' };
    }

    setAdminProfile(profile);
    await refreshPinStatus(profile);
    return { error: null };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setAdminProfile(null);
    setPinVerified(false);
    setPinExpiresAt(null);
    setPinStatusError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        adminProfile,
        isAdmin: Boolean(session?.user && adminProfile?.is_active && pinVerified),
        pinVerified,
        pinStatusError,
        loading,
        signInWithAdminPin,
        signOut,
        refreshAdminProfile: () => fetchAdminProfile(session?.user ?? null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
