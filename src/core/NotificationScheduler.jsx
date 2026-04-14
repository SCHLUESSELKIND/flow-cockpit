import { useEffect } from 'react';
import { db } from './db';
import { sendNotification, getNotifPrefs } from '../utils/notifications';
import { useT } from './i18n';

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getSentToday() {
  try {
    const key = `notif_sent_${getTodayKey()}`;
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch { return {}; }
}

function markSent(type) {
  const key = `notif_sent_${getTodayKey()}`;
  const sent = getSentToday();
  sent[type] = true;
  localStorage.setItem(key, JSON.stringify(sent));
}

export default function NotificationScheduler() {
  const { t } = useT();

  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    async function checkNotifications() {
      const prefs = getNotifPrefs();
      const sent = getSentToday();
      const now = new Date();
      const hours = now.getHours();
      const minutes = now.getMinutes();
      const today = getTodayKey();

      // Check if user has checked in today
      let hasCheckedIn = false;
      try {
        const checkins = await db.check_ins.where('date').equals(today).toArray();
        hasCheckedIn = checkins.length > 0;
      } catch { /* ignore */ }

      // Morning Check-in Reminder
      if (prefs.morning !== false && !sent.checkin && !hasCheckedIn) {
        const reminderHour = prefs.morningHour || 8;
        if (hours >= reminderHour) {
          sendNotification(t('notifications.morningTitle'), {
            body: t('notifications.morningBody'),
            tag: 'fc-morning',
          });
          markSent('checkin');
        }
      }

      // Wind-Down Alert
      if (prefs.winddown !== false && !sent.winddown) {
        try {
          const sleepSetting = await db.settings.where('key').equals('sleep_target').first();
          if (sleepSetting?.value) {
            const [sleepH, sleepM] = sleepSetting.value.split(':').map(Number);
            // Wind-down = 90 min before sleep target
            let windH = sleepH;
            let windM = sleepM - 90;
            if (windM < 0) {
              windM += 60;
              windH -= 1;
            }
            if (windH < 0) windH += 24;

            const currentMin = hours * 60 + minutes;
            const windMin = windH * 60 + windM;
            const sleepMin = sleepH * 60 + sleepM;

            // Handle crossing midnight
            const isPastWindDown = windMin <= sleepMin
              ? (currentMin >= windMin && currentMin <= sleepMin)
              : (currentMin >= windMin || currentMin <= sleepMin);

            if (isPastWindDown) {
              sendNotification(t('notifications.winddownTitle'), {
                body: t('notifications.winddownBody'),
                tag: 'fc-winddown',
              });
              markSent('winddown');
            }
          }
        } catch { /* ignore */ }
      }

      // Streak at Risk
      if (prefs.streak !== false && !sent.streak && !hasCheckedIn && hours >= 18) {
        sendNotification(t('notifications.streakTitle'), {
          body: t('notifications.streakBody'),
          tag: 'fc-streak',
        });
        markSent('streak');
      }
    }

    // Run immediately and then every 60 seconds
    checkNotifications();
    const interval = setInterval(checkNotifications, 60000);
    return () => clearInterval(interval);
  }, [t]);

  return null;
}
