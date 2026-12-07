import * as XLSX from 'xlsx';
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { AttendanceMap, Student } from '../types';

export function normalizeKelas(raw: unknown): string {
  const str = String(raw ?? '').trim().toUpperCase();
  if (!str) return 'VII';

  const cleaned = str.replace(/^KELAS\s*/i, '').trim();

  if (cleaned === '7' || cleaned === 'VII') return 'VII';
  if (cleaned === '8' || cleaned === 'VIII') return 'VIII';
  if (cleaned === '9' || cleaned === 'IX') return 'IX';

  if (cleaned.startsWith('7')) return 'VII' + cleaned.slice(1);
  if (cleaned.startsWith('8')) return 'VIII' + cleaned.slice(1);
  if (cleaned.startsWith('9')) return 'IX' + cleaned.slice(1);

  return cleaned;
}

export function getBaseGrade(kelas: string): string {
  const upper = kelas.toUpperCase().trim();
  if (upper.startsWith('VIII') || upper.startsWith('8')) return 'VIII';
  if (upper.startsWith('VII') || upper.startsWith('7')) return 'VII';
  if (upper.startsWith('IX') || upper.startsWith('9')) return 'IX';
  return upper;
}

export async function parseStudentsFromExcel(file: File): Promise<Student[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki sheet data.');
  }

  const worksheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });

  if (!rows || rows.length === 0) {
    throw new Error('File Excel kosong.');
  }

  // Locate header row within first 15 rows
  let headerRowIdx = -1;
  let nomorCol = -1;
  let namaCol = 0;
  let kelasCol = 1;

  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const row = rows[i].map(cell => String(cell ?? '').trim().toUpperCase());
    const foundNama = row.findIndex(col => col === 'NAMA' || col === 'NAMA SISWA' || col.includes('NAMA'));
    const foundKelas = row.findIndex(col => col === 'KELAS' || col.includes('KELAS'));
    const foundNomor = row.findIndex(
      col => col === 'NOMOR' || col === 'NO' || col === 'NO.' || col === 'NO URUT' || col === 'NOMOR URUT'
    );

    if (foundNama !== -1 && (foundKelas !== -1 || foundNomor !== -1)) {
      headerRowIdx = i;
      namaCol = foundNama;
      kelasCol = foundKelas !== -1 ? foundKelas : (foundNomor !== -1 ? 2 : 1);
      nomorCol = foundNomor;
      break;
    }
  }

  const startIdx = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
  const students: Student[] = [];
  let autoNomor = 1;

  for (let i = startIdx; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    const rawNama = String(row[namaCol] ?? '').trim().slice(0, 150);
    if (!rawNama) continue;

    // Skip accidental repeated header row
    if (rawNama.toUpperCase() === 'NAMA' || rawNama.toUpperCase() === 'NAMA SISWA') continue;

    const rawNomor = nomorCol !== -1 ? Number(String(row[nomorCol] ?? '').trim()) : NaN;
    const nomor = !isNaN(rawNomor) && rawNomor > 0 ? Math.min(Math.floor(rawNomor), 100000) : autoNomor;
    const rawKelas = row[kelasCol];
    const kelas = normalizeKelas(rawKelas).slice(0, 20);

    students.push({
      id: crypto.randomUUID(),
      nomor,
      nama: rawNama,
      kelas,
    });
    autoNomor++;
  }

  if (students.length === 0) {
    throw new Error('Tidak ada data siswa valid yang ditemukan. Pastikan terdapat kolom NAMA dan KELAS (kolom NOMOR opsional).');
  }

  return students;
}

export async function downloadStudentTemplateExcel(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Data Siswa');

  worksheet.columns = [
    { header: 'NOMOR', key: 'nomor', width: 10 },
    { header: 'NAMA', key: 'nama', width: 32 },
    { header: 'KELAS', key: 'kelas', width: 16 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF065F46' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
  });

  const sampleRows = [
    { nomor: 1, nama: 'Ahmad Fauzi', kelas: 'VII' },
    { nomor: 2, nama: 'Siti Aisyah', kelas: 'VIII' },
    { nomor: 3, nama: 'Muhammad Rizky', kelas: 'IX' },
  ];

  sampleRows.forEach(item => {
    const row = worksheet.addRow(item);
    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 2 ? 'left' : 'center',
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), 'Template_Data_Siswa.xlsx');
}

export interface StudentAttendanceCounts {
  H: number;
  I: number;
  S: number;
  A: number;
}

export function computeStudentAttendanceCounts(
  studentId: string,
  attendanceMap: AttendanceMap,
  monthPrefix?: string
): StudentAttendanceCounts {
  const counts: StudentAttendanceCounts = { H: 0, I: 0, S: 0, A: 0 };

  Object.entries(attendanceMap).forEach(([date, dayRecords]) => {
    if (monthPrefix && !date.startsWith(monthPrefix)) return;
    const status = dayRecords[studentId];
    if (status === 'H') counts.H++;
    else if (status === 'I') counts.I++;
    else if (status === 'S') counts.S++;
    else if (status === 'A') counts.A++;
  });

  return counts;
}

export async function exportAttendanceRecapToExcel(
  students: Student[],
  attendanceMap: AttendanceMap,
  options?: {
    monthPrefix?: string;
    fileSuffix?: string;
  }
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Rekap Absensi');

  worksheet.columns = [
    { header: 'NOMOR', key: 'nomor', width: 10 },
    { header: 'NAMA', key: 'nama', width: 34 },
    { header: 'H', key: 'h', width: 10 },
    { header: 'I', key: 'i', width: 10 },
    { header: 'S', key: 's', width: 10 },
    { header: 'A', key: 'a', width: 10 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF065F46' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
  });

  students.forEach(student => {
    const counts = computeStudentAttendanceCounts(
      student.id,
      attendanceMap,
      options?.monthPrefix
    );
    const row = worksheet.addRow({
      nomor: student.nomor,
      nama: student.nama,
      h: counts.H,
      i: counts.I,
      s: counts.S,
      a: counts.A,
    });

    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 2 ? 'left' : 'center',
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const suffix = options?.fileSuffix ? `_${options.fileSuffix}` : '';
  saveAs(new Blob([buffer]), `Rekap_Absensi_Siswa${suffix}.xlsx`);
}
