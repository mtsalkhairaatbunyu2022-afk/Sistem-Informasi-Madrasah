import { get, set } from 'idb-keyval';
import { Asset, AttendanceMap, AttendanceStatus, Student } from '../types';

const STORE_KEY = 'inventaris_madrasah_assets';
const STUDENTS_STORE_KEY = 'inventaris_madrasah_students';
const ATTENDANCE_STORE_KEY = 'inventaris_madrasah_attendance';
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
  return (students || []).sort((a, b) => a.nomor - b.nomor);
}

export async function saveStudents(students: Student[]): Promise<void> {
  const sorted = [...students].sort((a, b) => a.nomor - b.nomor);
  await set(STUDENTS_STORE_KEY, sorted);
}

export async function addStudent(student: Student): Promise<void> {
  const students = await getStudents();
  students.push(student);
  await saveStudents(students);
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
