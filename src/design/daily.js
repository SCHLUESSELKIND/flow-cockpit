// ─── Daily Design — the living design layer ───
// ADHD needs BOTH novelty (anti-habituation) AND predictable structure (anti-overwhelm).
// Resolution: stable skeleton, fresh surface. Each calendar day = one of 14 designs
// (accent colour + typeface + a self-ironic, uplifting tagline). Deterministic: stable
// within a day, new the next, ~2 weeks before a repeat. Never random per render.
// Premium, curated — no neon, no confetti. Fonts are self-hosted (CSP- & privacy-safe).

export const DESIGNS = [
  {
    key: 'gold', base: '#D4A24A', accent: '#E0B45E', font: 'DM Sans',
    name: { de: 'Gold', en: 'Gold', es: 'Oro' },
    tagline: {
      de: 'Verdient — auch wenn du heute nur aufgestanden bist. Das ist ein Anfang.',
      en: "Earned — even if all you did today was get up. That's a start.",
      es: 'Merecido — aunque hoy solo te hayas levantado. Eso ya es un comienzo.',
    },
  },
  {
    key: 'slate', base: '#6E93C4', accent: '#83A6D4', font: 'Space Grotesk',
    name: { de: 'Schiefer', en: 'Slate', es: 'Pizarra' },
    tagline: {
      de: 'Saubere Tafel. Wir wissen beide, wie lange das hält — fang mit einer Zeile an.',
      en: 'Clean slate. We both know how long that lasts — start with one line.',
      es: 'Pizarra limpia. Ambos sabemos cuánto dura — empieza con una línea.',
    },
  },
  {
    key: 'coral', base: '#E0816B', accent: '#E8997F', font: 'Fraunces', serif: true,
    name: { de: 'Koralle', en: 'Coral', es: 'Coral' },
    tagline: {
      de: 'Laut und ein bisschen zu viel. Wie deine besten Ideen. Eine davon reicht heute.',
      en: 'Loud and a little too much. Like your best ideas. One of them is enough today.',
      es: 'Intenso y un poco demasiado. Como tus mejores ideas. Hoy basta con una.',
    },
  },
  {
    key: 'sage', base: '#8FB17A', accent: '#A3C48E', font: 'Spline Sans',
    name: { de: 'Salbei', en: 'Sage', es: 'Salvia' },
    tagline: {
      de: 'Klingt nach Achtsamkeit. Einmal durchatmen — und dann der nächste Block.',
      en: 'Sounds like mindfulness. Take one breath — then the next block.',
      es: 'Suena a mindfulness. Respira una vez — y luego el siguiente bloque.',
    },
  },
  {
    key: 'plum', base: '#A37BB5', accent: '#B68FC7', font: 'Sora',
    name: { de: 'Pflaume', en: 'Plum', es: 'Ciruela' },
    tagline: {
      de: 'Reif, weich, manchmal daneben. Du musst nicht funktionieren wie alle. Nur wie du.',
      en: "Ripe, soft, occasionally a mess. You don't have to work like everyone. Just like you.",
      es: 'Maduro, blando, a veces torpe. No tienes que funcionar como todos. Solo como tú.',
    },
  },
  {
    key: 'amber', base: '#D9A441', accent: '#E8B954', font: 'Hanken Grotesk',
    name: { de: 'Bernstein', en: 'Amber', es: 'Ámbar' },
    tagline: {
      de: 'Konserviert Dinge seit Jahrmillionen. Deine To-dos seit Dienstag. Heute taut eine auf.',
      en: 'Preserves things for millions of years. Your to-dos since Tuesday. One thaws today.',
      es: 'Conserva cosas durante millones de años. Tus tareas desde el martes. Hoy se descongela una.',
    },
  },
  {
    key: 'ice', base: '#6FC3D6', accent: '#86D2E2', font: 'Outfit',
    name: { de: 'Eis', en: 'Ice', es: 'Hielo' },
    tagline: {
      de: 'Kühler Kopf, klare Sicht. Mindestens für die nächsten 25 Minuten — die reichen.',
      en: 'Cool head, clear view. At least for the next 25 minutes — and that is enough.',
      es: 'Cabeza fría, vista clara. Al menos los próximos 25 minutos — y bastan.',
    },
  },
  {
    key: 'copper', base: '#C77B4A', accent: '#D98F5A', font: 'Bricolage Grotesque',
    name: { de: 'Kupfer', en: 'Copper', es: 'Cobre' },
    tagline: {
      de: 'Leitet Strom besser, als du deinen Hyperfokus leitest. Heute lenken wir ihn — auf eine Sache.',
      en: 'Conducts electricity better than you steer your hyperfocus. Today we aim it — at one thing.',
      es: 'Conduce electricidad mejor que tú diriges tu hiperfoco. Hoy lo apuntamos — a una sola cosa.',
    },
  },
  {
    key: 'lime', base: '#A8C83C', accent: '#B8D44A', font: 'Manrope',
    name: { de: 'Lind', en: 'Lime', es: 'Lima' },
    tagline: {
      de: 'Voller Energie. Falls deine gerade fehlt: borg dir kurz was von der Farbe.',
      en: 'Full of energy. If yours is missing right now: borrow some from the colour.',
      es: 'Lleno de energía. Si ahora te falta: toma prestada un poco del color.',
    },
  },
  {
    key: 'lilac', base: '#B89BD9', accent: '#C8AFE4', font: 'Newsreader', serif: true,
    name: { de: 'Flieder', en: 'Lilac', es: 'Lila' },
    tagline: {
      de: 'Sanft und verträumt. Träum kurz — dann ein echter Schritt. Beides zählt.',
      en: 'Soft and dreamy. Dream for a second — then one real step. Both count.',
      es: 'Suave y soñador. Sueña un momento — luego un paso real. Ambos cuentan.',
    },
  },
  {
    key: 'sand', base: '#CBB489', accent: '#D8C49E', font: 'Onest',
    name: { de: 'Sand', en: 'Sand', es: 'Arena' },
    tagline: {
      de: 'Sieht nach Pause aus. Pausen sind erlaubt — und danach kommt der kleine Block.',
      en: 'Looks like a break. Breaks are allowed — and then comes the small block.',
      es: 'Parece una pausa. Las pausas valen — y después llega el bloque pequeño.',
    },
  },
  {
    key: 'berry', base: '#C75B8A', accent: '#D472A0', font: 'Epilogue',
    name: { de: 'Beere', en: 'Berry', es: 'Baya' },
    tagline: {
      de: 'Süß mit Kante. Sei heute beides — und mach trotzdem die eine Sache, die zählt.',
      en: 'Sweet with an edge. Be both today — and still do the one thing that matters.',
      es: 'Dulce con carácter. Sé ambos hoy — y aún así haz la única cosa que importa.',
    },
  },
  {
    key: 'moss', base: '#6F9A5E', accent: '#82AD70', font: 'Schibsted Grotesk',
    name: { de: 'Moos', en: 'Moss', es: 'Musgo' },
    tagline: {
      de: 'Wächst langsam, überall, unaufhaltsam. Wie dein Fortschritt, den du gerade nicht siehst.',
      en: "Grows slowly, everywhere, unstoppably. Like the progress you can't see right now.",
      es: 'Crece lento, por todas partes, imparable. Como el progreso que ahora no ves.',
    },
  },
  {
    key: 'teal', base: '#4AADA8', accent: '#5BC3BD', font: 'Plus Jakarta Sans',
    name: { de: 'Türkis', en: 'Teal', es: 'Turquesa' },
    tagline: {
      de: 'Ruhig wie der Pool, den du nächste Woche sauber machst. Heute: reinschauen reicht.',
      en: "Calm as the pool you'll clean next week. Today: just looking in is enough.",
      es: 'Tranquilo como la piscina que limpiarás la próxima semana. Hoy: con asomarte basta.',
    },
  },
];

// Stable integer that changes once per local calendar day.
export function daySeed(d = new Date()) {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

export function designIndex(d = new Date()) {
  const n = DESIGNS.length;
  return ((daySeed(d) % n) + n) % n;
}

export function dailyDesign(d = new Date()) {
  return DESIGNS[designIndex(d)];
}

function fontStack(design) {
  return design.serif
    ? `'${design.font}', Georgia, 'Times New Roman', serif`
    : `'${design.font}', -apple-system, system-ui, sans-serif`;
}

// Apply today's design: accent, lighter highlight, the day's typeface, ambient drift.
// Set on <html> so body's `font-family: var(--font)` re-resolves app-wide. A lower
// .wind-down-active subtree still overrides --signal locally (custom-prop cascade).
export function applyDailyTheme(design = dailyDesign(), el = document.documentElement) {
  if (!el) return;
  el.style.setProperty('--signal', design.base);
  el.style.setProperty('--accent', design.accent);
  el.style.setProperty('--font', fontStack(design));
  el.style.setProperty('--ambient-angle', `${(daySeed() * 47) % 360}deg`);
}
