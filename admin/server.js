import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { fileURLToPath } from 'url';
import { dirname, join, basename } from 'path';
import { readFileSync, writeFileSync, existsSync, appendFileSync as _afs, readdirSync, renameSync } from 'fs';
import nodemailer from 'nodemailer';
import { timingSafeEqual } from 'crypto';
import helmet from 'helmet';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5180;

// ─── Unhandled errors ───
process.on('unhandledRejection', (err) => {
  console.error(JSON.stringify({ level: 'error', msg: 'unhandled_rejection', error: err?.message, stack: err?.stack, ts: new Date().toISOString() }));
});

// ─── Clients ───
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// ─── Stripe Webhook (raw body — MUST come before express.json()) ───
app.post('/api/webhook/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    logAudit('stripe.webhook.signature_failed', { error: err.message });
    return res.status(400).json({ error: `Webhook Error: ${err.message}` });
  }

  logAudit('stripe.webhook.received', { type: event.type, id: event.id });

  try {
    switch (event.type) {
      // ── New subscription from checkout ──
      case 'checkout.session.completed': {
        const session = event.data.object;
        if (session.mode !== 'subscription') break;

        // Resolve user_id: prefer client_reference_id, fall back to email lookup
        let userId = session.client_reference_id;
        if (!userId && session.customer_email) {
          const { data: { users } } = await supabase.auth.admin.listUsers({ perPage: 1000 });
          const matched = users?.find(u => u.email === session.customer_email);
          if (matched) userId = matched.id;
        }
        if (!userId) {
          console.error('Webhook: No user_id for checkout session', session.id);
          logAudit('stripe.webhook.no_user', { session_id: session.id, email: session.customer_email });
          break;
        }

        // Retrieve subscription details from Stripe
        const stripeSub = await stripe.subscriptions.retrieve(session.subscription);

        const subData = {
          user_id: userId,
          plan: 'pro',
          status: 'active',
          interval: stripeSub.items.data[0]?.plan?.interval || 'month',
          stripe_customer_id: session.customer,
          stripe_subscription_id: session.subscription,
          current_period_end: new Date(stripeSub.current_period_end * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { data: existing } = await supabase
          .from('subscriptions').select('user_id').eq('user_id', userId).single();

        if (existing) {
          await supabase.from('subscriptions').update(subData).eq('user_id', userId);
        } else {
          subData.created_at = new Date().toISOString();
          await supabase.from('subscriptions').insert(subData);
        }

        logAudit('stripe.checkout.completed', { userId, plan: 'pro', subscription: session.subscription });
        break;
      }

      // ── Subscription updated (plan change, status change) ──
      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const { data: record } = await supabase
          .from('subscriptions').select('*').eq('stripe_subscription_id', sub.id).single();

        if (record) {
          await supabase.from('subscriptions').update({
            status: sub.status, // active, past_due, canceled, etc.
            interval: sub.items.data[0]?.plan?.interval || record.interval,
            current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }).eq('stripe_subscription_id', sub.id);

          logAudit('stripe.subscription.updated', { subscription: sub.id, status: sub.status });
        } else {
          logAudit('stripe.subscription.updated.no_record', { subscription: sub.id });
        }
        break;
      }

      // ── Subscription deleted (final cancellation) ──
      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        const { data: record } = await supabase
          .from('subscriptions').select('*').eq('stripe_subscription_id', sub.id).single();

        if (record) {
          await supabase.from('subscriptions').update({
            plan: 'free',
            status: 'canceled',
            updated_at: new Date().toISOString(),
          }).eq('stripe_subscription_id', sub.id);

          logAudit('stripe.subscription.deleted', { subscription: sub.id, userId: record.user_id });
        }
        break;
      }

      // ── Successful payment (renewal) ──
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        if (!invoice.subscription) break;

        const { data: record } = await supabase
          .from('subscriptions').select('*').eq('stripe_subscription_id', invoice.subscription).single();

        if (record) {
          const stripeSub = await stripe.subscriptions.retrieve(invoice.subscription);
          await supabase.from('subscriptions').update({
            status: 'active',
            current_period_end: new Date(stripeSub.current_period_end * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }).eq('stripe_subscription_id', invoice.subscription);

          logAudit('stripe.invoice.paid', { subscription: invoice.subscription, amount: invoice.amount_paid });
        }
        break;
      }

      // ── Failed payment ──
      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        if (!invoice.subscription) break;

        const { data: record } = await supabase
          .from('subscriptions').select('*').eq('stripe_subscription_id', invoice.subscription).single();

        if (record) {
          await supabase.from('subscriptions').update({
            status: 'past_due',
            updated_at: new Date().toISOString(),
          }).eq('stripe_subscription_id', invoice.subscription);

          logAudit('stripe.invoice.failed', { subscription: invoice.subscription, userId: record.user_id });
        }
        break;
      }

      default:
        logAudit('stripe.webhook.unhandled', { type: event.type });
    }
  } catch (err) {
    console.error('Webhook handler error:', err);
    logAudit('stripe.webhook.handler_error', { type: event.type, error: err.message });
  }

  // Always return 200 to acknowledge receipt
  res.json({ received: true });
});

// ─── Security & Middleware ───
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: ['https://adhsupport.de', 'http://localhost:5180'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));

// ─── Request Logging ───
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    const start = Date.now();
    res.on('finish', () => {
      console.log(JSON.stringify({
        ts: new Date().toISOString(), method: req.method, path: req.path,
        status: res.statusCode, duration_ms: Date.now() - start,
      }));
    });
  }
  next();
});

// Auth middleware (constant-time comparison to prevent timing attacks)
function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '') || '';
  const expected = process.env.ADMIN_TOKEN || '';
  if (!token || !expected || token.length !== expected.length ||
      !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ─── Helper: fetch all users with pagination ───
async function fetchAllUsers() {
  const all = [];
  let page = 1;
  while (true) {
    const { data: { users }, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    if (!users || users.length === 0) break;
    all.push(...users);
    if (users.length < 1000) break;
    page++;
  }
  return all;
}

// ─── Dashboard Stats ───
app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  try {
    // Total users (paginated)
    const users = await fetchAllUsers();

    // Subscriptions
    const { data: subs, error: subsError } = await supabase
      .from('subscriptions')
      .select('*');

    const totalUsers = users?.length || 0;
    const proUsers = subs?.filter(s => s.plan === 'pro' && s.status === 'active')?.length || 0;
    const trialUsers = subs?.filter(s => s.status === 'trialing')?.length || 0;
    const freeUsers = totalUsers - proUsers - trialUsers;

    // Signups over time (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentSignups = users?.filter(u => new Date(u.created_at) > thirtyDaysAgo) || [];

    const signupsByDay = {};
    recentSignups.forEach(u => {
      const day = u.created_at.split('T')[0];
      signupsByDay[day] = (signupsByDay[day] || 0) + 1;
    });

    // MRR calculation
    const monthlyProUsers = subs?.filter(s => s.plan === 'pro' && s.status === 'active' && s.interval === 'month')?.length || 0;
    const yearlyProUsers = subs?.filter(s => s.plan === 'pro' && s.status === 'active' && s.interval === 'year')?.length || 0;
    const mrr = (monthlyProUsers * 7.99) + (yearlyProUsers * (69.99 / 12));

    // Last 5 signups
    const recentUsers = [...(users || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);

    res.json({
      totalUsers, proUsers, trialUsers, freeUsers, mrr,
      signupsByDay,
      recentUsers: recentUsers.map(u => ({
        id: u.id,
        email: u.email,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at,
      })),
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// ─── Users List ───
app.get('/api/admin/users', requireAdmin, async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const perPage = Math.min(100, Math.max(1, parseInt(req.query.perPage) || 50));
    const search = (req.query.search || '').substring(0, 200);

    const { data: { users }, error } = await supabase.auth.admin.listUsers({
      page, perPage,
    });
    if (error) throw error;

    let filtered = users || [];
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(u => u.email?.toLowerCase().includes(q));
    }

    // Only fetch subscriptions for the current page of users
    const userIds = filtered.map(u => u.id);
    const { data: subs } = userIds.length > 0
      ? await supabase.from('subscriptions').select('*').in('user_id', userIds)
      : { data: [] };
    const subMap = {};
    subs?.forEach(s => { subMap[s.user_id] = s; });

    const result = filtered.map(u => ({
      id: u.id,
      email: u.email,
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at,
      email_confirmed_at: u.email_confirmed_at,
      subscription: subMap[u.id] || { plan: 'free', status: 'active' },
    }));

    res.json({ users: result, total: filtered.length });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── User Detail ───
app.get('/api/admin/users/:id', requireAdmin, async (req, res) => {
  try {
    const { data: { user }, error } = await supabase.auth.admin.getUserById(req.params.id);
    if (error) throw error;

    const { data: sub } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', req.params.id)
      .single();

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', req.params.id)
      .single();

    res.json({
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        email_confirmed_at: user.email_confirmed_at,
        app_metadata: user.app_metadata,
        user_metadata: user.user_metadata,
      },
      subscription: sub || { plan: 'free', status: 'active' },
      profile: profile || null,
    });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Update Subscription ───
const VALID_PLANS = ['free', 'pro'];
const VALID_STATUSES = ['active', 'trialing', 'past_due', 'canceled', 'cancelled'];
const VALID_INTERVALS = ['month', 'year'];

app.post('/api/admin/users/:id/subscription', requireAdmin, async (req, res) => {
  try {
    const { plan, status, trial_ends_at, interval } = req.body;
    const userId = req.params.id;

    // Input validation
    if (plan && !VALID_PLANS.includes(plan)) {
      return res.status(400).json({ error: `Invalid plan. Must be one of: ${VALID_PLANS.join(', ')}` });
    }
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
    }
    if (interval && !VALID_INTERVALS.includes(interval)) {
      return res.status(400).json({ error: `Invalid interval. Must be one of: ${VALID_INTERVALS.join(', ')}` });
    }
    if (trial_ends_at && isNaN(Date.parse(trial_ends_at))) {
      return res.status(400).json({ error: 'Invalid trial_ends_at date format' });
    }

    // Check if subscription exists
    const { data: existing } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .single();

    const subData = {
      user_id: userId,
      plan: plan || 'pro',
      status: status || 'active',
      interval: interval || 'month',
      trial_ends_at: trial_ends_at || null,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { error } = await supabase
        .from('subscriptions')
        .update(subData)
        .eq('user_id', userId);
      if (error) throw error;
    } else {
      subData.created_at = new Date().toISOString();
      const { error } = await supabase
        .from('subscriptions')
        .insert(subData);
      if (error) throw error;
    }

    res.json({ ok: true, subscription: subData });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Grant Trial ───
app.post('/api/admin/users/:id/grant-trial', requireAdmin, async (req, res) => {
  try {
    const rawDays = parseInt(req.body.days) || 14;
    const days = Math.min(365, Math.max(1, rawDays));
    const userId = req.params.id;
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + days);

    const subData = {
      user_id: userId,
      plan: 'pro',
      status: 'trialing',
      trial_ends_at: trialEnd.toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: existing } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (existing) {
      await supabase.from('subscriptions').update(subData).eq('user_id', userId);
    } else {
      subData.created_at = new Date().toISOString();
      await supabase.from('subscriptions').insert(subData);
    }

    res.json({ ok: true, trial_ends_at: trialEnd.toISOString() });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Send Password Reset ───
app.post('/api/admin/users/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const { data: { user } } = await supabase.auth.admin.getUserById(req.params.id);
    if (!user?.email) return res.status(404).json({ error: 'User not found' });

    const { error } = await supabase.auth.resetPasswordForEmail(user.email);
    if (error) throw error;

    res.json({ ok: true, email: user.email });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Delete User ───
app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
  try {
    // Remove subscription
    await supabase.from('subscriptions').delete().eq('user_id', req.params.id);
    // Remove profile
    await supabase.from('user_profiles').delete().eq('id', req.params.id);
    // Delete auth user
    const { error } = await supabase.auth.admin.deleteUser(req.params.id);
    if (error) throw error;

    res.json({ ok: true });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Stripe Revenue ───
app.get('/api/admin/stripe/revenue', requireAdmin, async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Auto-paginate charges for the month
    const allCharges = [];
    for await (const charge of stripe.charges.list({
      created: { gte: Math.floor(startOfMonth.getTime() / 1000) },
      limit: 100,
    })) {
      allCharges.push(charge);
    }

    const totalRevenue = allCharges
      .filter(c => c.paid && !c.refunded)
      .reduce((sum, c) => sum + c.amount, 0) / 100;

    // Count totals via auto-pagination
    let totalCustomers = 0;
    for await (const _ of stripe.customers.list({ limit: 100 })) { totalCustomers++; }

    let activeSubscriptions = 0;
    for await (const _ of stripe.subscriptions.list({ status: 'active', limit: 100 })) { activeSubscriptions++; }

    res.json({
      monthlyRevenue: totalRevenue,
      totalCustomers,
      activeSubscriptions,
      recentCharges: allCharges.slice(0, 10).map(c => ({
        id: c.id,
        amount: c.amount / 100,
        currency: c.currency,
        status: c.status,
        created: new Date(c.created * 1000).toISOString(),
        customer_email: c.billing_details?.email,
      })),
    });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── System Config ───
const CONFIG_FILE = join(__dirname, 'config.json');
function getConfig() {
  if (!existsSync(CONFIG_FILE)) {
    const defaults = {
      pricing: {
        monthly: 7.99,
        yearly: 69.99,
        trialDays: 14,
        currency: 'EUR',
      },
      features: {
        coachEnabled: true,
        brainDumpEnabled: true,
        voiceCaptureEnabled: true,
        revenueTrackingEnabled: true,
        windDownEnabled: true,
        mirrorEnabled: true,
        assessmentEnabled: true,
      },
      limits: {
        freeProjects: 3,
        freeCoachMsgsPerDay: 3,
      },
      coach: {
        model: 'claude-sonnet-4-20250514',
        maxTokens: 1024,
        systemPrompts: {
          'ADHD-I': 'Du bist ein einfühlsamer ADHS-Coach. Ton: warm, aktivierend, geduldig. Der User hat den vorwiegend unaufmerksamen Typ.',
          'ADHD-HI': 'Du bist ein direkter ADHS-Coach. Ton: direkt, energetisch, bremsend wenn nötig. Der User hat den vorwiegend hyperaktiv-impulsiven Typ.',
          'ADHD-C': 'Du bist ein adaptiver ADHS-Coach. Ton: balancierend, flexibel. Der User hat den kombinierten Typ.',
        },
      },
      landing: {
        heroHeadlineDE: 'Dein Rennwagen-Gehirn. Dein Cockpit.',
        heroHeadlineEN: 'Your race-car brain. Your Cockpit.',
        heroHeadlineES: 'Tu cerebro de carreras. Tu Cockpit.',
      },
      languages: ['de', 'en', 'es'],
      maintenance: false,
      maintenanceMessage: 'ADHScockpit wird gerade gewartet. Bitte versuche es in Kürze erneut.',
    };
    writeFileSync(CONFIG_FILE, JSON.stringify(defaults, null, 2));
    return defaults;
  }
  return JSON.parse(readFileSync(CONFIG_FILE, 'utf-8'));
}

app.get('/api/admin/config', requireAdmin, (req, res) => {
  res.json(getConfig());
});

const ALLOWED_CONFIG_KEYS = ['pricing', 'features', 'limits', 'coach', 'landing', 'languages', 'maintenance', 'maintenanceMessage'];
app.put('/api/admin/config', requireAdmin, (req, res) => {
  try {
    const current = getConfig();
    // Only allow known top-level keys (prevent prototype pollution / arbitrary injection)
    const filtered = {};
    for (const key of Object.keys(req.body)) {
      if (ALLOWED_CONFIG_KEYS.includes(key)) {
        filtered[key] = req.body[key];
      }
    }
    const updated = { ...current, ...filtered };
    const tmpFile = CONFIG_FILE + '.tmp';
    writeFileSync(tmpFile, JSON.stringify(updated, null, 2));
    renameSync(tmpFile, CONFIG_FILE);
    logAudit('admin.config.updated', { keys: Object.keys(filtered) });
    res.json(updated);
  } catch (err) {
    console.error('Config update error:', err);
    res.status(500).json({ error: 'Config update failed' });
  }
});

// ─── Audit Log ───
const AUDIT_LOG = join(__dirname, 'audit.log');

function logAudit(action, details) {
  const entry = `${new Date().toISOString()} | ${action} | ${JSON.stringify(details)}\n`;
  try {
    _afs(AUDIT_LOG, entry);
  } catch {}
}

app.get('/api/admin/audit', requireAdmin, (req, res) => {
  try {
    if (!existsSync(AUDIT_LOG)) return res.json({ entries: [] });
    const lines = readFileSync(AUDIT_LOG, 'utf-8').trim().split('\n').filter(Boolean);
    const entries = lines.slice(-100).reverse().map(line => {
      const [timestamp, action, ...rest] = line.split(' | ');
      return { timestamp, action, details: rest.join(' | ') };
    });
    res.json({ entries });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Email Log Helper ───
const EMAIL_LOG = join(__dirname, 'email.log');

function logEmail(to, template, lang, status) {
  const entry = JSON.stringify({ timestamp: new Date().toISOString(), to, template, lang, status }) + '\n';
  try { _afs(EMAIL_LOG, entry); } catch {}
  logAudit('email.send', `${template} [${lang}] -> ${to} (${status})`);
}

// ─── Health Check ───
app.get('/api/admin/health', requireAdmin, async (req, res) => {
  const checks = {};

  // Supabase
  try {
    const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1 });
    checks.supabase = error ? 'error' : 'ok';
  } catch { checks.supabase = 'error'; }

  // Stripe
  try {
    await stripe.customers.list({ limit: 1 });
    checks.stripe = 'ok';
  } catch { checks.stripe = 'error'; }

  res.json({
    status: Object.values(checks).every(v => v === 'ok') ? 'healthy' : 'degraded',
    checks,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString(),
  });
});

// ─── Supabase SQL (READ-ONLY — strict allowlist + function blocklist) ───
const ALLOWED_SQL = /^\s*SELECT\b/i;
const BLOCKED_SQL_WRITE = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|GRANT|REVOKE|EXECUTE|COPY|IMPORT|SET|LOAD|CALL|DO)\b/i;
const BLOCKED_SQL_FUNCS = /\b(pg_read_file|pg_read_binary_file|pg_ls_dir|pg_stat_file|pg_sleep|pg_terminate_backend|pg_cancel_backend|pg_reload_conf|pg_rotate_logfile|lo_import|lo_export|dblink|inet_server|current_setting|set_config)\b/i;
const BLOCKED_SQL_TABLES = /\b(pg_shadow|pg_authid|pg_roles|pg_user|pg_auth_members)\b/i;
app.post('/api/admin/sql', requireAdmin, async (req, res) => {
  try {
    const { query } = req.body;
    if (!query || typeof query !== 'string' || query.length > 2000) {
      return res.status(400).json({ error: 'Invalid query (max 2000 chars)' });
    }
    // Block semicolons to prevent multi-statement injection
    if (query.includes(';')) {
      logAudit('admin.sql.blocked', { query: query.substring(0, 100), reason: 'multi-statement' });
      return res.status(403).json({ error: 'Multi-statement queries are not allowed' });
    }
    if (!ALLOWED_SQL.test(query)) {
      logAudit('admin.sql.blocked', { query: query.substring(0, 100), reason: 'not SELECT' });
      return res.status(403).json({ error: 'Only SELECT queries are allowed' });
    }
    if (BLOCKED_SQL_WRITE.test(query)) {
      logAudit('admin.sql.blocked', { query: query.substring(0, 100), reason: 'write operation' });
      return res.status(403).json({ error: 'Write operations are not allowed' });
    }
    if (BLOCKED_SQL_FUNCS.test(query)) {
      logAudit('admin.sql.blocked', { query: query.substring(0, 100), reason: 'blocked function' });
      return res.status(403).json({ error: 'This function is not allowed' });
    }
    if (BLOCKED_SQL_TABLES.test(query)) {
      logAudit('admin.sql.blocked', { query: query.substring(0, 100), reason: 'system table' });
      return res.status(403).json({ error: 'Access to system auth tables is not allowed' });
    }
    logAudit('admin.sql.exec', { query: query.substring(0, 200) });
    const { data, error } = await supabase.rpc('exec_sql', { sql: query });
    if (error) throw error;
    res.json({ data });
  } catch (err) {
    console.error('SQL error:', err);
    res.status(500).json({ error: 'SQL execution failed' });
  }
});

// ─── Email System ───
const transporter = nodemailer.createTransport({
  host: 'smtp.ionos.de',
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const EMAILS_DIR = join(__dirname, 'emails');

function renderTemplate(templateName, lang = 'de', vars = {}) {
  // Prevent path traversal — strip directory components
  const safeName = basename(templateName).replace(/\.html$/, '');
  const filePath = join(EMAILS_DIR, `${safeName}.html`);
  if (!existsSync(filePath)) {
    throw new Error(`Template not found: ${templateName}`);
  }

  let html = readFileSync(filePath, 'utf-8');

  // Extract subject for requested language
  const subjectMatch = html.match(new RegExp(`<!-- SUBJECT:${lang} -->(.+?)<!-- /SUBJECT:${lang} -->`, 's'));
  let subject = subjectMatch ? subjectMatch[1].trim() : templateName;

  // Remove all language sections except the requested one
  const langs = ['de', 'en', 'es'];
  for (const l of langs) {
    if (l === lang) {
      // Keep content but remove markers
      html = html.replace(new RegExp(`<!-- LANG:${l} -->`, 'g'), '');
      html = html.replace(new RegExp(`<!-- /LANG:${l} -->`, 'g'), '');
    } else {
      // Remove entire section including content
      html = html.replace(new RegExp(`<!-- LANG:${l} -->[\\s\\S]*?<!-- /LANG:${l} -->`, 'g'), '');
    }
  }

  // Remove all SUBJECT markers from body
  html = html.replace(/<!-- SUBJECT:\w+ -->.*?<!-- \/SUBJECT:\w+ -->\n?/gs, '');

  // Replace {{variable}} placeholders in both subject and html
  const allVars = {
    lang,
    appUrl: vars.appUrl || 'https://adhsupport.de/app',
    upgradeUrl: vars.upgradeUrl || 'https://adhsupport.de/pricing',
    unsubscribeUrl: vars.unsubscribeUrl || 'https://adhsupport.de/unsubscribe',
    name: vars.name || '',
    ...vars,
  };

  for (const [key, value] of Object.entries(allVars)) {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    subject = subject.replace(regex, value || '');
    html = html.replace(regex, value || '');
  }

  // Handle optional sections {{#key}}...{{/key}}
  html = html.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (match, key, content) => {
    return allVars[key] ? content : '';
  });

  return { subject, html };
}

// List available templates
app.get('/api/admin/email/templates', requireAdmin, (req, res) => {
  try {
    if (!existsSync(EMAILS_DIR)) return res.json({ templates: [] });
    const files = readdirSync(EMAILS_DIR).filter(f => f.endsWith('.html'));
    const templates = files.map(f => {
      const name = f.replace('.html', '');
      const content = readFileSync(join(EMAILS_DIR, f), 'utf-8');
      const subjects = {};
      for (const lang of ['de', 'en', 'es']) {
        const m = content.match(new RegExp(`<!-- SUBJECT:${lang} -->(.+?)<!-- /SUBJECT:${lang} -->`, 's'));
        if (m) subjects[lang] = m[1].trim();
      }
      return { name, subjects };
    });
    res.json({ templates });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// Preview template (rendered HTML without sending)
app.get('/api/admin/email/preview', requireAdmin, (req, res) => {
  try {
    const { template, lang = 'de' } = req.query;
    if (!template) return res.status(400).json({ error: 'Missing "template"' });
    const { subject, html } = renderTemplate(template, lang, { name: 'Preview User' });
    res.json({ subject, html });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// Broadcast count (without sending)
app.get('/api/admin/email/broadcast-count', requireAdmin, async (req, res) => {
  try {
    const filter = req.query.filter || 'all';
    const users = await fetchAllUsers();

    if (filter === 'all') return res.json({ count: users?.length || 0 });

    const { data: subs } = await supabase.from('subscriptions').select('*');
    const subMap = {};
    subs?.forEach(s => { subMap[s.user_id] = s; });

    let count = 0;
    (users || []).forEach(u => {
      const sub = subMap[u.id];
      if (filter === 'pro' && sub?.plan === 'pro' && (sub?.status === 'active' || sub?.status === 'trialing')) count++;
      else if (filter === 'free' && (!sub || sub.plan !== 'pro' || sub.status !== 'active')) count++;
      else if (filter === 'trial' && sub?.status === 'trialing') count++;
    });

    res.json({ count });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// Email log
app.get('/api/admin/email/log', requireAdmin, (req, res) => {
  try {
    if (!existsSync(EMAIL_LOG)) return res.json({ log: [] });
    const lines = readFileSync(EMAIL_LOG, 'utf-8').trim().split('\n').filter(Boolean);
    const log = lines.slice(-100).reverse().map(line => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
    res.json({ log });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// Send email to single user
app.post('/api/admin/email/send', requireAdmin, async (req, res) => {
  try {
    const { to, email, template, lang = 'de', vars = {} } = req.body;
    const recipient = to || email;
    if (!recipient || !template) {
      return res.status(400).json({ error: 'Missing "to" or "template"' });
    }

    const { subject, html } = renderTemplate(template, lang, vars);

    const info = await transporter.sendMail({
      from: `"ADHScockpit" <${process.env.EMAIL_USER || 'hi@adhsupport.de'}>`,
      to: recipient,
      subject,
      html,
    });

    logEmail(recipient, template, lang, 'sent');
    res.json({ ok: true, to: recipient, messageId: info.messageId });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// Send test email to admin (also aliased as send-test for XBOARD compat)
const handleTestEmail = async (req, res) => {
  try {
    const { template, lang = 'de' } = req.body;
    if (!template) return res.status(400).json({ error: 'Missing "template"' });

    const testVars = {
      name: 'Test User',
      trialEndDate: new Date(Date.now() + 3 * 86400000).toLocaleDateString(lang === 'de' ? 'de-DE' : lang === 'es' ? 'es-ES' : 'en-US'),
    };

    const { subject, html } = renderTemplate(template, lang, testVars);
    const adminEmail = process.env.EMAIL_USER || 'hi@adhsupport.de';

    const info = await transporter.sendMail({
      from: `"ADHScockpit" <${adminEmail}>`,
      to: adminEmail,
      subject: `[TEST] ${subject}`,
      html,
    });

    logEmail(adminEmail, template, lang, 'test');
    res.json({ ok: true, to: adminEmail, messageId: info.messageId });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
};
app.post('/api/admin/email/test', requireAdmin, handleTestEmail);
app.post('/api/admin/email/send-test', requireAdmin, handleTestEmail);

// Broadcast email to all users or filtered group
app.post('/api/admin/email/broadcast', requireAdmin, async (req, res) => {
  try {
    const { template, lang = 'de', filter = 'all', vars = {}, dryRun = false } = req.body;
    if (!template) return res.status(400).json({ error: 'Missing "template"' });

    // Get all users (paginated)
    const users = await fetchAllUsers();

    // Get subscriptions for filtering
    const { data: subs } = await supabase.from('subscriptions').select('*');
    const subMap = {};
    subs?.forEach(s => { subMap[s.user_id] = s; });

    // Filter users
    let recipients = users || [];
    if (filter === 'pro') {
      recipients = recipients.filter(u => {
        const sub = subMap[u.id];
        return sub && sub.plan === 'pro' && (sub.status === 'active' || sub.status === 'trialing');
      });
    } else if (filter === 'free') {
      recipients = recipients.filter(u => {
        const sub = subMap[u.id];
        return !sub || sub.plan !== 'pro' || sub.status !== 'active';
      });
    }

    const fromAddr = `"ADHScockpit" <${process.env.EMAIL_USER || 'hi@adhsupport.de'}>`;
    // Dry-run: return recipient list without sending
    if (dryRun) {
      const recipientEmails = recipients.filter(u => u.email).map(u => u.email);
      logAudit('email_broadcast.dry_run', { template, lang, filter, count: recipientEmails.length });
      return res.json({ ok: true, dryRun: true, total: recipientEmails.length, recipients: recipientEmails.slice(0, 20) });
    }

    let sent = 0;
    let failed = 0;
    const errors = [];

    for (const user of recipients) {
      if (!user.email) continue;
      try {
        const userVars = {
          ...vars,
          name: user.user_metadata?.name || user.email.split('@')[0],
          email: user.email,
        };
        const { subject, html } = renderTemplate(template, lang, userVars);

        await transporter.sendMail({
          from: fromAddr,
          to: user.email,
          subject,
          html,
        });
        logEmail(user.email, template, lang, 'sent');
        sent++;

        // Small delay to avoid rate limits
        await new Promise(r => setTimeout(r, 200));
      } catch (err) {
        failed++;
        errors.push({ email: user.email, error: err.message });
      }
    }

    logAudit('email_broadcast', { template, lang, filter, sent, failed });
    res.json({ ok: true, sent, failed, total: recipients.length, errors: errors.slice(0, 10) });
  } catch (err) {
    console.error(err); res.status(500).json({ error: 'Internal server error' });
  }
});

// ─── Internal Auth (localhost + optional shared secret) ───
function requireInternal(req, res, next) {
  const remoteIp = req.ip?.replace('::ffff:', '') || req.connection.remoteAddress;
  if (remoteIp !== '127.0.0.1' && remoteIp !== '::1') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const secret = process.env.INTERNAL_SECRET;
  if (secret && req.headers['x-internal-token'] !== secret) {
    return res.status(403).json({ error: 'Invalid internal token' });
  }
  next();
}

// ─── Trial-Ending Cron (call daily via cron or systemd timer) ───
app.post('/api/internal/check-trial-endings', requireInternal, async (req, res) => {

  try {
    // Find trials ending in exactly 3 days (±12h window)
    const now = new Date();
    const targetStart = new Date(now.getTime() + 2.5 * 86400000).toISOString();
    const targetEnd = new Date(now.getTime() + 3.5 * 86400000).toISOString();

    const { data: trials, error } = await supabase
      .from('subscriptions')
      .select('user_id, trial_ends_at')
      .eq('status', 'trialing')
      .gte('trial_ends_at', targetStart)
      .lte('trial_ends_at', targetEnd);

    if (error) throw error;
    if (!trials || trials.length === 0) {
      return res.json({ ok: true, sent: 0, message: 'No expiring trials' });
    }

    let sent = 0;
    for (const trial of trials) {
      try {
        const { data: { user } } = await supabase.auth.admin.getUserById(trial.user_id);
        if (!user?.email) continue;

        // Respect user's language preference (default: de)
        const userLang = user.user_metadata?.lang || user.user_metadata?.language || 'de';
        const lang = ['de', 'en', 'es'].includes(userLang) ? userLang : 'de';
        const locale = lang === 'de' ? 'de-DE' : lang === 'es' ? 'es-ES' : 'en-US';
        const trialEndFormatted = new Date(trial.trial_ends_at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
        const { subject, html } = renderTemplate('trial-ending', lang, {
          name: user.user_metadata?.name || '',
          trialEndDate: trialEndFormatted,
        });

        await transporter.sendMail({
          from: `"ADHScockpit" <${process.env.EMAIL_USER || 'hi@adhsupport.de'}>`,
          to: user.email,
          subject,
          html,
        });

        logEmail(user.email, 'trial-ending', lang, 'sent (cron)');
        sent++;
        await new Promise(r => setTimeout(r, 200));
      } catch (err) {
        console.error(`Trial-ending email failed for ${trial.user_id}:`, err.message);
      }
    }

    logAudit('cron.trial_ending', { checked: trials.length, sent });
    res.json({ ok: true, sent, checked: trials.length });
  } catch (err) {
    console.error('Trial-ending cron error:', err.message);
    res.status(500).json({ error: 'Cron failed' });
  }
});

// ─── Internal Email Trigger ───
app.post('/api/internal/send-lifecycle-email', requireInternal, async (req, res) => {

  try {
    const { to, template, lang = 'de', vars = {} } = req.body;
    if (!to || !template) {
      return res.status(400).json({ error: 'Missing "to" or "template"' });
    }

    const { subject, html } = renderTemplate(template, lang, vars);

    await transporter.sendMail({
      from: `"ADHScockpit" <${process.env.EMAIL_USER || 'hi@adhsupport.de'}>`,
      to,
      subject,
      html,
    });

    logEmail(to, template, lang, 'sent (lifecycle)');
    console.log(`Lifecycle email: ${template} [${lang}] → ${to}`);
    res.json({ ok: true });
  } catch (err) {
    console.error('Lifecycle email error:', err.message);
    res.status(500).json({ error: 'Email send failed' });
  }
});

// ─── Public health check (for monitoring tools) ───
app.get('/health', async (req, res) => {
  const checks = {};
  try {
    const { error } = await supabase.from('subscriptions').select('id').limit(1);
    checks.supabase = error ? 'error' : 'ok';
  } catch { checks.supabase = 'error'; }

  const healthy = Object.values(checks).every(v => v === 'ok');
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    checks,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'public', 'index.html'));
});

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`ADHScockpit Admin running on http://localhost:${PORT}`);
});

// ─── Graceful Shutdown ───
function shutdown(signal) {
  console.log(`${signal} received — closing server`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
