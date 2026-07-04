PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'trainer', 'personnel', 'student', 'secretary', 'intern')),
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pre_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  social_status TEXT NOT NULL,
  city TEXT NOT NULL,
  neighborhood TEXT NOT NULL,
  pack TEXT NOT NULL,
  software_used TEXT NOT NULL DEFAULT '[]',
  preferred_schedule TEXT NOT NULL,
  session_label TEXT NOT NULL,
  document_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validated', 'rejected')),
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_code TEXT NOT NULL UNIQUE,
  account_id INTEGER,
  student_name TEXT NOT NULL,
  registration_fee INTEGER NOT NULL DEFAULT 15000,
  registration_status TEXT NOT NULL DEFAULT 'pending' CHECK (registration_status IN ('paid', 'pending')),
  payment_date TEXT,
  receipt_id TEXT,
  validation_date TEXT,
  session_start TEXT,
  session_end TEXT,
  pack_name TEXT,
  pack_price INTEGER,
  duration_months INTEGER,
  total_tuition_paid INTEGER NOT NULL DEFAULT 0,
  current_month INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS payment_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_id INTEGER NOT NULL,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('registration', 'tuition')),
  amount INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payment_deadlines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_id INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('paid', 'pending', 'partial')),
  FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS staff_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_code TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  attendance_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late')),
  arrival_time TEXT,
  departure_time TEXT,
  observations TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS student_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_code TEXT NOT NULL,
  student_code TEXT NOT NULL,
  attendance_date TEXT NOT NULL,
  is_present INTEGER NOT NULL DEFAULT 0 CHECK (is_present IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_code, student_code, attendance_date)
);

CREATE TABLE IF NOT EXISTS student_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_code TEXT NOT NULL,
  software_code TEXT NOT NULL,
  step_code TEXT NOT NULL,
  validated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (student_code, software_code, step_code)
);

CREATE TABLE IF NOT EXISTS trainer_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trainer_code TEXT NOT NULL,
  software_code TEXT NOT NULL,
  step_code TEXT NOT NULL,
  validated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (trainer_code, software_code, step_code)
);

CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_code TEXT NOT NULL,
  to_code TEXT NOT NULL,
  rating_type TEXT NOT NULL CHECK (rating_type IN ('to_student', 'to_trainer')),
  criteria_json TEXT NOT NULL,
  comment TEXT,
  rating_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS agencies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  description TEXT,
  available_slots INTEGER NOT NULL DEFAULT 0 CHECK (available_slots >= 0),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS internship_eligibility (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL UNIQUE,
  approved_by_trainer INTEGER NOT NULL DEFAULT 0 CHECK (approved_by_trainer IN (0, 1)),
  approved_by_admin INTEGER NOT NULL DEFAULT 0 CHECK (approved_by_admin IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  trainer_comment TEXT,
  admin_comment TEXT,
  recommended_agency_id INTEGER,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (recommended_agency_id) REFERENCES agencies(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS internship_validation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  action_by_role TEXT NOT NULL,
  action_by_name TEXT NOT NULL,
  action_type TEXT NOT NULL,
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS defense_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('defense_only', 'certificate_only', 'defense_and_certificate')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'planned', 'in_progress', 'completed', 'cancelled')),
  created_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS defense_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  defense_date TEXT NOT NULL,
  max_candidates INTEGER NOT NULL DEFAULT 10 CHECK (max_candidates BETWEEN 5 AND 10),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES defense_sessions(id) ON DELETE CASCADE,
  UNIQUE (session_id, defense_date)
);

CREATE TABLE IF NOT EXISTS defense_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  defense_day_id INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  candidate_type TEXT NOT NULL CHECK (candidate_type IN ('student', 'trainee')),
  rank_order INTEGER NOT NULL CHECK (rank_order >= 1),
  scheduled_time TEXT,
  jury_president_id TEXT,
  jury_member_1_id TEXT,
  jury_member_2_id TEXT,
  supervisor_id TEXT,
  defense_status TEXT NOT NULL DEFAULT 'scheduled' CHECK (defense_status IN ('scheduled', 'completed', 'absent', 'postponed')),
  result_status TEXT NOT NULL DEFAULT 'pending' CHECK (result_status IN ('pending', 'passed', 'failed')),
  attestation_status TEXT NOT NULL DEFAULT 'pending' CHECK (attestation_status IN ('pending', 'ready', 'delivered')),
  attestation_delivery_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES defense_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (defense_day_id) REFERENCES defense_days(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts(email);
CREATE INDEX IF NOT EXISTS idx_pre_registrations_status ON pre_registrations(status);
CREATE INDEX IF NOT EXISTS idx_registrations_student_code ON registrations(student_code);
CREATE INDEX IF NOT EXISTS idx_payment_history_registration_id ON payment_history(registration_id);
CREATE INDEX IF NOT EXISTS idx_payment_deadlines_registration_id ON payment_deadlines(registration_id);
CREATE INDEX IF NOT EXISTS idx_student_attendance_session_date ON student_attendance(session_code, attendance_date);
CREATE INDEX IF NOT EXISTS idx_agencies_name ON agencies(name);
CREATE INDEX IF NOT EXISTS idx_internship_eligibility_status ON internship_eligibility(status);
CREATE INDEX IF NOT EXISTS idx_defense_sessions_status ON defense_sessions(status);
CREATE INDEX IF NOT EXISTS idx_defense_days_session_id ON defense_days(session_id);
CREATE INDEX IF NOT EXISTS idx_defense_candidates_day_id ON defense_candidates(defense_day_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_defense_candidates_unique_user_session ON defense_candidates(session_id, user_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

