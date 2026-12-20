import {
  collection,
  deleteDoc,
  doc,
  DocumentReference,
  DocumentSnapshot,
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  limit,
  onSnapshot,
  Query,
  query,
  QuerySnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Asset,
  AttendanceMap,
  AttendanceStatus,
  calculateCombinedStudentAverage,
  calculateNoteAverage,
  getStudentNoteScore,
  NOTE_COLUMNS,
  NoteColumnKey,
  PH_COLUMNS,
  PhColumnKey,
  Student,
  StudentNoteAssessment,
  StudentPhScores,
  SubjectAssessment,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  getAssessments,
  getAssets,
  getAttendanceMap,
  getLastCloudUid,
  getStudents,
  hasPendingOfflineSync,
  saveAssessments,
  saveAssets,
  saveAttendanceMap,
  saveStudents,
  setLastCloudUid,
} from './storage';
import { sortStudentsByClassAndNomor } from './attendanceExcel';

async function getDocSafe(docRef: DocumentReference): Promise<DocumentSnapshot | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    try {
      return await getDocFromCache(docRef);
    } catch {
      return null;
    }
  }

  try {
    return await getDoc(docRef);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('offline') || msg.includes('unavailable')) {
      try {
        return await getDocFromCache(docRef);
      } catch {
        return null;
      }
    }
    throw error;
  }
}

async function getDocsSafe(q: Query): Promise<QuerySnapshot | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    try {
      return await getDocsFromCache(q);
    } catch {
      return null;
    }
  }

  try {
    return await getDocs(q);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('offline') || msg.includes('unavailable')) {
      try {
        return await getDocsFromCache(q);
      } catch {
        return null;
      }
    }
    throw error;
  }
}

const VALID_STATUSES: AttendanceStatus[] = ['H', 'I', 'S', 'A'];

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : String(val ?? '').trim();
  const effective = str || fallback;
  return effective.length > maxLen ? effective.slice(0, maxLen) : effective;
}

function clampNonNegInt(val: unknown, maxVal = 1000000): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(Math.floor(num), maxVal);
}

function sanitizeId(rawId: string | undefined): string {
  const cleaned = (rawId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length > 0 && cleaned.length <= 128) {
    return cleaned;
  }
  return crypto.randomUUID();
}

function sanitizeDateStr(rawDate: string | undefined): string {
  if (rawDate && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawDate)) {
    return rawDate;
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildAssetMutableFields(asset: Asset) {
  const safeGambar =
    typeof asset.gambar === 'string' && asset.gambar.length <= 250000
      ? asset.gambar
      : '';

  return {
    namaBarang: clampStr(asset.namaBarang, 150, 'Barang'),
    jenisBarang: clampStr(asset.jenisBarang, 100, 'Lainnya'),
    jumlahBarang: clampNonNegInt(asset.jumlahBarang, 1000000),
    kondisiBaik: clampNonNegInt(asset.kondisiBaik, 1000000),
    kondisiRusakRingan: clampNonNegInt(asset.kondisiRusakRingan, 1000000),
    kondisiRusakBerat: clampNonNegInt(asset.kondisiRusakBerat, 1000000),
    kategoriBarang: clampStr(asset.kategoriBarang, 100, 'Lainnya'),
    sumberDana: clampStr(asset.sumberDana, 100, ''),
    tanggal: sanitizeDateStr(asset.tanggal),
    lokasiPenyimpanan: clampStr(asset.lokasiPenyimpanan, 120, ''),
    alokasiPenggunaan: clampStr(asset.alokasiPenggunaan, 300, ''),
    gambar: safeGambar,
  };
}

function buildStudentMutableFields(student: Student) {
  const nomorRaw = Number(student.nomor);
  const nomor =
    Number.isFinite(nomorRaw) && nomorRaw >= 1
      ? Math.min(Math.floor(nomorRaw), 100000)
      : 1;

  return {
    nomor,
    nama: clampStr(student.nama, 150, 'Siswa'),
    kelas: clampStr(student.kelas, 20, 'VII'),
  };
}

function sanitizeDayRecords(
  records: Record<string, AttendanceStatus>
): Record<string, AttendanceStatus> {
  const cleaned: Record<string, AttendanceStatus> = {};
  let count = 0;
  for (const [key, val] of Object.entries(records)) {
    if (count >= 1000) break;
    if (key && VALID_STATUSES.includes(val)) {
      cleaned[key] = val;
      count++;
    }
  }
  return cleaned;
}

function sanitizeAssessmentScoresMap(
  rawScores: Record<string, StudentPhScores> | undefined
): Record<string, StudentPhScores> {
  const cleaned: Record<string, StudentPhScores> = {};
  if (!rawScores || typeof rawScores !== 'object') return cleaned;

  let studentCount = 0;
  for (const [studentId, phMap] of Object.entries(rawScores)) {
    if (studentCount >= 1000) break;
    if (!studentId || !phMap || typeof phMap !== 'object') continue;

    const cleanStudentScores: StudentPhScores = {};
    let hasValue = false;
    for (const phKey of PH_COLUMNS) {
      const rawVal = phMap[phKey];
      if (rawVal === undefined || rawVal === null) continue;
      const num = Number(rawVal);
      if (Number.isFinite(num) && num >= 0 && num <= 100) {
        cleanStudentScores[phKey] = Math.round(num * 100) / 100;
        hasValue = true;
      }
    }

    if (hasValue) {
      cleaned[studentId] = cleanStudentScores;
      studentCount++;
    }
  }
  return cleaned;
}

function sanitizeNoteScore(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  if (Number.isFinite(num) && num >= 0 && num <= 100) {
    return Math.round(num * 10) / 10;
  }
  return undefined;
}

function sanitizeAssessmentNotesMap(
  rawNotes: Record<string, StudentNoteAssessment> | undefined
): Record<string, StudentNoteAssessment> {
  const cleaned: Record<string, StudentNoteAssessment> = {};
  if (!rawNotes || typeof rawNotes !== 'object') return cleaned;

  let studentCount = 0;
  for (const [studentId, noteObj] of Object.entries(rawNotes)) {
    if (studentCount >= 1000) break;
    if (!studentId || !noteObj || typeof noteObj !== 'object') continue;

    const cleanNote: StudentNoteAssessment = {};
    let hasValue = false;

    NOTE_COLUMNS.forEach((col) => {
      const val = getStudentNoteScore(noteObj, col);
      const score = sanitizeNoteScore(val);
      if (score !== undefined) {
        cleanNote[col] = score;
        hasValue = true;
      }
    });

    if (hasValue) {
      cleaned[studentId] = cleanNote;
      studentCount++;
    }
  }
  return cleaned;
}

function buildSubjectAssessmentMutableFields(subject: SubjectAssessment) {
  return {
    namaMapel: clampStr(subject.namaMapel, 120, 'Mata Pelajaran'),
    scores: sanitizeAssessmentScoresMap(subject.scores),
    notes: sanitizeAssessmentNotesMap(subject.notes),
  };
}

// --- Real-time Subscriptions (always gated on authReady && uid) ---

export function subscribeCloudAssets(
  uid: string,
  onData: (assets: Asset[]) => void
): Unsubscribe {
  const colPath = `users/${uid}/assets`;
  const q = query(
    collection(db, 'users', uid, 'assets'),
    where('ownerId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Asset[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          namaBarang: String(d.namaBarang || ''),
          jenisBarang: String(d.jenisBarang || ''),
          jumlahBarang: Number(d.jumlahBarang || 0),
          kondisiBaik: Number(d.kondisiBaik || 0),
          kondisiRusakRingan: Number(d.kondisiRusakRingan || 0),
          kondisiRusakBerat: Number(d.kondisiRusakBerat || 0),
          kategoriBarang: String(d.kategoriBarang || ''),
          sumberDana: String(d.sumberDana || ''),
          tanggal: String(d.tanggal || ''),
          lokasiPenyimpanan: String(d.lokasiPenyimpanan || ''),
          alokasiPenggunaan: String(d.alokasiPenggunaan || ''),
          gambar: String(d.gambar || ''),
        };
      });
      items.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

      const isOfflineEmptyCache =
        items.length === 0 &&
        snapshot.metadata.fromCache &&
        typeof navigator !== 'undefined' &&
        !navigator.onLine &&
        getLastCloudUid() === uid;

      if (isOfflineEmptyCache) {
        void getAssets().then((mirrored) => {
          if (mirrored.length > 0) onData(mirrored);
          else onData([]);
        });
        return;
      }

      onData(items);

      if ((!snapshot.metadata.fromCache || items.length > 0) && !hasPendingOfflineSync()) {
        setLastCloudUid(uid);
        void saveAssets(items);
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('permission') || !navigator.onLine) {
        void getAssets().then((mirrored) => onData(mirrored));
        return;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export function subscribeCloudStudents(
  uid: string,
  onData: (students: Student[]) => void
): Unsubscribe {
  const colPath = `users/${uid}/students`;
  const q = query(
    collection(db, 'users', uid, 'students'),
    where('ownerId', '==', uid),
    limit(1000)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Student[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          nomor: Number(d.nomor || 1),
          nama: String(d.nama || ''),
          kelas: String(d.kelas || 'VII'),
        };
      });
      const sortedItems = sortStudentsByClassAndNomor(items);

      const isOfflineEmptyCache =
        sortedItems.length === 0 &&
        snapshot.metadata.fromCache &&
        typeof navigator !== 'undefined' &&
        !navigator.onLine &&
        getLastCloudUid() === uid;

      if (isOfflineEmptyCache) {
        void getStudents().then((mirrored) => {
          if (mirrored.length > 0) onData(mirrored);
          else onData([]);
        });
        return;
      }

      onData(sortedItems);

      if ((!snapshot.metadata.fromCache || sortedItems.length > 0) && !hasPendingOfflineSync()) {
        setLastCloudUid(uid);
        void saveStudents(sortedItems);
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('permission') || !navigator.onLine) {
        void getStudents().then((mirrored) => onData(mirrored));
        return;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export function subscribeCloudAttendance(
  uid: string,
  onData: (map: AttendanceMap) => void
): Unsubscribe {
  const colPath = `users/${uid}/attendance`;
  const q = query(
    collection(db, 'users', uid, 'attendance'),
    where('ownerId', '==', uid),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const nextMap: AttendanceMap = {};
      snapshot.docs.forEach((docSnap) => {
        const d = docSnap.data();
        const dateStr = sanitizeDateStr(String(d.date || docSnap.id));
        const rawRecords = (d.records || {}) as Record<string, AttendanceStatus>;
        const cleaned = sanitizeDayRecords(rawRecords);
        if (Object.keys(cleaned).length > 0) {
          nextMap[dateStr] = cleaned;
        }
      });

      const isOfflineEmptyCache =
        Object.keys(nextMap).length === 0 &&
        snapshot.metadata.fromCache &&
        typeof navigator !== 'undefined' &&
        !navigator.onLine &&
        getLastCloudUid() === uid;

      if (isOfflineEmptyCache) {
        void getAttendanceMap().then((mirrored) => {
          if (Object.keys(mirrored).length > 0) onData(mirrored);
          else onData({});
        });
        return;
      }

      onData(nextMap);

      if (
        (!snapshot.metadata.fromCache || Object.keys(nextMap).length > 0) &&
        !hasPendingOfflineSync()
      ) {
        setLastCloudUid(uid);
        void saveAttendanceMap(nextMap);
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('permission') || !navigator.onLine) {
        void getAttendanceMap().then((mirrored) => onData(mirrored));
        return;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export function subscribeCloudAssessments(
  uid: string,
  onData: (items: SubjectAssessment[]) => void
): Unsubscribe {
  const colPath = `users/${uid}/assessments`;
  const q = query(
    collection(db, 'users', uid, 'assessments'),
    where('ownerId', '==', uid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: SubjectAssessment[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          namaMapel: String(d.namaMapel || ''),
          scores: sanitizeAssessmentScoresMap(d.scores as Record<string, StudentPhScores>),
          notes: sanitizeAssessmentNotesMap(d.notes as Record<string, StudentNoteAssessment>),
        };
      });
      items.sort((a, b) => a.namaMapel.localeCompare(b.namaMapel, 'id'));

      const isOfflineEmptyCache =
        items.length === 0 &&
        snapshot.metadata.fromCache &&
        typeof navigator !== 'undefined' &&
        !navigator.onLine &&
        getLastCloudUid() === uid;

      if (isOfflineEmptyCache) {
        void getAssessments().then((mirrored) => {
          if (mirrored.length > 0) onData(mirrored);
          else onData([]);
        });
        return;
      }

      onData(items);

      if ((!snapshot.metadata.fromCache || items.length > 0) && !hasPendingOfflineSync()) {
        setLastCloudUid(uid);
        void saveAssessments(items);
      }
    },
    (error) => {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('offline') || msg.includes('unavailable') || msg.includes('permission') || !navigator.onLine) {
        void getAssessments().then((mirrored) => onData(mirrored));
        return;
      }
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

// --- Cloud CRUD Operations ---

export async function saveCloudAsset(uid: string, asset: Asset): Promise<void> {
  const id = sanitizeId(asset.id);
  const path = `users/${uid}/assets/${id}`;
  const docRef = doc(db, 'users', uid, 'assets', id);
  const mutable = buildAssetMutableFields(asset);

  try {
    const existing = await getDocSafe(docRef);
    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudAsset(uid: string, assetId: string): Promise<void> {
  const id = sanitizeId(assetId);
  const path = `users/${uid}/assets/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'assets', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addCloudStudent(uid: string, student: Student): Promise<void> {
  const id = sanitizeId(student.id);
  const path = `users/${uid}/students/${id}`;
  const docRef = doc(db, 'users', uid, 'students', id);
  const mutable = buildStudentMutableFields(student);

  try {
    await setDoc(docRef, {
      id,
      ownerId: uid,
      ...mutable,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function addCloudStudents(uid: string, newStudents: Student[]): Promise<void> {
  if (newStudents.length === 0) return;
  const colPath = `users/${uid}/students`;

  try {
    let currentBatch = writeBatch(db);
    let opCount = 0;
    const batches = [currentBatch];

    for (const student of newStudents) {
      if (opCount >= 400) {
        currentBatch = writeBatch(db);
        batches.push(currentBatch);
        opCount = 0;
      }
      const id = sanitizeId(student.id);
      const ref = doc(db, 'users', uid, 'students', id);
      const mutable = buildStudentMutableFields(student);
      currentBatch.set(ref, {
        id,
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }

    for (const b of batches) {
      await b.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

export async function updateCloudStudent(uid: string, student: Student): Promise<void> {
  const id = sanitizeId(student.id);
  const path = `users/${uid}/students/${id}`;
  const docRef = doc(db, 'users', uid, 'students', id);
  const mutable = buildStudentMutableFields(student);

  try {
    await updateDoc(docRef, {
      ...mutable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudStudent(uid: string, studentId: string): Promise<void> {
  const id = sanitizeId(studentId);
  const path = `users/${uid}/students/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'students', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateCloudStudentNumbersBatch(
  uid: string,
  studentsToUpdate: Student[]
): Promise<void> {
  if (studentsToUpdate.length === 0) return;
  const colPath = `users/${uid}/students`;

  try {
    let currentBatch = writeBatch(db);
    let opCount = 0;
    const batches = [currentBatch];

    for (const student of studentsToUpdate) {
      if (opCount >= 400) {
        currentBatch = writeBatch(db);
        batches.push(currentBatch);
        opCount = 0;
      }
      const id = sanitizeId(student.id);
      const ref = doc(db, 'users', uid, 'students', id);
      const mutable = buildStudentMutableFields(student);
      currentBatch.update(ref, {
        nomor: mutable.nomor,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }

    for (const b of batches) {
      await b.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, colPath);
  }
}

export async function replaceCloudStudents(uid: string, nextStudents: Student[]): Promise<void> {
  const colPath = `users/${uid}/students`;
  try {
    const q = query(
      collection(db, 'users', uid, 'students'),
      where('ownerId', '==', uid),
      limit(1000)
    );
    const existingSnap = await getDocsSafe(q);
    const existingDocs = existingSnap?.docs || [];
    const existingIds = new Set(existingDocs.map((d) => d.id));
    const normalizedNext = nextStudents.map((s) => ({
      ...s,
      id: sanitizeId(s.id),
    }));
    const nextIds = new Set(normalizedNext.map((s) => s.id));

    let currentBatch = writeBatch(db);
    let opCount = 0;
    const batches = [currentBatch];

    const enqueue = (fn: (b: ReturnType<typeof writeBatch>) => void) => {
      if (opCount >= 400) {
        currentBatch = writeBatch(db);
        batches.push(currentBatch);
        opCount = 0;
      }
      fn(currentBatch);
      opCount++;
    };

    for (const docSnap of existingDocs) {
      if (!nextIds.has(docSnap.id)) {
        enqueue((b) => b.delete(docSnap.ref));
      }
    }

    for (const student of normalizedNext) {
      const ref = doc(db, 'users', uid, 'students', student.id);
      const mutable = buildStudentMutableFields(student);
      if (existingIds.has(student.id)) {
        enqueue((b) =>
          b.update(ref, {
            ...mutable,
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        enqueue((b) =>
          b.set(ref, {
            id: student.id,
            ownerId: uid,
            ...mutable,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    }

    for (const b of batches) {
      await b.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

export async function saveCloudDayAttendance(
  uid: string,
  date: string,
  dayRecord: Record<string, AttendanceStatus>
): Promise<void> {
  const safeDate = sanitizeDateStr(date);
  const cleanedIncoming = sanitizeDayRecords(dayRecord);
  if (Object.keys(cleanedIncoming).length === 0) return;

  const path = `users/${uid}/attendance/${safeDate}`;
  const docRef = doc(db, 'users', uid, 'attendance', safeDate);

  try {
    const existingSnap = await getDocSafe(docRef);
    if (existingSnap && existingSnap.exists()) {
      const existingData = existingSnap.data();
      const existingRecords = sanitizeDayRecords(
        (existingData.records || {}) as Record<string, AttendanceStatus>
      );
      const merged = sanitizeDayRecords({
        ...existingRecords,
        ...cleanedIncoming,
      });
      await updateDoc(docRef, {
        records: merged,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        date: safeDate,
        ownerId: uid,
        records: cleanedIncoming,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudDayAttendance(
  uid: string,
  date: string
): Promise<void> {
  const safeDate = sanitizeDateStr(date);
  const path = `users/${uid}/attendance/${safeDate}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'attendance', safeDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateCloudStudentAttendanceByDates(
  uid: string,
  studentId: string,
  changes: Record<string, AttendanceStatus | null>
): Promise<void> {
  const entries = Object.entries(changes);
  if (entries.length === 0) return;

  for (const [rawDate, nextStatus] of entries) {
    const safeDate = sanitizeDateStr(rawDate);
    const path = `users/${uid}/attendance/${safeDate}`;
    const docRef = doc(db, 'users', uid, 'attendance', safeDate);

    try {
      const existingSnap = await getDocSafe(docRef);
      if (existingSnap && existingSnap.exists()) {
        const existingData = existingSnap.data();
        const nextRecords = sanitizeDayRecords(
          (existingData.records || {}) as Record<string, AttendanceStatus>
        );

        if (nextStatus === null) {
          delete nextRecords[studentId];
        } else {
          nextRecords[studentId] = nextStatus;
        }

        if (Object.keys(nextRecords).length === 0) {
          await deleteDoc(docRef);
        } else {
          await updateDoc(docRef, {
            records: nextRecords,
            updatedAt: serverTimestamp(),
          });
        }
      } else if (nextStatus !== null) {
        const cleaned = sanitizeDayRecords({ [studentId]: nextStatus });
        if (Object.keys(cleaned).length > 0) {
          await setDoc(docRef, {
            date: safeDate,
            ownerId: uid,
            records: cleaned,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function saveCloudAssessmentSubject(
  uid: string,
  subject: SubjectAssessment
): Promise<void> {
  const id = sanitizeId(subject.id);
  const path = `users/${uid}/assessments/${id}`;
  const docRef = doc(db, 'users', uid, 'assessments', id);
  const mutable = buildSubjectAssessmentMutableFields(subject);

  try {
    const existing = await getDocSafe(docRef);
    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        ownerId: uid,
        ...mutable,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudAssessmentSubject(
  uid: string,
  subjectId: string
): Promise<void> {
  const id = sanitizeId(subjectId);
  const path = `users/${uid}/assessments/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'assessments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudAssessmentPhScores(
  uid: string,
  subjectId: string,
  namaMapel: string,
  phKey: PhColumnKey,
  studentScores: Record<string, number | null>
): Promise<void> {
  const id = sanitizeId(subjectId);
  const path = `users/${uid}/assessments/${id}`;
  const docRef = doc(db, 'users', uid, 'assessments', id);

  try {
    const existingSnap = await getDocSafe(docRef);
    const existingScores =
      existingSnap && existingSnap.exists()
        ? sanitizeAssessmentScoresMap(existingSnap.data().scores as Record<string, StudentPhScores>)
        : {};

    const mergedScores: Record<string, StudentPhScores> = { ...existingScores };
    for (const [studentId, score] of Object.entries(studentScores)) {
      const current = { ...(mergedScores[studentId] || {}) };
      if (score === null) {
        delete current[phKey];
      } else {
        const num = Number(score);
        if (Number.isFinite(num) && num >= 0 && num <= 100) {
          current[phKey] = Math.round(num * 100) / 100;
        }
      }

      if (Object.keys(current).length === 0) {
        delete mergedScores[studentId];
      } else {
        mergedScores[studentId] = current;
      }
    }

    const sanitizedScores = sanitizeAssessmentScoresMap(mergedScores);

    if (existingSnap && existingSnap.exists()) {
      await updateDoc(docRef, {
        namaMapel: clampStr(existingSnap.data().namaMapel || namaMapel, 120, 'Mata Pelajaran'),
        scores: sanitizedScores,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        ownerId: uid,
        namaMapel: clampStr(namaMapel, 120, 'Mata Pelajaran'),
        scores: sanitizedScores,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudAssessmentNoteColScores(
  uid: string,
  subjectId: string,
  namaMapel: string,
  noteColKey: NoteColumnKey,
  studentScores: Record<string, number | null>
): Promise<void> {
  const id = sanitizeId(subjectId);
  const path = `users/${uid}/assessments/${id}`;
  const docRef = doc(db, 'users', uid, 'assessments', id);

  try {
    const existingSnap = await getDocSafe(docRef);
    const existingNotes =
      existingSnap && existingSnap.exists()
        ? sanitizeAssessmentNotesMap(existingSnap.data().notes as Record<string, StudentNoteAssessment>)
        : {};

    const mergedNotes: Record<string, StudentNoteAssessment> = { ...existingNotes };
    for (const [studentId, score] of Object.entries(studentScores)) {
      const current = { ...(mergedNotes[studentId] || {}) };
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
        delete mergedNotes[studentId];
      } else {
        mergedNotes[studentId] = current;
      }
    }

    const sanitizedNotes = sanitizeAssessmentNotesMap(mergedNotes);

    if (existingSnap && existingSnap.exists()) {
      await updateDoc(docRef, {
        namaMapel: clampStr(existingSnap.data().namaMapel || namaMapel, 120, 'Mata Pelajaran'),
        notes: sanitizedNotes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        ownerId: uid,
        namaMapel: clampStr(namaMapel, 120, 'Mata Pelajaran'),
        scores: {},
        notes: sanitizedNotes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudAssessmentStudentScores(
  uid: string,
  subject: SubjectAssessment,
  studentId: string,
  targets: { ph?: PhColumnKey; noteCol?: NoteColumnKey }
): Promise<void> {
  if (!targets.ph && !targets.noteCol) return;

  const id = sanitizeId(subject.id);
  const path = `users/${uid}/assessments/${id}`;
  const docRef = doc(db, 'users', uid, 'assessments', id);

  try {
    const existingSnap = await getDocSafe(docRef);
    if (!existingSnap || !existingSnap.exists()) {
      // Document not yet on server or unavailable; throw offline so caller can handle local fallback safely
      if (!existingSnap) {
        throw new Error('client is offline');
      }
      return;
    }

    const existingData = existingSnap.data();
    const updatePayload: Record<string, unknown> = {
      namaMapel: clampStr(existingData.namaMapel || subject.namaMapel, 120, 'Mata Pelajaran'),
      updatedAt: serverTimestamp(),
    };

    if (targets.ph) {
      const mergedScores = sanitizeAssessmentScoresMap(
        existingData.scores as Record<string, StudentPhScores>
      );
      if (mergedScores[studentId]) {
        const current = { ...mergedScores[studentId] };
        delete current[targets.ph];
        if (Object.keys(current).length === 0) {
          delete mergedScores[studentId];
        } else {
          mergedScores[studentId] = current;
        }
      }
      updatePayload.scores = sanitizeAssessmentScoresMap(mergedScores);
    }

    if (targets.noteCol) {
      const mergedNotes = sanitizeAssessmentNotesMap(
        existingData.notes as Record<string, StudentNoteAssessment>
      );
      if (mergedNotes[studentId]) {
        const current = { ...mergedNotes[studentId] };
        delete current[targets.noteCol];
        delete current[targets.noteCol.toLowerCase()];
        if (Object.keys(current).length === 0) {
          delete mergedNotes[studentId];
        } else {
          mergedNotes[studentId] = current;
        }
      }
      updatePayload.notes = sanitizeAssessmentNotesMap(mergedNotes);
    }

    await updateDoc(docRef, updatePayload);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('offline') || msg.includes('unavailable')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudAssessmentNotes(
  uid: string,
  subjectId: string,
  namaMapel: string,
  studentNotes: Record<string, StudentNoteAssessment | null>
): Promise<void> {
  const id = sanitizeId(subjectId);
  const path = `users/${uid}/assessments/${id}`;
  const docRef = doc(db, 'users', uid, 'assessments', id);

  try {
    const existingSnap = await getDocSafe(docRef);
    const existingNotes =
      existingSnap && existingSnap.exists()
        ? sanitizeAssessmentNotesMap(existingSnap.data().notes as Record<string, StudentNoteAssessment>)
        : {};

    const mergedNotes: Record<string, StudentNoteAssessment> = { ...existingNotes };
    for (const [studentId, note] of Object.entries(studentNotes)) {
      if (note === null) {
        delete mergedNotes[studentId];
      } else {
        const current: StudentNoteAssessment = { ...(mergedNotes[studentId] || {}) };

        NOTE_COLUMNS.forEach((col) => {
          if (note[col] !== undefined) {
            const s = sanitizeNoteScore(note[col]);
            if (s !== undefined) current[col] = s;
            else delete current[col];
          } else if (note[col.toLowerCase()] !== undefined) {
            const s = sanitizeNoteScore(note[col.toLowerCase()]);
            if (s !== undefined) current[col] = s;
            else delete current[col];
          }
        });

        if (Object.keys(current).length === 0) {
          delete mergedNotes[studentId];
        } else {
          mergedNotes[studentId] = current;
        }
      }
    }

    const sanitizedNotes = sanitizeAssessmentNotesMap(mergedNotes);

    if (existingSnap && existingSnap.exists()) {
      await updateDoc(docRef, {
        namaMapel: clampStr(existingSnap.data().namaMapel || namaMapel, 120, 'Mata Pelajaran'),
        notes: sanitizedNotes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id,
        ownerId: uid,
        namaMapel: clampStr(namaMapel, 120, 'Mata Pelajaran'),
        scores: {},
        notes: sanitizedNotes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Local IndexedDB Detection & One-Click Cloud Migration ---

export interface LocalDataSummary {
  assetCount: number;
  studentCount: number;
  attendanceDaysCount: number;
  assessmentCount: number;
}

export async function getLocalDataSummary(): Promise<LocalDataSummary> {
  const [assets, students, attendanceMap, assessments] = await Promise.all([
    getAssets(),
    getStudents(),
    getAttendanceMap(),
    getAssessments(),
  ]);
  return {
    assetCount: assets.length,
    studentCount: students.length,
    attendanceDaysCount: Object.keys(attendanceMap).length,
    assessmentCount: assessments.length,
  };
}

export async function migrateLocalDataToCloud(uid: string): Promise<LocalDataSummary> {
  const [assets, students, attendanceMap, assessments] = await Promise.all([
    getAssets(),
    getStudents(),
    getAttendanceMap(),
    getAssessments(),
  ]);

  for (const asset of assets) {
    await saveCloudAsset(uid, asset);
  }

  for (const student of students) {
    const id = sanitizeId(student.id);
    const ref = doc(db, 'users', uid, 'students', id);
    const path = `users/${uid}/students/${id}`;
    const mutable = buildStudentMutableFields(student);
    try {
      const snap = await getDocSafe(ref);
      if (!snap || !snap.exists()) {
        await setDoc(ref, {
          id,
          ownerId: uid,
          ...mutable,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  for (const [dateStr, dayRecord] of Object.entries(attendanceMap)) {
    await saveCloudDayAttendance(uid, dateStr, dayRecord);
  }

  for (const subject of assessments) {
    await saveCloudAssessmentSubject(uid, subject);
  }

  return {
    assetCount: assets.length,
    studentCount: students.length,
    attendanceDaysCount: Object.keys(attendanceMap).length,
    assessmentCount: assessments.length,
  };
}
