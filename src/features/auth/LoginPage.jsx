import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useEncryption } from '../../core/hooks';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const { signIn, signInWithMagicLink, resetPassword } = useAuth();
  const { initEncryption } = useEncryption();
  const navigate = useNavigate();
  const { t } = useT();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn(email, password);
      await initEncryption(password);
      navigate('/');
    } catch (err) {
      setError(err.message === 'Invalid login credentials'
        ? t('auth.invalidCredentials')
        : err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async () => {
    if (!email) { setError(t('auth.emailRequired')); return; }
    setError('');
    setLoading(true);
    try {
      await signInWithMagicLink(email);
      setMagicLinkSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🏎️</div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>ADHScockpit</div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.03em', marginTop: 4 }}>{t('auth.welcomeBack')}</h1>
          <p style={{ fontSize: 13, color: 'var(--t2)', marginTop: 4 }}>{t('auth.loginDesc')}</p>
        </div>

        {magicLinkSent ? (
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: 24, border: '1px solid var(--border)', textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📧</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 4 }}>{t('auth.magicLinkSent')}</div>
            <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.5 }}>
              {t('auth.magicLinkDesc')}
            </div>
          </div>
        ) : (
          <form onSubmit={handleLogin}>
            {error && (
              <div style={{ background: 'var(--red)', color: 'var(--void)', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
                {error}
              </div>
            )}
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--t2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('auth.email')}</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email"
                style={{ width: '100%', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--t2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('auth.password')}</label>
              <input
                type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password"
                style={{ width: '100%', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <Button type="submit" disabled={loading} style={{ width: '100%' }}>
              {loading ? t('auth.starting') : t('auth.startCockpit')}
            </Button>
            <Button type="button" variant="ghost" onClick={handleMagicLink} disabled={loading} style={{ width: '100%', marginTop: 8 }}>
              {t('auth.magicLink')}
            </Button>
            <div style={{ textAlign: 'center', marginTop: 12 }}>
              {resetSent ? (
                <span style={{ fontSize: 12, color: 'var(--green)' }}>{t('auth.resetSent')}</span>
              ) : (
                <button
                  type="button"
                  disabled={!email || loading}
                  onClick={async () => {
                    try {
                      await resetPassword(email);
                      setResetSent(true);
                    } catch (err) {
                      setError(err.message);
                    }
                  }}
                  style={{
                    background: 'none', border: 'none', cursor: email ? 'pointer' : 'default',
                    fontSize: 12, color: email ? 'var(--t2)' : 'var(--t3)', textDecoration: 'underline',
                    opacity: email ? 1 : 0.5, padding: 0,
                  }}
                >
                  {t('auth.forgotPassword')}
                </button>
              )}
            </div>
          </form>
        )}

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--t3)' }}>
          {t('auth.noCockpit')} <Link to="/signup" style={{ color: 'var(--signal)', textDecoration: 'none', fontWeight: 600 }}>{t('auth.createNow')}</Link>
        </div>
      </div>
    </div>
  );
}
