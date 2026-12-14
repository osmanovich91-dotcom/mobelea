import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { REQUIRE_PHONE_VERIFICATION, supabase } from '../lib/supabase';
import { phoneFromLoginEmail } from '../utils/phone';
import type { AppRole, Profile } from '../types/models';

interface AuthValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: AppRole[];
  loading: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  /** Phone confirmed by SMS OTP in Supabase Auth */
  phoneVerified: boolean;
  /** The account's phone number (+20…), verified or not. */
  accountPhone: string | null;
  canPublish: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (uid: string | undefined) => {
    if (!uid) {
      setProfile(null);
      setRoles([]);
      return;
    }
    const [p, r] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', uid),
    ]);
    setProfile((p.data as Profile | null) ?? null);
    setRoles(((r.data as { role: AppRole }[] | null) ?? []).map((x) => x.role));
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await loadProfile(data.session?.user.id);
      if (mounted) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Defer Supabase calls out of the auth callback to avoid client deadlocks
      window.setTimeout(() => void loadProfile(s?.user.id), 0);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const value = useMemo<AuthValue>(() => {
    const user = session?.user ?? null;
    const phoneVerified = Boolean(user?.phone && user.phone_confirmed_at);
    const accountPhone = user?.phone ? `+${user.phone.replace(/^\+/, '')}` : phoneFromLoginEmail(user?.email);
    return {
      session,
      user,
      profile,
      roles,
      loading,
      isAdmin: roles.includes('admin'),
      isStaff: roles.includes('admin') || roles.includes('moderator'),
      phoneVerified,
      accountPhone,
      // The database enforces the same rule in can_publish().
      canPublish: Boolean(user) && !profile?.is_suspended && (!REQUIRE_PHONE_VERIFICATION || phoneVerified),
      refreshProfile: () => loadProfile(user?.id),
      signOut: async () => {
        await supabase.auth.signOut();
      },
    };
  }, [session, profile, roles, loading, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
