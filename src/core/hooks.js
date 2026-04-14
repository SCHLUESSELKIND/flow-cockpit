import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
import { useStore } from './store';
import { db, dbGetAll, dbGet, dbPut, dbAdd, dbDelete, setCryptoKey, clearCryptoKey } from './db';
import { deriveKey, generateSalt } from './crypto';

// ─── Auth Hook ───
export function useAuth() {
  const { user, session } = useStore();

  // Auth initialization is handled by AuthProvider in main.jsx

  const signUp = async (email, password) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    return data;
  };

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  };

  const signInWithMagicLink = async (email) => {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) throw error;
  };

  const signOut = async () => {
    clearCryptoKey();
    useStore.getState().setCryptoReady(false);
    await supabase.auth.signOut();
  };

  const resetPassword = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
  };

  return { user, session, signUp, signIn, signInWithMagicLink, signOut, resetPassword };
}

// ─── Encryption Setup Hook ───
export function useEncryption() {
  const { cryptoReady, setCryptoReady } = useStore();

  const initEncryption = useCallback(async (userId) => {
    // Derive encryption key from userId (consistent with AuthProvider.ensureEncryption)
    // Note: userId is used instead of password to ensure the same key is derived
    // across sessions. The password secures the Supabase account; the local encryption
    // protects IndexedDB data at rest using the stable userId as key material.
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
    setCryptoReady(true);
    return key;
  }, [setCryptoReady]);

  const lockVault = useCallback(() => {
    clearCryptoKey();
    setCryptoReady(false);
  }, [setCryptoReady]);

  return { cryptoReady, initEncryption, lockVault };
}

// ─── Subscription Hook ───
export function useSubscription() {
  const { user, subscription, setSubscription } = useStore();

  useEffect(() => {
    if (!user) return;

    const fetchSub = async () => {
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (!error && data) {
        setSubscription(data);
      } else {
        setSubscription({ plan: 'free', status: 'active' });
      }
    };

    fetchSub();
  }, [user]);

  const isPro = useStore(s => s.isPro);

  return { subscription, isPro: isPro() };
}

// ─── Profile Hook ───
export function useProfile() {
  const { profile, setProfile, cryptoReady } = useStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!cryptoReady) return;

    const load = async () => {
      const profiles = await dbGetAll('profile');
      if (profiles.length > 0) {
        setProfile(profiles[0]);
      }
      setLoading(false);
    };

    load();
  }, [cryptoReady]);

  const saveProfile = async (data) => {
    if (profile?.id) {
      await dbPut('profile', { ...profile, ...data });
      setProfile({ ...profile, ...data });
    } else {
      const id = await dbAdd('profile', { ...data, createdAt: new Date().toISOString() });
      const saved = await dbGet('profile', id);
      setProfile(saved);
    }
  };

  return { profile, loading, saveProfile };
}

// ─── Generic DB Hook ───
export function useDB(tableName) {
  const { cryptoReady } = useStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!cryptoReady) return;
    const data = await dbGetAll(tableName);
    setItems(data);
    setLoading(false);
  }, [tableName, cryptoReady]);

  useEffect(() => {
    refresh(); // eslint-disable-line -- async refresh, not synchronous setState
  }, [refresh]);

  const add = async (record) => {
    const id = await dbAdd(tableName, record);
    await refresh();
    return id;
  };

  const update = async (record) => {
    await dbPut(tableName, record);
    await refresh();
  };

  const remove = async (id) => {
    await dbDelete(tableName, id);
    await refresh();
  };

  return { items, loading, add, update, remove, refresh };
}
