// No-op stand-in for `virtual:pwa-register/react` in the Capacitor (native) build,
// where the PWA plugin / service worker is intentionally absent.
export function useRegisterSW() {
  return {
    needRefresh: [false, () => {}],
    offlineReady: [false, () => {}],
    updateServiceWorker: () => {},
  };
}
