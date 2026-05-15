-- 04_TABLES_PEDAGOGY: Logiciels et Suivi
CREATE TABLE IF NOT EXISTS pedagogical_softwares (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_pedagogical_softwares_updated_at ON pedagogical_softwares;
CREATE TRIGGER update_pedagogical_softwares_updated_at BEFORE UPDATE ON pedagogical_softwares FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TABLE IF NOT EXISTS pedagogical_software_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    software_id UUID REFERENCES pedagogical_softwares(id) ON DELETE CASCADE,
    step_order INTEGER DEFAULT 0,
    title TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_pedagogical_software_steps_updated_at ON pedagogical_software_steps;
CREATE TRIGGER update_pedagogical_software_steps_updated_at BEFORE UPDATE ON pedagogical_software_steps FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TABLE IF NOT EXISTS training_softwares (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    training_id UUID REFERENCES trainings(id) ON DELETE CASCADE,
    software_id UUID REFERENCES pedagogical_softwares(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(training_id, software_id)
);

CREATE TABLE IF NOT EXISTS trainer_course_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
    pack_id UUID REFERENCES trainings(id) ON DELETE CASCADE,
    trainer_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    course_date DATE NOT NULL,
    general_note TEXT,
    status TEXT DEFAULT 'pending_validation' CHECK (status IN ('pending_validation', 'validated', 'rejected')),
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    validated_at TIMESTAMPTZ,
    validated_by UUID REFERENCES profiles(id),
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_trainer_course_logs_updated_at ON trainer_course_logs;
CREATE TRIGGER update_trainer_course_logs_updated_at BEFORE UPDATE ON trainer_course_logs FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

CREATE TABLE IF NOT EXISTS trainer_course_log_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trainer_course_log_id UUID REFERENCES trainer_course_logs(id) ON DELETE CASCADE,
    pack_software_id UUID REFERENCES pedagogical_softwares(id) ON DELETE CASCADE,
    chapter_id UUID REFERENCES pedagogical_software_steps(id) ON DELETE CASCADE,
    chapter_title_snapshot TEXT,
    software_name_snapshot TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_program_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
    pack_id UUID REFERENCES trainings(id) ON DELETE CASCADE,
    chapter_id UUID REFERENCES pedagogical_software_steps(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'not_started' CHECK (status IN ('not_started', 'completed_validated')),
    validated_course_log_id UUID REFERENCES trainer_course_logs(id) ON DELETE SET NULL,
    validated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, session_id, chapter_id)
);

DROP TRIGGER IF EXISTS update_student_program_progress_updated_at ON student_program_progress;
CREATE TRIGGER update_student_program_progress_updated_at BEFORE UPDATE ON student_program_progress FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
