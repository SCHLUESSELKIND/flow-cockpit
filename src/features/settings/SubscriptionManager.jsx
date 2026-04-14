import { useT } from '../../core/i18n';
import Card from '../../design/Card';
import Button from '../../design/Button';

const STRIPE_MONTHLY_LINK = import.meta.env.VITE_STRIPE_MONTHLY_LINK || 'https://buy.stripe.com/8x27sFd9qbdw9XG3BM63K0b';
const STRIPE_YEARLY_LINK = import.meta.env.VITE_STRIPE_YEARLY_LINK || 'https://buy.stripe.com/dRm9AN7P681kc5O2xI63K0c';

export default function SubscriptionManager({ subscription, isPro }) {
  const { t } = useT();
  return (
    <Card accent={isPro ? 'var(--green)' : 'var(--signal)'}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>
          {isPro ? `🏎️ ${t('settings.proPlan')}` : `🆓 ${t('settings.freePlan')}`}
        </div>
        <span style={{
          padding: '2px 8px', borderRadius: 5, fontSize: 10, fontWeight: 700,
          background: isPro ? 'color-mix(in srgb, var(--green) 10%, transparent)' : 'color-mix(in srgb, var(--signal) 10%, transparent)',
          color: isPro ? 'var(--green)' : 'var(--signal)',
        }}>
          {isPro ? t('settings.active') : t('settings.free')}
        </span>
      </div>

      {!isPro && (
        <>
          <div style={{ fontSize: 12, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 12 }}>
            {t('settings.unlockAll')}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <a href={STRIPE_MONTHLY_LINK} target="_blank" rel="noopener noreferrer" style={{ flex: 1, textDecoration: 'none' }}>
              <Button style={{ width: '100%', fontSize: 12, padding: '10px' }}>
                {t('settings.monthly', { price: '7,99 EUR' })}
              </Button>
            </a>
            <a href={STRIPE_YEARLY_LINK} target="_blank" rel="noopener noreferrer" style={{ flex: 1, textDecoration: 'none' }}>
              <Button variant="secondary" style={{ width: '100%', fontSize: 12, padding: '10px' }}>
                {t('settings.yearly', { price: '69,99 EUR' })}
              </Button>
            </a>
          </div>
          <div style={{ fontSize: 10, color: 'var(--t3)', textAlign: 'center', marginTop: 6 }}>
            {t('settings.trialInfo')}
          </div>
        </>
      )}

      {isPro && subscription?.current_period_end && (
        <div style={{ fontSize: 11, color: 'var(--t3)' }}>
          {t('settings.nextBilling', { date: new Date(subscription.current_period_end).toLocaleDateString('de-DE') })}
        </div>
      )}
    </Card>
  );
}
