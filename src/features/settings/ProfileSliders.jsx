import { useState, useEffect } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';
import Card from '../../design/Card';

/**
 * Profile Sliders — UI personalization for ADHD brains.
 *
 * Three dimensions:
 * - Tempo: How fast things happen (animations, transitions, auto-advance)
 * - Friction: How much confirmation is needed (impulse gates, confirm dialogs)
 * - Richness: How much info is shown (minimal vs. detailed views)
 *
 * Values: 1-5, stored in settings table.
 * Affects typeConfig overrides at runtime.
 */

const SLIDERS = [
  {
    key: 'profile_tempo',
    defaultValue: 3,
    labels: {
      de: { name: 'Tempo', low: 'Langsam', high: 'Schnell', desc: 'Wie schnell Uebergaenge und Animationen laufen' },
      en: { name: 'Pace', low: 'Slow', high: 'Fast', desc: 'How fast transitions and animations run' },
      es: { name: 'Ritmo', low: 'Lento', high: 'Rápido', desc: 'Velocidad de transiciones y animaciones' },
    },
    emoji: '⏱️',
  },
  {
    key: 'profile_friction',
    defaultValue: 3,
    labels: {
      de: { name: 'Reibung', low: 'Wenig', high: 'Viel', desc: 'Wie viel Bestaetigung vor Aktionen noetig ist' },
      en: { name: 'Friction', low: 'Low', high: 'High', desc: 'How much confirmation is needed before actions' },
      es: { name: 'Fricción', low: 'Poca', high: 'Mucha', desc: 'Cuánta confirmación se necesita antes de acciones' },
    },
    emoji: '🛡️',
  },
  {
    key: 'profile_richness',
    defaultValue: 3,
    labels: {
      de: { name: 'Detail', low: 'Minimal', high: 'Voll', desc: 'Wie viel Information gleichzeitig sichtbar ist' },
      en: { name: 'Detail', low: 'Minimal', high: 'Full', desc: 'How much information is visible at once' },
      es: { name: 'Detalle', low: 'Mínimo', high: 'Completo', desc: 'Cuánta información es visible a la vez' },
    },
    emoji: '📊',
  },
];

export default function ProfileSliders() {
  const { t, lang } = useT();
  const { items: settings, add, update } = useDB('settings');
  const [values, setValues] = useState({});

  // Load from settings
  useEffect(() => {
    const v = {};
    SLIDERS.forEach(s => {
      const setting = settings.find(item => item.key === s.key);
      v[s.key] = setting ? parseInt(setting.value, 10) : s.defaultValue;
    });
    setValues(v);
  }, [settings]);

  const handleChange = async (key, value) => {
    setValues(prev => ({ ...prev, [key]: value }));
    const existing = settings.find(s => s.key === key);
    if (existing) {
      await update({ ...existing, value: String(value) });
    } else {
      await add({ key, value: String(value) });
    }
  };

  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--t2)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {lang === 'en' ? 'Cockpit Tuning' : lang === 'es' ? 'Ajuste del Cockpit' : 'Cockpit-Tuning'}
      </div>

      {SLIDERS.map(slider => {
        const labels = slider.labels[lang] || slider.labels.de;
        const value = values[slider.key] || slider.defaultValue;

        return (
          <div key={slider.key} style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>
                {slider.emoji} {labels.name}
              </span>
              <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--signal)', fontWeight: 700 }}>
                {value}/5
              </span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 6 }}>
              {labels.desc}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 10, color: 'var(--t3)', minWidth: 40 }}>{labels.low}</span>
              <input
                type="range"
                min={1} max={5} step={1}
                value={value}
                onChange={e => handleChange(slider.key, parseInt(e.target.value, 10))}
                style={{
                  flex: 1, height: 4, appearance: 'none', WebkitAppearance: 'none',
                  background: `linear-gradient(to right, var(--signal) 0%, var(--signal) ${(value - 1) * 25}%, var(--border) ${(value - 1) * 25}%, var(--border) 100%)`,
                  borderRadius: 2, outline: 'none', cursor: 'pointer',
                }}
              />
              <span style={{ fontSize: 10, color: 'var(--t3)', minWidth: 40, textAlign: 'right' }}>{labels.high}</span>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
