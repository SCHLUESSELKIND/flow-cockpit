// Request notification permission
export async function requestNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return await Notification.requestPermission();
}

// Send a local notification
export function sendNotification(title, options = {}) {
  if (Notification.permission !== 'granted') return;
  try {
    const n = new Notification(title, {
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      ...options,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // SW fallback
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then(reg => {
        reg.showNotification(title, {
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          ...options,
        });
      });
    }
  }
}

// Get notification preferences from localStorage
export function getNotifPrefs() {
  try {
    return JSON.parse(localStorage.getItem('notif_prefs') || '{}');
  } catch { return {}; }
}

export function setNotifPrefs(prefs) {
  localStorage.setItem('notif_prefs', JSON.stringify({ ...getNotifPrefs(), ...prefs }));
}
