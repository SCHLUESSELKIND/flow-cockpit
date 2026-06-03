import { Link } from 'react-router-dom';
import { useT } from '../../core/i18n';

export default function Datenschutz() {
  const { t } = useT();
  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: 24, maxWidth: 430, margin: '0 auto' }}>
      <Link to="/more" style={{ fontSize: 13, color: 'var(--t3)', textDecoration: 'none' }}>← {t('common.back')}</Link>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginTop: 16, marginBottom: 16 }}>Datenschutzerklärung</h1>

      <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.8 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>1. Grundprinzip: Local-First</h2>
        <p>
          FLOW COCKPIT speichert Gesundheitsdaten ausschließlich lokal auf Ihrem Gerät in verschlüsselter Form (AES-GCM 256-bit). Es werden keine Gesundheitsdaten an unsere Server übermittelt.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>2. Serverseitige Daten</h2>
        <p>
          Supabase (gehostet auf Hetzner, Deutschland) speichert lediglich:
        </p>
        <ul style={{ paddingLeft: 20, marginTop: 8 }}>
          <li>Ihre E-Mail-Adresse (für Login)</li>
          <li>Passwort-Hash (bcrypt)</li>
          <li>Abonnement-Status (Free/Pro)</li>
        </ul>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>3. KI-Verarbeitung</h2>
        <p>
          Claude API (Anthropic) verarbeitet Ihre Anfragen transient ohne Datenspeicherung (Zero Data Retention Policy). Prompts werden nicht für Training verwendet.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>4. Zahlungsabwicklung</h2>
        <p>
          Zahlungen werden über Stripe abgewickelt. Wir speichern keine Zahlungsdaten. Es gelten die Datenschutzbestimmungen von Stripe.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>5. Analytics</h2>
        <p>
          Wir verwenden Plausible Analytics (cookieless, kein Consent erforderlich). Es werden keine personenbezogenen Daten erhoben.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>6. Ihre Rechte</h2>
        <p>
          Sie haben jederzeit das Recht auf Auskunft, Berichtigung, Löschung und Datenübertragbarkeit. Da Ihre Gesundheitsdaten nur lokal gespeichert werden, haben Sie volle Kontrolle. Kontakt: support@adhsupport.de
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>7. Verantwortlicher</h2>
        <p>
          Frerich United Ventures GmbH<br />
          An der Ronne 48, 50859 Köln<br />
          E-Mail: tf@frerich-united-ventures.de
        </p>
      </div>
    </div>
  );
}
