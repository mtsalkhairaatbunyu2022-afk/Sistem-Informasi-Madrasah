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

export function inferKelasFromSheetName(sheetName: string): string | null {
  const cleaned = sheetName.trim().toUpperCase();
  if (!cleaned) return null;

  // Match Roman grade (VIII before VII so VIII doesn't match VII)
  const romanMatch = cleaned.match(/\b(?:KELAS\s*)?(VIII|VII|IX)(?:[\s\-_]*([A-Z0-9]{1,3}))?\b/);
  if (romanMatch) {
    const base = romanMatch[1];
    const suffix = romanMatch[2] ? romanMatch[2].trim() : '';
    return suffix ? `${base} ${suffix}`.slice(0, 20) : base;
  }

  // Match numeric grade 7, 8, or 9 (e.g. "7", "Kelas 7", "8A", "9-B")
  const numMatch = cleaned.match(/\b(?:KELAS\s*)?([789])(?:[\s\-_]*([A-Z]{1,3}))?\b/);
  if (numMatch) {
    const base = normalizeKelas(numMatch[1]);
    const suffix = numMatch[2] ? numMatch[2].trim() : '';
    return suffix ? `${base} ${suffix}`.slice(0, 20) : base;
  }

  return null;
}

export function getClassSortRank(kelas: string): number {
  const base = getBaseGrade(kelas);
  if (base === 'VII') return 1;
  if (base === 'VIII') return 2;
  if (base === 'IX') return 3;
  return 4;
}

export function compareStudentsByClassAndNomor(a: Student, b: Student): number {
  const kelasA = normalizeKelas(a.kelas);
  const kelasB = normalizeKelas(b.kelas);

  const rankDiff = getClassSortRank(kelasA) - getClassSortRank(kelasB);
  if (rankDiff !== 0) return rankDiff;

  const kelasDiff = kelasA.localeCompare(kelasB, 'id', {
    numeric: true,
    sensitivity: 'base',
  });
  if (kelasDiff !== 0) return kelasDiff;

  const nomorDiff = (a.nomor || 0) - (b.nomor || 0);
  if (nomorDiff !== 0) return nomorDiff;

  return a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' });
}

export function sortStudentsByClassAndNomor(students: Student[]): Student[] {
  return [...students].sort(compareStudentsByClassAndNomor);
}

export function getNextNomorForKelas(students: Student[], kelas: string): number {
  const targetKelas = normalizeKelas(kelas);
  let maxNomor = 0;
  for (const s of students) {
    if (normalizeKelas(s.kelas) === targetKelas && s.nomor > maxNomor) {
      maxNomor = s.nomor;
    }
  }
  return maxNomor + 1;
}

/**
 * Ensures every class's student numbering starts at 1 (never continuing from another class).
 * Only renumbers classes whose minimum nomor is > 1.
 */
export function normalizeClassStartNumbers(students: Student[]): {
  normalized: Student[];
  changed: Student[];
} {
  const sorted = sortStudentsByClassAndNomor(students);
  const byKelas = new Map<string, Student[]>();

  for (const student of sorted) {
    const k = normalizeKelas(student.kelas);
    const list = byKelas.get(k);
    if (list) list.push(student);
    else byKelas.set(k, [student]);
  }

  const renumberedById = new Map<string, Student>();
  const changed: Student[] = [];

  for (const [, classStudents] of byKelas) {
    const minNomor = classStudents.reduce(
      (min, s) => (s.nomor < min ? s.nomor : min),
      Infinity
    );
    if (minNomor > 1) {
      classStudents.forEach((student, idx) => {
        const nextNomor = idx + 1;
        if (student.nomor !== nextNomor) {
          const updated = { ...student, nomor: nextNomor };
          renumberedById.set(student.id, updated);
          changed.push(updated);
        }
      });
    }
  }

  const normalized = sorted.map((s) => renumberedById.get(s.id) || s);
  return { normalized, changed };
}

export async function parseStudentsFromExcel(file: File): Promise<Student[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('File Excel tidak memiliki sheet data.');
  }

  const allStudents: Student[] = [];
  const isMultiSheet = workbook.SheetNames.length > 1;

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
    if (!rows || rows.length === 0) continue;

    const sheetKelas = inferKelasFromSheetName(sheetName);

    // Locate header row within first 15 rows
    let headerRowIdx = -1;
    let nomorCol = -1;
    let namaCol = 0;
    let kelasCol = -1;

    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const row = rows[i].map((cell) => String(cell ?? '').trim().toUpperCase());
      const foundNama = row.findIndex(
        (col) => col === 'NAMA' || col === 'NAMA SISWA' || col === 'NAMA LENGKAP' || col.includes('NAMA')
      );
      const foundKelas = row.findIndex((col) => col === 'KELAS' || col.includes('KELAS'));
      const foundNomor = row.findIndex(
        (col) =>
          col === 'NOMOR' ||
          col === 'NO' ||
          col === 'NO.' ||
          col === 'NO URUT' ||
          col === 'NOMOR URUT'
      );

      const isExplicitNamaHeader =
        foundNama !== -1 &&
        (row[foundNama] === 'NAMA' ||
          row[foundNama] === 'NAMA SISWA' ||
          row[foundNama] === 'NAMA LENGKAP');

      if (
        foundNama !== -1 &&
        (foundKelas !== -1 || foundNomor !== -1 || isExplicitNamaHeader)
      ) {
        headerRowIdx = i;
        namaCol = foundNama;
        kelasCol = foundKelas;
        nomorCol = foundNomor;
        break;
      }
    }

    // If multi-sheet workbook has an auxiliary sheet without headers/student columns, skip it safely
    if (headerRowIdx === -1) {
      if (isMultiSheet && !sheetKelas) {
        continue;
      }
      // Heuristic for headerless sheets: [Nomor, Nama, Kelas] vs [Nama, Kelas]
      const firstNonEmpty = rows.find((r) => r && r.some((c) => String(c ?? '').trim() !== ''));
      if (!firstNonEmpty) continue;
      const col0 = String(firstNonEmpty[0] ?? '').trim();
      if (/^\d+$/.test(col0) && firstNonEmpty.length >= 2) {
        nomorCol = 0;
        namaCol = 1;
        kelasCol = firstNonEmpty.length >= 3 ? 2 : -1;
      } else {
        namaCol = 0;
        kelasCol = firstNonEmpty.length >= 2 ? 1 : -1;
      }
    }

    const startIdx = headerRowIdx !== -1 ? headerRowIdx + 1 : 0;
    const autoNomorByKelas: Record<string, number> = {};

    for (let i = startIdx; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      const rawNama = String(row[namaCol] ?? '').trim().slice(0, 150);
      if (!rawNama) continue;

      // Skip accidental repeated header row
      const upperNama = rawNama.toUpperCase();
      if (
        upperNama === 'NAMA' ||
        upperNama === 'NAMA SISWA' ||
        upperNama === 'NAMA LENGKAP'
      ) {
        continue;
      }

      const rawKelasCell = kelasCol !== -1 ? String(row[kelasCol] ?? '').trim() : '';
      const resolvedKelas = rawKelasCell
        ? normalizeKelas(rawKelasCell)
        : sheetKelas || 'VII';

      const nextClassAutoNomor = (autoNomorByKelas[resolvedKelas] || 0) + 1;
      autoNomorByKelas[resolvedKelas] = nextClassAutoNomor;

      const rawNomor = nomorCol !== -1 ? Number(String(row[nomorCol] ?? '').trim()) : NaN;
      const nomor =
        !isNaN(rawNomor) && rawNomor > 0
          ? Math.min(Math.floor(rawNomor), 100000)
          : nextClassAutoNomor;

      allStudents.push({
        id: crypto.randomUUID(),
        nomor,
        nama: rawNama,
        kelas: resolvedKelas.slice(0, 20),
      });
    }
  }

  if (allStudents.length === 0) {
    throw new Error(
      'Tidak ada data siswa valid yang ditemukan. Pastikan terdapat kolom NAMA dan KELAS (atau nama sheet mencantumkan kelas, misal VII / VIII / IX). Kolom NOMOR opsional.'
    );
  }

  return normalizeClassStartNumbers(allStudents).normalized;
}

export async function downloadStudentTemplateExcel(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Data Siswa');

  worksheet.columns = [
    { header: 'NOMOR', key: 'nomor', width: 10 },
    { header: 'NAMA', key: 'nama', width: 32 },
    { header: 'KELAS', key: 'kelas', width: 16 },
  ];

  const thinBlackBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } },
  };

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = thinBlackBorder;
  });

  const sampleRows = [
    { nomor: 1, nama: 'Ahmad Fauzi', kelas: 'VII' },
    { nomor: 2, nama: 'Nurul Hidayah', kelas: 'VII' },
    { nomor: 1, nama: 'Siti Aisyah', kelas: 'VIII' },
    { nomor: 2, nama: 'Budi Santoso', kelas: 'VIII' },
    { nomor: 1, nama: 'Muhammad Rizky', kelas: 'IX' },
  ];

  sampleRows.forEach(item => {
    const row = worksheet.addRow(item);
    row.eachCell((cell, colNumber) => {
      cell.border = thinBlackBorder;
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

export type SemesterType = 'ganjil' | 'genap';

export function getCurrentAcademicContext(): {
  academicStartYear: number;
  semester: SemesterType;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1..12
  if (month >= 7) {
    return { academicStartYear: year, semester: 'ganjil' };
  }
  return { academicStartYear: year - 1, semester: 'genap' };
}

export function getSemesterMonthPrefixes(
  academicStartYear: number,
  semester: SemesterType
): string[] {
  if (semester === 'ganjil') {
    return ['07', '08', '09', '10', '11', '12'].map(
      (m) => `${academicStartYear}-${m}`
    );
  }
  return ['01', '02', '03', '04', '05', '06'].map(
    (m) => `${academicStartYear + 1}-${m}`
  );
}

export function matchesMonthFilter(
  dateStr: string,
  monthFilter?: string | string[]
): boolean {
  if (!monthFilter) return true;
  if (Array.isArray(monthFilter)) {
    return monthFilter.some((prefix) => dateStr.startsWith(prefix));
  }
  return dateStr.startsWith(monthFilter);
}

export function computeStudentAttendanceCounts(
  studentId: string,
  attendanceMap: AttendanceMap,
  monthFilter?: string | string[]
): StudentAttendanceCounts {
  const counts: StudentAttendanceCounts = { H: 0, I: 0, S: 0, A: 0 };

  Object.entries(attendanceMap).forEach(([date, dayRecords]) => {
    if (!matchesMonthFilter(date, monthFilter)) return;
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

  const thinBlackBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } },
  };

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = thinBlackBorder;
  });

  sortStudentsByClassAndNomor(students).forEach(student => {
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
      cell.border = thinBlackBorder;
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

export async function exportAttendanceSemesterRecapToExcel(
  students: Student[],
  attendanceMap: AttendanceMap,
  options: {
    academicStartYear: number;
    semester: SemesterType;
    gradeLabel?: string;
  }
): Promise<void> {
  const { academicStartYear, semester, gradeLabel } = options;
  const monthPrefixes = getSemesterMonthPrefixes(academicStartYear, semester);
  const semesterTitle = semester === 'ganjil' ? 'GANJIL' : 'GENAP';
  const periodLabel =
    semester === 'ganjil'
      ? `Juli - Desember ${academicStartYear}`
      : `Januari - Juni ${academicStartYear + 1}`;
  const academicYearLabel = `${academicStartYear}/${academicStartYear + 1}`;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(`Semester ${semesterTitle}`);

  worksheet.mergeCells('A1:I1');
  worksheet.getCell('A1').value = `REKAP ABSENSI SEMESTER ${semesterTitle} (${periodLabel})`;
  worksheet.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FF000000' } };
  worksheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(1).height = 24;

  worksheet.mergeCells('A2:I2');
  worksheet.getCell('A2').value = `MTs Al-Khairaat Bunyu · Tahun Pelajaran ${academicYearLabel}${gradeLabel ? ` · ${gradeLabel}` : ''}`;
  worksheet.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF000000' } };
  worksheet.getCell('A2').alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(2).height = 18;

  worksheet.columns = [
    { key: 'nomor', width: 10 },
    { key: 'nama', width: 34 },
    { key: 'kelas', width: 12 },
    { key: 'h', width: 10 },
    { key: 'i', width: 10 },
    { key: 's', width: 10 },
    { key: 'a', width: 10 },
    { key: 'total', width: 12 },
    { key: 'persen', width: 16 },
  ];

  const thinBlackBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } },
  };

  const headerRow = worksheet.getRow(4);
  headerRow.values = ['NOMOR', 'NAMA', 'KELAS', 'H', 'I', 'S', 'A', 'TOTAL', 'KEHADIRAN (%)'];
  headerRow.height = 24;
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = thinBlackBorder;
  });

  sortStudentsByClassAndNomor(students).forEach(student => {
    const counts = computeStudentAttendanceCounts(
      student.id,
      attendanceMap,
      monthPrefixes
    );
    const total = counts.H + counts.I + counts.S + counts.A;
    const persen = total > 0 ? `${Math.round((counts.H / total) * 100)}%` : '0%';

    const row = worksheet.addRow({
      nomor: student.nomor,
      nama: student.nama,
      kelas: student.kelas,
      h: counts.H,
      i: counts.I,
      s: counts.S,
      a: counts.A,
      total,
      persen,
    });

    row.eachCell((cell, colNumber) => {
      cell.border = thinBlackBorder;
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 2 ? 'left' : 'center',
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const gradeSuffix = gradeLabel ? `_${gradeLabel.replace(/\s+/g, '_')}` : '';
  saveAs(
    new Blob([buffer]),
    `Rekap_Semester_${semester === 'ganjil' ? 'Ganjil' : 'Genap'}_${academicStartYear}_${academicStartYear + 1}${gradeSuffix}.xlsx`
  );
}

