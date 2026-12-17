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

export interface StudentNoteAssessment {
  c1?: number; // Nilai Catatan 1 (rentang 80 - 95)
  c2?: number; // Nilai Catatan 2 (rentang 80 - 95)
  c3?: number; // Nilai Catatan 3 (rentang 80 - 95)
  average?: number; // Rata-rata ketiga penilaian catatan (Nilai Akhir / Nilai Asli)
  kelengkapan?: NoteCompleteness;
  kerapian?: WritingNeatness;
}

export function calculateNoteAverage(note?: StudentNoteAssessment | null): number | null {
  if (!note) return null;
  const values: number[] = [];
  if (typeof note.c1 === 'number' && Number.isFinite(note.c1)) values.push(note.c1);
  if (typeof note.c2 === 'number' && Number.isFinite(note.c2)) values.push(note.c2);
  if (typeof note.c3 === 'number' && Number.isFinite(note.c3)) values.push(note.c3);
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

export interface SubjectAssessment {
  id: string;
  namaMapel: string;
  scores: Record<string, StudentPhScores>;
  notes?: Record<string, StudentNoteAssessment>;
}
