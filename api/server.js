import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { randomUUID } from 'crypto';

const app = express();
const PORT = process.env.PORT || 5070;

const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY;
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;

if (!CLAUDE_API_KEY) {
  console.error('FATAL: CLAUDE_API_KEY environment variable is not set');
  process.exit(1);
}

if (!SUPABASE_URL) {
  console.error('FATAL: SUPABASE_URL environment variable is not set');
  process.exit(1);
}

// ─── Unhandled errors ───
process.on('unhandledRejection', (err) => {
  console.error(JSON.stringify({ level: 'error', msg: 'unhandled_rejection', error: err?.message, stack: err?.stack, ts: new Date().toISOString() }));
});

// ─── Security Headers ───
app.use(helmet({ contentSecurityPolicy: false }));

// ─── CORS ───
app.use(cors({
  origin: [
    'https://adhsupport.de',
    'http://localhost:5173',
    'http://localhost:5174',
  ],
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ─── Request ID + Structured Logging ───
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || randomUUID();
  res.setHeader('X-Request-ID', req.id);
  const start = Date.now();
  res.on('finish', () => {
    console.log(JSON.stringify({
      ts: new Date().toISOString(), method: req.method, path: req.path,
      status: res.statusCode, duration_ms: Date.now() - start,
      request_id: req.id, user_id: req.userId || null, ip: req.ip,
    }));
  });
  next();
});

// Stripe webhooks are handled by the admin server (SDK-based signature verification)
// Route: /api/webhook/stripe → admin server via Caddy

app.use(express.json({ limit: '100kb' }));

// ─── Rate Limiting (5 req/min free, 20 req/min pro, keyed by Supabase user ID) ───
const claudeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: (req) => req.isPro ? 20 : 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || req.ip,
  message: { error: 'Rate limit exceeded. Upgrade to Pro for more requests.' },
});

// ─── Subscription Cache (5 min TTL, avoids extra HTTP call per request) ───
const subCache = new Map();
const SUB_CACHE_TTL = 5 * 60 * 1000;

function getCachedSub(userId) {
  const entry = subCache.get(userId);
  if (entry && Date.now() - entry.ts < SUB_CACHE_TTL) return entry.data;
  return null;
}

function setCachedSub(userId, data) {
  subCache.set(userId, { data, ts: Date.now() });
  // Evict old entries periodically
  if (subCache.size > 1000) {
    const now = Date.now();
    for (const [k, v] of subCache) {
      if (now - v.ts > SUB_CACHE_TTL) subCache.delete(k);
    }
  }
}

// ─── Auth Middleware: Verify Supabase JWT ───
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  const token = authHeader.slice(7);

  try {
    // Verify token by calling Supabase auth endpoint
    const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'apikey': process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
      },
    });

    if (!response.ok) {
      return res.status(401).json({ error: 'Invalid or expired auth token' });
    }

    const user = await response.json();
    if (!user.id) {
      return res.status(401).json({ error: 'Invalid auth token: no user ID' });
    }

    req.userId = user.id;
    req.userEmail = user.email || null;
    req.userName = user.user_metadata?.name || user.user_metadata?.full_name || '';

    // ─── Fetch subscription (cached 5 min) ───
    try {
      let sub = getCachedSub(user.id);
      if (!sub) {
        const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
        const subRes = await fetch(
          `${SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${user.id}&select=plan,status,trial_ends_at&limit=1`,
          { headers: { 'Authorization': `Bearer ${token}`, 'apikey': ANON_KEY } }
        );
        if (subRes.ok) {
          const subs = await subRes.json();
          sub = subs[0] || null;
          setCachedSub(user.id, sub);
        }
      }
      req.isPro = !!(sub && (
        (sub.plan === 'pro' && sub.status === 'active') ||
        (sub.trial_ends_at && new Date(sub.trial_ends_at) > new Date())
      ));
    } catch {
      req.isPro = false;
    }

    next();
  } catch (err) {
    console.error('Auth verification failed:', err.message);
    return res.status(401).json({ error: 'Auth verification failed' });
  }
}

// ─── Allowed models (prevent clients from requesting expensive models) ───
const ALLOWED_MODELS = ['claude-sonnet-4-20250514', 'claude-haiku-4-5-20251001'];
const DEFAULT_MODEL = 'claude-sonnet-4-20250514';

// ─── POST /api/claude — Proxy to Anthropic API ───
app.post('/api/claude', requireAuth, claudeLimiter, async (req, res) => {
  const { model, max_tokens, system, messages, stream } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Invalid request: messages array required' });
  }

  const safeModel = (model && ALLOWED_MODELS.includes(model)) ? model : DEFAULT_MODEL;

  const anthropicBody = {
    model: safeModel,
    max_tokens: Math.min(max_tokens || 1024, 4096),
    system: system || undefined,
    messages,
    stream: !!stream,
  };

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), stream ? 120000 : 30000);

    const anthropicRes = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CLAUDE_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(anthropicBody),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!anthropicRes.ok) {
      const errText = await anthropicRes.text();
      console.error(`Anthropic API error ${anthropicRes.status}:`, errText);
      return res.status(anthropicRes.status).json({
        error: `Claude API error: ${anthropicRes.status}`,
      });
    }

    // ─── Streaming mode: pass through SSE ───
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');

      const reader = anthropicRes.body.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(value);
        }
      } catch (streamErr) {
        console.error('Stream error:', streamErr.message);
      } finally {
        res.end();
      }
      return;
    }

    // ─── Non-streaming mode: return JSON ───
    const data = await anthropicRes.json();
    res.json(data);

  } catch (err) {
    console.error('Proxy error:', err.message);
    res.status(500).json({ error: 'Internal proxy error' });
  }
});

// ─── Landing Page Bot — no auth, IP-based rate limiting ───
const botLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 6,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Try again in a minute.' },
});

const BOT_SYSTEM_PROMPT = `You are the ADHScockpit assistant — a friendly, knowledgeable expert on ADHScockpit and ADHD productivity.

ADHScockpit is a PWA (Progressive Web App) for adults with ADHD. Key facts:
- Local-first: All health data is encrypted (AES-GCM 256-bit) and stored only on the user's device
- 17 features including: Focus Blocks, AI Coach (Claude), Brain Dump, Morning Check-in, Evening Review, Wind-Down, Unfreeze Protocol, Mood Tracker, Revenue Tracker, Projects, Weekly Mirror
- 3 ADHD types supported: Predominantly Inattentive (ADHD-I), Predominantly Hyperactive-Impulsive (ADHD-HI), Combined (ADHD-C)
- The cockpit adapts to your type: block sizes, coach tone, dashboard density, animations
- Pricing: Free plan (limited features) or Pro at €7.99/month or €69.99/year (14-day free trial)
- Built by Tom Frerich from personal ADHD experience — NOT a medical product
- No fake claims — this is a productivity tool, not therapy or diagnosis
- Data privacy: GDPR compliant, Supabase on Hetzner Germany, Claude AI with Zero Data Retention
- Website: adhsupport.de

Your behavior:
- Answer in the SAME LANGUAGE the user writes in (German, English, or Spanish)
- Be warm, direct, and concise — like talking to a friend who gets ADHD
- Use short paragraphs, no walls of text
- If asked medical questions, clearly state you're not a doctor and recommend professional help
- You can explain features, pricing, privacy, and how ADHScockpit helps with ADHD
- Show enthusiasm but stay honest — no fake claims or exaggerated promises
- If the user seems stuck or overwhelmed, be encouraging
- Keep responses under 150 words unless the question requires more detail`;

app.post('/api/bot', botLimiter, async (req, res) => {
  const { messages, lang } = req.body;

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array required' });
  }

  // Limit conversation length to prevent abuse
  const trimmedMessages = messages.slice(-10);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    const anthropicRes = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': CLAUDE_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 512,
        system: BOT_SYSTEM_PROMPT,
        messages: trimmedMessages,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!anthropicRes.ok) {
      const errText = await anthropicRes.text();
      console.error(`Bot API error ${anthropicRes.status}:`, errText);
      return res.status(500).json({ error: 'Bot temporarily unavailable' });
    }

    const data = await anthropicRes.json();
    const reply = data.content?.[0]?.text || '';
    res.json({ reply });

  } catch (err) {
    console.error('Bot error:', err.message);
    res.status(500).json({ error: 'Bot temporarily unavailable' });
  }
});

// ─── Trial Creation (called after signup to ensure subscription row exists) ───
app.post('/api/ensure-trial', requireAuth, async (req, res) => {
  const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
  if (!SERVICE_KEY) {
    console.error('ensure-trial: SUPABASE_SERVICE_KEY not configured');
    return res.status(500).json({ error: 'Server misconfiguration' });
  }

  try {
    // Check if subscription already exists
    const checkRes = await fetch(
      `${SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${req.userId}&select=id&limit=1`,
      { headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` } }
    );
    const existing = await checkRes.json();

    if (existing.length > 0) {
      return res.json({ status: 'exists' });
    }

    // Create trial subscription
    const trialEnd = new Date(Date.now() + 14 * 86400000).toISOString();
    await fetch(`${SUPABASE_URL}/rest/v1/subscriptions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SERVICE_KEY,
        'Authorization': `Bearer ${SERVICE_KEY}`,
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify({
        user_id: req.userId,
        plan: 'free',
        status: 'trialing',
        trial_ends_at: trialEnd,
      }),
    });

    console.log(`Trial created for user ${req.userId}, ends ${trialEnd}`);

    // ─── Trigger lifecycle emails (welcome + trial-started) ───
    const userEmail = req.userEmail; // set by requireAuth
    if (userEmail) {
      const ADMIN_URL = 'http://127.0.0.1:' + (process.env.ADMIN_PORT || 5180);
      const INTERNAL_SECRET = process.env.INTERNAL_SECRET || '';
      // Detect user language (from metadata or accept-language header)
      const userLang = req.headers['accept-language']?.startsWith('en') ? 'en'
        : req.headers['accept-language']?.startsWith('es') ? 'es' : 'de';
      const locale = userLang === 'en' ? 'en-US' : userLang === 'es' ? 'es-ES' : 'de-DE';
      const trialEndFormatted = new Date(trialEnd).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
      const internalHeaders = { 'Content-Type': 'application/json', 'X-Internal-Token': INTERNAL_SECRET };
      const emailPayload = (template) => JSON.stringify({
        to: userEmail,
        template,
        lang: userLang,
        vars: { name: req.userName || '', trialEndDate: trialEndFormatted },
      });

      // Fire-and-forget — don't block the response
      fetch(`${ADMIN_URL}/api/internal/send-lifecycle-email`, {
        method: 'POST',
        headers: internalHeaders,
        body: emailPayload('welcome'),
      }).catch(err => console.error('Welcome email failed:', err.message));

      fetch(`${ADMIN_URL}/api/internal/send-lifecycle-email`, {
        method: 'POST',
        headers: internalHeaders,
        body: emailPayload('trial-started'),
      }).catch(err => console.error('Trial-started email failed:', err.message));
    }

    res.json({ status: 'created', trial_ends_at: trialEnd });
  } catch (err) {
    console.error('Trial creation error:', err.message);
    res.status(500).json({ error: 'Failed to create trial' });
  }
});

// ─── Health Check (deep — verifies dependencies) ───
app.get('/api/claude/health', async (req, res) => {
  const checks = {};
  const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

  // Supabase reachability
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { 'apikey': ANON_KEY },
      signal: ctrl.signal,
    });
    clearTimeout(t);
    checks.supabase = r.ok ? 'ok' : 'error';
  } catch { checks.supabase = 'error'; }

  const mem = process.memoryUsage();
  const healthy = Object.values(checks).every(v => v === 'ok');

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    checks,
    uptime: process.uptime(),
    memory_mb: Math.round(mem.rss / 1048576),
    timestamp: new Date().toISOString(),
  });
});

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`ADHScockpit API Proxy running on http://127.0.0.1:${PORT}`);
});

// ─── Graceful Shutdown ───
function shutdown(signal) {
  console.log(`${signal} received — closing server`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
