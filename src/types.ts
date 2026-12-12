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

export interface SubjectAssessment {
  id: string;
  namaMapel: string;
  scores: Record<string, StudentPhScores>;
}
