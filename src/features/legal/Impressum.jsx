import { Link } from 'react-router-dom';
import { useT } from '../../core/i18n';

export default function Impressum() {
  const { t } = useT();
  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: 24, maxWidth: 430, margin: '0 auto' }}>
      <Link to="/more" style={{ fontSize: 13, color: 'var(--t3)', textDecoration: 'none' }}>← {t('common.back')}</Link>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginTop: 16, marginBottom: 16 }}>Impressum</h1>

      <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.8 }}>
        <p><strong style={{ color: 'var(--t1)' }}>FLOW COCKPIT</strong> ist ein Produkt der ZehnX-Plattform.</p>

        <p style={{ marginTop: 16 }}>
          <strong style={{ color: 'var(--t1)' }}>Betreiber:</strong><br />
          Frerich United Ventures GmbH<br />
          An der Ronne 48<br />
          50859 Köln
        </p>

        <p style={{ marginTop: 16 }}>
          <strong style={{ color: 'var(--t1)' }}>Vertreten durch:</strong><br />
          Thomas Frerich, Geschäftsführer
        </p>

        <p style={{ marginTop: 16 }}>
          <strong style={{ color: 'var(--t1)' }}>Handelsregister:</strong><br />
          HRB 112376, Amtsgericht Köln
        </p>

        <p style={{ marginTop: 16 }}>
          <strong style={{ color: 'var(--t1)' }}>USt-IdNr.:</strong><br />
          DE 356752511
        </p>

        <p style={{ marginTop: 16 }}>
          <strong style={{ color: 'var(--t1)' }}>Kontakt:</strong><br />
          E-Mail: support@adhsupport.de
        </p>
      </div>

      <div style={{ marginTop: 32, padding: '12px 14px', background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
        <div style={{ fontSize: 11, color: 'var(--t3)', lineHeight: 1.5 }}>
          FLOW COCKPIT ist kein Medizinprodukt und kein Ersatz für professionelle medizinische Beratung, Diagnose oder Behandlung. Bei Verdacht auf ADHS oder andere psychische Erkrankungen wenden Sie sich bitte an einen Facharzt für Psychiatrie oder Neurologie. In akuten Krisensituationen: Telefonseelsorge 0800 111 0 111 oder ärztlicher Bereitschaftsdienst 116 117.
        </div>
      </div>
    </div>
  );
}
