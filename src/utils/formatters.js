const LOCALE_MAP = { de: 'de-DE', en: 'en-US', es: 'es-ES' };

function resolveLocale(lang) {
  return LOCALE_MAP[lang] || lang || 'de-DE';
}

export function formatDate(date, lang) {
  return new Date(date).toLocaleDateString(resolveLocale(lang), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatTime(date, lang) {
  return new Date(date).toLocaleTimeString(resolveLocale(lang), { hour: '2-digit', minute: '2-digit' });
}

export function formatCurrency(amount, currency = 'EUR', lang) {
  return new Intl.NumberFormat(resolveLocale(lang), { style: 'currency', currency }).format(amount);
}

export function formatMinutes(min) {
  if (min < 60) return `${min} Min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function todayKey() {
  return new Date().toISOString().split('T')[0];
}

export function timeAgo(date, t) {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (t) {
    if (seconds < 60) return t('time.justNow');
    if (seconds < 3600) return t('time.minutesAgo', { count: Math.floor(seconds / 60) });
    if (seconds < 86400) return t('time.hoursAgo', { count: Math.floor(seconds / 3600) });
    return t('time.daysAgo', { count: Math.floor(seconds / 86400) });
  }
  // Fallback without t function (backwards compatible)
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
