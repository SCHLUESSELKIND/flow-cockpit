import { Component } from 'react';
import { useT } from '../core/i18n';

function ErrorFallback({ error, showDetails, onToggleDetails }) {
  const { t } = useT();
  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.icon}>~</div>
        <h1 style={styles.title}>{t('error.title')}</h1>
        <p style={styles.message}>{t('error.message')}</p>

        <button
          onClick={() => window.location.reload()}
          style={styles.reloadBtn}
        >
          {t('error.reload')}
        </button>

        <button onClick={onToggleDetails} style={styles.detailsToggle}>
          {showDetails ? t('error.hideDetails') : t('error.showDetails')}
        </button>

        {showDetails && (
          <pre style={styles.errorDetails}>
            {error?.message || 'Unknown error'}
            {error?.stack ? `\n\n${error.stack}` : ''}
          </pre>
        )}
      </div>
    </div>
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, showDetails: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <ErrorFallback
        error={this.state.error}
        showDetails={this.state.showDetails}
        onToggleDetails={() => this.setState(s => ({ showDetails: !s.showDetails }))}
      />
    );
  }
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
    maxWidth: 420,
    width: '100%',
  },
  icon: {
    fontSize: 48,
    color: 'var(--signal, #D4A24A)',
    marginBottom: 16,
    fontFamily: 'var(--mono, monospace)',
    fontWeight: 700,
  },
  title: {
    color: 'var(--t1, #E6E3DB)',
    fontSize: 22,
    fontWeight: 600,
    margin: '0 0 4px',
  },
  message: {
    color: 'var(--t2, #9A978F)',
    fontSize: 14,
    lineHeight: 1.6,
    margin: '0 0 28px',
  },
  reloadBtn: {
    display: 'inline-block',
    background: 'var(--signal, #D4A24A)',
    color: 'var(--void, #0A0C11)',
    border: 'none',
    borderRadius: 10,
    padding: '12px 32px',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    fontFamily: 'inherit',
    marginBottom: 16,
  },
  detailsToggle: {
    display: 'block',
    margin: '0 auto',
    background: 'none',
    border: 'none',
    color: 'var(--t3, #5C5954)',
    fontSize: 12,
    cursor: 'pointer',
    padding: '4px 8px',
    fontFamily: 'inherit',
  },
  errorDetails: {
    marginTop: 12,
    background: 'var(--deep, #0F1118)',
    border: '1px solid var(--border, #1C2030)',
    borderRadius: 8,
    padding: 16,
    fontSize: 11,
    color: 'var(--t3, #5C5954)',
    textAlign: 'left',
    overflowX: 'auto',
    maxHeight: 200,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    fontFamily: 'var(--mono, monospace)',
  },
};
