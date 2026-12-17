import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import {
  calculateCombinedStudentAverage,
  getStudentNoteScore,
  NOTE_COLUMNS,
  PH_COLUMNS,
  Student,
  SubjectAssessment,
} from '../types';
import { sortStudentsByClassAndNomor } from './attendanceExcel';

export async function exportAssessmentRecapToExcel(
  subject: SubjectAssessment,
  students: Student[],
  gradeLabel?: string
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const safeSheetTitle = (subject.namaMapel || 'Rekap Penilaian')
    .replace(/[\\/*?:[\]]/g, ' ')
    .trim()
    .slice(0, 31) || 'Rekap Penilaian';

  const worksheet = workbook.addWorksheet(safeSheetTitle);

  worksheet.columns = [
    { header: 'NOMOR', key: 'nomor', width: 9 },
    { header: 'NAMA', key: 'nama', width: 30 },
    ...PH_COLUMNS.map((ph) => ({
      header: ph,
      key: ph.toLowerCase(),
      width: 8,
    })),
    ...NOTE_COLUMNS.map((col) => ({
      header: col,
      key: col.toLowerCase(),
      width: 8,
    })),
    { header: 'RATA-RATA NILAI', key: 'rataRata', width: 18 },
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
    const combinedAvg = calculateCombinedStudentAverage(studentScores, studentNotes);

    const rowValues: Record<string, string | number> = {
      nomor: student.nomor,
      nama: student.nama,
    };

    PH_COLUMNS.forEach((ph) => {
      const val = studentScores[ph];
      rowValues[ph.toLowerCase()] = val !== undefined && val !== null ? val : '';
    });

    NOTE_COLUMNS.forEach((col) => {
      const val = getStudentNoteScore(studentNotes, col);
      rowValues[col.toLowerCase()] = val !== undefined && val !== null ? val : '';
    });

    rowValues.rataRata = combinedAvg !== null ? combinedAvg : '';

    const row = worksheet.addRow(rowValues);
    row.height = 20;
    row.eachCell((cell, colNumber) => {
      cell.border = thinBlackBorder;
      cell.font = {
        size: 11,
        color: { argb: 'FF0F172A' },
        bold: colNumber === worksheet.columns.length,
      };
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
