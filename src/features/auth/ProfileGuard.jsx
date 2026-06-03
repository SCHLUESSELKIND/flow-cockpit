import { Navigate } from 'react-router-dom';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';

export default function ProfileGuard({ children }) {
  const { profile, cryptoReady, profileLoaded } = useStore();
  const { t } = useT();

  if (!cryptoReady || !profileLoaded) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--void)', color: 'var(--t2)', fontFamily: 'var(--font)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>🔐</div>
          <div style={{ fontSize: 13 }}>{t('common.decrypting')}</div>
        </div>
      </div>
    );
  }

  if (!profile || !profile.type) {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}
