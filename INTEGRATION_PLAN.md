# FlowPilot → FlowCockpit Integration Plan

**Datum:** 2026-04-12
**Ziel:** Die besten Features aus FlowPilot in FlowCockpit integrieren, ohne die bestehende Architektur zu brechen.

---

## AUDIT-VERGLEICH

### Was FlowCockpit BESSER macht (behalten)
| Feature | FlowCockpit | FlowPilot |
|---------|-------------|-----------|
| Verschluesselung | AES-256-GCM, IndexedDB | localStorage, plaintext |
| Auth | Supabase + Magic Link + Crypto | Passwort in localStorage |
| ADHS-Typ-System | 3 Typen mit Assessment, typ-adaptive UI | Kein Typ-System |
| Brain Dump | Voice Capture + AI-Analyse + Kanban | Nicht vorhanden |
| i18n | 3 Sprachen (DE/EN/ES) | Nur Deutsch, hardcoded |
| Unfreeze Tool | 4-Step-Protokoll mit Atemuebung | Nicht vorhanden |
| Wind-Down | Schlafziel-basierte Alerts | Nicht vorhanden |
| Mirror | 7-Tage-Analytics | Nicht vorhanden |
| Evening Review | Wins/Challenges/Gratitude | Nicht vorhanden |
| PWA | Vollstaendig (SW, Offline, Install) | Nur Manifest |
| CSS Design System | Tokens, Custom Properties | Inline-Styles, kein System |
| Subscription | Free/Pro Tiers mit Stripe | Kein Billing |

### Was FlowPilot BESSER macht (integrieren)
| Feature | FlowPilot | FlowCockpit |
|---------|-----------|-------------|
| **Projekt-Farben** | Hex-Color pro Projekt | Nur Emoji-Icon |
| **Projekt-Detail** | Burn, Hrs/Wk, DTR, Milestone, Progress%, Frozen | Nur Name + Status |
| **Readiness Checklists** | Pro Projekt: Tasks mit critical/done | Nicht vorhanden |
| **Blocker-Tracking** | Uebersprungene Tasks + Kosten/Tag | Nicht vorhanden |
| **Break-Even** | Revenue vs Burn Gap-Visualisierung | Nur MTD-Summe |
| **Decision Log** | Strategische Entscheidungen tracken | Nicht vorhanden |
| **Block-Feedback** | Gut/OK/Schwierig nach Block | Nur close_note |
| **Energy-Plan** | AI generiert Tagesplan nach Energie | Manuell Blocks erstellen |
| **Pulse (News)** | AI-kuratierter News-Feed | Nicht vorhanden |
| **Action History** | Vollstaendiges Activity Log | Nicht vorhanden |
| **Quick Coach Prompts** | Revenue-fokussierte Shortcuts | Generische Quick Actions |
| **Streak-Visualisierung** | Flame Grid (7-Tage visuell) | Nur Zahl |

---

## INTEGRATION: 4 SPRINTS

### SPRINT 1 — Projekte auf Premium-Level (Prio: HOCH)
**Ziel:** Projekte von "Name + Icon" zu vollwertigem Projekt-Dashboard upgraden.

#### 1.1 Projekt-Schema erweitern
**DB-Aenderung in `src/core/db.js`:**
```
projects: '++id, name, icon, color, phase, label, status,
           revenue_total, revenue_target, burn_monthly, hours_weekly,
           days_to_revenue, milestone, progress_pct, frozen,
           frozen_until, project_type, created_at, last_activity'
```

**Neue Felder (aus FlowPilot):**
- `color` (string, hex) — Projektfarbe fuer visuelle Zuordnung
- `revenue_target` (number) — Monatliches Umsatzziel
- `burn_monthly` (number) — Monatliche Kosten/Burn
- `hours_weekly` (number) — Geplante Stunden/Woche
- `days_to_revenue` (number|null) — Tage bis Revenue
- `milestone` (string) — Naechster Meilenstein
- `progress_pct` (number, 0-100) — Fortschritt in %
- `frozen` (bool) — Projekt eingefroren?
- `frozen_until` (string|null) — Freeze-Deadline
- `project_type` (string) — Kategorie (saas, service, product, etc.)
- `label` (string) — Kurzlabel (z.B. "Prio 1", "Q3 2026")

#### 1.2 Projekt-Erstellung ueberarbeiten
**Datei:** `src/features/projects/ProjectsPage.jsx`
- Color-Picker hinzufuegen (8 vordefinierte Farben + Custom)
- Felder: Name, Icon, Farbe, Typ, Revenue-Target, Burn
- Optionale Felder aufklappbar (Milestone, Hrs/Week, Label)

#### 1.3 Projekt-Detail-View (NEU)
**Neue Datei:** `src/features/projects/ProjectDetail.jsx`
- Header: Icon + Name + Farbe + Status-Badge
- Stats-Row: Revenue MTD | Burn/Mo | Break-Even Gap | Hours/Week
- Progress-Bar mit Prozent
- Readiness Checklist (siehe 1.4)
- Blocker-Liste (siehe 1.5)
- Revenue-Entries fuer dieses Projekt
- Blocks fuer dieses Projekt (gefiltert)
- Milestone + Days-to-Revenue

#### 1.4 Readiness Checklists (NEU)
**Neues DB-Schema:**
```
readiness_items: '++id, project_id, title, done, critical, sort_order'
```
- Pro Projekt: Checkliste mit Tasks
- Critical-Flag fuer launch-kritische Items
- Toggle done/undone
- Fortschritt zaehlt in project.progress_pct

#### 1.5 Blocker-Tracking (NEU)
**Neues DB-Schema:**
```
blockers: '++id, project_id, task, category, days_overdue, cost_per_day, status, created_at'
```
- Automatisch: Wenn Block 3x uebersprungen → Blocker erstellen
- Manuell: Blocker hinzufuegen
- Kosten/Tag-Kalkulation (Burn / 30 * Tage ueberfaellig)
- Dashboard-Widget: "X Blocker kosten dich Y EUR/Woche"

#### 1.6 Break-Even-Visualisierung
**In ProjectDetail + Dashboard:**
- Revenue MTD vs Burn/Mo als Bar-Chart
- Gap-Anzeige: "Noch X EUR bis Break-Even"
- Farbkodiert: Rot (>50% Gap) → Gelb (25-50%) → Gruen (<25%)

#### 1.7 Projekt-Farbe ueberall integrieren
- BlockCard: Farbstreifen links zeigt Projektfarbe
- BlockCreator: Projekt-Buttons mit Farb-Dot
- Brain Dump: Projekt-Tag mit Farbe
- Dashboard: Revenue-Ticker mit Farb-Dots pro Projekt
- Coach: Kontext erwaehnt Projektfarben nicht, aber UI zeigt sie

---

### SPRINT 2 — Blocks & Daily Flow verbessern (Prio: HOCH)
**Ziel:** Block-Workflow um Feedback, Templates und AI-Planung erweitern.

#### 2.1 Block-Feedback nach Completion
**Aenderung in:** `src/features/blocks/FocusTimer.jsx`
- Nach Timer-Ende: 3-Button-Feedback (Gut 😊 / OK 😐 / Schwierig 😓)
- Speichern in `blocks.feedback` (neues Feld)
- Feedback-Statistik in Mirror-Widget

#### 2.2 Block-Editing
**Aenderung in:** `src/features/blocks/BlockCard.jsx`
- Long-Press oder Edit-Button oeffnet BlockCreator im Edit-Modus
- Alle Felder aenderbar (Title, Project, Duration, Priority, Subtasks)
- Delete-Option mit Bestaetigung

#### 2.3 Block-Templates (NEU)
**Neues DB-Schema:**
```
block_templates: '++id, title, project_id, type, priority, estimated_min, subtasks, sort_order'
```
- "Aus Template erstellen" Button in BlockCreator
- Template aus bestehendem Block erstellen ("Als Template speichern")
- Recurring Flag (taeglich/woechentlich)

#### 2.4 AI-Tagesplan-Generator (NEU — aus FlowPilot)
**Neue Datei:** `src/features/blocks/PlanGenerator.jsx`
- Button: "Plan generieren" (nach Morning Check-In)
- Input: Energy-Level aus Check-In
- Claude generiert 4-6 Blocks basierend auf:
  - Energie-Level (niedrig → 6x15min Quickfire, mittel/hoch → 4x60-90min)
  - Offene Blocker (prioritaer)
  - Projekt-Revenue-Targets (was bringt schnell Geld?)
  - Gestrige Skips (was wurde verschoben?)
- Output: Blocks werden direkt in DB erstellt
- User kann Plan akzeptieren oder einzelne Blocks anpassen

#### 2.5 Estimation Accuracy Tracking
- Neues Feld: `blocks.actual_min` (wird beim Stoppen des Timers gesetzt)
- Mirror-Widget: Planned vs Actual Trend (7 Tage)
- Coach-Kontext: "Du unterschaetzt regelmaessig um X%"

---

### SPRINT 3 — Intelligence Layer (Prio: MITTEL)
**Ziel:** Decision Log, Action History und erweiterte Coach-Prompts.

#### 3.1 Decision Log (NEU — aus FlowPilot)
**Neues DB-Schema:**
```
decisions: '++id, text, project_id, category, status, created_at'
```
**Neue Datei:** `src/features/decisions/DecisionLog.jsx`
- Zugang via Settings/More oder eigener Tab
- Kategorien: strategy, revenue, product, team, personal
- Status: aktiv, revidiert, abgeschlossen
- Coach bekommt letzte 10 Entscheidungen als Kontext
- "Warum habe ich das entschieden?" — Reflection-Trigger

#### 3.2 Action History (NEU — aus FlowPilot)
**Neues DB-Schema:**
```
action_log: '++id, type, data, created_at'
```
**Action Types:**
- block_start, block_done, block_skip
- checkin_morning, checkin_evening
- revenue_added
- decision_made
- braindump_captured
- coach_message
- unfreeze_completed

**Kein eigener Screen** — Daten fliessen in:
- Mirror-Widget (7-Tage Activity Heatmap)
- Coach-Kontext (Aktivitaets-Muster)
- Data Export (vollstaendiges Log)

#### 3.3 Coach Quick Prompts erweitern
**Aenderung in:** `src/features/coach/QuickActions.jsx`
Neue Revenue-fokussierte Prompts (aus FlowPilot):
- "Was bringt schnell EUR?" (Revenue-Fokus)
- "Warum blockiere ich?" (Blocker-Analyse)
- "Hilf mir priorisieren" (Tages-Ranking)
- "Projekt-Check: [Projektname]" (Projekt-spezifische Analyse)
- "Break-Even-Plan" (Weg zum Break-Even)

#### 3.4 Coach-Kontext erweitern
**Aenderung in:** `src/core/claude.js`
Zusaetzlicher Kontext fuer Claude:
- Revenue MTD + Burn + Gap
- Blocker-Liste mit Kosten
- Letzte 5 Entscheidungen
- Block-Feedback-Trend (letzte 7 Tage: X% Gut, Y% Schwierig)
- Projekt-Progress (welches Projekt am weitesten/zurueck)

---

### SPRINT 4 — Pulse & Polish (Prio: NIEDRIG)
**Ziel:** News-Feed und visuelle Verbesserungen.

#### 4.1 Pulse News Feed (NEU — aus FlowPilot)
**Neue Dateien:**
- `src/features/pulse/PulsePage.jsx` (Haupt-Feed)
- `src/features/pulse/PulseCategory.jsx` (Kategorie-Tab)
- `src/features/pulse/PulseCard.jsx` (News-Karte)

**Kategorien (anpassbar pro User):**
- AI & Tech (Default)
- ADHS & Focus (Default)
- Startup & Funding
- Dev Tools
- Branchenspezifisch (aus Projekt-Typen abgeleitet)

**Funktionsweise:**
- Claude generiert 5 News pro Kategorie
- Tages-Cache in IndexedDB
- Relevanz-Erklaerung pro News-Item
- Horizontal-scrollende Kategorie-Tabs

**Integration:**
- Neuer Tab in BottomNav (ersetzt "More" oder als 6. Tab)
- Oder: Zugang ueber Dashboard-Widget

#### 4.2 Streak Flame Grid (aus FlowPilot)
**Aenderung in:** `src/features/dashboard/StreakFlame.jsx`
- Statt nur Zahl: 7-Tage Grid mit Flammen-Emoji pro aktivem Tag
- Aktive Tage: 🔥, Inaktive: ⬜
- Laengster Streak prominent angezeigt

#### 4.3 Projekt-Farben in BlockCard
**Aenderung in:** `src/features/blocks/BlockCard.jsx`
- Linker Rand: 4px solid [project.color]
- Projekt-Name + Farb-Dot im Card-Header

---

## MIGRATIONS-STRATEGIE

### DB-Version Bump
Dexie Version von aktuellem Stand auf +1:
- Neue Tabellen: readiness_items, blockers, decisions, action_log, block_templates, pulse_cache
- Erweiterte Tabellen: projects (neue Felder), blocks (feedback, actual_min)
- Bestehende Daten bleiben erhalten (Dexie Upgrade-Handler)

### Verschluesselung
Neue Tabellen die verschluesselt werden muessen:
- decisions ✓ (persoenliche Strategie-Daten)
- action_log ✓ (Verhaltensdaten)
- blockers ✓ (Projekt-sensitive Daten)
- readiness_items ✓ (Projekt-sensitive Daten)
- block_templates ✗ (kein sensitiver Inhalt)
- pulse_cache ✗ (oeffentliche News)

### i18n
Alle neuen Features brauchen Keys in de.json, en.json, es.json:
- ~50 neue Keys pro Sprint (geschaetzt)
- Deutsch zuerst, dann EN/ES

---

## PRIORISIERUNG

| Sprint | Aufwand | Impact | Abhaengigkeiten |
|--------|---------|--------|-----------------|
| 1: Projekte Premium | ~2 Tage | HOCH — Kern-Differenzierung | Keine |
| 2: Blocks & Flow | ~1.5 Tage | HOCH — Taegliche Nutzung | Sprint 1 (Projekt-Farben) |
| 3: Intelligence | ~1.5 Tage | MITTEL — Coach-Qualitaet | Sprint 1+2 (Daten) |
| 4: Pulse & Polish | ~1 Tag | NIEDRIG — Nice-to-Have | Keine |

**Empfehlung:** Sprint 1 + 2 zusammen, dann Sprint 3, Sprint 4 optional.

---

## NICHT INTEGRIEREN (bewusst weggelassen)

| FlowPilot Feature | Grund |
|-------------------|-------|
| localStorage-Persistenz | FlowCockpit hat verschluesselte IndexedDB — besser |
| Passwort-Login | FlowCockpit hat Supabase Auth — besser |
| Hardcoded 5 Projekte | FlowCockpit hat dynamische Projekt-Erstellung — besser |
| Inline-Style CSS | FlowCockpit hat Design-Token-System — besser |
| Vercel Serverless | FlowCockpit hat eigenen Hetzner Server — besser |
| Seed/Demo-Daten | FlowCockpit hat Onboarding-Flow — besser |
| Nur-Deutsch UI | FlowCockpit hat i18n — besser |
| Energy Prediction (Day-of-Week) | Zu primitiv, lieber aus Check-In-Historie lernen |
