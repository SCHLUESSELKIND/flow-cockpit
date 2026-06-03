import { Navigate } from 'react-router-dom';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';

export default function AuthGuard({ children }) {
  const { user, loading } = useStore();
  const { t } = useT();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--void)', color: 'var(--t2)', fontFamily: 'var(--font)' }}>
        <div style={{ textAlign: 'center' }}>
          <img src={`${import.meta.env.BASE_URL}icons/icon-512.svg`} alt="FLOWCOCKPIT" width={44} height={44} style={{ marginBottom: 12 }} />
          <div style={{ fontSize: 13 }}>{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
