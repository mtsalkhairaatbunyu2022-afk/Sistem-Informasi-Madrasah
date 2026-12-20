import { get, set } from 'idb-keyval';
import {
  Asset,
  AttendanceMap,
  AttendanceStatus,
  calculateCombinedStudentAverage,
  calculateNoteAverage,
  getStudentNoteScore,
  NOTE_COLUMNS,
  NoteColumnKey,
  PhColumnKey,
  Student,
  StudentNoteAssessment,
  SubjectAssessment,
} from '../types';
import {
  normalizeClassStartNumbers,
  sortStudentsByClassAndNomor,
} from './attendanceExcel';

const STORE_KEY = 'inventaris_madrasah_assets';
const STUDENTS_STORE_KEY = 'inventaris_madrasah_students';
const ATTENDANCE_STORE_KEY = 'inventaris_madrasah_attendance';
const ASSESSMENTS_STORE_KEY = 'inventaris_madrasah_assessments';
const PENDING_OFFLINE_SYNC_KEY = 'sim_pending_offline_sync_v1';
const LAST_CLOUD_UID_KEY = 'sim_last_cloud_uid_v1';

export function markPendingOfflineSync(): void {
  try {
    localStorage.setItem(PENDING_OFFLINE_SYNC_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function hasPendingOfflineSync(): boolean {
  try {
    return localStorage.getItem(PENDING_OFFLINE_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearPendingOfflineSync(): void {
  try {
    localStorage.removeItem(PENDING_OFFLINE_SYNC_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getLastCloudUid(): string | null {
  try {
    return localStorage.getItem(LAST_CLOUD_UID_KEY);
  } catch {
    return null;
  }
}

export function setLastCloudUid(uid: string): void {
  try {
    localStorage.setItem(LAST_CLOUD_UID_KEY, uid);
  } catch {
    // Ignore storage errors
  }
}

export async function getAssets(): Promise<Asset[]> {
  const assets = await get<Asset[]>(STORE_KEY);
  return assets || [];
}

export async function saveAssets(assets: Asset[]): Promise<void> {
  await set(STORE_KEY, assets);
}

export async function saveAsset(asset: Asset): Promise<void> {
  const assets = await getAssets();
  assets.push(asset);
  await set(STORE_KEY, assets);
}

export async function updateAsset(updatedAsset: Asset): Promise<void> {
  let assets = await getAssets();
  assets = assets.map(a => a.id === updatedAsset.id ? updatedAsset : a);
  await set(STORE_KEY, assets);
}

export async function deleteAsset(id: string): Promise<void> {
  let assets = await getAssets();
  assets = assets.filter(a => a.id !== id);
  await set(STORE_KEY, assets);
}

// --- Student Storage ---
export async function getStudents(): Promise<Student[]> {
  const students = await get<Student[]>(STUDENTS_STORE_KEY);
  const { normalized, changed } = normalizeClassStartNumbers(students || []);
  if (changed.length > 0) {
    await set(STUDENTS_STORE_KEY, normalized);
  }
  return normalized;
}

export async function saveStudents(students: Student[]): Promise<void> {
  const sorted = sortStudentsByClassAndNomor(students);
  const { normalized } = normalizeClassStartNumbers(sorted);
  await set(STUDENTS_STORE_KEY, normalized);
}

export async function addStudent(student: Student): Promise<void> {
  const students = await getStudents();
  students.push(student);
  await saveStudents(students);
}

export async function appendLocalStudents(newStudents: Student[]): Promise<void> {
  if (newStudents.length === 0) return;
  const existing = await getStudents();
  await saveStudents([...existing, ...newStudents]);
}

export async function updateStudent(updatedStudent: Student): Promise<void> {
  const students = await getStudents();
  const next = students.map(s => (s.id === updatedStudent.id ? updatedStudent : s));
  await saveStudents(next);
}

export async function deleteStudent(id: string): Promise<void> {
  const students = await getStudents();
  await saveStudents(students.filter(s => s.id !== id));
}

// --- Attendance Storage ---
export async function getAttendanceMap(): Promise<AttendanceMap> {
  const data = await get<AttendanceMap>(ATTENDANCE_STORE_KEY);
  return data || {};
}

export async function saveAttendanceMap(map: AttendanceMap): Promise<void> {
  await set(ATTENDANCE_STORE_KEY, map);
}

export async function setStudentAttendance(
  date: string,
  studentId: string,
  status: AttendanceStatus | null
): Promise<AttendanceMap> {
  const map = await getAttendanceMap();
  const dayRecord = { ...(map[date] || {}) };
  if (status === null) {
    delete dayRecord[studentId];
  } else {
    dayRecord[studentId] = status;
  }

  if (Object.keys(dayRecord).length === 0) {
    delete map[date];
  } else {
    map[date] = dayRecord;
  }

  await saveAttendanceMap(map);
  return map;
}

export async function setBulkAttendanceForDate(
  date: string,
  studentIds: string[],
  status: AttendanceStatus
): Promise<AttendanceMap> {
  const map = await getAttendanceMap();
  const dayRecord = { ...(map[date] || {}) };
  studentIds.forEach(id => {
    dayRecord[id] = status;
  });
  map[date] = dayRecord;
  await saveAttendanceMap(map);
  return map;
}

export async function saveDayAttendance(
  date: string,
  dayRecord: Record<string, AttendanceStatus>
): Promise<AttendanceMap> {
  const map = await getAttendanceMap();
  if (Object.keys(dayRecord).length === 0) {
    return map;
  }

  map[date] = {
    ...(map[date] || {}),
    ...dayRecord,
  };
  await saveAttendanceMap(map);
  return map;
}

export async function deleteDayAttendance(date: string): Promise<AttendanceMap> {
  const map = await getAttendanceMap();
  if (map[date]) {
    delete map[date];
    await saveAttendanceMap(map);
  }
  return map;
}

export async function updateStudentAttendanceByDates(
  studentId: string,
  changes: Record<string, AttendanceStatus | null>
): Promise<AttendanceMap> {
  const map = await getAttendanceMap();
  for (const [date, status] of Object.entries(changes)) {
    const dayRecord = { ...(map[date] || {}) };
    if (status === null) {
      delete dayRecord[studentId];
    } else {
      dayRecord[studentId] = status;
    }

    if (Object.keys(dayRecord).length === 0) {
      delete map[date];
    } else {
      map[date] = dayRecord;
    }
  }
  await saveAttendanceMap(map);
  return map;
}

// --- Assessment Storage (Penilaian Harian PH1-PH15) ---
export async function getAssessments(): Promise<SubjectAssessment[]> {
  const list = await get<SubjectAssessment[]>(ASSESSMENTS_STORE_KEY);
  return (list || []).sort((a, b) => a.namaMapel.localeCompare(b.namaMapel, 'id'));
}

export async function saveAssessments(items: SubjectAssessment[]): Promise<void> {
  const sorted = [...items].sort((a, b) => a.namaMapel.localeCompare(b.namaMapel, 'id'));
  await set(ASSESSMENTS_STORE_KEY, sorted);
}

export async function saveLocalAssessmentSubject(
  subject: SubjectAssessment
): Promise<SubjectAssessment[]> {
  const list = await getAssessments();
  const idx = list.findIndex((item) => item.id === subject.id);
  if (idx >= 0) {
    list[idx] = subject;
  } else {
    list.push(subject);
  }
  await saveAssessments(list);
  return getAssessments();
}

export async function deleteLocalAssessmentSubject(
  subjectId: string
): Promise<SubjectAssessment[]> {
  const list = await getAssessments();
  const next = list.filter((item) => item.id !== subjectId);
  await saveAssessments(next);
  return next;
}

export async function saveLocalAssessmentPhScores(
  subjectId: string,
  phKey: PhColumnKey,
  studentScores: Record<string, number | null>
): Promise<SubjectAssessment[]> {
  const list = await getAssessments();
  const next = list.map((subj) => {
    if (subj.id !== subjectId) return subj;
    const nextScores = { ...(subj.scores || {}) };
    for (const [studentId, score] of Object.entries(studentScores)) {
      const currentStudentScores = { ...(nextScores[studentId] || {}) };
      if (score === null) {
        delete currentStudentScores[phKey];
      } else {
        currentStudentScores[phKey] = score;
      }

      if (Object.keys(currentStudentScores).length === 0) {
        delete nextScores[studentId];
      } else {
        nextScores[studentId] = currentStudentScores;
      }
    }
    return {
      ...subj,
      scores: nextScores,
    };
  });
  await saveAssessments(next);
  return next;
}

export async function saveLocalAssessmentNoteColScores(
  subjectId: string,
  noteColKey: NoteColumnKey,
  studentScores: Record<string, number | null>
): Promise<SubjectAssessment[]> {
  const list = await getAssessments();
  const next = list.map((subj) => {
    if (subj.id !== subjectId) return subj;
    const nextNotes = { ...(subj.notes || {}) };
    for (const [studentId, score] of Object.entries(studentScores)) {
      const current = { ...(nextNotes[studentId] || {}) };
      if (score === null) {
        delete current[noteColKey];
        delete current[noteColKey.toLowerCase()];
      } else {
        const num = Number(score);
        if (Number.isFinite(num) && num >= 0 && num <= 100) {
          current[noteColKey] = Math.round(num * 10) / 10;
        }
      }

      if (Object.keys(current).length === 0) {
        delete nextNotes[studentId];
      } else {
        nextNotes[studentId] = current;
      }
    }
    return {
      ...subj,
      notes: nextNotes,
    };
  });
  await saveAssessments(next);
  return next;
}

export async function deleteLocalAssessmentStudentScores(
  subjectId: string,
  studentId: string,
  targets: { ph?: PhColumnKey; noteCol?: NoteColumnKey },
  fallbackSubject?: SubjectAssessment
): Promise<SubjectAssessment[]> {
  const list = await getAssessments();
  let found = false;

  const applyDelete = (subj: SubjectAssessment): SubjectAssessment => {
    const nextScores = { ...(subj.scores || {}) };
    if (targets.ph && nextScores[studentId]) {
      const currentStudentScores = { ...nextScores[studentId] };
      delete currentStudentScores[targets.ph];
      if (Object.keys(currentStudentScores).length === 0) {
        delete nextScores[studentId];
      } else {
        nextScores[studentId] = currentStudentScores;
      }
    }

    const nextNotes = { ...(subj.notes || {}) };
    if (targets.noteCol && nextNotes[studentId]) {
      const currentStudentNotes = { ...nextNotes[studentId] };
      delete currentStudentNotes[targets.noteCol];
      delete currentStudentNotes[targets.noteCol.toLowerCase()];
      if (Object.keys(currentStudentNotes).length === 0) {
        delete nextNotes[studentId];
      } else {
        nextNotes[studentId] = currentStudentNotes;
      }
    }

    return {
      ...subj,
      scores: nextScores,
      notes: nextNotes,
    };
  };

  const next = list.map((subj) => {
    if (subj.id !== subjectId) return subj;
    found = true;
    return applyDelete(subj);
  });

  if (!found && fallbackSubject) {
    next.push(applyDelete(fallbackSubject));
  }

  await saveAssessments(next);
  return getAssessments();
}

export async function saveLocalAssessmentNotes(
  subjectId: string,
  studentNotes: Record<string, StudentNoteAssessment | null>
): Promise<SubjectAssessment[]> {
  const list = await getAssessments();
  const next = list.map((subj) => {
    if (subj.id !== subjectId) return subj;
    const nextNotes = { ...(subj.notes || {}) };
    for (const [studentId, note] of Object.entries(studentNotes)) {
      if (note === null) {
        delete nextNotes[studentId];
      } else {
        const current: StudentNoteAssessment = { ...(nextNotes[studentId] || {}) };

        NOTE_COLUMNS.forEach((col) => {
          if (note[col] !== undefined) {
            const num = Number(note[col]);
            if (Number.isFinite(num) && num >= 0 && num <= 100) {
              current[col] = Math.round(num * 10) / 10;
            } else {
              delete current[col];
            }
          } else if (note[col.toLowerCase()] !== undefined) {
            const num = Number(note[col.toLowerCase()]);
            if (Number.isFinite(num) && num >= 0 && num <= 100) {
              current[col] = Math.round(num * 10) / 10;
            } else {
              delete current[col];
            }
          }
        });

        if (Object.keys(current).length === 0) {
          delete nextNotes[studentId];
        } else {
          nextNotes[studentId] = current;
        }
      }
    }
    return {
      ...subj,
      notes: nextNotes,
    };
  });
  await saveAssessments(next);
  return next;
}

