import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { PH_COLUMNS, Student, SubjectAssessment } from '../types';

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
  ];

  const thinBlackBorder: Partial<ExcelJS.Borders> = {
    top: { style: 'thin', color: { argb: 'FF1E293B' } },
    left: { style: 'thin', color: { argb: 'FF1E293B' } },
    bottom: { style: 'thin', color: { argb: 'FF1E293B' } },
    right: { style: 'thin', color: { argb: 'FF1E293B' } },
  };

  const headerRow = worksheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF1F5F9' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = thinBlackBorder;
  });

  students.forEach((student) => {
    const studentScores = subject.scores?.[student.id] || {};
    const rowValues: Record<string, string | number> = {
      nomor: student.nomor,
      nama: student.nama,
    };

    PH_COLUMNS.forEach((ph) => {
      const val = studentScores[ph];
      rowValues[ph.toLowerCase()] = val !== undefined && val !== null ? val : '';
    });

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
