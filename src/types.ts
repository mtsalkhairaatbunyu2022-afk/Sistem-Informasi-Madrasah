export interface Asset {
  id: string;
  namaBarang: string;
  jenisBarang: string;
  jumlahBarang: number;
  kondisiBaik: number;
  kondisiRusakRingan: number;
  kondisiRusakBerat: number;
  kategoriBarang: string;
  sumberDana: string;
  tanggal: string;
  lokasiPenyimpanan: string;
  alokasiPenggunaan: string;
  gambar: string; // Base64 string
}

export type AttendanceStatus = 'H' | 'I' | 'S' | 'A';

export interface Student {
  id: string;
  nomor: number;
  nama: string;
  kelas: string; // 'VII' | 'VIII' | 'IX'
}

// Mapping YYYY-MM-DD -> { [studentId]: AttendanceStatus }
export type AttendanceMap = Record<string, Record<string, AttendanceStatus>>;

export type PhColumnKey =
  | 'PH1'
  | 'PH2'
  | 'PH3'
  | 'PH4'
  | 'PH5'
  | 'PH6'
  | 'PH7'
  | 'PH8'
  | 'PH9'
  | 'PH10'
  | 'PH11'
  | 'PH12'
  | 'PH13'
  | 'PH14'
  | 'PH15';

export const PH_COLUMNS: PhColumnKey[] = [
  'PH1',
  'PH2',
  'PH3',
  'PH4',
  'PH5',
  'PH6',
  'PH7',
  'PH8',
  'PH9',
  'PH10',
  'PH11',
  'PH12',
  'PH13',
  'PH14',
  'PH15',
];

export type StudentPhScores = Partial<Record<PhColumnKey, number>>;

export type NoteColumnKey =
  | 'C1'
  | 'C2'
  | 'C3'
  | 'C4'
  | 'C5'
  | 'C6'
  | 'C7'
  | 'C8'
  | 'C9'
  | 'C10'
  | 'C11'
  | 'C12'
  | 'C13'
  | 'C14'
  | 'C15';

export const NOTE_COLUMNS: NoteColumnKey[] = [
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
  'C6',
  'C7',
  'C8',
  'C9',
  'C10',
  'C11',
  'C12',
  'C13',
  'C14',
  'C15',
];

export type NoteCompleteness = 'Lengkap' | 'Tidak Lengkap';

export type WritingNeatness = 'Sangat Rapih' | 'Cukup Rapih' | 'Kurang Rapih';

export const NOTE_COMPLETENESS_OPTIONS: NoteCompleteness[] = [
  'Lengkap',
  'Tidak Lengkap',
];

export const WRITING_NEATNESS_OPTIONS: WritingNeatness[] = [
  'Sangat Rapih',
  'Cukup Rapih',
  'Kurang Rapih',
];

export type StudentNoteAssessment = Partial<Record<NoteColumnKey | string, number | string>>;

export function getStudentNoteScore(
  note?: StudentNoteAssessment | null,
  col?: NoteColumnKey
): number | undefined {
  if (!note || !col) return undefined;
  const upper = col;
  const lower = col.toLowerCase();
  const val = note[upper] !== undefined ? note[upper] : note[lower];
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export function calculateNoteAverage(note?: StudentNoteAssessment | null): number | null {
  if (!note) return null;
  const values: number[] = [];
  NOTE_COLUMNS.forEach((col) => {
    const val = getStudentNoteScore(note, col);
    if (val !== undefined) values.push(val);
  });
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

export function getNoteColumnLabel(col: NoteColumnKey): string {
  return col.startsWith('C') ? `P${col}` : col;
}

export function getPairedNoteColumnForPh(ph: PhColumnKey): NoteColumnKey {
  const index = PH_COLUMNS.indexOf(ph);
  return index >= 0 ? NOTE_COLUMNS[index] : NOTE_COLUMNS[0];
}

export function calculatePairedPhNoteScore(
  phVal?: number | null,
  noteVal?: number | null
): number | null {
  const hasPh = typeof phVal === 'number' && Number.isFinite(phVal);
  const hasNote = typeof noteVal === 'number' && Number.isFinite(noteVal);

  if (hasPh && hasNote) {
    return Math.round(((phVal + noteVal) / 2) * 10) / 10;
  }
  if (hasPh) {
    return phVal;
  }
  if (hasNote) {
    return noteVal;
  }
  return null;
}

export function calculateCombinedStudentAverage(
  phScores: StudentPhScores | undefined | null,
  noteScores: StudentNoteAssessment | undefined | null
): number | null {
  const values: number[] = [];

  // 1. Gather all filled PH scores (PH1 to PH15)
  if (phScores) {
    PH_COLUMNS.forEach((ph) => {
      const val = phScores[ph];
      if (typeof val === 'number' && Number.isFinite(val)) {
        values.push(val);
      }
    });
  }

  // 2. Gather all filled Note scores (C1 to C15)
  if (noteScores) {
    NOTE_COLUMNS.forEach((col) => {
      const val = getStudentNoteScore(noteScores, col);
      if (typeof val === 'number' && Number.isFinite(val)) {
        values.push(val);
      }
    });
  }

  // If no scores are filled at all, return null
  if (values.length === 0) return null;

  // Only filled parts are averaged (empty parts are skipped)
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

export interface SubjectAssessment {
  id: string;
  namaMapel: string;
  scores: Record<string, StudentPhScores>;
  notes?: Record<string, StudentNoteAssessment>;
}

