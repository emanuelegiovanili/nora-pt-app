import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * With no credentials the app boots into a self-contained demo mode backed by
 * fixtures, so the UI can be reviewed before Supabase is provisioned.
 */
export const hasSupabaseConfig = Boolean(supabaseUrl && supabaseAnonKey);

if (!hasSupabaseConfig && import.meta.env.DEV) {
  console.warn(
    '[nora] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY non impostate: avvio in modalità demo con dati di esempio.',
  );
}

/**
 * "Ricordami su questo dispositivo".
 *
 * The flag itself always lives in localStorage — it has to outlive the tab so we
 * know, on a cold boot, which store the tokens were written to. The tokens then
 * go to localStorage (remembered, survives closing the browser) or to
 * sessionStorage (forgotten when the tab closes).
 */
const REMEMBER_KEY = 'nora.auth.remember';
export const AUTH_STORAGE_KEY = 'nora.auth.token';

const hasWindow = typeof window !== 'undefined';

/** In-memory fallback for private-mode browsers where Storage throws. */
const memoryStore = new Map<string, string>();

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function isRemembered(): boolean {
  if (!hasWindow) return true;
  // Default to remembering: a PWA installed on a phone should not ask for the
  // password on every launch.
  return safe(() => window.localStorage.getItem(REMEMBER_KEY), null) !== 'false';
}

export function setRemembered(remember: boolean): void {
  if (!hasWindow) return;
  safe(() => window.localStorage.setItem(REMEMBER_KEY, remember ? 'true' : 'false'), undefined);
}

function primaryStore(): Storage | null {
  if (!hasWindow) return null;
  return safe(() => (isRemembered() ? window.localStorage : window.sessionStorage), null);
}

function secondaryStore(): Storage | null {
  if (!hasWindow) return null;
  return safe(() => (isRemembered() ? window.sessionStorage : window.localStorage), null);
}

/**
 * Reads fall back to the other store so that flipping the toggle mid-session
 * (or logging in before the flag is written) never silently drops the session.
 */
const rememberAwareStorage = {
  getItem: (key: string): string | null => {
    const fromPrimary = safe(() => primaryStore()?.getItem(key) ?? null, null);
    if (fromPrimary !== null) return fromPrimary;
    const fromSecondary = safe(() => secondaryStore()?.getItem(key) ?? null, null);
    if (fromSecondary !== null) return fromSecondary;
    return memoryStore.get(key) ?? null;
  },
  setItem: (key: string, value: string): void => {
    memoryStore.set(key, value);
    safe(() => primaryStore()?.setItem(key, value), undefined);
    // Never leave a stale copy in the store we are not using.
    safe(() => secondaryStore()?.removeItem(key), undefined);
  },
  removeItem: (key: string): void => {
    memoryStore.delete(key);
    safe(() => primaryStore()?.removeItem(key), undefined);
    safe(() => secondaryStore()?.removeItem(key), undefined);
  },
};

export const supabase: SupabaseClient<Database> = createClient<Database>(
  supabaseUrl ?? 'http://localhost:54321',
  supabaseAnonKey ?? 'demo-anon-key',
  {
    auth: {
      // These three are what actually keep the user logged in across launches.
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storageKey: AUTH_STORAGE_KEY,
      storage: rememberAwareStorage,
    },
  },
);

/**
 * Exposed so demo mode can persist its fake session through exactly the same
 * remember-aware path, making the toggle testable without a backend.
 */
export const authStorage = rememberAwareStorage;

export const DEMO_SESSION_KEY = 'nora.demo.session';

/** Wipes tokens from both stores; used on sign-out. */
export function clearStoredSession(): void {
  rememberAwareStorage.removeItem(AUTH_STORAGE_KEY);
  rememberAwareStorage.removeItem(DEMO_SESSION_KEY);
}
