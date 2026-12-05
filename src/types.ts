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

