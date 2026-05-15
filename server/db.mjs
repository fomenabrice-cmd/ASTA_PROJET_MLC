import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const schemaPath = path.join(dataDir, 'schema.sql');
const dbPath = path.join(dataDir, 'asta-academy.db');
const ENABLE_DEMO_DATA_SEED =
  process.env.ENABLE_DEMO_DATA_SEED === 'true' || process.env.ENABLE_DEMO_ACCOUNT_SEED === 'true';

fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(dbPath);

export function initializeDatabase() {
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec(schemaSql);
  seedDatabase();
  migratePlaintextPasswords();
}

export function all(sql, params = {}) {
  return db.prepare(sql).all(params);
}

export function get(sql, params = {}) {
  return db.prepare(sql).get(params);
}

export function run(sql, params = {}) {
  return db.prepare(sql).run(params);
}

const PASSWORD_HASH_PREFIX = 'scrypt$';

function parsePositiveInt(value, fallback) {
  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric > 0 ? numeric : fallback;
}

const PASSWORD_HASH_CONFIG = {
  N: parsePositiveInt(process.env.PASSWORD_SCRYPT_N, 16384),
  r: parsePositiveInt(process.env.PASSWORD_SCRYPT_R, 8),
  p: parsePositiveInt(process.env.PASSWORD_SCRYPT_P, 1),
  keylen: parsePositiveInt(process.env.PASSWORD_SCRYPT_KEYLEN, 64),
};

export function isPasswordHash(value) {
  return typeof value === 'string' && value.startsWith(PASSWORD_HASH_PREFIX);
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, PASSWORD_HASH_CONFIG.keylen, {
    N: PASSWORD_HASH_CONFIG.N,
    r: PASSWORD_HASH_CONFIG.r,
    p: PASSWORD_HASH_CONFIG.p,
  });

  return [
    'scrypt',
    PASSWORD_HASH_CONFIG.N,
    PASSWORD_HASH_CONFIG.r,
    PASSWORD_HASH_CONFIG.p,
    salt.toString('hex'),
    derived.toString('hex'),
  ].join('$');
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') {
    return false;
  }

  if (!isPasswordHash(storedHash)) {
    return password === storedHash;
  }

  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }

  const [_, nPart, rPart, pPart, saltHex, hashHex] = parts;
  const N = Number(nPart);
  const r = Number(rPart);
  const p = Number(pPart);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) {
    return false;
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const derived = crypto.scryptSync(password, salt, expected.length, { N, r, p });
  return crypto.timingSafeEqual(derived, expected);
}

function migratePlaintextPasswords() {
  const accounts = all(`
    SELECT id, password_hash
    FROM accounts
  `);

  for (const account of accounts) {
    if (isPasswordHash(account.password_hash)) {
      continue;
    }

    const nextHash = hashPassword(String(account.password_hash || ''));
    run(`
      UPDATE accounts
      SET password_hash = @password_hash,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = @id
    `, {
      id: account.id,
      password_hash: nextHash,
    });
  }
}

function seedDatabase() {
  if (!ENABLE_DEMO_DATA_SEED) {
    return;
  }

  const accountCount = get('SELECT COUNT(*) AS count FROM accounts').count;
  if (accountCount === 0) {
    const insertAccount = db.prepare(`
      INSERT INTO accounts (email, password_hash, full_name, role, avatar_url)
      VALUES (@email, @password_hash, @full_name, @role, @avatar_url)
    `);

    [
      { email: 'admin@asta.com', password_hash: 'password', full_name: 'Admin ASTA', role: 'admin', avatar_url: null },
      { email: 'secretary@asta.com', password_hash: 'password', full_name: 'Nadia Secretaire', role: 'secretary', avatar_url: null },
      { email: 'personnel@asta.com', password_hash: 'password', full_name: 'Jean Formateur', role: 'personnel', avatar_url: null },
      { email: 'student@asta.com', password_hash: 'password', full_name: 'Marie Eleve', role: 'student', avatar_url: null },
      { email: 'intern@asta.com', password_hash: 'password', full_name: 'Paul Stagiaire', role: 'intern', avatar_url: null },
    ].forEach((account) => insertAccount.run(account));
  }

  const preRegistrationCount = get('SELECT COUNT(*) AS count FROM pre_registrations').count;
  if (preRegistrationCount === 0) {
    run(`
      INSERT INTO pre_registrations (
        full_name, email, phone, social_status, city, neighborhood,
        pack, software_used, preferred_schedule, session_label, status, submitted_at
      ) VALUES (
        @full_name, @email, @phone, @social_status, @city, @neighborhood,
        @pack, @software_used, @preferred_schedule, @session_label, @status, @submitted_at
      )
    `, {
      full_name: 'Marc Etoa',
      email: 'marc@example.com',
      phone: '699001122',
      social_status: 'ETUDIANT',
      city: 'Yaounde',
      neighborhood: 'Bastos',
      pack: 'GROUPE 01 - ARCHICAD + LUMION + TWINMOTION',
      software_used: JSON.stringify(['AUTOCAD', 'ARCHICAD (v19 ou inf)']),
      preferred_schedule: 'COURS DU SOIR (17H30 - 20H30)',
      session_label: 'Session 6 avril 2026',
      status: 'pending',
      submitted_at: '2026-03-29T10:00:00Z',
    });
  }

  const registrationCount = get('SELECT COUNT(*) AS count FROM registrations').count;
  if (registrationCount === 0) {
    const insertRegistration = db.prepare(`
      INSERT INTO registrations (
        student_code, student_name, registration_fee, registration_status,
        payment_date, receipt_id, validation_date, session_start, session_end,
        pack_name, pack_price, duration_months, total_tuition_paid, current_month
      ) VALUES (
        @student_code, @student_name, @registration_fee, @registration_status,
        @payment_date, @receipt_id, @validation_date, @session_start, @session_end,
        @pack_name, @pack_price, @duration_months, @total_tuition_paid, @current_month
      )
    `);

    [
      {
        student_code: 'st1',
        student_name: 'Yannick M.',
        registration_fee: 15000,
        registration_status: 'paid',
        payment_date: '2026-03-15',
        receipt_id: 'REC-2026-001',
        validation_date: '2026-03-15T10:30:00Z',
        session_start: '2026-04-06',
        session_end: '2026-07-06',
        pack_name: 'Robot CBS',
        pack_price: 300000,
        duration_months: 3,
        total_tuition_paid: 180000,
        current_month: 2,
      },
      {
        student_code: 'st2',
        student_name: 'Sarah L.',
        registration_fee: 15000,
        registration_status: 'pending',
        payment_date: null,
        receipt_id: null,
        validation_date: null,
        session_start: '2026-04-06',
        session_end: '2026-06-06',
        pack_name: 'Archicad',
        pack_price: 150000,
        duration_months: 2,
        total_tuition_paid: 0,
        current_month: 1,
      },
      {
        student_code: 'st3',
        student_name: 'Junior T.',
        registration_fee: 15000,
        registration_status: 'paid',
        payment_date: '2026-03-20',
        receipt_id: 'REC-2026-002',
        validation_date: '2026-03-20T09:15:00Z',
        session_start: '2026-04-06',
        session_end: '2026-06-06',
        pack_name: 'Archicad',
        pack_price: 150000,
        duration_months: 2,
        total_tuition_paid: 75000,
        current_month: 1,
      },
    ].forEach((registration) => insertRegistration.run(registration));

    const registrationIds = all('SELECT id, student_code FROM registrations');
    const byCode = Object.fromEntries(registrationIds.map((row) => [row.student_code, row.id]));

    const insertPaymentHistory = db.prepare(`
      INSERT INTO payment_history (registration_id, payment_type, amount, payment_method, paid_at)
      VALUES (@registration_id, @payment_type, @amount, @payment_method, @paid_at)
    `);

    [
      { registration_id: byCode.st1, payment_type: 'registration', amount: 15000, payment_method: 'Especes', paid_at: '2026-03-15T10:30:00Z' },
      { registration_id: byCode.st1, payment_type: 'tuition', amount: 100000, payment_method: 'Especes', paid_at: '2026-03-15T10:35:00Z' },
      { registration_id: byCode.st1, payment_type: 'tuition', amount: 80000, payment_method: 'Orange Money', paid_at: '2026-04-15T14:20:00Z' },
      { registration_id: byCode.st3, payment_type: 'registration', amount: 15000, payment_method: 'MOMO', paid_at: '2026-03-20T09:15:00Z' },
      { registration_id: byCode.st3, payment_type: 'tuition', amount: 75000, payment_method: 'MOMO', paid_at: '2026-03-20T09:20:00Z' },
    ].forEach((entry) => insertPaymentHistory.run(entry));

    const insertDeadline = db.prepare(`
      INSERT INTO payment_deadlines (registration_id, due_date, amount, status)
      VALUES (@registration_id, @due_date, @amount, @status)
    `);

    [
      { registration_id: byCode.st1, due_date: '2026-03-15', amount: 100000, status: 'paid' },
      { registration_id: byCode.st1, due_date: '2026-04-15', amount: 100000, status: 'partial' },
      { registration_id: byCode.st1, due_date: '2026-05-15', amount: 100000, status: 'pending' },
      { registration_id: byCode.st2, due_date: '2026-04-06', amount: 75000, status: 'pending' },
      { registration_id: byCode.st2, due_date: '2026-05-06', amount: 75000, status: 'pending' },
      { registration_id: byCode.st3, due_date: '2026-04-06', amount: 75000, status: 'paid' },
      { registration_id: byCode.st3, due_date: '2026-05-06', amount: 75000, status: 'pending' },
    ].forEach((entry) => insertDeadline.run(entry));
  }

  const staffAttendanceCount = get('SELECT COUNT(*) AS count FROM staff_attendance').count;
  if (staffAttendanceCount === 0) {
    const insertStaffAttendance = db.prepare(`
      INSERT INTO staff_attendance (staff_code, staff_name, attendance_date, status, arrival_time, departure_time, observations)
      VALUES (@staff_code, @staff_name, @attendance_date, @status, @arrival_time, @departure_time, @observations)
    `);

    [
      {
        staff_code: 't1',
        staff_name: 'Jean Formateur',
        attendance_date: '2026-04-01',
        status: 'present',
        arrival_time: '08:55',
        departure_time: null,
        observations: 'Arrive en avance',
      },
      {
        staff_code: 't2',
        staff_name: 'Sophie Experte',
        attendance_date: '2026-04-01',
        status: 'late',
        arrival_time: '09:15',
        departure_time: null,
        observations: 'Probleme de transport',
      },
    ].forEach((entry) => insertStaffAttendance.run(entry));
  }

  const studentAttendanceCount = get('SELECT COUNT(*) AS count FROM student_attendance').count;
  if (studentAttendanceCount === 0) {
    const insertStudentAttendance = db.prepare(`
      INSERT INTO student_attendance (session_code, student_code, attendance_date, is_present)
      VALUES (@session_code, @student_code, @attendance_date, @is_present)
    `);

    [
      { session_code: 's1', student_code: 'st1', attendance_date: '2026-04-01', is_present: 1 },
      { session_code: 's1', student_code: 'st2', attendance_date: '2026-04-01', is_present: 0 },
      { session_code: 's1', student_code: 'st3', attendance_date: '2026-04-01', is_present: 1 },
    ].forEach((entry) => insertStudentAttendance.run(entry));
  }

  const trainerProgressCount = get('SELECT COUNT(*) AS count FROM trainer_progress').count;
  if (trainerProgressCount === 0) {
    const insertTrainerProgress = db.prepare(`
      INSERT INTO trainer_progress (trainer_code, software_code, step_code, validated_at)
      VALUES (@trainer_code, @software_code, @step_code, @validated_at)
    `);

    [
      { trainer_code: 't1', software_code: 'revit', step_code: 'step1', validated_at: '2026-04-01T08:00:00Z' },
      { trainer_code: 't1', software_code: 'revit', step_code: 'step2', validated_at: '2026-04-01T08:30:00Z' },
    ].forEach((entry) => insertTrainerProgress.run(entry));
  }

  const studentProgressCount = get('SELECT COUNT(*) AS count FROM student_progress').count;
  if (studentProgressCount === 0) {
    const insertStudentProgress = db.prepare(`
      INSERT INTO student_progress (student_code, software_code, step_code, validated_at)
      VALUES (@student_code, @software_code, @step_code, @validated_at)
    `);

    ['st1', 'st2', 'st3'].forEach((studentCode) => {
      insertStudentProgress.run({ student_code: studentCode, software_code: 'revit', step_code: 'step1', validated_at: '2026-04-01T08:00:00Z' });
      insertStudentProgress.run({ student_code: studentCode, software_code: 'revit', step_code: 'step2', validated_at: '2026-04-01T08:30:00Z' });
    });
  }

  const ratingCount = get('SELECT COUNT(*) AS count FROM ratings').count;
  if (ratingCount === 0) {
    const insertRating = db.prepare(`
      INSERT INTO ratings (from_code, to_code, rating_type, criteria_json, comment, rating_date)
      VALUES (@from_code, @to_code, @rating_type, @criteria_json, @comment, @rating_date)
    `);

    [
      {
        from_code: 't1',
        to_code: 'st1',
        rating_type: 'to_student',
        criteria_json: JSON.stringify({ reactivity: 4, comprehension: 5 }),
        comment: 'Tres reactif et comprend vite les concepts complexes.',
        rating_date: '2026-03-28',
      },
      {
        from_code: 'st1',
        to_code: 't1',
        rating_type: 'to_trainer',
        criteria_json: JSON.stringify({ quality: 5, clarity: 4, availability: 5 }),
        comment: 'Explications tres claires, toujours disponible pour les questions.',
        rating_date: '2026-03-29',
      },
    ].forEach((entry) => insertRating.run(entry));
  }

  const agenciesCount = get('SELECT COUNT(*) AS count FROM agencies').count;
  if (agenciesCount === 0) {
    const insertAgency = db.prepare(`
      INSERT INTO agencies (name, address, phone, email, description, available_slots)
      VALUES (@name, @address, @phone, @email, @description, @available_slots)
    `);

    [
      {
        name: 'BimTech Engineering',
        address: 'Bonanjo, Douala',
        phone: '+237 690 00 11 22',
        email: 'contact@bimtech.cm',
        description: 'Bureau BIM specialise en architecture et coordination technique.',
        available_slots: 3,
      },
      {
        name: 'Atlas Construction Studio',
        address: 'Bastos, Yaounde',
        phone: '+237 677 55 44 33',
        email: 'rh@atlasstudio.cm',
        description: 'Agence de conception et suivi de chantier pour profils Archicad et Revit.',
        available_slots: 1,
      },
      {
        name: 'Neo Structures Lab',
        address: 'Akwa, Douala',
        phone: '+237 699 88 77 66',
        email: 'hello@neostructures.cm',
        description: 'Structure d accueil pour modelisation et calcul de structures.',
        available_slots: 0,
      },
    ].forEach((agency) => insertAgency.run(agency));
  }

  const internshipCount = get('SELECT COUNT(*) AS count FROM internship_eligibility').count;
  if (internshipCount === 0) {
    const atlasAgency = get('SELECT id FROM agencies WHERE name = @name', { name: 'Atlas Construction Studio' });
    const insertEligibility = db.prepare(`
      INSERT INTO internship_eligibility (
        user_id, approved_by_trainer, approved_by_admin, status,
        trainer_comment, admin_comment, recommended_agency_id, created_at, updated_at
      ) VALUES (
        @user_id, @approved_by_trainer, @approved_by_admin, @status,
        @trainer_comment, @admin_comment, @recommended_agency_id, @created_at, @updated_at
      )
    `);

    [
      {
        user_id: 'st1',
        approved_by_trainer: 1,
        approved_by_admin: 1,
        status: 'approved',
        trainer_comment: 'Bonne autonomie sur les projets de synthese.',
        admin_comment: 'Valide pour un demarrage en agence.',
        recommended_agency_id: atlasAgency?.id ?? null,
        created_at: '2026-03-26T09:00:00Z',
        updated_at: '2026-03-27T11:15:00Z',
      },
      {
        user_id: 'st2',
        approved_by_trainer: 0,
        approved_by_admin: 0,
        status: 'pending',
        trainer_comment: null,
        admin_comment: null,
        recommended_agency_id: null,
        created_at: '2026-03-29T14:00:00Z',
        updated_at: '2026-03-29T14:00:00Z',
      },
      {
        user_id: 'st3',
        approved_by_trainer: 1,
        approved_by_admin: 0,
        status: 'pending',
        trainer_comment: 'Pret techniquement, besoin d un cadre de stage structure.',
        admin_comment: null,
        recommended_agency_id: null,
        created_at: '2026-03-30T08:30:00Z',
        updated_at: '2026-03-30T08:30:00Z',
      },
    ].forEach((entry) => insertEligibility.run(entry));
  }

  const internshipHistoryCount = get('SELECT COUNT(*) AS count FROM internship_validation_history').count;
  if (internshipHistoryCount === 0) {
    const insertHistory = db.prepare(`
      INSERT INTO internship_validation_history (user_id, action_by_role, action_by_name, action_type, comment, created_at)
      VALUES (@user_id, @action_by_role, @action_by_name, @action_type, @comment, @created_at)
    `);

    [
      {
        user_id: 'st1',
        action_by_role: 'personnel',
        action_by_name: 'Jean Formateur',
        action_type: 'trainer_approved',
        comment: 'Validation pedagogique initiale.',
        created_at: '2026-03-26T09:00:00Z',
      },
      {
        user_id: 'st1',
        action_by_role: 'admin',
        action_by_name: 'Admin ASTA',
        action_type: 'admin_approved',
        comment: 'Passage en stagiaire confirme.',
        created_at: '2026-03-27T11:15:00Z',
      },
    ].forEach((entry) => insertHistory.run(entry));
  }

  const defenseSessionCount = get('SELECT COUNT(*) AS count FROM defense_sessions').count;
  if (defenseSessionCount === 0) {
    const insertSession = db.prepare(`
      INSERT INTO defense_sessions (
        name, session_type, start_date, end_date, description, status, created_by, created_at, updated_at
      ) VALUES (
        @name, @session_type, @start_date, @end_date, @description, @status, @created_by, @created_at, @updated_at
      )
    `);

    [
      {
        name: 'Session Juin 2026',
        session_type: 'defense_and_certificate',
        start_date: '2026-06-20',
        end_date: '2026-06-22',
        description: 'Sortie principale de fin de cycle pour les promotions du deuxieme trimestre.',
        status: 'planned',
        created_by: 'admin@asta.com',
        created_at: '2026-04-01T08:00:00Z',
        updated_at: '2026-04-01T08:00:00Z',
      },
      {
        name: 'Session speciale Revit Juillet 2026',
        session_type: 'defense_only',
        start_date: '2026-07-08',
        end_date: '2026-07-09',
        description: 'Soutenance technique orientee BIM/Revit.',
        status: 'draft',
        created_by: 'secretary@asta.com',
        created_at: '2026-04-01T09:00:00Z',
        updated_at: '2026-04-01T09:00:00Z',
      },
    ].forEach((session) => insertSession.run(session));
  }

  const defenseDayCount = get('SELECT COUNT(*) AS count FROM defense_days').count;
  if (defenseDayCount === 0) {
    const mainSession = get('SELECT id FROM defense_sessions WHERE name = @name', { name: 'Session Juin 2026' });
    const insertDay = db.prepare(`
      INSERT INTO defense_days (session_id, defense_date, max_candidates, notes, created_at)
      VALUES (@session_id, @defense_date, @max_candidates, @notes, @created_at)
    `);

    [
      {
        session_id: mainSession?.id,
        defense_date: '2026-06-20',
        max_candidates: 8,
        notes: 'Jury principal du matin et remise des attestations en fin de journee.',
        created_at: '2026-04-01T08:30:00Z',
      },
      {
        session_id: mainSession?.id,
        defense_date: '2026-06-21',
        max_candidates: 6,
        notes: 'Deuxieme vague de candidats et rattrapages.',
        created_at: '2026-04-01T08:45:00Z',
      },
    ].filter((day) => day.session_id).forEach((day) => insertDay.run(day));
  }

  const defenseCandidateCount = get('SELECT COUNT(*) AS count FROM defense_candidates').count;
  if (defenseCandidateCount === 0) {
    const juneSession = get('SELECT id FROM defense_sessions WHERE name = @name', { name: 'Session Juin 2026' });
    const juneDayOne = get(`
      SELECT id
      FROM defense_days
      WHERE session_id = @session_id AND defense_date = '2026-06-20'
    `, { session_id: juneSession?.id });
    const juneDayTwo = get(`
      SELECT id
      FROM defense_days
      WHERE session_id = @session_id AND defense_date = '2026-06-21'
    `, { session_id: juneSession?.id });

    const insertCandidate = db.prepare(`
      INSERT INTO defense_candidates (
        session_id, defense_day_id, user_id, candidate_type, rank_order, scheduled_time,
        jury_president_id, jury_member_1_id, jury_member_2_id, supervisor_id,
        defense_status, result_status, attestation_status, attestation_delivery_date,
        notes, created_at, updated_at
      ) VALUES (
        @session_id, @defense_day_id, @user_id, @candidate_type, @rank_order, @scheduled_time,
        @jury_president_id, @jury_member_1_id, @jury_member_2_id, @supervisor_id,
        @defense_status, @result_status, @attestation_status, @attestation_delivery_date,
        @notes, @created_at, @updated_at
      )
    `);

    [
      {
        session_id: juneSession?.id,
        defense_day_id: juneDayOne?.id,
        user_id: 'st1',
        candidate_type: 'trainee',
        rank_order: 1,
        scheduled_time: '09:00',
        jury_president_id: 't1',
        jury_member_1_id: 't2',
        jury_member_2_id: 't3',
        supervisor_id: 't1',
        defense_status: 'scheduled',
        result_status: 'pending',
        attestation_status: 'ready',
        attestation_delivery_date: null,
        notes: 'Dossier BIM complet.',
        created_at: '2026-04-01T09:00:00Z',
        updated_at: '2026-04-01T09:00:00Z',
      },
      {
        session_id: juneSession?.id,
        defense_day_id: juneDayOne?.id,
        user_id: 'st3',
        candidate_type: 'student',
        rank_order: 2,
        scheduled_time: '10:00',
        jury_president_id: 't2',
        jury_member_1_id: 't1',
        jury_member_2_id: 't3',
        supervisor_id: 't2',
        defense_status: 'scheduled',
        result_status: 'pending',
        attestation_status: 'pending',
        attestation_delivery_date: null,
        notes: 'Bon niveau technique, confirmer la soutenance structure.',
        created_at: '2026-04-01T09:15:00Z',
        updated_at: '2026-04-01T09:15:00Z',
      },
      {
        session_id: juneSession?.id,
        defense_day_id: juneDayTwo?.id,
        user_id: 'st2',
        candidate_type: 'student',
        rank_order: 1,
        scheduled_time: '09:30',
        jury_president_id: 't3',
        jury_member_1_id: 't1',
        jury_member_2_id: 't2',
        supervisor_id: 't1',
        defense_status: 'scheduled',
        result_status: 'pending',
        attestation_status: 'pending',
        attestation_delivery_date: null,
        notes: 'Ajoute pour suivi pedagogique final.',
        created_at: '2026-04-01T09:30:00Z',
        updated_at: '2026-04-01T09:30:00Z',
      },
    ].filter((candidate) => candidate.session_id && candidate.defense_day_id).forEach((candidate) => insertCandidate.run(candidate));
  }
}

export function mapPreRegistration(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    socialStatus: row.social_status,
    city: row.city,
    neighborhood: row.neighborhood,
    pack: row.pack,
    softwareUsed: JSON.parse(row.software_used || '[]'),
    preferredSchedule: row.preferred_schedule,
    session: row.session_label,
    documentUrl: row.document_url,
    status: row.status,
    submittedAt: row.submitted_at,
  };
}

export function fetchRegistrationByCode(studentCode) {
  const registration = get(`
    SELECT *
    FROM registrations
    WHERE student_code = @student_code
  `, { student_code: studentCode });

  if (!registration) {
    return null;
  }

  const paymentHistory = all(`
    SELECT id, amount, paid_at AS date, payment_type AS type, payment_method AS method
    FROM payment_history
    WHERE registration_id = @registration_id
    ORDER BY paid_at ASC
  `, { registration_id: registration.id });

  const deadlines = all(`
    SELECT id, due_date AS dueDate, amount, status
    FROM payment_deadlines
    WHERE registration_id = @registration_id
    ORDER BY due_date ASC
  `, { registration_id: registration.id });

  return {
    studentId: registration.student_code,
    studentName: registration.student_name,
    amount: registration.registration_fee,
    status: registration.registration_status,
    paymentDate: registration.payment_date,
    receiptId: registration.receipt_id,
    validationDate: registration.validation_date,
    sessionStart: registration.session_start,
    sessionEnd: registration.session_end,
    packName: registration.pack_name,
    packPrice: registration.pack_price,
    durationMonths: registration.duration_months,
    totalTuitionPaid: registration.total_tuition_paid,
    currentMonth: registration.current_month,
    paymentHistory,
    deadlines,
  };
}

export function mapAgency(row) {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    phone: row.phone,
    email: row.email,
    description: row.description || '',
    availableSlots: row.available_slots,
    createdAt: row.created_at,
  };
}

export function fetchAgencies() {
  return all(`
    SELECT id, name, address, phone, email, description, available_slots, created_at
    FROM agencies
    ORDER BY name ASC
  `).map(mapAgency);
}

export function fetchInternshipEligibility() {
  return all(`
    SELECT
      COALESCE(ie.id, 0) AS id,
      r.student_code AS userId,
      r.student_name AS studentName,
      COALESCE(r.pack_name, 'Formation non renseignee') AS formation,
      CASE WHEN COALESCE(ie.status, 'pending') = 'approved' THEN 'intern' ELSE 'student' END AS currentRole,
      COALESCE(ie.approved_by_trainer, 0) AS approvedByTrainer,
      COALESCE(ie.approved_by_admin, 0) AS approvedByAdmin,
      COALESCE(ie.status, 'pending') AS status,
      ie.trainer_comment AS trainerComment,
      ie.admin_comment AS adminComment,
      ie.recommended_agency_id AS recommendedAgencyId,
      a.name AS recommendedAgencyName,
      COALESCE(ie.created_at, r.created_at) AS createdAt,
      COALESCE(ie.updated_at, r.updated_at) AS updatedAt
    FROM registrations r
    LEFT JOIN internship_eligibility ie ON ie.user_id = r.student_code
    LEFT JOIN agencies a ON a.id = ie.recommended_agency_id
    ORDER BY r.student_name ASC
  `).map((row) => ({
    ...row,
    approvedByTrainer: Boolean(row.approvedByTrainer),
    approvedByAdmin: Boolean(row.approvedByAdmin),
  }));
}

export function fetchInternshipHistory() {
  return all(`
    SELECT
      id,
      user_id AS userId,
      action_by_role AS actionByRole,
      action_by_name AS actionByName,
      action_type AS actionType,
      comment,
      created_at AS createdAt
    FROM internship_validation_history
    ORDER BY created_at DESC, id DESC
  `);
}

export function fetchDefenseEligibleCandidates() {
  return all(`
    SELECT
      r.student_code AS userId,
      r.student_name AS fullName,
      COALESCE(r.pack_name, 'Formation non renseignee') AS formation,
      CASE WHEN COALESCE(ie.status, 'pending') = 'approved' THEN 'trainee' ELSE 'student' END AS candidateType,
      CASE
        WHEN COALESCE(ie.status, 'pending') = 'approved' THEN 'Stagiaire valide'
        WHEN r.registration_status = 'paid' AND COALESCE(r.current_month, 0) >= COALESCE(r.duration_months, 0) THEN 'Eleve valide'
        ELSE 'Non eligible'
      END AS eligibilityLabel,
      CASE
        WHEN COALESCE(ie.status, 'pending') = 'approved' THEN 1
        WHEN r.registration_status = 'paid' AND COALESCE(r.current_month, 0) >= COALESCE(r.duration_months, 0) THEN 1
        ELSE 0
      END AS isEligible
    FROM registrations r
    LEFT JOIN internship_eligibility ie ON ie.user_id = r.student_code
    ORDER BY r.student_name ASC
  `).map((row) => ({
    ...row,
    isEligible: Boolean(row.isEligible),
  }));
}

export function fetchDefenseJuryMembers() {
  return [
    { id: 't1', name: 'Jean Formateur', role: 'personnel', specialty: 'BIM & coordination' },
    { id: 't2', name: 'Sophie Experte', role: 'personnel', specialty: 'Structures & soutenances' },
    { id: 't3', name: 'Marc Jury', role: 'personnel', specialty: 'Evaluation & methodologie' },
  ];
}

export function fetchDefenseSessions() {
  return all(`
    SELECT
      ds.id,
      ds.name,
      ds.session_type AS sessionType,
      ds.start_date AS startDate,
      ds.end_date AS endDate,
      ds.description,
      ds.status,
      ds.created_by AS createdBy,
      ds.created_at AS createdAt,
      ds.updated_at AS updatedAt,
      COUNT(DISTINCT dd.id) AS dayCount,
      COUNT(DISTINCT dc.id) AS candidateCount
    FROM defense_sessions ds
    LEFT JOIN defense_days dd ON dd.session_id = ds.id
    LEFT JOIN defense_candidates dc ON dc.session_id = ds.id
    GROUP BY ds.id
    ORDER BY ds.start_date ASC, ds.id ASC
  `);
}

export function fetchDefenseSessionDetail(sessionId) {
  const session = get(`
    SELECT
      id,
      name,
      session_type AS sessionType,
      start_date AS startDate,
      end_date AS endDate,
      description,
      status,
      created_by AS createdBy,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM defense_sessions
    WHERE id = @id
  `, { id: sessionId });

  if (!session) {
    return null;
  }

  const days = all(`
    SELECT
      dd.id,
      dd.session_id AS sessionId,
      dd.defense_date AS defenseDate,
      dd.max_candidates AS maxCandidates,
      dd.notes,
      dd.created_at AS createdAt,
      COUNT(dc.id) AS candidateCount
    FROM defense_days dd
    LEFT JOIN defense_candidates dc ON dc.defense_day_id = dd.id
    WHERE dd.session_id = @session_id
    GROUP BY dd.id
    ORDER BY dd.defense_date ASC
  `, { session_id: sessionId }).map((day) => ({
    ...day,
    remainingSlots: Number(day.maxCandidates) - Number(day.candidateCount),
  }));

  const juryMembers = fetchDefenseJuryMembers();
  const juryMap = Object.fromEntries(juryMembers.map((member) => [member.id, member.name]));

  const candidates = all(`
    SELECT
      dc.id,
      dc.session_id AS sessionId,
      dc.defense_day_id AS defenseDayId,
      dc.user_id AS userId,
      r.student_name AS candidateName,
      COALESCE(r.pack_name, 'Formation non renseignee') AS formation,
      dc.candidate_type AS candidateType,
      dc.rank_order AS rankOrder,
      dc.scheduled_time AS scheduledTime,
      dc.jury_president_id AS juryPresidentId,
      dc.jury_member_1_id AS juryMember1Id,
      dc.jury_member_2_id AS juryMember2Id,
      dc.supervisor_id AS supervisorId,
      dc.defense_status AS defenseStatus,
      dc.result_status AS resultStatus,
      dc.attestation_status AS attestationStatus,
      dc.attestation_delivery_date AS attestationDeliveryDate,
      dc.notes,
      dc.created_at AS createdAt,
      dc.updated_at AS updatedAt,
      dd.defense_date AS defenseDate
    FROM defense_candidates dc
    LEFT JOIN registrations r ON r.student_code = dc.user_id
    LEFT JOIN defense_days dd ON dd.id = dc.defense_day_id
    WHERE dc.session_id = @session_id
    ORDER BY dd.defense_date ASC, dc.rank_order ASC, dc.scheduled_time ASC
  `, { session_id: sessionId }).map((candidate) => ({
    ...candidate,
    juryPresidentName: candidate.juryPresidentId ? juryMap[candidate.juryPresidentId] || null : null,
    juryMember1Name: candidate.juryMember1Id ? juryMap[candidate.juryMember1Id] || null : null,
    juryMember2Name: candidate.juryMember2Id ? juryMap[candidate.juryMember2Id] || null : null,
    supervisorName: candidate.supervisorId ? juryMap[candidate.supervisorId] || null : null,
  }));

  const summaryByJury = juryMembers.map((member) => ({
    juryId: member.id,
    juryName: member.name,
    assignedCount: candidates.filter((candidate) =>
      [candidate.juryPresidentId, candidate.juryMember1Id, candidate.juryMember2Id, candidate.supervisorId].includes(member.id)
    ).length,
  }));

  return {
    ...session,
    days,
    candidates,
    jurySummary: summaryByJury,
  };
}
