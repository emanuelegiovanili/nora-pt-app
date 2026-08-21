import { create } from 'zustand';
import type { Session as SupabaseSession, User } from '@supabase/supabase-js';
import {
  supabase,
  clearStoredSession,
  setRemembered,
  isRemembered,
  hasSupabaseConfig,
  authStorage,
  DEMO_SESSION_KEY,
} from '../lib/supabase';
import { DEMO_CREDENTIALS } from '../lib/demo';
import type { User as Profile, UserRole } from '../types/database';

interface AuthState {
  user: User | null;
  session: SupabaseSession | null;
  profile: Profile | null;
  /**
   * False until the very first session restore has settled. Route guards MUST
   * wait for this — redirecting while it is false is what used to bounce a
   * logged-in user back to /login on every cold start.
   */
  initialized: boolean;
  loading: boolean;
  error: string | null;

  bootstrap: () => Promise<void>;
  signIn: (email: string, password: string, remember: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearError: () => void;
}

async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('[auth] impossibile caricare il profilo', error);
    return null;
  }
  return data;
}

/** Guards against two bootstrap() calls racing (StrictMode double-mount). */
let bootstrapPromise: Promise<void> | null = null;
let subscribed = false;

/** `public.users` mirrors `auth.users` by id; there is no FK between them. */
/** A minimal stand-in for a Supabase session, used only in demo mode. */
function demoSession(profile: Profile): SupabaseSession {
  return {
    access_token: 'demo',
    refresh_token: 'demo',
    expires_in: 3600,
    token_type: 'bearer',
    user: { id: profile.id, email: profile.email } as User,
  } as SupabaseSession;
}

function readDemoProfile(): Profile | null {
  const raw = authStorage.getItem(DEMO_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Profile;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  profile: null,
  initialized: false,
  loading: false,
  error: null,

  bootstrap: async () => {
    if (bootstrapPromise) return bootstrapPromise;

    bootstrapPromise = (async () => {
      if (!hasSupabaseConfig) {
        const profile = readDemoProfile();
        set({
          profile,
          user: profile ? ({ id: profile.id, email: profile.email } as User) : null,
          session: profile ? demoSession(profile) : null,
          initialized: true,
        });
        return;
      }

      // getSession() reads the persisted token and refreshes it if expired.
      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error('[auth] getSession fallita', error);
      }

      const session = data?.session ?? null;
      const profile = session?.user ? await fetchProfile(session.user.id) : null;

      set({
        session,
        user: session?.user ?? null,
        profile,
        initialized: true,
      });

      if (subscribed) return;
      subscribed = true;

      supabase.auth.onAuthStateChange((event, nextSession) => {
        // TOKEN_REFRESHED fires often; only the user identity matters for the
        // profile fetch, so skip refetching when the user is unchanged.
        const previousUserId = get().user?.id;
        const nextUserId = nextSession?.user?.id;

        set({
          session: nextSession,
          user: nextSession?.user ?? null,
          initialized: true,
        });

        if (event === 'SIGNED_OUT' || !nextUserId) {
          set({ profile: null });
          return;
        }

        if (nextUserId !== previousUserId) {
          void fetchProfile(nextUserId).then((profile) => set({ profile }));
        }
      });
    })();

    return bootstrapPromise;
  },

  signIn: async (email, password, remember) => {
    set({ loading: true, error: null });

    // Decide where the token goes BEFORE the client writes it.
    setRemembered(remember);

    if (!hasSupabaseConfig) {
      const match = DEMO_CREDENTIALS.find(
        (c) => c.email === email.trim().toLowerCase() && c.password === password,
      );

      if (!match) {
        const message = 'Email o password non corretti. In demo usa admin@nora.it / nora1234.';
        set({ loading: false, error: message });
        throw new Error(message);
      }

      authStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(match.profile));
      set({
        profile: match.profile,
        user: { id: match.profile.id, email: match.profile.email } as User,
        session: demoSession(match.profile),
        loading: false,
        initialized: true,
      });
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      set({ loading: false, error: translateAuthError(error.message) });
      throw error;
    }

    const profile = data.user ? await fetchProfile(data.user.id) : null;

    set({
      session: data.session,
      user: data.user,
      profile,
      loading: false,
      initialized: true,
    });
  },

  signOut: async () => {
    set({ loading: true });
    if (hasSupabaseConfig) await supabase.auth.signOut();
    clearStoredSession();
    set({ session: null, user: null, profile: null, loading: false, error: null });
  },

  refreshProfile: async () => {
    const userId = get().user?.id;
    if (!userId) return;
    set({ profile: await fetchProfile(userId) });
  },

  clearError: () => set({ error: null }),
}));

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) return 'Email o password non corretti.';
  if (normalized.includes('email not confirmed')) return 'Devi confermare la tua email prima di accedere.';
  if (normalized.includes('too many requests')) return 'Troppi tentativi. Riprova tra qualche minuto.';
  if (normalized.includes('failed to fetch')) return 'Connessione non riuscita. Controlla la rete.';
  return 'Accesso non riuscito. Riprova.';
}

/** Convenience selectors. */
export const selectRole = (s: AuthState): UserRole | null => s.profile?.role ?? null;
export const selectIsAdmin = (s: AuthState): boolean => s.profile?.role === 'admin';
export { isRemembered };
