import { useEffect } from 'react';
import { supabase } from './supabase';
import { useStore } from './store';
import { db, dbGetAll, setCryptoKey, getCryptoKey } from './db';
import { deriveKey, generateSalt } from './crypto';

async function ensureTrial(token) {
  try {
    await fetch('/api/ensure-trial', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    });
  } catch { /* non-critical — trial creation is best-effort */ }
}

async function ensureEncryption(userId) {
  if (getCryptoKey()) return;
  let saltRecord = await db.settings.where('key').equals('encryption_salt').first();
  let salt;
  if (saltRecord) {
    salt = new Uint8Array(saltRecord.value);
  } else {
    salt = generateSalt();
    await db.settings.add({ key: 'encryption_salt', value: Array.from(salt) });
  }
  const key = await deriveKey(userId, salt);
  setCryptoKey(key);
  useStore.getState().setCryptoReady(true);
}

// Read the encrypted profile back into the store so ProfileGuard doesn't redirect a
// returning user to onboarding before their profile has loaded (reload / PWA reopen).
async function loadProfileIntoStore() {
  try {
    const profiles = await dbGetAll('profile');
    if (profiles[0]) useStore.getState().setProfile(profiles[0]);
  } catch { /* ignore — guard will fall back to onboarding */ }
  useStore.getState().setProfileLoaded(true);
}

export default function AuthProvider({ children }) {
  const { setUser, setSession, setLoading } = useStore();

  useEffect(() => {
    const timeout = setTimeout(() => setLoading(false), 3000);

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      clearTimeout(timeout);
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await ensureEncryption(session.user.id);
        await loadProfileIntoStore();
        ensureTrial(session.access_token);
      } else {
        useStore.getState().setProfileLoaded(true);
      }
      setLoading(false);
    }).catch(() => {
      clearTimeout(timeout);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        await ensureEncryption(session.user.id);
        await loadProfileIntoStore();
      }
    });

    return () => {
      clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, []);

  return children;
}
