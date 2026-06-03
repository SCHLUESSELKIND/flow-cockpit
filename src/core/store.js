import { create } from 'zustand';

export const useStore = create((set, get) => ({
  // Auth
  user: null,
  session: null,
  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),

  // Profile (ADHS type)
  profile: null,
  setProfile: (profile) => set({ profile }),

  // Subscription
  subscription: null,
  setSubscription: (subscription) => set({ subscription }),
  isPro: () => {
    const sub = get().subscription;
    if (!sub) return false;
    if (sub.plan === 'pro' && sub.status === 'active') return true;
    if (sub.trial_ends_at && new Date(sub.trial_ends_at) > new Date()) return true;
    return false;
  },
  isTrialing: () => {
    const sub = get().subscription;
    if (!sub?.trial_ends_at) return false;
    return sub.plan !== 'pro' && new Date(sub.trial_ends_at) > new Date();
  },
  trialDaysLeft: () => {
    const sub = get().subscription;
    if (!sub?.trial_ends_at) return 0;
    const diff = new Date(sub.trial_ends_at) - new Date();
    return Math.max(0, Math.ceil(diff / 86400000));
  },

  // Crypto key loaded
  cryptoReady: false,
  setCryptoReady: (ready) => set({ cryptoReady: ready }),

  // Profile load finished (so ProfileGuard doesn't bounce returning users to onboarding
  // before the encrypted profile has been read back on reload/PWA reopen)
  profileLoaded: false,
  setProfileLoaded: (loaded) => set({ profileLoaded: loaded }),

  // UI state
  activeTab: 'home',
  setActiveTab: (tab) => set({ activeTab: tab }),

  // Today's check-in
  todayCheckin: null,
  setTodayCheckin: (checkin) => set({ todayCheckin: checkin }),

  // Loading states
  loading: true,
  setLoading: (loading) => set({ loading }),
}));
