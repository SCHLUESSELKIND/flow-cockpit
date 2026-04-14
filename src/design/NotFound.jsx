import { Link } from 'react-router-dom';
import { useT } from '../core/i18n';

export default function NotFound() {
  const { t } = useT();

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.code}>404</div>
        <h1 style={styles.title}>{t('common.notFound')}</h1>
        <p style={styles.desc}>{t('common.notFoundDesc')}</p>
        <Link to="/" style={styles.link}>
          {t('common.backToDashboard')}
        </Link>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    background: 'var(--void, #0A0C11)',
    padding: '24px',
    fontFamily: 'var(--font, "DM Sans", -apple-system, system-ui, sans-serif)',
  },
  card: {
    textAlign: 'center',
    maxWidth: 400,
    width: '100%',
  },
  code: {
    fontSize: 64,
    fontWeight: 700,
    color: 'var(--signal, #D4A24A)',
    fontFamily: 'var(--mono, monospace)',
    lineHeight: 1,
    marginBottom: 12,
  },
  title: {
    color: 'var(--t1, #E6E3DB)',
    fontSize: 20,
    fontWeight: 600,
    margin: '0 0 8px',
  },
  desc: {
    color: 'var(--t2, #9A978F)',
    fontSize: 14,
    margin: '0 0 28px',
    lineHeight: 1.5,
  },
  link: {
    display: 'inline-block',
    background: 'var(--signal, #D4A24A)',
    color: 'var(--void, #0A0C11)',
    borderRadius: 10,
    padding: '12px 28px',
    fontSize: 15,
    fontWeight: 600,
    textDecoration: 'none',
    fontFamily: 'inherit',
  },
};
