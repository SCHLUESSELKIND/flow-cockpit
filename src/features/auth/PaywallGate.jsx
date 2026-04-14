import { Link } from 'react-router-dom';
import { useSubscription } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';

export default function PaywallGate({ children, feature = 'Pro Feature' }) {
  const { isPro } = useSubscription();
  const { t } = useT();
  const isTrialing = useStore(s => s.isTrialing)();
  const daysLeft = useStore(s => s.trialDaysLeft)();

  if (isPro) return children;

  const trialUrgent = isTrialing && daysLeft <= 3;
  const trialExpired = !isTrialing && daysLeft === 0;

  const getMessage = () => {
    if (trialUrgent) return t('paywall.trialUrgent', { days: daysLeft });
    if (isTrialing) return t('paywall.trialActive', { days: daysLeft });
    if (trialExpired) return t('paywall.trialExpired');
    return t('paywall.desc');
  };

  const getButtonLabel = () => {
    if (trialExpired) return t('paywall.upgrade');
    if (isTrialing) return t('paywall.upgrade');
    return t('paywall.trial');
  };

  return (
    <div style={{ position: 'relative' }}>
      <div style={{ filter: 'blur(6px)', pointerEvents: 'none', opacity: 0.5 }}>
        {children}
      </div>
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(10, 12, 17, 0.7)', borderRadius: 12,
      }}>
        <div style={{ textAlign: 'center', padding: 24 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>{isTrialing ? '⏳' : '🔒'}</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)', marginBottom: 4 }}>{feature}</div>
          <div style={{
            fontSize: 13, marginBottom: 16, lineHeight: 1.5,
            color: trialUrgent ? '#ef4444' : 'var(--t2)',
            fontWeight: trialUrgent ? 700 : 400,
          }}>
            {getMessage()}
          </div>
          <Link to="/more" style={{
            display: 'inline-block', padding: '12px 24px', borderRadius: 8,
            background: trialUrgent || trialExpired ? '#ef4444' : 'var(--signal)',
            color: 'var(--void)', fontWeight: 600,
            textDecoration: 'none', fontSize: 14,
          }}>
            {getButtonLabel()}
          </Link>
        </div>
      </div>
    </div>
  );
}
