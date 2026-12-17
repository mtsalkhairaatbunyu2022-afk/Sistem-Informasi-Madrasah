import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { calculateNoteAverage, PH_COLUMNS, Student, SubjectAssessment } from '../types';
import { sortStudentsByClassAndNomor } from './attendanceExcel';

export async function exportAssessmentRecapToExcel(
  subject: SubjectAssessment,
  students: Student[],
  gradeLabel?: string
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const safeSheetTitle = (subject.namaMapel || 'Penilaian Harian')
    .replace(/[\\/*?:[\]]/g, ' ')
    .trim()
    .slice(0, 31) || 'Penilaian Harian';

  const worksheet = workbook.addWorksheet(safeSheetTitle);

  worksheet.columns = [
    { header: 'NOMOR', key: 'nomor', width: 10 },
    { header: 'NAMA', key: 'nama', width: 32 },
    ...PH_COLUMNS.map((ph) => ({
      header: ph,
      key: ph.toLowerCase(),
      width: 9,
    })),
    { header: 'CATATAN 1 (C1)', key: 'catatan1', width: 16 },
    { header: 'CATATAN 2 (C2)', key: 'catatan2', width: 16 },
    { header: 'CATATAN 3 (C3)', key: 'catatan3', width: 16 },
    { header: 'NILAI AKHIR CATATAN (RATA-RATA)', key: 'nilaiAkhirCatatan', width: 28 },
    { header: 'KET. CATATAN', key: 'kelengkapanCatatan', width: 18 },
    { header: 'KERAPIAN TULISAN', key: 'kerapianTulisan', width: 18 },
  ];

  const thinBlackBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } },
  };

  const headerRow = worksheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: 'FF000000' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = thinBlackBorder;
  });

  sortStudentsByClassAndNomor(students).forEach((student) => {
    const studentScores = subject.scores?.[student.id] || {};
    const studentNotes = subject.notes?.[student.id];
    const avgScore =
      studentNotes?.average !== undefined
        ? studentNotes.average
        : calculateNoteAverage(studentNotes);

    const rowValues: Record<string, string | number> = {
      nomor: student.nomor,
      nama: student.nama,
    };

    PH_COLUMNS.forEach((ph) => {
      const val = studentScores[ph];
      rowValues[ph.toLowerCase()] = val !== undefined && val !== null ? val : '';
    });

    rowValues.catatan1 = studentNotes?.c1 !== undefined && studentNotes?.c1 !== null ? studentNotes.c1 : '';
    rowValues.catatan2 = studentNotes?.c2 !== undefined && studentNotes?.c2 !== null ? studentNotes.c2 : '';
    rowValues.catatan3 = studentNotes?.c3 !== undefined && studentNotes?.c3 !== null ? studentNotes.c3 : '';
    rowValues.nilaiAkhirCatatan = avgScore !== null && avgScore !== undefined ? avgScore : '';
    rowValues.kelengkapanCatatan = studentNotes?.kelengkapan || '';
    rowValues.kerapianTulisan = studentNotes?.kerapian || '';

    const row = worksheet.addRow(rowValues);
    row.height = 20;
    row.eachCell((cell, colNumber) => {
      cell.border = thinBlackBorder;
      cell.font = { size: 11, color: { argb: 'FF0F172A' } };
      cell.alignment = {
        vertical: 'middle',
        horizontal: colNumber === 2 ? 'left' : 'center',
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const safeMapel = (subject.namaMapel || 'Mapel')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const safeGrade = gradeLabel ? `_${gradeLabel.replace(/\s+/g, '_')}` : '';
  saveAs(new Blob([buffer]), `Rekap_Penilaian_${safeMapel}${safeGrade}.xlsx`);
}
