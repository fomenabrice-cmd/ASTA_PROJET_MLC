import { supabase, runQuery, emitAstaDataSync } from '@/src/lib/supabase';
import { fetchAttendance } from './astaService';
import type { 
  TrainerCourseLog, 
  TrainerCourseLogItem, 
  StudentProgramProgress,
  PedagogySoftwareRecord,
  AttendanceRecord
} from '@/src/types/asta';

export async function fetchTrainerPackProgram(sessionId: string) {
  // 1. Get session to get trainingId
  const { data: session, error: sError } = await supabase
    .from('sessions')
    .select('training_id')
    .eq('id', sessionId)
    .single();
  
  if (sError) throw new Error('Session introuvable.');
  const trainingId = session.training_id;

  // 2. Get linked softwares
  const { data: links, error: lError } = await supabase
    .from('training_softwares')
    .select('software_id')
    .eq('training_id', trainingId);
  
  if (lError) throw new Error('Erreur chargement logiciels.');
  const softwareIds = (links || []).map((l: any) => l.software_id);

  if (softwareIds.length === 0) return [];

  // 3. Get softwares and their steps
  const { data: softwares, error: swError } = await supabase
    .from('pedagogical_softwares')
    .select('*, pedagogical_software_steps(*)')
    .in('id', softwareIds)
    .order('name');
  
  if (swError) throw new Error('Erreur chargement etapes.');

  return (softwares || []).map((sw: any) => ({
    id: sw.id,
    name: sw.name,
    steps: (sw.pedagogical_software_steps || []).sort((a: any, b: any) => a.step_order - b.step_order)
  }));
}

export async function submitTrainerCourseLog(input: {
  sessionId: string;
  packId: string;
  trainerId: string;
  courseDate: string;
  generalNote?: string;
  selectedChapters: Array<{
    softwareId: string;
    softwareName: string;
    chapterId: string;
    chapterTitle: string;
  }>;
}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Session formateur invalide ou expiree.');
  }

  const response = await fetch('/api/pedagogy/trainer-course-logs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(details || 'Erreur lors de l enregistrement des chapitres.');
  }

  const payload = await response.json();
  const log = payload?.log;

  emitAstaDataSync('generic');
  return log;
}

export async function fetchTrainerCourseLogs(trainerId?: string, sessionId?: string) {
  let query = supabase
    .from('trainer_course_logs')
    .select(`
      *,
      trainer:profiles!trainer_id(full_name),
      session:sessions(name),
      pack:trainings(title),
      items:trainer_course_log_items(*)
    `)
    .order('submitted_at', { ascending: false });

  if (trainerId) query = query.eq('trainer_id', trainerId);
  if (sessionId) query = query.eq('session_id', sessionId);

  const { data, error } = await query;
  if (error) throw new Error('Erreur chargement historique formateur.');

  return (data || []).map((row: any) => ({
    ...row,
    trainerName: row.trainer?.full_name,
    sessionName: row.session?.name,
    packTitle: row.pack?.title
  }));
}

export async function fetchPendingTrainerCourseLogs() {
  const { data, error } = await supabase
    .from('trainer_course_logs')
    .select(`
      *,
      trainer:profiles!trainer_id(full_name),
      session:sessions(name),
      pack:trainings(title),
      items:trainer_course_log_items(*)
    `)
    .eq('status', 'pending_validation')
    .order('submitted_at', { ascending: true });

  if (error) throw new Error('Erreur chargement logs en attente.');

  return (data || []).map((row: any) => ({
    ...row,
    trainerName: row.trainer?.full_name,
    sessionName: row.session?.name,
    packTitle: row.pack?.title
  }));
}

export async function validateTrainerCourseLog(logId: string, validatorId: string) {
  // 1. Get the log details to know which chapters and session
  const { data: log, error: logError } = await supabase
    .from('trainer_course_logs')
    .select('*, items:trainer_course_log_items(*)')
    .eq('id', logId)
    .single();

  if (logError) throw new Error('Log introuvable.');

  // 2. Get present students for this session and date
  const { data: attendance, error: attError } = await supabase
    .from('attendance')
    .select('enrollment_id, enrollments(students(profile_id))')
    .eq('session_id', log.session_id)
    .eq('attendance_date', log.course_date)
    .eq('status', 'present');

  if (attError) throw new Error('Erreur chargement presences.');

  const presentStudentIds = (attendance || [])
    .map((a: any) => a.enrollments?.students?.profile_id)
    .filter(Boolean);

  // 3. Update log status
  const { error: updateError } = await supabase
    .from('trainer_course_logs')
    .update({
      status: 'validated',
      validated_at: new Date().toISOString(),
      validated_by: validatorId
    })
    .eq('id', logId);

  if (updateError) throw new Error('Erreur validation log.');

  // 4. Update student progress for present students
  if (presentStudentIds.length > 0 && log.items && log.items.length > 0) {
    const progressEntries: any[] = [];
    
    presentStudentIds.forEach((studentId: string) => {
      log.items.forEach((item: any) => {
        progressEntries.push({
          student_id: studentId,
          session_id: log.session_id,
          pack_id: log.pack_id,
          chapter_id: item.chapter_id,
          status: 'completed_validated',
          validated_course_log_id: log.id,
          validated_at: new Date().toISOString()
        });
      });
    });

    // Use upsert to handle duplicates if any
    const { error: progError } = await supabase
      .from('student_program_progress')
      .upsert(progressEntries, { onConflict: 'student_id,session_id,chapter_id' });

    if (progError) console.error('Erreur mise a jour progression eleves:', progError);
  }

  emitAstaDataSync('generic');
}

export async function rejectTrainerCourseLog(logId: string, validatorId: string, reason: string) {
  const { error } = await supabase
    .from('trainer_course_logs')
    .update({
      status: 'rejected',
      validated_at: new Date().toISOString(),
      validated_by: validatorId,
      rejection_reason: reason
    })
    .eq('id', logId);

  if (error) throw new Error('Erreur rejet log.');
  emitAstaDataSync('generic');
}

export async function fetchStudentProgramProgress(studentId: string, sessionId: string) {
  const { data, error } = await supabase
    .from('student_program_progress')
    .select('*')
    .eq('student_id', studentId)
    .eq('session_id', sessionId);

  if (error) throw new Error('Erreur chargement progression eleve.');
  return data || [];
}
