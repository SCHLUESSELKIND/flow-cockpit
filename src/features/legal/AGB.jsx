import { Link } from 'react-router-dom';
import { useT } from '../../core/i18n';

export default function AGB() {
  const { t } = useT();
  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: 24, maxWidth: 430, margin: '0 auto' }}>
      <Link to="/more" style={{ fontSize: 13, color: 'var(--t3)', textDecoration: 'none' }}>← {t('common.back')}</Link>
      <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginTop: 16, marginBottom: 16 }}>Allgemeine Geschäftsbedingungen</h1>

      <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.8 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>1. Geltungsbereich</h2>
        <p>
          Diese AGB gelten für die Nutzung von FLOW COCKPIT, einem Produkt der Frerich United Ventures GmbH, An der Ronne 48, 50859 Köln.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>2. Leistungsbeschreibung</h2>
        <p>
          FLOW COCKPIT ist eine Web-Applikation zur Selbstorganisation für Erwachsene mit ADHS. FLOW COCKPIT ist kein Medizinprodukt und ersetzt keine ärztliche Beratung.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>3. Preise und Zahlung</h2>
        <p>
          Free Plan: kostenlos, eingeschränkter Funktionsumfang.<br />
          Pro Plan: 7,99 EUR/Monat oder 69,99 EUR/Jahr. 14 Tage kostenlose Testphase. Abrechnung über Stripe. Preise inkl. MwSt.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>4. Widerrufsrecht</h2>
        <p>
          Sie können Ihr Abonnement jederzeit zum Ende der aktuellen Abrechnungsperiode kündigen. Bei der 14-tägigen Testphase fallen keine Kosten an, wenn Sie vor Ablauf kündigen.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>5. Datenspeicherung</h2>
        <p>
          Alle Gesundheitsdaten werden ausschließlich lokal auf Ihrem Gerät gespeichert. Bei Verlust des Geräts oder Löschung der Browser-Daten sind diese Daten unwiderruflich verloren. FLOW COCKPIT übernimmt keine Haftung für Datenverlust.
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>6. Haftungsausschluss</h2>
        <p>
          FLOW COCKPIT dient ausschließlich zu Informations- und Selbstorganisationszwecken. Die App stellt keine medizinische Beratung dar. Bei psychischen Krisen kontaktieren Sie bitte die Telefonseelsorge (0800 111 0 111) oder den ärztlichen Bereitschaftsdienst (116 117).
        </p>

        <h2 style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 20 }}>7. Anwendbares Recht</h2>
        <p>
          Es gilt deutsches Recht. Gerichtsstand ist Köln.
        </p>
      </div>
    </div>
  );
}
