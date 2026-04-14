import { useState, useEffect } from 'react';
import { useAuth, useSubscription, useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import { getTypeConfig } from '../../utils/typeConfig';
import { dbClearAll } from '../../core/db';
import { Link, useNavigate } from 'react-router-dom';
import { useT, LANGUAGES } from '../../core/i18n';
import { requestNotificationPermission, getNotifPrefs, setNotifPrefs } from '../../utils/notifications';
import SubscriptionManager from './SubscriptionManager';
import DataExport from './DataExport';
import ProfileSliders from './ProfileSliders';
import Card from '../../design/Card';
import Button from '../../design/Button';

export default function SettingsPage() {
  const { t, lang, setLang } = useT();
  const { signOut } = useAuth();
  const { subscription, isPro } = useSubscription();
  const profile = useStore(s => s.profile);
  const user = useStore(s => s.user);
  const config = getTypeConfig(profile?.type);
  const navigate = useNavigate();
  const [showExport, setShowExport] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notifPermission, setNotifPermission] = useState(() =>
    'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [notifPrefs, setNotifPrefsState] = useState(getNotifPrefs);
  const { items: settingsItems, add: addSetting, update: updateSetting } = useDB('settings');
  const sleepSetting = settingsItems.find(s => s.key === 'sleep_target');
  const [sleepTarget, setSleepTarget] = useState(sleepSetting?.value || '23:00');

  useEffect(() => {
    if (sleepSetting?.value && sleepSetting.value !== sleepTarget) {
      setSleepTarget(sleepSetting.value);
    }
  }, [sleepSetting]);

  const handleSleepTargetChange = async (e) => {
    setSleepTarget(e.target.value);
    if (sleepSetting) {
      await updateSetting({ ...sleepSetting, value: e.target.value });
    } else {
      await addSetting({ key: 'sleep_target', value: e.target.value });
    }
  };

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
  };

  const toggleNotifPref = (key) => {
    const current = notifPrefs[key] !== false;
    const updated = { ...notifPrefs, [key]: !current };
    setNotifPrefsState(updated);
    setNotifPrefs({ [key]: !current });
  };

  const handleDeleteAllData = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await dbClearAll();
      await signOut();
      navigate('/login');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ padding: '16px 12px' }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>{t('settings.title').toUpperCase()}</div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>{t('settings.cockpitSetup')}</h1>
      </div>

      {/* Profile */}
      <Card accent={config.color}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 32 }}>{config.emoji}</div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>{t(config.label)}</div>
            <div style={{ fontSize: 11, color: 'var(--t2)' }}>{user?.email}</div>
          </div>
        </div>
      </Card>

      {/* Projects */}
      <Card onClick={() => navigate('/projects')} style={{ cursor: 'pointer' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 24 }}>🚀</span>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{t('projects.title')}</div>
          </div>
          <span style={{ color: 'var(--t3)' }}>→</span>
        </div>
      </Card>

      {/* Profile Sliders */}
      <ProfileSliders />

      {/* Subscription */}
      <SubscriptionManager subscription={subscription} isPro={isPro} />

      {/* Language */}
      <Card>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>🌍 {t('settings.language')}</div>
        <div style={{ display: 'flex', gap: 6 }}>
          {LANGUAGES.map(l => (
            <button key={l.code} onClick={() => setLang(l.code)}
              style={{
                flex: 1, padding: '8px', borderRadius: 8, border: '1px solid',
                borderColor: lang === l.code ? 'var(--signal)' : 'var(--border)',
                background: lang === l.code ? 'rgba(212, 162, 74, 0.09)' : 'var(--deep)',
                color: lang === l.code ? 'var(--signal)' : 'var(--t2)',
                cursor: 'pointer', fontSize: 12, fontWeight: 600,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
              }}>
              <span>{l.flag}</span> {l.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Sleep Target */}
      <Card>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>🌙 {t('settings.sleepTarget')}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input type="time" value={sleepTarget} onChange={handleSleepTargetChange}
            style={{
              padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)',
              background: 'var(--deep)', color: 'var(--t1)', fontSize: 16,
              fontFamily: 'var(--mono)',
            }}
          />
          <span style={{ fontSize: 11, color: 'var(--t3)' }}>Wind-Down: {config.windDownLead} min</span>
        </div>
      </Card>

      {/* Notifications */}
      <Card>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>🔔 {t('notifications.title')}</div>
        {notifPermission === 'unsupported' ? (
          <div style={{ fontSize: 11, color: 'var(--t3)' }}>{t('notifications.unsupported')}</div>
        ) : notifPermission === 'denied' ? (
          <div style={{ fontSize: 11, color: 'var(--t3)' }}>{t('notifications.denied')}</div>
        ) : notifPermission !== 'granted' ? (
          <Button variant="secondary" onClick={handleEnableNotifications} style={{ width: '100%', fontSize: 12 }}>
            {t('notifications.enable')}
          </Button>
        ) : (
          <div>
            <div style={{ fontSize: 11, color: 'var(--teal)', marginBottom: 8 }}>{t('notifications.granted')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {[
                { key: 'morning', label: t('notifications.morningReminder') },
                { key: 'winddown', label: t('notifications.winddownAlert') },
                { key: 'streak', label: t('notifications.streakReminder') },
              ].map(({ key, label }) => (
                <button key={key} onClick={() => toggleNotifPref(key)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)',
                    background: notifPrefs[key] !== false ? 'rgba(212, 162, 74, 0.09)' : 'var(--deep)',
                    color: 'var(--t1)', cursor: 'pointer', fontSize: 12, fontWeight: 500,
                  }}>
                  <span>{label}</span>
                  <span style={{
                    width: 36, height: 20, borderRadius: 10,
                    background: notifPrefs[key] !== false ? 'var(--signal)' : 'var(--border)',
                    display: 'flex', alignItems: 'center',
                    padding: 2, transition: 'background 0.2s',
                  }}>
                    <span style={{
                      width: 16, height: 16, borderRadius: '50%',
                      background: 'var(--void)', transition: 'transform 0.2s',
                      transform: notifPrefs[key] !== false ? 'translateX(16px)' : 'translateX(0)',
                    }} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Data Export */}
      <Card onClick={() => setShowExport(true)} style={{ cursor: 'pointer' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>📦 {t('settings.dataExport')}</div>
          <span style={{ color: 'var(--t3)' }}>→</span>
        </div>
      </Card>

      {/* Legal Links */}
      <Card>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>{t('settings.legal')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link to="/impressum" style={{ fontSize: 12, color: 'var(--teal)' }}>{t('settings.impressum')}</Link>
          <Link to="/datenschutz" style={{ fontSize: 12, color: 'var(--teal)' }}>{t('settings.datenschutz')}</Link>
          <Link to="/agb" style={{ fontSize: 12, color: 'var(--teal)' }}>{t('settings.agb')}</Link>
        </div>
      </Card>

      {/* Medical Disclaimer */}
      <Card accent="var(--t3)">
        <div style={{ fontSize: 11, color: 'var(--t3)', lineHeight: 1.6 }}>
          <strong style={{ color: 'var(--t2)' }}>Disclaimer:</strong> {t('settings.disclaimerText')}
        </div>
      </Card>

      {/* Logout */}
      <Button variant="ghost" onClick={signOut} style={{ width: '100%', marginTop: 8 }}>
        {t('settings.logout')}
      </Button>

      {/* Danger Zone */}
      <Card accent="var(--red)" style={{ marginTop: 24 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--red)', marginBottom: 8 }}>{t('settings.dangerZone')}</div>
        {!showDeleteConfirm ? (
          <Button variant="danger" onClick={() => setShowDeleteConfirm(true)} style={{ width: '100%', fontSize: 12 }}>
            {t('settings.deleteAllData')}
          </Button>
        ) : (
          <div>
            <div style={{ fontSize: 12, color: 'var(--red)', marginBottom: 8, lineHeight: 1.5 }}>
              {t('settings.deleteConfirm')}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="ghost" onClick={() => setShowDeleteConfirm(false)} style={{ flex: 1 }}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={handleDeleteAllData} disabled={deleting} style={{ flex: 1 }}>{deleting ? '...' : t('common.delete')}</Button>
            </div>
          </div>
        )}
      </Card>

      {showExport && <DataExport onClose={() => setShowExport(false)} />}
    </div>
  );
}
