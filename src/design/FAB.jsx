import { useNavigate } from 'react-router-dom';
import { useT } from '../core/i18n';

export default function FAB() {
  const navigate = useNavigate();
  const { t } = useT();

  return (
    <button
      onClick={() => navigate('/dump')}
      aria-label={t('fab.startBrainDump')}
      style={{
        position: 'fixed',
        bottom: 80,
        right: 20,
        width: 56,
        height: 56,
        borderRadius: '50%',
        background: 'var(--signal)',
        color: 'var(--void)',
        border: 'none',
        cursor: 'pointer',
        fontSize: 24,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 20px rgba(212, 162, 74, 0.3)',
        zIndex: 900,
        transition: 'transform 0.15s',
      }}
    >
      🎙
    </button>
  );
}
