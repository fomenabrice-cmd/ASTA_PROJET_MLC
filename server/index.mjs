import express from 'express';
import fs from 'node:fs';
import crypto from 'node:crypto';
import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import {
  all,
  db,
  fetchAgencies,
  fetchDefenseEligibleCandidates,
  fetchDefenseJuryMembers,
  fetchDefenseSessionDetail,
  fetchDefenseSessions,
  fetchInternshipEligibility,
  fetchInternshipHistory,
  fetchRegistrationByCode,
  get,
  hashPassword,
  initializeDatabase,
  mapAgency,
  mapPreRegistration,
  run,
  verifyPassword,
} from './db.mjs';

initializeDatabase();

export const app = express();
const PORT = Number(process.env.API_PORT || 3001);
// Legacy SQLite sessions are removed in favor of Supabase Auth.
const TRUSTED_ORIGINS = new Set(
  (process.env.CORS_ALLOWED_ORIGINS ||
    [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      'http://localhost:4173',
      'http://127.0.0.1:4173',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ].join(','))
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const PUBLIC_NOTIFICATION_LIMIT = Number(process.env.PUBLIC_NOTIFICATION_LIMIT || 6);
const STAFF_NOTIFICATION_LIMIT = Number(process.env.STAFF_NOTIFICATION_LIMIT || 30);
const notificationRateLimits = new Map();

const ADMIN_ROLES = ['admin', 'secretary'];
const STAGE_ROLES = ['admin', 'secretary', 'trainer', 'student'];
const DEFENSE_VIEW_ROLES = ['admin', 'secretary', 'trainer'];
const DEFENSE_MANAGE_ROLES = ['admin', 'secretary'];
const REGISTRATION_VIEW_ROLES = ['admin', 'secretary', 'trainer'];
const REGISTRATION_MANAGE_ROLES = ['admin', 'secretary'];
const RATING_ROLES = ['admin', 'secretary', 'trainer', 'student'];

const SUPERADMIN_EMAIL = process.env.VITE_SUPERADMIN_EMAIL;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('CRITICAL ERROR: Missing required Supabase environment variables (VITE_SUPABASE_URL/SUPABASE_URL, VITE_SUPABASE_ANON_KEY/SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY).');
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const supabasePublic = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || '';
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const NOTIFICATION_FROM_EMAIL = process.env.NOTIFICATION_FROM_EMAIL || 'ASTA <no-reply@asta.local>';

app.use(express.json());
app.use((req, res, next) => {
  const origin = req.header('origin');
  if (origin && TRUSTED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (origin && !TRUSTED_ORIGINS.has(origin)) {
    res.status(403).json({ error: 'Origin non autorisee.' });
    return;
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.get('/api/public/health', (req, res) => {
  res.json({ status: 'ok', version: 'v2-debug', timestamp: new Date().toISOString() });
});

function parseCookies(req) {
  const raw = req.header('cookie');
  if (!raw) {
    return {};
  }
  return raw.split(';').reduce((accumulator, part) => {
    const [key, ...rest] = part.trim().split('=');
    if (!key) {
      return accumulator;
    }
    accumulator[key] = decodeURIComponent(rest.join('=') || '');
    return accumulator;
  }, {});
}

function cleanExpiredSessions() {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(sessionId);
    }
  }
}

function setSessionCookie(res, sessionId) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

// attachAuth is removed as we use Supabase JWT validation.

function getClientAddress(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function validateTrustedOrigin(req, res, { allowMissing = true } = {}) {
  const origin = req.header('origin');
  if (!origin) {
    if (allowMissing) {
      return true;
    }
    res.status(403).json({ error: 'Origin requise pour cette route publique.' });
    return false;
  }
  if (TRUSTED_ORIGINS.has(origin)) {
    return true;
  }
  res.status(403).json({ error: 'Origin non autorisee.' });
  return false;
}

function applyRateLimit(bucket, limit, req, res) {
  const key = `${bucket}:${getClientAddress(req)}`;
  const now = Date.now();

  let current = null;
  try {
    current = get('SELECT count, reset_at AS resetAt FROM rate_limits WHERE key = @key', { key });
  } catch (error) {
    console.error('[RateLimit SQLite Read Error]', error);
  }

  if (!current || current.resetAt <= now) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS;
    try {
      run('INSERT OR REPLACE INTO rate_limits (key, count, reset_at) VALUES (@key, 1, @reset_at)', { key, reset_at: resetAt });
    } catch (error) {
      console.error('[RateLimit SQLite Write Error]', error);
    }
    return true;
  }

  if (current.count >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSeconds));
    res.status(429).json({ error: 'Trop de requetes. Veuillez patienter avant de reessayer.' });
    return false;
  }

  try {
    run('UPDATE rate_limits SET count = count + 1 WHERE key = @key', { key });
  } catch (error) {
    console.error('[RateLimit SQLite Update Error]', error);
  }
  return true;
}

function requirePublicNotificationAccess(req, res, next) {
  if (!validateTrustedOrigin(req, res, { allowMissing: false })) {
    return;
  }
  if (!applyRateLimit('public-notification', PUBLIC_NOTIFICATION_LIMIT, req, res)) {
    return;
  }
  next();
}

function requirePublicSubmissionAccess(req, res, next) {
  if (!validateTrustedOrigin(req, res, { allowMissing: false })) {
    return;
  }
  if (!applyRateLimit('public-pre-registration', PUBLIC_NOTIFICATION_LIMIT, req, res)) {
    return;
  }
  next();
}

function requireStaffNotificationAccess(req, res, next) {
  if (!validateTrustedOrigin(req, res)) {
    return;
  }
  if (!applyRateLimit('staff-notification', STAFF_NOTIFICATION_LIMIT, req, res)) {
    return;
  }
  void requireSupabaseRole(['admin', 'secretary'], req, res, next);
}

// requireRole is deprecated. Use requireSupabaseAuth instead.
function requireSupabaseAuth(roles = [], options = {}) {
  return (req, res, next) => void requireSupabaseRole(roles, req, res, next, options);
}

function getBearerToken(req) {
  const authHeader = req.header('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

async function requireSupabaseRole(roles, req, res, next, options = {}) {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Serveur non configure pour Supabase Auth.',
      details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env puis redemarrez le serveur API.',
    });
    return;
  }

  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentification requise (Token Supabase manquant).' });
    return;
  }

  const {
    data: { user },
    error: userError,
  } = await supabaseAdmin.auth.getUser(token);

  if (userError || !user) {
    res.status(401).json({ error: 'Session Supabase invalide ou expiree.' });
    return;
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, role, full_name, email, center_id, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile) {
    res.status(403).json({ error: 'Profil ASTA introuvable pour ce compte.' });
    return;
  }

  const effectiveRole = profile.email === SUPERADMIN_EMAIL ? 'admin' : profile.role;
  const allowInactiveRoles = Array.isArray(options.allowInactiveRoles) ? options.allowInactiveRoles : [];

  if (!profile.is_active && effectiveRole !== 'admin' && !allowInactiveRoles.includes(effectiveRole)) {
    res.status(403).json({ error: 'Votre compte est inactif.' });
    return;
  }

  // Map Supabase roles to backend expectations
  if (roles && roles.length > 0 && !roles.includes(effectiveRole)) {
    res.status(403).json({ error: 'Permission refusee pour votre role.' });
    return;
  }

  // Set auth info for downstream use
  req.auth = {
    userId: profile.id,
    email: profile.email,
    name: profile.full_name,
    role: effectiveRole,
    centerId: profile.center_id
  };
  
  // Also set legacy field for compatibility if needed
  req.supabaseAuth = req.auth;

  next();
}

function requireSupabaseAdminOrSecretary(req, res, next) {
  void requireSupabaseRole(['admin', 'secretary'], req, res, next);
}

app.post('/api/pedagogy/trainer-course-logs', requireSupabaseAuth(['trainer', 'admin', 'secretary']), async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Serveur non configure pour Supabase Auth.',
      details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env puis redemarrez le serveur API.',
    });
    return;
  }

  const { sessionId, packId, trainerId, courseDate, generalNote, selectedChapters } = req.body || {};

  if (!sessionId || !packId || !trainerId || !courseDate || !Array.isArray(selectedChapters) || selectedChapters.length === 0) {
    res.status(400).json({ error: 'Parametres incomplets pour enregistrer les chapitres du cours.' });
    return;
  }

  const authUserId = req.auth?.userId;
  const authRole = req.auth?.role;
  if (!authUserId || !authRole) {
    res.status(401).json({ error: 'Session utilisateur indisponible.' });
    return;
  }

  if (authRole === 'trainer' && authUserId !== trainerId) {
    res.status(403).json({ error: 'Un formateur ne peut enregistrer que ses propres chapitres.' });
    return;
  }

  const { data: log, error: logError } = await supabaseAdmin
    .from('trainer_course_logs')
    .insert({
      session_id: sessionId,
      pack_id: packId,
      trainer_id: trainerId,
      course_date: courseDate,
      general_note: generalNote || '',
      status: 'pending_validation',
    })
    .select('*')
    .single();

  if (logError || !log) {
    res.status(400).json({
      error: 'Erreur lors de la creation du log formateur.',
      details: logError?.message || null,
      code: logError?.code || null,
    });
    return;
  }

  const items = selectedChapters.map((chapter) => ({
    trainer_course_log_id: log.id,
    pack_software_id: chapter.softwareId,
    chapter_id: chapter.chapterId,
    chapter_title_snapshot: chapter.chapterTitle,
    software_name_snapshot: chapter.softwareName,
  }));

  const { error: itemsError } = await supabaseAdmin.from('trainer_course_log_items').insert(items);

  if (itemsError) {
    await supabaseAdmin.from('trainer_course_logs').delete().eq('id', log.id);
    res.status(400).json({
      error: "Erreur lors de l'enregistrement des chapitres.",
      details: itemsError.message || null,
      code: itemsError.code || null,
    });
    return;
  }

  res.status(201).json({ ok: true, log });
});

app.get(
  '/api/supabase/sessions/:id/roster',
  requireSupabaseAuth(['admin', 'secretary', 'trainer', 'student'], { allowInactiveRoles: ['student'] }),
  async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Serveur non configure pour Supabase Auth.',
      details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env puis redemarrez le serveur API.',
    });
    return;
  }

  const sessionId = String(req.params.id || '').trim();
  if (!sessionId) {
    res.status(400).json({ error: 'Session requise.' });
    return;
  }

  try {
    if (req.supabaseAuth?.role === 'student') {
      const { data: studentRow, error: studentError } = await supabaseAdmin
        .from('students')
        .select('id')
        .eq('profile_id', req.supabaseAuth.userId)
        .maybeSingle();

      if (studentError) {
        res.status(400).json({
          error: 'Impossible de verifier votre fiche eleve.',
          details: studentError.message || null,
        });
        return;
      }

      if (!studentRow?.id) {
        res.status(403).json({ error: 'Aucune fiche eleve liee a ce compte.' });
        return;
      }

      const { data: studentEnrollment, error: enrollmentCheckError } = await supabaseAdmin
        .from('enrollments')
        .select('id')
        .eq('session_id', sessionId)
        .eq('student_id', studentRow.id)
        .maybeSingle();

      if (enrollmentCheckError) {
        res.status(400).json({
          error: 'Impossible de verifier votre inscription a cette session.',
          details: enrollmentCheckError.message || null,
        });
        return;
      }

      if (!studentEnrollment?.id) {
        res.status(403).json({ error: 'Cette session n est pas accessible pour cet eleve.' });
        return;
      }
    }

    const { data: enrollments, error } = await supabaseAdmin
      .from('enrollments')
      .select(
        `
        id,
        student_id,
        training_id,
        session_id,
        enrollment_date,
        status,
        registration_fee,
        tuition_fee,
        discount_amount,
        final_amount,
        amount_paid,
        balance_due,
        payment_status,
        students(student_code, full_name, email, phone),
        trainings(title, duration_value, duration_unit),
        sessions(name),
        payments(*)
      `
      )
      .eq('session_id', sessionId)
      .order('enrollment_date', { ascending: true });

    if (error) {
      res.status(400).json({
        error: 'Impossible de charger la liste des inscrits.',
        details: error.message || null,
      });
      return;
    }

    res.json({ enrollments: enrollments || [] });
  } catch (error) {
    res.status(500).json({
      error: 'Erreur inattendue lors du chargement des inscrits.',
      details: error instanceof Error ? error.message : String(error),
    });
  }
  }
);

function generateTempPassword(length = 12) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#%!';
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const idx = crypto.randomInt(0, alphabet.length);
    out += alphabet[idx];
  }
  return out;
}

function splitAddressParts(address) {
  const [city = '', ...rest] = String(address || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    city,
    neighborhood: rest.join(', '),
  };
}

async function resolvePublicSession({ selectedTrainingId, selectedSessionId, preferredSchedule }) {
  const client = supabasePublic;
  if (!client || (!selectedTrainingId && !selectedSessionId)) {
    return null;
  }

  let query = client
    .from('sessions')
    .select('id, name, training_id, center_id, preferred_schedule, status, start_date')
    .in('status', ['open', 'ongoing', 'draft'])
    .order('start_date', { ascending: true })
    .limit(20);

  if (selectedSessionId) {
    query = query.eq('id', selectedSessionId);
  } else if (selectedTrainingId) {
    query = query.eq('training_id', selectedTrainingId);
  }

  const { data, error } = await query;
  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }

  const preferred = data.find((session) => {
    return preferredSchedule && session.preferred_schedule && session.preferred_schedule === preferredSchedule;
  });

  return preferred || data[0] || null;
}

function buildNotificationStatus(result, channel) {
  if (!result) {
    return { channel, attempted: false, ok: false };
  }
  return {
    channel,
    attempted: true,
    ok: Boolean(result.ok),
    queued: Boolean(result.queued),
    degraded: Boolean(result.degraded),
    reason: result.reason || null,
  };
}

function assertNotificationReady(result, label) {
  if (result?.degraded) {
    throw new Error(`${label} indisponible: fournisseur non configure.`);
  }
  return result;
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function normalizePhone(value) {
  const raw = String(value || '').trim();
  return raw || null;
}

async function listAuthUsersByEmail(email) {
  if (!supabaseAdmin || !email) {
    return [];
  }

  const { data, error } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (error) {
    throw new Error(error.message || 'Impossible de verifier les comptes Auth existants.');
  }

  return (data?.users || []).filter((entry) => normalizeEmail(entry.email) === email);
}

async function findEmailConflicts(email, exclude = {}) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail || !supabaseAdmin) {
    return [];
  }

  const [profilesResult, studentsResult, trainersResult, authUsers] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, full_name, email, role').eq('email', normalizedEmail),
    supabaseAdmin.from('students').select('id, full_name, email').eq('email', normalizedEmail),
    supabaseAdmin.from('trainers').select('id, full_name, email').eq('email', normalizedEmail),
    listAuthUsersByEmail(normalizedEmail),
  ]);

  const conflicts = [];

  for (const profile of profilesResult.data || []) {
    if (profile.id !== exclude.profileId) {
      conflicts.push({
        source: 'profile',
        id: profile.id,
        label: profile.full_name || profile.email || 'Profil',
        role: profile.role || null,
      });
    }
  }

  for (const student of studentsResult.data || []) {
    if (student.id !== exclude.studentId) {
      conflicts.push({
        source: 'student',
        id: student.id,
        label: student.full_name || student.email || 'Eleve',
        role: 'student',
      });
    }
  }

  for (const trainer of trainersResult.data || []) {
    if (trainer.id !== exclude.trainerId) {
      conflicts.push({
        source: 'trainer',
        id: trainer.id,
        label: trainer.full_name || trainer.email || 'Personnel',
        role: 'trainer',
      });
    }
  }

  for (const authUser of authUsers) {
    if (authUser.id !== exclude.authUserId && authUser.id !== exclude.profileId) {
      conflicts.push({
        source: 'auth',
        id: authUser.id,
        label: authUser.email || 'Compte Auth',
        role: authUser.user_metadata?.role || null,
      });
    }
  }

  return conflicts;
}

async function ensureEmailAvailable(email, exclude = {}) {
  const conflicts = await findEmailConflicts(email, exclude);
  if (conflicts.length > 0) {
    const first = conflicts[0];
    throw new Error(`Cet email est deja utilise par ${first.label}.`);
  }
}

function roleCanProvisionTarget(actorRole, targetRole) {
  const normalizedActorRole = String(actorRole || '').trim().toLowerCase();
  const normalizedTargetRole = String(targetRole || '').trim().toLowerCase();

  if (!['admin', 'secretary', 'superadmin'].includes(normalizedActorRole)) {
    return false;
  }

  if (['superadmin', 'admin'].includes(normalizedActorRole)) {
    return ['admin', 'secretary', 'trainer', 'student', 'personnel', 'intern', 'superadmin'].includes(normalizedTargetRole);
  }

  return ['trainer', 'student', 'personnel', 'intern'].includes(normalizedTargetRole);
}

async function requireAdminPasswordConfirmation(req, password) {
  if (req.supabaseAuth?.role !== 'admin') {
    throw new Error('Seul un administrateur peut modifier un profil utilisateur.');
  }
  if (!password) {
    throw new Error('Confirmation du mot de passe administrateur requise.');
  }
  if (!supabasePublic) {
    throw new Error('Serveur Supabase public non configure.');
  }

  const email = normalizeEmail(req.supabaseAuth?.email);
  const { error } = await supabasePublic.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw new Error('Mot de passe administrateur invalide.');
  }
}

async function queueEmail({ to, subject, html }) {
  if (!to) {
    return { ok: false, reason: 'missing_to' };
  }

  if (!RESEND_API_KEY) {
    console.log('[notifications/email] RESEND_API_KEY missing. Payload queued locally.', { to, subject });
    return { ok: true, queued: false, degraded: true, reason: 'provider_unconfigured' };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: NOTIFICATION_FROM_EMAIL,
      to: [to],
      subject,
      html,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Email provider error: ${details}`);
  }

  return { ok: true, queued: true, degraded: false };
}

async function queueWhatsApp({ phone, message }) {
  if (!phone) {
    return { ok: false, reason: 'missing_phone' };
  }

  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    console.log('[notifications/whatsapp] provider config missing. Payload queued locally.', { phone });
    return { ok: true, queued: false, degraded: true, reason: 'provider_unconfigured' };
  }

  const response = await fetch(`https://graph.facebook.com/v20.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: String(phone).replace(/\D/g, ''),
      type: 'text',
      text: { body: message },
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`WhatsApp provider error: ${details}`);
  }

  return { ok: true, queued: true, degraded: false };
}

// Google Sheets integration disabled

// app.use(attachAuth); is removed. Auth is now handled by requireSupabaseAuth in each route.

app.get('/api/public/sessions', async (req, res) => {
  const client = supabasePublic;
  if (!client) {
    res.status(503).json({
      ok: false,
      error: 'Serveur non configure pour lire les sessions publiques.',
    });
    return;
  }

  try {
    const trainingId = String(req.query.trainingId || '').trim();
    let query = client
      .from('sessions')
      .select('id, name, training_id, preferred_schedule, status, start_date, end_date')
      .in('status', ['open', 'ongoing', 'draft'])
      .order('start_date', { ascending: true });

    if (trainingId) {
      query = query.eq('training_id', trainingId);
    }

    const { data, error } = await query;
    if (error) {
      throw error;
    }

    res.json({
      ok: true,
      sessions: (data || []).map((session) => ({
        id: session.id,
        name: session.name,
        trainingId: session.training_id,
        preferredSchedule: session.preferred_schedule || '',
        status: session.status,
        startDate: session.start_date || '',
        endDate: session.end_date || '',
      })),
    });
  } catch (error) {
    console.error('[API Error] /api/public/sessions:', error);
    res.status(500).json({ ok: false, error: 'Une erreur interne est survenue.' });
  }
});


const PublicPreRegistrationSchema = z.object({
  fullName: z.string().min(1, 'fullName est requis.'),
  email: z.string().email('Format email invalide.'),
  phone: z.string().min(6, 'phone doit faire au moins 6 caracteres.'),
  socialStatus: z.string().min(1, 'Statut social est requis.'),
  city: z.string().min(1, 'Ville de résidence est requise.'),
  neighborhood: z.string().min(1, 'Quartier de résidence est requis.'),
  pack: z.string().optional().nullable(),
  packId: z.string().uuid('packId doit etre un UUID valide.').optional().nullable().or(z.literal('')),
  softwareUsed: z.array(z.string()).default([]),
  preferredSchedule: z.string().optional().nullable(),
});

app.post('/api/public/pre-registrations', requirePublicSubmissionAccess, async (req, res) => {
  try {
    console.log('[API] POST /api/public/pre-registrations - Starting submission');
    const client = supabaseAdmin || supabasePublic;
    if (!client) {
      res.status(503).json({
        ok: false,
        error: 'Serveur non configure pour les pre-inscriptions publiques.',
      });
      return;
    }

    const parsed = PublicPreRegistrationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, error: 'Champs invalides.', details: parsed.error.format() });
      return;
    }

    const {
      fullName,
      email,
      phone,
      socialStatus,
      city,
      neighborhood,
      pack,
      packId,
      softwareUsed,
      preferredSchedule,
    } = parsed.data;

    const payload = {
      full_name: fullName,
      email: email || null,
      phone,
      address: [city, neighborhood].filter(Boolean).join(', ') || null,
      city: city || null,
      neighborhood: neighborhood || null,
      education_level: socialStatus || null,
      profession: socialStatus || null,
      selected_training_id: packId || null,
      selected_session_id: null,
      motivation: pack || null,
      software_used: Array.isArray(softwareUsed) ? softwareUsed : [],
      status: 'pending',
    };

    let trainingCenter = null;
    if (packId) {
      const { data } = await client
        .from('trainings')
        .select('center_id')
        .eq('id', packId)
        .maybeSingle();
      trainingCenter = data;
    }

    if (trainingCenter?.center_id) {
      payload.center_id = trainingCenter.center_id;
    } else {
      // Fallback for legacy setups where trainings may not expose center_id yet
      const { data: centerData } = await client
        .from('centers')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .single();

      if (centerData?.id) {
        payload.center_id = centerData.id;
      }
    }

    console.log('[DEBUG] /api/public/pre-registrations: starting insertion for', fullName);
    


    console.log('[DEBUG] /api/public/pre-registrations: using client', supabaseAdmin ? 'ADMIN' : 'PUBLIC');

    let insertPayload = payload;
    let inserted = null;
    let insertError = null;

    const executeInsert = async currentPayload =>
      client
        .from('pre_registrations')
        .insert(currentPayload)
        .select('id, selected_session_id')
        .single();

    ({ data: inserted, error: insertError } = await executeInsert(insertPayload));

    if (
      insertError &&
      insertError.code === 'PGRST204' &&
      typeof insertError.message === 'string' &&
      insertError.message.includes("'preferred_schedule' column")
    ) {
      console.warn('[Supabase Insert Warning] pre_registrations missing preferred_schedule, retrying without it.');
      const { preferred_schedule, ...fallbackPayload } = insertPayload;
      insertPayload = fallbackPayload;
      ({ data: inserted, error: insertError } = await executeInsert(insertPayload));
    }

    if (insertError) {
      console.error('[Supabase Insert Error] pre_registrations:', insertError);
      throw insertError;
    }

    if (!inserted?.id) {
      console.error('[Supabase Insert Error] pre_registrations returned no inserted row id.');
      throw new Error("La pre-inscription n'a pas pu etre confirmee dans la base de donnees.");
    }

    const { data: insertedVerification, error: verificationError } = await client
      .from('pre_registrations')
      .select('id, selected_session_id')
      .eq('id', inserted.id)
      .maybeSingle();

    if (verificationError) {
      console.error('[Supabase Verification Error] pre_registrations:', verificationError);
      throw verificationError;
    }

    if (!insertedVerification?.id) {
      console.error('[Supabase Verification Error] inserted pre_registration not found after insert:', inserted.id);
      throw new Error("La pre-inscription n'a pas ete retrouvee apres enregistrement. Veuillez reessayer.");
    }

    const [emailResult, whatsappResult] = await Promise.all([
      queueEmail({
        to: email,
        subject: 'Confirmation de pre-inscription ASTA',
        html: `<p>Bonjour ${fullName || 'Candidat(e)'},</p><p>Votre candidature ASTA a bien ete enregistree.</p><p>Pack: ${pack || '-'}<br/>Session: A attribuer ulterieurement</p>`,
      }),
      queueWhatsApp({
        phone,
        message: `Bonjour ${fullName}, votre pré-inscription ASTA pour le pack ${pack || '-'} a bien été reçue. Nous reviendrons vers vous rapidement.`,
      }),
    ]);

    const notifications = {
      email: buildNotificationStatus(emailResult, 'email'),
      whatsapp: buildNotificationStatus(whatsappResult, 'whatsapp'),
    };

    const degradedChannels = [notifications.email, notifications.whatsapp]
      .filter((item) => item.degraded)
      .map((item) => item.channel);

    res.status(201).json({
      ok: true,
      preRegistrationId: insertedVerification.id,
      selectedSessionId: insertedVerification.selected_session_id || null,
      selectedSessionName: inserted?.sessions?.name || null,
      notifications,
      warningMessage:
        degradedChannels.length > 0
          ? `Pre-inscription enregistree, mais notification non envoyee (${degradedChannels.join(', ')} non configure).`
          : null,
    });
  } catch (error) {
    console.error('[API Error] /api/public/pre-registrations:', error);
    res.status(500).json({
      ok: false,
      error: error?.message || 'Une erreur interne est survenue. Veuillez reessayer.',
      details: error?.details || null,
      code: error?.code || null,
    });
  }
});

app.post('/api/notifications/email/preinscription-confirmation', requirePublicNotificationAccess, async (_req, res) => {
  res.status(410).json({
    ok: false,
    error: 'Cette route publique a ete retiree. Utilisez /api/public/pre-registrations pour declencher la confirmation.',
  });
});

app.post('/api/notifications/email/preinscription-accepted', requireStaffNotificationAccess, async (req, res) => {
  try {
    const { fullName, email, pack, session } = req.body || {};
    const emailResult = assertNotificationReady(
      await queueEmail({
      to: email,
        subject: 'Votre pre-inscription ASTA a ete acceptee',
        html: `<p>Bonjour ${fullName || 'Candidat(e)'},</p><p>Excellente nouvelle: votre dossier est accepte.</p><p>Pack: ${pack || '-'}<br/>Session: ${session || '-'}</p>`,
      }),
      'Notification email'
    );
    res.status(202).json({ ok: true, notification: buildNotificationStatus(emailResult, 'email') });
  } catch (error) {
    res.status(503).json({ ok: false, error: String(error) });
  }
});

app.post('/api/notifications/email/payment-receipt', requireStaffNotificationAccess, async (req, res) => {
  try {
    const { studentName, email, amount, paymentMethod } = req.body || {};
    const emailResult = assertNotificationReady(
      await queueEmail({
        to: email,
        subject: 'Recu de paiement ASTA',
        html: `<p>Bonjour ${studentName || 'Apprenant(e)'},</p><p>Votre paiement de ${Number(amount || 0).toLocaleString()} FCFA a ete enregistre (${paymentMethod || 'cash'}).</p>`,
      }),
      'Recu de paiement email'
    );
    res.status(202).json({ ok: true, notification: buildNotificationStatus(emailResult, 'email') });
  } catch (error) {
    res.status(503).json({ ok: false, error: String(error) });
  }
});

app.post('/api/notifications/whatsapp/preinscription-confirmation', requirePublicNotificationAccess, async (_req, res) => {
  res.status(410).json({
    ok: false,
    error: 'Cette route publique a ete retiree. Utilisez /api/public/pre-registrations pour declencher la confirmation.',
  });
});

app.post('/api/notifications/whatsapp/preinscription-accepted', requireStaffNotificationAccess, async (req, res) => {
  try {
    const { fullName, phone } = req.body || {};
    const whatsappResult = assertNotificationReady(
      await queueWhatsApp({
        phone,
        message: `Bonjour ${fullName || ''}, excellente nouvelle: votre candidature ASTA a ete acceptee.`,
      }),
      'Notification WhatsApp'
    );
    res.status(202).json({ ok: true, notification: buildNotificationStatus(whatsappResult, 'whatsapp') });
  } catch (error) {
    res.status(503).json({ ok: false, error: String(error) });
  }
});

app.post('/api/notifications/whatsapp/payment-receipt', requireStaffNotificationAccess, async (req, res) => {
  try {
    const { studentName, phone, amount } = req.body || {};
    const whatsappResult = assertNotificationReady(
      await queueWhatsApp({
        phone,
        message: `Bonjour ${studentName || ''}, votre paiement de ${Number(amount || 0).toLocaleString()} FCFA a bien ete recu. Merci.`,
      }),
      'Recu de paiement WhatsApp'
    );
    res.status(202).json({ ok: true, notification: buildNotificationStatus(whatsappResult, 'whatsapp') });
  } catch (error) {
    res.status(503).json({ ok: false, error: String(error) });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email et mot de passe requis.' });
    return;
  }

  const account = get(`
    SELECT id, email, full_name AS fullName, role, password_hash AS passwordHash
    FROM accounts
    WHERE email = @email
  `, { email });

  if (!account || !verifyPassword(password, account.passwordHash)) {
    res.status(401).json({ error: 'Identifiants invalides.' });
    return;
  }

  const sessionId = crypto.randomBytes(32).toString('hex');
  sessions.set(sessionId, {
    accountId: String(account.id),
    email: account.email,
    name: account.fullName,
    role: account.role,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  setSessionCookie(res, sessionId);

  res.json({
    id: String(account.id),
    email: account.email,
    name: account.fullName,
    role: account.role,
  });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Session invalide.' });
    return;
  }
  res.json({
    id: req.auth.accountId,
    email: req.auth.email,
    name: req.auth.name,
    role: req.auth.role,
  });
});

app.post('/api/auth/logout', (req, res) => {
  if (req.auth?.sessionId) {
    sessions.delete(req.auth.sessionId);
  }
  clearSessionCookie(res);
  res.status(204).end();
});

app.post('/api/supabase/users/create', requireSupabaseAdminOrSecretary, async (req, res) => {
  try {
    if (!supabaseAdmin) {
      res.status(503).json({
        error: 'Serveur Supabase non configure.',
        details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env pour creer ou provisionner des comptes.',
      });
      return;
    }

    const { fullName, email, phone, role } = req.body || {};
    const normalizedRole = String(role || '').toLowerCase();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const normalizedName = String(fullName || '').trim();
    const normalizedPhone = String(phone || '').trim();
    const actorCenterId = req.supabaseAuth?.centerId || null;

    if (!normalizedName || !normalizedEmail) {
      res.status(400).json({ error: 'Nom complet et email obligatoires.' });
      return;
    }

    if (!['admin', 'secretary', 'trainer', 'student'].includes(normalizedRole)) {
      res.status(400).json({ error: 'Role invalide pour creation Auth.' });
      return;
    }

    if (req.supabaseAuth?.role !== 'admin' && ['admin', 'secretary'].includes(normalizedRole)) {
      res.status(403).json({ error: 'Seul un administrateur peut creer un administrateur ou une secretaire.' });
      return;
    }

    try {
      await ensureEmailAvailable(normalizedEmail);
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Email deja utilise.' });
      return;
    }

    let authUserId = null;
    let created = false;
    let message = 'Compte existant synchronise avec le profil ASTA.';

    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(normalizedEmail, {
      data: {
        full_name: normalizedName,
        phone: normalizedPhone || null,
        role: normalizedRole,
      },
    });

    if (!inviteError && inviteData?.user?.id) {
      authUserId = inviteData.user.id;
      created = true;
      message = 'Compte cree et invitation envoyee par email.';
    } else {
      const {
        data: listedUsers,
        error: listError,
      } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

      if (listError) {
        res.status(400).json({
          error: "Impossible de creer/inviter l'utilisateur.",
          details: inviteError?.message || listError.message,
        });
        return;
      }

      const existing = (listedUsers?.users || []).find(
        (entry) => String(entry.email || '').trim().toLowerCase() === normalizedEmail
      );

      if (existing?.id) {
        authUserId = existing.id;
      } else {
        const tempPassword = generateTempPassword(12);
        const { data: createdAuth, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
          email: normalizedEmail,
          password: tempPassword,
          email_confirm: false,
          user_metadata: {
            full_name: normalizedName,
            phone: normalizedPhone || null,
            role: normalizedRole,
          },
        });

        if (createAuthError || !createdAuth?.user?.id) {
          res.status(400).json({
            error: "Impossible de creer/inviter l'utilisateur.",
            details:
              inviteError?.message ||
              createAuthError?.message ||
              'Compte introuvable apres tentative de creation.',
          });
          return;
        }

        authUserId = createdAuth.user.id;
        created = true;
        message = 'Compte cree. Invitation email indisponible, creation directe effectuee.';
      }
    }

    const profilePayload = {
      id: authUserId,
      full_name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone || null,
      role: normalizedRole,
      is_active: true,
      updated_at: new Date().toISOString(),
      ...(actorCenterId ? { center_id: actorCenterId } : {}),
    };

    const { error: profileError } = await supabaseAdmin.from('profiles').upsert(profilePayload, { onConflict: 'id' });

    if (profileError) {
      res.status(400).json({
        error: 'Compte Auth cree, mais echec de synchronisation du profil.',
        details: profileError.message,
      });
      return;
    }

    if (normalizedRole === 'trainer') {
      const { data: trainerRow } = await supabaseAdmin
        .from('trainers')
        .select('id')
        .eq('profile_id', authUserId)
        .maybeSingle();

      if (!trainerRow) {
        await supabaseAdmin.from('trainers').insert({
          profile_id: authUserId,
          full_name: normalizedName,
          email: normalizedEmail,
          phone: normalizedPhone || null,
          is_active: true,
          ...(actorCenterId ? { center_id: actorCenterId } : {}),
        });
      }
    }

    res.status(created ? 201 : 200).json({
      ok: true,
      created,
      userId: authUserId,
      email: normalizedEmail,
      role: normalizedRole,
      message,
    });
  } catch (cause) {
    console.error('[api/supabase/users/create] unexpected failure', cause);
    res.status(500).json({
      error: "Impossible de creer/inviter l'utilisateur.",
      details: cause instanceof Error ? cause.message : 'Erreur serveur inattendue.',
    });
  }
});

app.post('/api/supabase/users/provision-credentials', requireSupabaseAdminOrSecretary, async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Serveur Supabase non configure pour creation Supabase Auth.',
      details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env puis redemarrez le serveur API.',
    });
    return;
  }

  const { userId, trainerId, password } = req.body || {};
  const normalizedUserId = String(userId || '').trim();
  const normalizedTrainerId = String(trainerId || '').trim();
  const generatedPassword = String(password || '').trim() || generateTempPassword(12);

  if (!normalizedUserId && !normalizedTrainerId) {
    res.status(400).json({ error: 'userId ou trainerId est obligatoire.' });
    return;
  }

  if (!normalizedUserId && normalizedTrainerId) {
    const { data: trainer, error: trainerError } = await supabaseAdmin
      .from('trainers')
      .select('id, profile_id, full_name, email, phone, specialty, is_active')
      .eq('id', normalizedTrainerId)
      .maybeSingle();

    if (trainerError || !trainer) {
      res.status(404).json({ error: 'Personnel introuvable.' });
      return;
    }

    if (!roleCanProvisionTarget(req.supabaseAuth?.role, 'trainer')) {
      res.status(403).json({ error: 'Seuls les comptes personnel et eleves peuvent etre actives.' });
      return;
    }

    const trainerEmail = normalizeEmail(trainer.email);
    if (!trainerEmail) {
      res.status(400).json({ error: "Ce membre du personnel n'a pas d'email. Ajoutez un email avant activation." });
      return;
    }

    try {
      await ensureEmailAvailable(trainerEmail, {
        trainerId: trainer.id,
        profileId: trainer.profile_id || undefined,
        authUserId: trainer.profile_id || undefined,
      });
    } catch (error) {
      res.status(409).json({ error: error instanceof Error ? error.message : 'Email deja utilise.' });
      return;
    }

    let authUserId = trainer.profile_id || null;
    let created = false;

    if (!authUserId) {
      const existingUsers = await listAuthUsersByEmail(trainerEmail);
      if (existingUsers[0]?.id) {
        authUserId = existingUsers[0].id;
      } else {
        const { data: createdAuth, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
          email: trainerEmail,
          password: generatedPassword,
          email_confirm: true,
          user_metadata: {
            full_name: trainer.full_name || trainerEmail,
            phone: trainer.phone || null,
            role: 'trainer',
          },
        });

        if (createAuthError || !createdAuth?.user?.id) {
          res.status(400).json({
            error: 'Impossible de creer le compte de connexion personnel.',
            details: createAuthError?.message || 'Erreur creation auth.',
          });
          return;
        }

        authUserId = createdAuth.user.id;
        created = true;
      }
    }

    const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
      password: generatedPassword,
      email: trainerEmail,
      email_confirm: true,
      user_metadata: {
        full_name: trainer.full_name || trainerEmail,
        phone: trainer.phone || null,
        role: 'trainer',
      },
    });

    if (authUpdateError) {
      res.status(400).json({
        error: 'Impossible de mettre a jour le compte de connexion personnel.',
        details: authUpdateError.message,
      });
      return;
    }

    const { error: profileSyncError } = await supabaseAdmin.from('profiles').upsert(
      {
        id: authUserId,
        full_name: trainer.full_name || trainerEmail,
        email: trainerEmail,
        phone: trainer.phone || null,
        role: 'trainer',
        is_active: Boolean(trainer.is_active),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (profileSyncError) {
      res.status(400).json({
        error: 'Compte cree mais profil ASTA non synchronise.',
        details: profileSyncError.message,
      });
      return;
    }

    const { error: trainerLinkError } = await supabaseAdmin
      .from('trainers')
      .update({ profile_id: authUserId, updated_at: new Date().toISOString() })
      .eq('id', normalizedTrainerId);

    if (trainerLinkError) {
      res.status(400).json({
        error: "Impossible de lier le personnel au compte de connexion.",
        details: trainerLinkError.message,
      });
      return;
    }

    res.status(200).json({
      ok: true,
      created,
      userId: authUserId,
      trainerId: normalizedTrainerId,
      email: trainerEmail,
      password: generatedPassword,
    });
    return;
  }

  // 1. Fetch the profile
  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, full_name, email, phone, role')
    .eq('id', normalizedUserId)
    .maybeSingle();

  if (profileError || !profile) {
    res.status(404).json({ error: 'Profil introuvable.' });
    return;
  }

  if (!roleCanProvisionTarget(req.supabaseAuth?.role, profile.role)) {
    res.status(403).json({ error: 'Seuls les comptes personnel et eleve peuvent etre actives par admin/secretaire.' });
    return;
  }

  const userEmail = String(profile.email || '').trim().toLowerCase();
  if (!userEmail) {
    res.status(400).json({ error: "Cet utilisateur n'a pas d'email." });
    return;
  }

  try {
    await ensureEmailAvailable(userEmail, {
      profileId: normalizedUserId,
      authUserId: normalizedUserId,
    });
  } catch (error) {
    res.status(409).json({ error: error instanceof Error ? error.message : 'Email deja utilise.' });
    return;
  }

  // 2. Update Auth password
  const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(normalizedUserId, {
    password: generatedPassword,
    email_confirm: true,
    user_metadata: {
      full_name: profile.full_name || userEmail,
      phone: profile.phone || null,
      role: profile.role,
    },
  });

  if (authUpdateError) {
    // If update fails, maybe the user doesn't exist in Auth yet? (unlikely if they have a profile ID, but possible if manually created in DB)
    res.status(400).json({
      error: 'Impossible de mettre a jour le mot de passe.',
      details: authUpdateError.message,
    });
    return;
  }

  res.status(200).json({
    ok: true,
    userId: normalizedUserId,
    email: userEmail,
    password: generatedPassword,
  });
});

app.post('/api/supabase/students/provision-account', requireSupabaseAdminOrSecretary, async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({
      error: 'Serveur Supabase non configure pour creation Supabase Auth.',
      details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env puis redemarrez le serveur API.',
    });
    return;
  }

  const { studentId, password } = req.body || {};
  const normalizedStudentId = String(studentId || '').trim();
  const generatedPassword = String(password || '').trim() || generateTempPassword(12);

  if (!normalizedStudentId) {
    res.status(400).json({ error: 'studentId est obligatoire.' });
    return;
  }

  if (generatedPassword.length < 8) {
    res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caracteres.' });
    return;
  }

  const { data: student, error: studentError } = await supabaseAdmin
    .from('students')
    .select('id, full_name, email, phone, profile_id')
    .eq('id', normalizedStudentId)
    .maybeSingle();

  if (studentError || !student) {
    res.status(404).json({ error: 'Eleve introuvable.' });
    return;
  }

  const studentEmail = String(student.email || '').trim().toLowerCase();
  if (!studentEmail) {
    res.status(400).json({ error: "Cet eleve n'a pas d'email. Ajoutez un email avant de generer son compte." });
    return;
  }

  try {
    await ensureEmailAvailable(studentEmail, {
      studentId: normalizedStudentId,
      profileId: student.profile_id || undefined,
      authUserId: student.profile_id || undefined,
    });
  } catch (error) {
    res.status(409).json({ error: error instanceof Error ? error.message : 'Email deja utilise.' });
    return;
  }

  let authUserId = student.profile_id || null;
  let created = false;

  if (!authUserId) {
    const {
      data: listedUsers,
      error: listError,
    } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });

    if (listError) {
      res.status(400).json({ error: 'Impossible de verifier les comptes existants.', details: listError.message });
      return;
    }

    const existing = (listedUsers?.users || []).find(
      (entry) => String(entry.email || '').trim().toLowerCase() === studentEmail
    );

    if (existing?.id) {
      authUserId = existing.id;
    } else {
      const { data: createdAuth, error: createAuthError } = await supabaseAdmin.auth.admin.createUser({
        email: studentEmail,
        password: generatedPassword,
        email_confirm: true,
        user_metadata: {
          full_name: student.full_name || studentEmail,
          phone: student.phone || null,
          role: 'student',
        },
      });

      if (createAuthError || !createdAuth?.user?.id) {
        res.status(400).json({
          error: 'Impossible de creer le compte de connexion eleve.',
          details: createAuthError?.message || 'Erreur creation auth.',
        });
        return;
      }

      authUserId = createdAuth.user.id;
      created = true;
    }
  }

  const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
    password: generatedPassword,
    email_confirm: true,
    user_metadata: {
      full_name: student.full_name || studentEmail,
      phone: student.phone || null,
      role: 'student',
    },
  });

  if (authUpdateError) {
    res.status(400).json({
      error: 'Compte detecte, mais impossible de mettre a jour le mot de passe.',
      details: authUpdateError.message,
    });
    return;
  }

  const { error: profileError } = await supabaseAdmin.from('profiles').upsert(
    {
      id: authUserId,
      full_name: student.full_name || studentEmail,
      email: studentEmail,
      phone: student.phone || null,
      role: 'student',
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );

  if (profileError) {
    res.status(400).json({ error: 'Compte cree mais profil ASTA non synchronise.', details: profileError.message });
    return;
  }

  const { error: studentLinkError } = await supabaseAdmin
    .from('students')
    .update({ profile_id: authUserId, updated_at: new Date().toISOString() })
    .eq('id', normalizedStudentId);

  if (studentLinkError) {
    res.status(400).json({ error: "Impossible de lier l'eleve au compte Auth.", details: studentLinkError.message });
    return;
  }

  res.status(200).json({
    ok: true,
    created,
    userId: authUserId,
    studentId: normalizedStudentId,
    email: studentEmail,
    password: generatedPassword,
  });
});

app.post('/api/supabase/users/admin-update', (req, res) => {
  void requireSupabaseRole(['admin'], req, res, async () => {
    if (!supabaseAdmin) {
      res.status(503).json({
        error: 'Serveur Supabase non configure.',
        details: 'Ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env pour modifier et synchroniser les comptes.',
      });
      return;
    }

    const {
      targetType,
      targetId,
      fullName,
      email,
      phone,
      role,
      formation,
      status,
      confirmPassword,
      newPassword,
    } = req.body || {};

    const normalizedTargetType = String(targetType || '').trim().toLowerCase();
    const normalizedTargetId = String(targetId || '').trim();
    const normalizedName = String(fullName || '').trim();
    const normalizedEmail = normalizeEmail(email);
    const normalizedPhone = normalizePhone(phone);
    const normalizedRole = String(role || '').trim().toLowerCase();
    const normalizedFormation = String(formation || '').trim() || null;
    const isActive = status !== 'inactive';
    const updatedAt = new Date().toISOString();

    if (!['profile', 'student', 'trainer'].includes(normalizedTargetType)) {
      res.status(400).json({ error: 'targetType invalide.' });
      return;
    }

    if (!normalizedTargetId) {
      res.status(400).json({ error: 'targetId est obligatoire.' });
      return;
    }

    if (!normalizedName) {
      res.status(400).json({ error: 'Le nom complet est obligatoire.' });
      return;
    }

    if (!normalizedEmail) {
      res.status(400).json({ error: "L'email utilisateur est obligatoire." });
      return;
    }

    try {
      await requireAdminPasswordConfirmation(req, String(confirmPassword || ''));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Confirmation administrateur invalide.';
      res.status(message.includes('Seul un administrateur') ? 403 : 401).json({ error: message });
      return;
    }

    try {
      if (normalizedTargetType === 'profile') {
        const { data: profile, error: profileError } = await supabaseAdmin
          .from('profiles')
          .select('id, role, full_name, email, phone')
          .eq('id', normalizedTargetId)
          .maybeSingle();

        if (profileError || !profile) {
          res.status(404).json({ error: 'Profil utilisateur introuvable.' });
          return;
        }

        const { data: linkedTrainer } = await supabaseAdmin
          .from('trainers')
          .select('id, specialty')
          .eq('profile_id', profile.id)
          .maybeSingle();

        const { data: linkedStudent } = await supabaseAdmin
          .from('students')
          .select('id, profession')
          .eq('profile_id', profile.id)
          .maybeSingle();

        const nextRole = normalizedRole || profile.role;
        if (!['admin', 'secretary', 'trainer', 'student'].includes(nextRole)) {
          res.status(400).json({ error: 'Role utilisateur invalide.' });
          return;
        }

        await ensureEmailAvailable(normalizedEmail, {
          profileId: profile.id,
          authUserId: profile.id,
          trainerId: linkedTrainer?.id || undefined,
          studentId: linkedStudent?.id || undefined,
        });

        const { error: updateProfileError } = await supabaseAdmin
          .from('profiles')
          .update({
            full_name: normalizedName,
            email: normalizedEmail,
            phone: normalizedPhone,
            role: nextRole,
            is_active: isActive,
            updated_at: updatedAt,
          })
          .eq('id', profile.id);

        if (updateProfileError) {
          res.status(400).json({ error: 'Impossible de mettre a jour le profil.', details: updateProfileError.message });
          return;
        }

        if (linkedTrainer || nextRole === 'trainer') {
          const trainerPayload = {
            profile_id: profile.id,
            full_name: normalizedName,
            email: normalizedEmail,
            phone: normalizedPhone,
            specialty: normalizedFormation || linkedTrainer?.specialty || null,
            is_active: nextRole === 'trainer' ? isActive : false,
            updated_at: updatedAt,
          };

          if (linkedTrainer?.id) {
            const { error: updateTrainerError } = await supabaseAdmin
              .from('trainers')
              .update(trainerPayload)
              .eq('id', linkedTrainer.id);

            if (updateTrainerError) {
              res.status(400).json({
                error: 'Profil principal mis a jour, mais impossible de synchroniser la fiche personnel.',
                details: updateTrainerError.message,
              });
              return;
            }
          } else {
            const { error: insertTrainerError } = await supabaseAdmin.from('trainers').insert({
              ...trainerPayload,
              created_at: updatedAt,
            });

            if (insertTrainerError) {
              res.status(400).json({
                error: 'Profil principal mis a jour, mais impossible de creer la fiche personnel.',
                details: insertTrainerError.message,
              });
              return;
            }
          }
        }

        if (linkedStudent?.id) {
          const { error: updateStudentError } = await supabaseAdmin
            .from('students')
            .update({
              full_name: normalizedName,
              email: normalizedEmail,
              phone: normalizedPhone,
              profession: normalizedFormation || linkedStudent.profession || null,
              status: isActive ? 'active' : 'suspended',
              updated_at: updatedAt,
            })
            .eq('id', linkedStudent.id);

          if (updateStudentError) {
            res.status(400).json({
              error: "Profil principal mis a jour, mais impossible de synchroniser la fiche eleve.",
              details: updateStudentError.message,
            });
            return;
          }
        }

        const authUpdatePayload = {
          email: normalizedEmail,
          email_confirm: true,
          user_metadata: {
            full_name: normalizedName,
            phone: normalizedPhone,
            role: nextRole,
          },
        };

        if (newPassword && req.supabaseAuth?.isSuperadmin) {
          authUpdatePayload.password = String(newPassword).trim();
        }

        const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(profile.id, authUpdatePayload);

        if (authUpdateError) {
          res.status(400).json({
            error: 'Profil ASTA mis a jour, mais impossible de synchroniser le compte de connexion.',
            details: authUpdateError.message,
          });
          return;
        }

        res.status(200).json({
          ok: true,
          targetType: 'profile',
          targetId: profile.id,
          email: normalizedEmail,
          role: nextRole,
        });
        return;
      }

      if (normalizedTargetType === 'student') {
        const { data: student, error: studentError } = await supabaseAdmin
          .from('students')
          .select('id, profile_id, profession')
          .eq('id', normalizedTargetId)
          .maybeSingle();

        if (studentError || !student) {
          res.status(404).json({ error: 'Eleve introuvable.' });
          return;
        }

        await ensureEmailAvailable(normalizedEmail, {
          studentId: student.id,
          profileId: student.profile_id || undefined,
          authUserId: student.profile_id || undefined,
        });

        const { error: updateStudentError } = await supabaseAdmin
          .from('students')
          .update({
            full_name: normalizedName,
            email: normalizedEmail,
            phone: normalizedPhone,
            profession: normalizedFormation || student.profession || null,
            status: isActive ? 'active' : 'suspended',
            updated_at: updatedAt,
          })
          .eq('id', student.id);

        if (updateStudentError) {
          res.status(400).json({ error: "Impossible de mettre a jour la fiche eleve.", details: updateStudentError.message });
          return;
        }

        if (student.profile_id) {
          const { error: updateProfileError } = await supabaseAdmin
            .from('profiles')
            .update({
              full_name: normalizedName,
              email: normalizedEmail,
              phone: normalizedPhone,
              role: 'student',
              is_active: isActive,
              updated_at: updatedAt,
            })
            .eq('id', student.profile_id);

          if (updateProfileError) {
            res.status(400).json({
              error: "Fiche eleve mise a jour, mais impossible de synchroniser le profil de connexion.",
              details: updateProfileError.message,
            });
            return;
          }

          const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(student.profile_id, {
            email: normalizedEmail,
            email_confirm: true,
            user_metadata: {
              full_name: normalizedName,
              phone: normalizedPhone,
              role: 'student',
            },
          });

          if (authUpdateError) {
            res.status(400).json({
              error: "Fiche eleve mise a jour, mais impossible de synchroniser le compte de connexion.",
              details: authUpdateError.message,
            });
            return;
          }
        }

        res.status(200).json({
          ok: true,
          targetType: 'student',
          targetId: student.id,
          email: normalizedEmail,
          role: 'student',
        });
        return;
      }

      const { data: trainer, error: trainerError } = await supabaseAdmin
        .from('trainers')
        .select('id, profile_id, specialty')
        .eq('id', normalizedTargetId)
        .maybeSingle();

      if (trainerError || !trainer) {
        res.status(404).json({ error: 'Membre du personnel introuvable.' });
        return;
      }

      await ensureEmailAvailable(normalizedEmail, {
        trainerId: trainer.id,
        profileId: trainer.profile_id || undefined,
        authUserId: trainer.profile_id || undefined,
      });

      const { error: updateTrainerError } = await supabaseAdmin
        .from('trainers')
        .update({
          full_name: normalizedName,
          email: normalizedEmail,
          phone: normalizedPhone,
          specialty: normalizedFormation || trainer.specialty || null,
          is_active: isActive,
          updated_at: updatedAt,
        })
        .eq('id', trainer.id);

      if (updateTrainerError) {
        res.status(400).json({ error: 'Impossible de mettre a jour la fiche personnel.', details: updateTrainerError.message });
        return;
      }

      if (trainer.profile_id) {
        const { error: updateProfileError } = await supabaseAdmin
          .from('profiles')
          .update({
            full_name: normalizedName,
            email: normalizedEmail,
            phone: normalizedPhone,
            role: 'trainer',
            is_active: isActive,
            updated_at: updatedAt,
          })
          .eq('id', trainer.profile_id);

        if (updateProfileError) {
          res.status(400).json({
            error: 'Fiche personnel mise a jour, mais impossible de synchroniser le profil ASTA.',
            details: updateProfileError.message,
          });
          return;
        }

        const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(trainer.profile_id, {
          email: normalizedEmail,
          email_confirm: true,
          user_metadata: {
            full_name: normalizedName,
            phone: normalizedPhone,
            role: 'trainer',
          },
        });

        if (authUpdateError) {
          res.status(400).json({
            error: 'Fiche personnel mise a jour, mais impossible de synchroniser le compte de connexion.',
            details: authUpdateError.message,
          });
          return;
        }
      }

      res.status(200).json({
        ok: true,
        targetType: 'trainer',
        targetId: trainer.id,
        email: normalizedEmail,
        role: 'trainer',
      });
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Impossible de modifier ce profil utilisateur.',
      });
    }
  });
});

function ensureInternshipRow(userId) {
  const existing = get(`
    SELECT *
    FROM internship_eligibility
    WHERE user_id = @user_id
  `, { user_id: userId });

  if (existing) {
    return existing;
  }

  run(`
    INSERT INTO internship_eligibility (user_id, approved_by_trainer, approved_by_admin, status)
    VALUES (@user_id, 0, 0, 'pending')
  `, { user_id: userId });

  return get(`
    SELECT *
    FROM internship_eligibility
    WHERE user_id = @user_id
  `, { user_id: userId });
}

function appendInternshipHistory(userId, actionByRole, actionByName, actionType, comment = null) {
  run(`
    INSERT INTO internship_validation_history (user_id, action_by_role, action_by_name, action_type, comment)
    VALUES (@user_id, @action_by_role, @action_by_name, @action_type, @comment)
  `, {
    user_id: userId,
    action_by_role: actionByRole,
    action_by_name: actionByName,
    action_type: actionType,
    comment,
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    database: 'sqlite',
    file: 'data/asta-academy.db',
  });
});

app.get('/api/accounts', requireSupabaseAuth(ADMIN_ROLES), (_req, res) => {
  const accounts = all(`
    SELECT id, email, full_name AS fullName, role, avatar_url AS avatarUrl, created_at AS createdAt
    FROM accounts
    ORDER BY id ASC
  `);
  res.json(accounts);
});

app.post('/api/accounts', requireSupabaseAuth(ADMIN_ROLES), (req, res) => {
  const { email, password, fullName, role, avatarUrl = null } = req.body;
  if (!email || !password || !fullName || !role) {
    res.status(400).json({ error: 'email, password, fullName and role are required.' });
    return;
  }
  if (String(password).length < 8) {
    res.status(400).json({ error: 'Le mot de passe doit contenir au moins 8 caracteres.' });
    return;
  }

  try {
    const result = run(`
      INSERT INTO accounts (email, password_hash, full_name, role, avatar_url)
      VALUES (@email, @password_hash, @full_name, @role, @avatar_url)
    `, {
      email,
      password_hash: hashPassword(String(password)),
      full_name: fullName,
      role,
      avatar_url: avatarUrl,
    });

    const account = get(`
      SELECT id, email, full_name AS fullName, role, avatar_url AS avatarUrl, created_at AS createdAt
      FROM accounts
      WHERE id = @id
    `, { id: result.lastInsertRowid });

    res.status(201).json(account);
  } catch (error) {
    res.status(409).json({ error: 'Unable to create account.', details: String(error) });
  }
});

app.get('/api/pre-registrations', requireSupabaseAuth(['admin', 'secretary']), (_req, res) => {
  const rows = all(`
    SELECT *
    FROM pre_registrations
    ORDER BY submitted_at DESC
  `);
  res.json(rows.map(mapPreRegistration));
});

app.post('/api/pre-registrations', requireSupabaseAuth(['admin', 'secretary']), (req, res) => {
  const {
    fullName,
    email,
    phone,
    socialStatus,
    city,
    neighborhood,
    pack,
    softwareUsed = [],
    preferredSchedule,
    session,
    documentUrl = null,
  } = req.body;

  if (!fullName || !email || !phone || !socialStatus || !city || !neighborhood || !pack || !preferredSchedule || !session) {
    res.status(400).json({ error: 'Missing required pre-registration fields.' });
    return;
  }

  const result = run(`
    INSERT INTO pre_registrations (
      full_name, email, phone, social_status, city, neighborhood, pack,
      software_used, preferred_schedule, session_label, document_url, status
    ) VALUES (
      @full_name, @email, @phone, @social_status, @city, @neighborhood, @pack,
      @software_used, @preferred_schedule, @session_label, @document_url, 'pending'
    )
  `, {
    full_name: fullName,
    email,
    phone,
    social_status: socialStatus,
    city,
    neighborhood,
    pack,
    software_used: JSON.stringify(softwareUsed),
    preferred_schedule: preferredSchedule,
    session_label: session,
    document_url: documentUrl,
  });

  const row = get('SELECT * FROM pre_registrations WHERE id = @id', { id: result.lastInsertRowid });
  res.status(201).json(mapPreRegistration(row));
});

app.patch('/api/pre-registrations/:id/status', requireSupabaseAuth(ADMIN_ROLES), (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body;

  if (!['pending', 'validated', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  run('UPDATE pre_registrations SET status = @status WHERE id = @id', { id, status });
  const row = get('SELECT * FROM pre_registrations WHERE id = @id', { id });
  if (!row) {
    res.status(404).json({ error: 'Pre-registration not found.' });
    return;
  }

  res.json(mapPreRegistration(row));
});

app.get('/api/registrations', requireSupabaseAuth(REGISTRATION_VIEW_ROLES), (_req, res) => {
  const registrations = all('SELECT student_code FROM registrations ORDER BY id ASC')
    .map((row) => fetchRegistrationByCode(row.student_code));
  res.json(registrations);
});

app.post('/api/registrations/:studentCode/pay-registration', requireSupabaseAuth(REGISTRATION_MANAGE_ROLES), (req, res) => {
  const studentCode = req.params.studentCode;
  const registration = get('SELECT * FROM registrations WHERE student_code = @student_code', { student_code: studentCode });
  if (!registration) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }

  const paidAt = new Date().toISOString();
  const receiptId = `REC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

  run(`
    UPDATE registrations
    SET registration_status = 'paid',
        payment_date = @payment_date,
        receipt_id = @receipt_id,
        validation_date = @validation_date,
        updated_at = CURRENT_TIMESTAMP
    WHERE student_code = @student_code
  `, {
    payment_date: paidAt.split('T')[0],
    receipt_id: receiptId,
    validation_date: paidAt,
    student_code: studentCode,
  });

  run(`
    INSERT INTO payment_history (registration_id, payment_type, amount, payment_method, paid_at)
    VALUES (@registration_id, 'registration', @amount, @payment_method, @paid_at)
  `, {
    registration_id: registration.id,
    amount: registration.registration_fee,
    payment_method: req.body.method || 'Especes',
    paid_at: paidAt,
  });

  res.json(fetchRegistrationByCode(studentCode));
});

app.post('/api/registrations/:studentCode/pay-tuition', requireSupabaseAuth(REGISTRATION_MANAGE_ROLES), (req, res) => {
  const studentCode = req.params.studentCode;
  const { amount, method = 'Especes' } = req.body;
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    res.status(400).json({ error: 'A valid amount is required.' });
    return;
  }

  const registration = get('SELECT * FROM registrations WHERE student_code = @student_code', { student_code: studentCode });
  if (!registration) {
    res.status(404).json({ error: 'Registration not found.' });
    return;
  }

  const paidAt = new Date().toISOString();
  const updatedTotal = Number(registration.total_tuition_paid || 0) + numericAmount;

  db.exec('BEGIN');
  try {
    run(`
      UPDATE registrations
      SET total_tuition_paid = @total_tuition_paid,
          updated_at = CURRENT_TIMESTAMP
      WHERE student_code = @student_code
    `, {
      total_tuition_paid: updatedTotal,
      student_code: studentCode,
    });

    run(`
      INSERT INTO payment_history (registration_id, payment_type, amount, payment_method, paid_at)
      VALUES (@registration_id, 'tuition', @amount, @payment_method, @paid_at)
    `, {
      registration_id: registration.id,
      amount: numericAmount,
      payment_method: method,
      paid_at: paidAt,
    });

    const deadlines = all(`
      SELECT *
      FROM payment_deadlines
      WHERE registration_id = @registration_id
      ORDER BY due_date ASC
    `, { registration_id: registration.id });

    let remaining = updatedTotal;
    let nextMonth = deadlines.length;

    deadlines.forEach((deadline, index) => {
      let status = 'pending';
      if (remaining >= deadline.amount) {
        status = 'paid';
        remaining -= deadline.amount;
      } else if (remaining > 0) {
        status = 'partial';
        remaining = 0;
        nextMonth = Math.min(nextMonth, index + 1);
      } else {
        nextMonth = Math.min(nextMonth, index + 1);
      }

      run('UPDATE payment_deadlines SET status = @status WHERE id = @id', { id: deadline.id, status });
    });

    const hasOpenDeadline = deadlines.some((deadline) => {
      const refreshed = get('SELECT status FROM payment_deadlines WHERE id = @id', { id: deadline.id });
      return refreshed.status !== 'paid';
    });

    run(`
      UPDATE registrations
      SET current_month = @current_month
      WHERE student_code = @student_code
    `, {
      current_month: hasOpenDeadline ? nextMonth : deadlines.length,
      student_code: studentCode,
    });

    db.exec('COMMIT');
    res.json(fetchRegistrationByCode(studentCode));
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Unable to register tuition payment.', details: String(error) });
  }
});

app.get('/api/attendance/staff', requireSupabaseAuth(['admin', 'secretary', 'trainer']), (req, res) => {
  const attendanceDate = req.query.date || new Date().toISOString().split('T')[0];
  const rows = all(`
    SELECT
      staff_code AS id,
      staff_name AS name,
      status,
      arrival_time AS arrivalTime,
      departure_time AS departureTime,
      observations
    FROM staff_attendance
    WHERE attendance_date = @attendance_date
    ORDER BY staff_name ASC
  `, { attendance_date: attendanceDate });
  res.json(rows);
});

app.put('/api/attendance/staff/:staffCode', requireSupabaseAuth(['admin', 'secretary', 'trainer']), (req, res) => {
  const attendanceDate = req.body.date || new Date().toISOString().split('T')[0];
  const existing = get(`
    SELECT id
    FROM staff_attendance
    WHERE staff_code = @staff_code AND attendance_date = @attendance_date
  `, {
    staff_code: req.params.staffCode,
    attendance_date: attendanceDate,
  });

  if (!existing) {
    run(`
      INSERT INTO staff_attendance (
        staff_code, staff_name, attendance_date, status, arrival_time, departure_time, observations
      ) VALUES (
        @staff_code, @staff_name, @attendance_date, @status, @arrival_time, @departure_time, @observations
      )
    `, {
      staff_code: req.params.staffCode,
      staff_name: req.body.name || req.params.staffCode,
      attendance_date: attendanceDate,
      status: req.body.status || 'present',
      arrival_time: req.body.arrivalTime || null,
      departure_time: req.body.departureTime || null,
      observations: req.body.observations || null,
    });
  } else {
    run(`
      UPDATE staff_attendance
      SET staff_name = @staff_name,
          status = @status,
          arrival_time = @arrival_time,
          departure_time = @departure_time,
          observations = @observations
      WHERE id = @id
    `, {
      id: existing.id,
      staff_name: req.body.name || req.params.staffCode,
      status: req.body.status || 'present',
      arrival_time: req.body.arrivalTime || null,
      departure_time: req.body.departureTime || null,
      observations: req.body.observations || null,
    });
  }

  res.json({ ok: true });
});

app.get('/api/attendance/students', requireSupabaseAuth(['admin', 'secretary', 'trainer']), (req, res) => {
  const attendanceDate = req.query.date || new Date().toISOString().split('T')[0];
  const sessionCode = req.query.sessionCode || 's1';

  const rows = all(`
    SELECT student_code AS studentCode, is_present AS isPresent
    FROM student_attendance
    WHERE session_code = @session_code AND attendance_date = @attendance_date
    ORDER BY student_code ASC
  `, {
    session_code: sessionCode,
    attendance_date: attendanceDate,
  });

  res.json(rows.map((row) => ({ ...row, isPresent: Boolean(row.isPresent) })));
});

app.put('/api/attendance/students', requireSupabaseAuth(['admin', 'secretary', 'trainer']), (req, res) => {
  const { sessionCode = 's1', studentCode, date, isPresent } = req.body;
  if (!studentCode || !date || typeof isPresent !== 'boolean') {
    res.status(400).json({ error: 'sessionCode, studentCode, date and isPresent are required.' });
    return;
  }

  run(`
    INSERT INTO student_attendance (session_code, student_code, attendance_date, is_present)
    VALUES (@session_code, @student_code, @attendance_date, @is_present)
    ON CONFLICT(session_code, student_code, attendance_date)
    DO UPDATE SET is_present = excluded.is_present
  `, {
    session_code: sessionCode,
    student_code: studentCode,
    attendance_date: date,
    is_present: isPresent ? 1 : 0,
  });

  res.json({ ok: true });
});

app.get('/api/ratings', requireSupabaseAuth(RATING_ROLES), (_req, res) => {
  const ratings = all(`
    SELECT
      id,
      from_code AS fromId,
      to_code AS toId,
      rating_type AS type,
      criteria_json AS criteria,
      comment,
      rating_date AS date
    FROM ratings
    ORDER BY rating_date DESC
  `).map((row) => ({
    ...row,
    criteria: JSON.parse(row.criteria || '{}'),
  }));

  res.json(ratings);
});

app.post('/api/ratings', requireSupabaseAuth(RATING_ROLES), (req, res) => {
  const actorId = req.supabaseAuth?.userId;
  if (!actorId) {
    res.status(401).json({ error: 'Auth required.' });
    return;
  }
  const { toId, type, criteria, comment = null } = req.body;
  if (!toId || !type || !criteria) {
    res.status(400).json({ error: 'toId, type and criteria are required.' });
    return;
  }

  const result = run(`
    INSERT INTO ratings (from_code, to_code, rating_type, criteria_json, comment)
    VALUES (@from_code, @to_code, @rating_type, @criteria_json, @comment)
  `, {
    from_code: actorId,
    to_code: toId,
    rating_type: type,
    criteria_json: JSON.stringify(criteria),
    comment,
  });

  const rating = get(`
    SELECT
      id,
      from_code AS fromId,
      to_code AS toId,
      rating_type AS type,
      criteria_json AS criteria,
      comment,
      rating_date AS date
    FROM ratings
    WHERE id = @id
  `, { id: result.lastInsertRowid });

  res.status(201).json({ ...rating, criteria: JSON.parse(rating.criteria || '{}') });
});

app.get('/api/agencies', requireSupabaseAuth(STAGE_ROLES), (_req, res) => {
  res.json(fetchAgencies());
});

app.post('/api/agencies', requireSupabaseAuth(ADMIN_ROLES), (req, res) => {
  const { name, address, phone, email, description = '' } = req.body;
  const availableSlotsRaw = req.body.availableSlots ?? req.body.available_slots;
  const numericSlots = Number(availableSlotsRaw);

  if (!name || !address || !phone || !email || !Number.isInteger(numericSlots) || numericSlots < 0) {
    res.status(400).json({ error: 'Invalid agency payload.' });
    return;
  }

  const result = run(`
    INSERT INTO agencies (name, address, phone, email, description, available_slots)
    VALUES (@name, @address, @phone, @email, @description, @available_slots)
  `, {
    name,
    address,
    phone,
    email,
    description,
    available_slots: numericSlots,
  });

  const agency = get(`
    SELECT id, name, address, phone, email, description, available_slots, created_at
    FROM agencies
    WHERE id = @id
  `, { id: result.lastInsertRowid });

  res.status(201).json(mapAgency(agency));
});

app.put('/api/agencies/:id', requireSupabaseAuth(ADMIN_ROLES), (req, res) => {
  const agencyId = Number(req.params.id);
  const { name, address, phone, email, description = '' } = req.body;
  const availableSlotsRaw = req.body.availableSlots ?? req.body.available_slots;
  const numericSlots = Number(availableSlotsRaw);

  if (!name || !address || !phone || !email || !Number.isInteger(numericSlots) || numericSlots < 0) {
    res.status(400).json({ error: 'Invalid agency payload.' });
    return;
  }

  const existing = get('SELECT id FROM agencies WHERE id = @id', { id: agencyId });
  if (!existing) {
    res.status(404).json({ error: 'Agency not found.' });
    return;
  }

  run(`
    UPDATE agencies
    SET name = @name,
        address = @address,
        phone = @phone,
        email = @email,
        description = @description,
        available_slots = @available_slots
    WHERE id = @id
  `, {
    id: agencyId,
    name,
    address,
    phone,
    email,
    description,
    available_slots: numericSlots,
  });

  const agency = get(`
    SELECT id, name, address, phone, email, description, available_slots, created_at
    FROM agencies
    WHERE id = @id
  `, { id: agencyId });

  res.json(mapAgency(agency));
});

app.delete('/api/agencies/:id', requireSupabaseAuth(ADMIN_ROLES), (req, res) => {
  const agencyId = Number(req.params.id);
  const agency = get('SELECT id FROM agencies WHERE id = @id', { id: agencyId });
  if (!agency) {
    res.status(404).json({ error: 'Agency not found.' });
    return;
  }

  const linkedEligibility = get(`
    SELECT id
    FROM internship_eligibility
    WHERE recommended_agency_id = @agency_id
    LIMIT 1
  `, { agency_id: agencyId });

  if (linkedEligibility) {
    res.status(409).json({ error: 'Agency is already assigned to an internship workflow.' });
    return;
  }

  run('DELETE FROM agencies WHERE id = @id', { id: agencyId });
  res.status(204).end();
});

app.get('/api/internships/eligibility', requireSupabaseAuth(STAGE_ROLES), (_req, res) => {
  res.json(fetchInternshipEligibility());
});

app.get('/api/internships/history', requireSupabaseAuth(STAGE_ROLES), (_req, res) => {
  res.json(fetchInternshipHistory());
});

app.patch('/api/internships/eligibility/:userId/trainer-review', requireSupabaseAuth(['personnel']), (req, res) => {
  const userId = req.params.userId;
  const { approved, actionByName = 'Personnel ASTA', comment = null } = req.body;
  const registration = get('SELECT student_code FROM registrations WHERE student_code = @student_code', { student_code: userId });

  if (!registration) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const approvedFlag = Boolean(approved);

  db.exec('BEGIN');
  try {
    ensureInternshipRow(userId);
    run(`
      UPDATE internship_eligibility
      SET approved_by_trainer = @approved_by_trainer,
          approved_by_admin = CASE WHEN @approved_by_trainer = 1 THEN approved_by_admin ELSE 0 END,
          status = @status,
          trainer_comment = @trainer_comment,
          admin_comment = CASE WHEN @approved_by_trainer = 1 THEN admin_comment ELSE NULL END,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = @user_id
    `, {
      user_id: userId,
      approved_by_trainer: approvedFlag ? 1 : 0,
      status: approvedFlag ? 'pending' : 'rejected',
      trainer_comment: comment,
    });

    appendInternshipHistory(
      userId,
      'personnel',
      actionByName,
      approvedFlag ? 'trainer_approved' : 'trainer_rejected',
      comment
    );

    db.exec('COMMIT');
    const updated = fetchInternshipEligibility().find((item) => item.userId === userId);
    res.json(updated);
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Unable to update trainer review.', details: String(error) });
  }
});

app.patch('/api/internships/eligibility/:userId/admin-review', requireSupabaseAuth(ADMIN_ROLES), (req, res) => {
  const userId = req.params.userId;
  const { approved, actionByName = 'Administration ASTA', comment = null, recommendedAgencyId = null } = req.body;
  const registration = get(`
    SELECT id, account_id
    FROM registrations
    WHERE student_code = @student_code
  `, { student_code: userId });

  if (!registration) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const eligibility = ensureInternshipRow(userId);
  if (!eligibility.approved_by_trainer) {
    res.status(409).json({ error: 'Trainer approval is required before final validation.' });
    return;
  }

  const approvedFlag = Boolean(approved);
  const agencyId = recommendedAgencyId == null || recommendedAgencyId === '' ? null : Number(recommendedAgencyId);

  if (agencyId !== null) {
    const agency = get('SELECT id, available_slots FROM agencies WHERE id = @id', { id: agencyId });
    if (!agency) {
      res.status(404).json({ error: 'Agency not found.' });
      return;
    }
    if (approvedFlag && agency.available_slots <= 0) {
      res.status(409).json({ error: 'No available slots remain for this agency.' });
      return;
    }
  }

  db.exec('BEGIN');
  try {
    run(`
      UPDATE internship_eligibility
      SET approved_by_admin = @approved_by_admin,
          status = @status,
          admin_comment = @admin_comment,
          recommended_agency_id = @recommended_agency_id,
          updated_at = CURRENT_TIMESTAMP
      WHERE user_id = @user_id
    `, {
      user_id: userId,
      approved_by_admin: approvedFlag ? 1 : 0,
      status: approvedFlag ? 'approved' : 'rejected',
      admin_comment: comment,
      recommended_agency_id: agencyId,
    });

    if (approvedFlag && agencyId !== null && eligibility.recommended_agency_id !== agencyId) {
      run(`
        UPDATE agencies
        SET available_slots = available_slots - 1
        WHERE id = @id AND available_slots > 0
      `, { id: agencyId });
    }

    if (approvedFlag && registration.account_id) {
      run(`
        UPDATE accounts
        SET role = 'intern',
            updated_at = CURRENT_TIMESTAMP
        WHERE id = @id
      `, { id: registration.account_id });
    }

    appendInternshipHistory(
      userId,
      req.auth.role,
      actionByName,
      approvedFlag ? 'admin_approved' : 'admin_rejected',
      comment
    );

    db.exec('COMMIT');
    const updated = fetchInternshipEligibility().find((item) => item.userId === userId);
    res.json(updated);
  } catch (error) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'Unable to update admin review.', details: String(error) });
  }
});

app.get('/api/defense-eligible-candidates', requireSupabaseAuth(DEFENSE_VIEW_ROLES), (_req, res) => {
  res.json(fetchDefenseEligibleCandidates().filter((candidate) => candidate.isEligible));
});

app.get('/api/defense-jury-members', requireSupabaseAuth(DEFENSE_VIEW_ROLES), (_req, res) => {
  res.json(fetchDefenseJuryMembers());
});

app.get('/api/defense-sessions', requireSupabaseAuth(DEFENSE_VIEW_ROLES), (_req, res) => {
  res.json(fetchDefenseSessions());
});

app.get('/api/defense-sessions/:id', requireSupabaseAuth(DEFENSE_VIEW_ROLES), (req, res) => {
  const sessionId = Number(req.params.id);
  const detail = fetchDefenseSessionDetail(sessionId);
  if (!detail) {
    res.status(404).json({ error: 'Defense session not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/defense-sessions', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const { name, sessionType, startDate, endDate, description = '', status = 'draft', createdBy = null } = req.body;
  if (!name || !sessionType || !startDate || !endDate || !['draft', 'planned', 'in_progress', 'completed', 'cancelled'].includes(status)) {
    res.status(400).json({ error: 'Invalid defense session payload.' });
    return;
  }

  const result = run(`
    INSERT INTO defense_sessions (name, session_type, start_date, end_date, description, status, created_by)
    VALUES (@name, @session_type, @start_date, @end_date, @description, @status, @created_by)
  `, {
    name,
    session_type: sessionType,
    start_date: startDate,
    end_date: endDate,
    description,
    status,
    created_by: createdBy,
  });

  res.status(201).json(fetchDefenseSessionDetail(Number(result.lastInsertRowid)));
});

app.put('/api/defense-sessions/:id', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const sessionId = Number(req.params.id);
  const { name, sessionType, startDate, endDate, description = '', status } = req.body;
  const existing = get('SELECT id FROM defense_sessions WHERE id = @id', { id: sessionId });
  if (!existing) {
    res.status(404).json({ error: 'Defense session not found.' });
    return;
  }

  if (!name || !sessionType || !startDate || !endDate || !['draft', 'planned', 'in_progress', 'completed', 'cancelled'].includes(status)) {
    res.status(400).json({ error: 'Invalid defense session payload.' });
    return;
  }

  run(`
    UPDATE defense_sessions
    SET name = @name,
        session_type = @session_type,
        start_date = @start_date,
        end_date = @end_date,
        description = @description,
        status = @status,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `, {
    id: sessionId,
    name,
    session_type: sessionType,
    start_date: startDate,
    end_date: endDate,
    description,
    status,
  });

  res.json(fetchDefenseSessionDetail(sessionId));
});

app.delete('/api/defense-sessions/:id', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const sessionId = Number(req.params.id);
  const existing = get('SELECT id FROM defense_sessions WHERE id = @id', { id: sessionId });
  if (!existing) {
    res.status(404).json({ error: 'Defense session not found.' });
    return;
  }

  run('DELETE FROM defense_sessions WHERE id = @id', { id: sessionId });
  res.status(204).end();
});

app.post('/api/defense-days', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const { sessionId, defenseDate, maxCandidates = 10, notes = '' } = req.body;
  const numericSessionId = Number(sessionId);
  const numericMax = Number(maxCandidates);

  if (!Number.isInteger(numericSessionId) || !defenseDate || !Number.isInteger(numericMax) || numericMax < 5 || numericMax > 10) {
    res.status(400).json({ error: 'Invalid defense day payload.' });
    return;
  }

  const session = get('SELECT id FROM defense_sessions WHERE id = @id', { id: numericSessionId });
  if (!session) {
    res.status(404).json({ error: 'Defense session not found.' });
    return;
  }

  try {
    run(`
      INSERT INTO defense_days (session_id, defense_date, max_candidates, notes)
      VALUES (@session_id, @defense_date, @max_candidates, @notes)
    `, {
      session_id: numericSessionId,
      defense_date: defenseDate,
      max_candidates: numericMax,
      notes,
    });

    res.status(201).json(fetchDefenseSessionDetail(numericSessionId));
  } catch (error) {
    res.status(409).json({ error: 'Unable to create defense day.', details: String(error) });
  }
});

app.put('/api/defense-days/:id', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const dayId = Number(req.params.id);
  const { defenseDate, maxCandidates, notes = '' } = req.body;
  const numericMax = Number(maxCandidates);
  const day = get('SELECT id, session_id FROM defense_days WHERE id = @id', { id: dayId });

  if (!day) {
    res.status(404).json({ error: 'Defense day not found.' });
    return;
  }

  if (!defenseDate || !Number.isInteger(numericMax) || numericMax < 5 || numericMax > 10) {
    res.status(400).json({ error: 'Invalid defense day payload.' });
    return;
  }

  const assignedCount = get('SELECT COUNT(*) AS count FROM defense_candidates WHERE defense_day_id = @day_id', { day_id: dayId }).count;
  if (assignedCount > numericMax) {
    res.status(409).json({ error: 'This day already has more candidates than the new maximum.' });
    return;
  }

  run(`
    UPDATE defense_days
    SET defense_date = @defense_date,
        max_candidates = @max_candidates,
        notes = @notes
    WHERE id = @id
  `, {
    id: dayId,
    defense_date: defenseDate,
    max_candidates: numericMax,
    notes,
  });

  res.json(fetchDefenseSessionDetail(day.session_id));
});

app.delete('/api/defense-days/:id', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const dayId = Number(req.params.id);
  const day = get('SELECT id, session_id FROM defense_days WHERE id = @id', { id: dayId });
  if (!day) {
    res.status(404).json({ error: 'Defense day not found.' });
    return;
  }

  run('DELETE FROM defense_days WHERE id = @id', { id: dayId });
  res.status(204).end();
});

app.post('/api/defense-candidates', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const {
    sessionId,
    defenseDayId,
    userId,
    candidateType,
    rankOrder,
    scheduledTime = null,
    juryPresidentId = null,
    juryMember1Id = null,
    juryMember2Id = null,
    supervisorId = null,
    defenseStatus = 'scheduled',
    resultStatus = 'pending',
    attestationStatus = 'pending',
    attestationDeliveryDate = null,
    notes = '',
  } = req.body;

  const numericSessionId = Number(sessionId);
  const numericDayId = Number(defenseDayId);
  const numericRank = Number(rankOrder);

  if (!Number.isInteger(numericSessionId) || !Number.isInteger(numericDayId) || !userId || !['student', 'trainee'].includes(candidateType) || !Number.isInteger(numericRank) || numericRank < 1) {
    res.status(400).json({ error: 'Invalid defense candidate payload.' });
    return;
  }

  const day = get('SELECT id, session_id, max_candidates FROM defense_days WHERE id = @id', { id: numericDayId });
  if (!day || day.session_id !== numericSessionId) {
    res.status(404).json({ error: 'Defense day not found for this session.' });
    return;
  }

  const eligibleCandidate = fetchDefenseEligibleCandidates().find((candidate) => candidate.userId === userId && candidate.isEligible);
  if (!eligibleCandidate) {
    res.status(409).json({ error: 'Candidate is not eligible for defense scheduling.' });
    return;
  }

  const existingCount = get('SELECT COUNT(*) AS count FROM defense_candidates WHERE defense_day_id = @defense_day_id', { defense_day_id: numericDayId }).count;
  if (existingCount >= day.max_candidates) {
    res.status(409).json({ error: 'This day already reached its maximum capacity.' });
    return;
  }

  try {
    run(`
      INSERT INTO defense_candidates (
        session_id, defense_day_id, user_id, candidate_type, rank_order, scheduled_time,
        jury_president_id, jury_member_1_id, jury_member_2_id, supervisor_id,
        defense_status, result_status, attestation_status, attestation_delivery_date, notes
      ) VALUES (
        @session_id, @defense_day_id, @user_id, @candidate_type, @rank_order, @scheduled_time,
        @jury_president_id, @jury_member_1_id, @jury_member_2_id, @supervisor_id,
        @defense_status, @result_status, @attestation_status, @attestation_delivery_date, @notes
      )
    `, {
      session_id: numericSessionId,
      defense_day_id: numericDayId,
      user_id: userId,
      candidate_type: candidateType,
      rank_order: numericRank,
      scheduled_time: scheduledTime,
      jury_president_id: juryPresidentId,
      jury_member_1_id: juryMember1Id,
      jury_member_2_id: juryMember2Id,
      supervisor_id: supervisorId,
      defense_status: defenseStatus,
      result_status: resultStatus,
      attestation_status: attestationStatus,
      attestation_delivery_date: attestationDeliveryDate,
      notes,
    });

    res.status(201).json(fetchDefenseSessionDetail(numericSessionId));
  } catch (error) {
    res.status(409).json({ error: 'Unable to schedule candidate.', details: String(error) });
  }
});

app.put('/api/defense-candidates/:id', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const candidateId = Number(req.params.id);
  const {
    defenseDayId,
    rankOrder,
    scheduledTime = null,
    juryPresidentId = null,
    juryMember1Id = null,
    juryMember2Id = null,
    supervisorId = null,
    defenseStatus = 'scheduled',
    resultStatus = 'pending',
    attestationStatus = 'pending',
    attestationDeliveryDate = null,
    notes = '',
  } = req.body;

  const candidate = get('SELECT id, session_id, defense_day_id FROM defense_candidates WHERE id = @id', { id: candidateId });
  if (!candidate) {
    res.status(404).json({ error: 'Defense candidate not found.' });
    return;
  }

  const numericDayId = Number(defenseDayId);
  const numericRank = Number(rankOrder);
  if (!Number.isInteger(numericDayId) || !Number.isInteger(numericRank) || numericRank < 1) {
    res.status(400).json({ error: 'Invalid defense candidate payload.' });
    return;
  }

  const targetDay = get('SELECT id, max_candidates FROM defense_days WHERE id = @id', { id: numericDayId });
  if (!targetDay) {
    res.status(404).json({ error: 'Target defense day not found.' });
    return;
  }

  if (candidate.defense_day_id !== numericDayId) {
    const targetCount = get('SELECT COUNT(*) AS count FROM defense_candidates WHERE defense_day_id = @defense_day_id', { defense_day_id: numericDayId }).count;
    if (targetCount >= targetDay.max_candidates) {
      res.status(409).json({ error: 'This day already reached its maximum capacity.' });
      return;
    }
  }

  run(`
    UPDATE defense_candidates
    SET defense_day_id = @defense_day_id,
        rank_order = @rank_order,
        scheduled_time = @scheduled_time,
        jury_president_id = @jury_president_id,
        jury_member_1_id = @jury_member_1_id,
        jury_member_2_id = @jury_member_2_id,
        supervisor_id = @supervisor_id,
        defense_status = @defense_status,
        result_status = @result_status,
        attestation_status = @attestation_status,
        attestation_delivery_date = @attestation_delivery_date,
        notes = @notes,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `, {
    id: candidateId,
    defense_day_id: numericDayId,
    rank_order: numericRank,
    scheduled_time: scheduledTime,
    jury_president_id: juryPresidentId,
    jury_member_1_id: juryMember1Id,
    jury_member_2_id: juryMember2Id,
    supervisor_id: supervisorId,
    defense_status: defenseStatus,
    result_status: resultStatus,
    attestation_status: attestationStatus,
    attestation_delivery_date: attestationDeliveryDate,
    notes,
  });

  res.json(fetchDefenseSessionDetail(candidate.session_id));
});

app.delete('/api/defense-candidates/:id', requireSupabaseAuth(DEFENSE_MANAGE_ROLES), (req, res) => {
  const candidateId = Number(req.params.id);
  const candidate = get('SELECT id, session_id FROM defense_candidates WHERE id = @id', { id: candidateId });
  if (!candidate) {
    res.status(404).json({ error: 'Defense candidate not found.' });
    return;
  }

  run('DELETE FROM defense_candidates WHERE id = @id', { id: candidateId });
  res.status(204).end();
});

// Only listen if this file is run directly
const isMain = process.argv[1] && (
  fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1]) ||
  fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase() ||
  import.meta.url === `file://${process.argv[1]}`
);

if (isMain) {
  app.listen(PORT, () => {
    console.log(`ASTA local API listening on http://127.0.0.1:${PORT}`);
  });
}
