import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useEncryption } from '../../core/hooks';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';

export default function SignupPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const { signUp } = useAuth();
  const { initEncryption } = useEncryption();
  const navigate = useNavigate();
  const { t } = useT();

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError(t('auth.passwordTooShort'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }

    setLoading(true);
    try {
      const { session } = await signUp(email, password);
      if (session?.user) {
        await initEncryption(session.user.id);
        navigate('/onboarding');
      } else {
        setSuccess(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--void)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ width: '100%', maxWidth: 380, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📧</div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>{t('auth.checkInbox')}</h1>
          <p style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 24 }}>
            {t('auth.confirmDesc')}
          </p>
          <Link to="/login" style={{ color: 'var(--signal)', textDecoration: 'none', fontWeight: 600, fontSize: 14 }}>
            {t('auth.backToLogin')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🏎️</div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>ADHScockpit</div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.03em', marginTop: 4 }}>{t('auth.createCockpit')}</h1>
          <p style={{ fontSize: 13, color: 'var(--t2)', marginTop: 4, lineHeight: 1.5 }}>
            {t('auth.signupDesc')}<br />{t('auth.signupDataLocal')}
          </p>
        </div>

        <form onSubmit={handleSignup}>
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
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--t2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('auth.password')}</label>
            <input
              type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password" minLength={8}
              style={{ width: '100%', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
            <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 4 }}>{t('auth.passwordHint')}</div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--t2)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{t('auth.confirmPassword')}</label>
            <input
              type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required autoComplete="new-password"
              style={{ width: '100%', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
            />
          </div>
          <Button type="submit" disabled={loading} style={{ width: '100%' }}>
            {loading ? t('auth.creating') : t('auth.createCockpit')}
          </Button>

          <div style={{ background: 'var(--surface)', borderRadius: 8, padding: '10px 14px', marginTop: 12, border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--t2)', lineHeight: 1.5 }}>
              🔒 {t('auth.encryptionNote')}
            </div>
          </div>
        </form>

        <div style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--t3)' }}>
          {t('auth.hasCockpit')} <Link to="/login" style={{ color: 'var(--signal)', textDecoration: 'none', fontWeight: 600 }}>{t('auth.login')}</Link>
        </div>
      </div>
    </div>
  );
}
