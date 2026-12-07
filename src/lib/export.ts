import { Asset } from '../types';
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';

function getMimeTypeFromBase64(base64: string): string {
  const match = base64.match(/data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+).*,.*/);
  if (match && match.length > 1) {
    return match[1];
  }
  return 'image/jpeg';
}

function getExtensionFromBase64(base64: string): 'jpeg' | 'png' | 'gif' {
  const mime = getMimeTypeFromBase64(base64);
  if (mime.includes('png')) return 'png';
  if (mime.includes('gif')) return 'gif';
  return 'jpeg';
}

function base64ToUint8Array(base64: string) {
  const base64Data = base64.split(',')[1];
  const binaryString = window.atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export async function exportToExcel(assets: Asset[]) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Riwayat Aset');

  // Set row heights
  worksheet.getRow(1).height = 24;
  worksheet.getRow(2).height = 20;

  // Add columns config
  worksheet.columns = [
    { key: 'no', width: 6 },
    { key: 'gambar', width: 12 },
    { key: 'namaBarang', width: 25 },
    { key: 'kategori', width: 20 },
    { key: 'jenisBarang', width: 20 },
    { key: 'jumlah', width: 10 },
    { key: 'kondisiBaik', width: 12 },
    { key: 'kondisiRusakRingan', width: 15 },
    { key: 'kondisiRusakBerat', width: 15 },
    { key: 'sumberDana', width: 20 },
    { key: 'lokasi', width: 25 },
    { key: 'alokasi', width: 25 },
    { key: 'tanggal', width: 15 },
  ];

  // Set the values for headers
  worksheet.getCell('A1').value = 'No.';
  worksheet.getCell('B1').value = 'Gambar';
  worksheet.getCell('C1').value = 'Nama Barang';
  worksheet.getCell('D1').value = 'Kategori';
  worksheet.getCell('E1').value = 'Jenis Barang';
  worksheet.getCell('F1').value = 'Jumlah';
  worksheet.getCell('G1').value = 'Kondisi';
  worksheet.getCell('J1').value = 'Sumber Dana';
  worksheet.getCell('K1').value = 'Lokasi';
  worksheet.getCell('L1').value = 'Alokasi';
  worksheet.getCell('M1').value = 'Tanggal';

  worksheet.getCell('G2').value = 'Baik';
  worksheet.getCell('H2').value = 'Rusak Ringan';
  worksheet.getCell('I2').value = 'Rusak Berat';

  // Merge headers
  worksheet.mergeCells('A1:A2');
  worksheet.mergeCells('B1:B2');
  worksheet.mergeCells('C1:C2');
  worksheet.mergeCells('D1:D2');
  worksheet.mergeCells('E1:E2');
  worksheet.mergeCells('F1:F2');
  worksheet.mergeCells('G1:I1');
  worksheet.mergeCells('J1:J2');
  worksheet.mergeCells('K1:K2');
  worksheet.mergeCells('L1:L2');
  worksheet.mergeCells('M1:M2');

  // Format headers
  const headerCells = ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'J1', 'K1', 'L1', 'M1', 'G2', 'H2', 'I2'];
  headerCells.forEach(cellId => {
    const cell = worksheet.getCell(cellId);
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF059669' } // emerald-600
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  });

  assets.forEach((asset, index) => {
    const rowIndex = index + 3; // Starts at Row 3 because of double headers
    const row = worksheet.addRow({
      no: index + 1,
      namaBarang: asset.namaBarang,
      kategori: asset.kategoriBarang,
      jenisBarang: asset.jenisBarang,
      jumlah: asset.jumlahBarang,
      kondisiBaik: asset.kondisiBaik,
      kondisiRusakRingan: asset.kondisiRusakRingan,
      kondisiRusakBerat: asset.kondisiRusakBerat,
      sumberDana: asset.sumberDana,
      lokasi: asset.lokasiPenyimpanan,
      alokasi: asset.alokasiPenggunaan,
      tanggal: asset.tanggal
    });
    
    // Set cell borders and center aligning numbers
    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
      };
      if ([1, 6, 7, 8, 9, 13].includes(colNumber)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      } else {
        cell.alignment = { vertical: 'middle' };
      }
    });

    if (asset.gambar) {
      row.height = 60; 
      try {
        const imageId = workbook.addImage({
          base64: asset.gambar,
          extension: getExtensionFromBase64(asset.gambar)
        });
        
        worksheet.addImage(imageId, {
          tl: { col: 1.2, row: rowIndex - 1 + 0.1 }, 
          ext: { width: 55, height: 55 }, 
        });
      } catch(e) {
        console.error("Failed to add image to Excel", e);
      }
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(new Blob([buffer]), 'Inventaris_Madrasah.xlsx');
}

export interface OfficialReportOptions {
  namaMadrasah?: string;
  alamatMadrasah?: string;
  judulLaporan?: string;
  periodeLaporan?: string;
  nomorSurat?: string;
  tempatTanggal?: string;
  namaKepalaMadrasah?: string;
  nipKepalaMadrasah?: string;
  namaWakaSarpras?: string;
  nipWakaSarpras?: string;
}

const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function formatTodayIndonesian(): string {
  const now = new Date();
  return `${now.getDate()} ${BULAN_ID[now.getMonth()]} ${now.getFullYear()}`;
}

async function loadLogoBytes(): Promise<Uint8Array | null> {
  try {
    const res = await fetch('/logo.png');
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
}

export function exportToPDF(assets: Asset[]) {
  const doc = new jsPDF('landscape');
  doc.setFontSize(16);
  doc.text('Data Inventaris Madrasah', 14, 15);

  const tableHeaders = [
    [
      { content: 'No.', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      { content: 'Gambar', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Nama Barang', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Kategori', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Jenis', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Jumlah', rowSpan: 2, styles: { halign: 'center', valign: 'middle' } },
      { content: 'Kondisi', colSpan: 3, styles: { halign: 'center' } },
      { content: 'Sumber Dana', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Lokasi', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Alokasi', rowSpan: 2, styles: { valign: 'middle' } },
      { content: 'Tanggal', rowSpan: 2, styles: { valign: 'middle' } },
    ],
    [
      { content: 'Baik', styles: { halign: 'center' } },
      { content: 'Rusak Ringan', styles: { halign: 'center' } },
      { content: 'Rusak Berat', styles: { halign: 'center' } },
    ],
  ];

  const tableRows = assets.map((asset, index) => [
    String(index + 1),
    '',
    asset.namaBarang,
    asset.kategoriBarang,
    asset.jenisBarang,
    String(asset.jumlahBarang),
    String(asset.kondisiBaik),
    String(asset.kondisiRusakRingan),
    String(asset.kondisiRusakBerat),
    asset.sumberDana,
    asset.lokasiPenyimpanan,
    asset.alokasiPenggunaan,
    asset.tanggal,
  ]);

  autoTable(doc, {
    head: tableHeaders as unknown as string[][],
    body: tableRows,
    startY: 20,
    theme: 'grid',
    headStyles: { fillColor: [5, 150, 105], textColor: [255, 255, 255], fontStyle: 'bold' },
    bodyStyles: { minCellHeight: 20, valign: 'middle' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 20 },
      2: { cellWidth: 35 },
      3: { cellWidth: 25 },
      4: { cellWidth: 25 },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 15, halign: 'center' },
      7: { cellWidth: 15, halign: 'center' },
      8: { cellWidth: 15, halign: 'center' },
      9: { cellWidth: 25 },
      10: { cellWidth: 25 },
      11: { cellWidth: 25 },
      12: { cellWidth: 20, halign: 'center' },
    },
    didDrawCell: function (data) {
      if (data.column.index === 1 && data.cell.section === 'body') {
        const asset = assets[data.row.index];
        if (asset.gambar) {
          try {
            const ext = getExtensionFromBase64(asset.gambar).toUpperCase();
            doc.addImage(asset.gambar, ext, data.cell.x + 2, data.cell.y + 2, 16, 16);
          } catch (e) {
            console.error('Failed to add image to PDF', e);
          }
        }
      }
    },
  });

  doc.save('Inventaris_Madrasah.pdf');
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const THIN_GRAY_BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
const TABLE_BORDERS = {
  top: THIN_GRAY_BORDER,
  bottom: THIN_GRAY_BORDER,
  left: THIN_GRAY_BORDER,
  right: THIN_GRAY_BORDER,
  insideHorizontal: THIN_GRAY_BORDER,
  insideVertical: THIN_GRAY_BORDER,
};
const CELL_MARGINS = { top: 80, bottom: 80, left: 100, right: 100 };

function makeHeaderCell(
  text: string,
  options?: { rowSpan?: number; columnSpan?: number }
): TableCell {
  return new TableCell({
    rowSpan: options?.rowSpan,
    columnSpan: options?.columnSpan,
    verticalAlign: VerticalAlign.CENTER,
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: '065F46' },
    margins: CELL_MARGINS,
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text,
            bold: true,
            color: 'FFFFFF',
            size: 18,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function makeBodyCell(
  content: string | Paragraph,
  align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT
): TableCell {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    children: [
      typeof content === 'string'
        ? new Paragraph({
            alignment: align,
            children: [
              new TextRun({
                text: content,
                size: 18,
                color: '1E293B',
                font: 'Calibri',
              }),
            ],
          })
        : content,
    ],
  });
}

export async function exportToDocx(assets: Asset[], options?: OfficialReportOptions) {
  const namaMadrasah = (options?.namaMadrasah || 'MTs Al-Khairaat Bunyu').trim();
  const alamatMadrasah = (
    options?.alamatMadrasah ||
    'Kecamatan Bunyu, Kabupaten Bulungan, Provinsi Kalimantan Utara'
  ).trim();
  const judulLaporan = (
    options?.judulLaporan ||
    'LAPORAN INVENTARIS SARANA DAN PRASARANA MADRASAH'
  ).trim();
  const periodeLaporan = (
    options?.periodeLaporan || `Tahun ${new Date().getFullYear()}`
  ).trim();
  const nomorSurat = (options?.nomorSurat || '').trim();
  const tempatTanggal = (
    options?.tempatTanggal || `Bunyu, ${formatTodayIndonesian()}`
  ).trim();
  const namaKepala = (options?.namaKepalaMadrasah || '').trim();
  const nipKepala = (options?.nipKepalaMadrasah || '').trim();
  const namaWaka = (options?.namaWakaSarpras || '').trim();
  const nipWaka = (options?.nipWakaSarpras || '').trim();

  const logoBytes = await loadLogoBytes();

  // --- KOP SURAT ---
  const kopTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
      bottom: { style: BorderStyle.DOUBLE, size: 18, color: '065F46' },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 14, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 120, left: 40, right: 80 },
            children: [
              logoBytes
                ? new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new ImageRun({
                        data: logoBytes,
                        type: 'png',
                        transformation: { width: 58, height: 58 },
                      }),
                    ],
                  })
                : new Paragraph({ text: '' }),
            ],
          }),
          new TableCell({
            width: { size: 72, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 40, bottom: 120, left: 40, right: 40 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 30 },
                children: [
                  new TextRun({
                    text: 'LEMBAGA PENDIDIKAN ISLAM AL-KHAIRAAT',
                    bold: true,
                    size: 22,
                    color: '0F172A',
                    font: 'Calibri',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 30 },
                children: [
                  new TextRun({
                    text: namaMadrasah.toUpperCase(),
                    bold: true,
                    size: 30,
                    color: '065F46',
                    font: 'Calibri',
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({
                    text: alamatMadrasah,
                    size: 19,
                    color: '475569',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 14, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ text: '' })],
          }),
        ],
      }),
    ],
  });

  // --- SUMMARY TOTALS ---
  const summaryTotals = assets.reduce(
    (acc, a) => {
      acc.unit += Number(a.jumlahBarang || 0);
      acc.baik += Number(a.kondisiBaik || 0);
      acc.ringan += Number(a.kondisiRusakRingan || 0);
      acc.berat += Number(a.kondisiRusakBerat || 0);
      return acc;
    },
    { unit: 0, baik: 0, ringan: 0, berat: 0 }
  );

  const summaryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: [
          'Total Jenis / Entri Aset',
          'Total Unit Barang',
          'Kondisi Baik',
          'Kondisi Rusak Ringan',
          'Kondisi Rusak Berat',
        ].map(
          (title) =>
            new TableCell({
              verticalAlign: VerticalAlign.CENTER,
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F5F9' },
              margins: CELL_MARGINS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: title, bold: true, size: 18, color: '334155', font: 'Calibri' }),
                  ],
                }),
              ],
            })
        ),
      }),
      new TableRow({
        children: [
          String(assets.length),
          String(summaryTotals.unit),
          String(summaryTotals.baik),
          String(summaryTotals.ringan),
          String(summaryTotals.berat),
        ].map(
          (val) =>
            new TableCell({
              verticalAlign: VerticalAlign.CENTER,
              margins: CELL_MARGINS,
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: val, bold: true, size: 22, color: '065F46', font: 'Calibri' }),
                  ],
                }),
              ],
            })
        ),
      }),
    ],
  });

  // --- MAIN INVENTORY TABLE ---
  const inventoryTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    columnWidths: [550, 850, 1850, 1250, 1100, 750, 750, 900, 900, 1250, 1350, 1450, 1050],
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          makeHeaderCell('No.', { rowSpan: 2 }),
          makeHeaderCell('Gambar', { rowSpan: 2 }),
          makeHeaderCell('Nama Barang', { rowSpan: 2 }),
          makeHeaderCell('Kategori', { rowSpan: 2 }),
          makeHeaderCell('Jenis', { rowSpan: 2 }),
          makeHeaderCell('Jumlah', { rowSpan: 2 }),
          makeHeaderCell('Kondisi', { columnSpan: 3 }),
          makeHeaderCell('Sumber Dana', { rowSpan: 2 }),
          makeHeaderCell('Lokasi', { rowSpan: 2 }),
          makeHeaderCell('Alokasi', { rowSpan: 2 }),
          makeHeaderCell('Tanggal', { rowSpan: 2 }),
        ],
      }),
      new TableRow({
        tableHeader: true,
        children: [
          makeHeaderCell('Baik'),
          makeHeaderCell('Rusak Ringan'),
          makeHeaderCell('Rusak Berat'),
        ],
      }),
      ...assets.map((asset, index) => {
        let imageParagraph = new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: '-', size: 18, color: '94A3B8', font: 'Calibri' })],
        });
        if (asset.gambar) {
          try {
            const imageBytes = base64ToUint8Array(asset.gambar);
            const rawExt = getExtensionFromBase64(asset.gambar);
            const imageType = rawExt === 'jpeg' ? 'jpg' : rawExt;
            imageParagraph = new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: imageBytes,
                  type: imageType,
                  transformation: { width: 42, height: 42 },
                }),
              ],
            });
          } catch (e) {
            console.error('Failed to add image to Docx', e);
          }
        }

        return new TableRow({
          children: [
            makeBodyCell(String(index + 1), AlignmentType.CENTER),
            makeBodyCell(imageParagraph, AlignmentType.CENTER),
            makeBodyCell(asset.namaBarang || '-'),
            makeBodyCell(asset.kategoriBarang || '-'),
            makeBodyCell(asset.jenisBarang || '-'),
            makeBodyCell(String(asset.jumlahBarang ?? 0), AlignmentType.CENTER),
            makeBodyCell(String(asset.kondisiBaik ?? 0), AlignmentType.CENTER),
            makeBodyCell(String(asset.kondisiRusakRingan ?? 0), AlignmentType.CENTER),
            makeBodyCell(String(asset.kondisiRusakBerat ?? 0), AlignmentType.CENTER),
            makeBodyCell(asset.sumberDana || '-'),
            makeBodyCell(asset.lokasiPenyimpanan || '-'),
            makeBodyCell(asset.alokasiPenggunaan || '-'),
            makeBodyCell(asset.tanggal || '-', AlignmentType.CENTER),
          ],
        });
      }),
    ],
  });

  // --- SIGNATURE BLOCK (LEFT: KEPALA MADRASAH, RIGHT: WAKA SARPRAS) ---
  const buildSignerParagraphs = (
    topLine: string,
    roleTitle: string,
    name: string,
    nip: string
  ) => [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 30 },
      children: [new TextRun({ text: topLine, size: 20, font: 'Calibri', color: '0F172A' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 900 },
      children: [
        new TextRun({ text: roleTitle, bold: true, size: 20, font: 'Calibri', color: '0F172A' }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 30 },
      children: [
        new TextRun({
          text: name || '( ........................................ )',
          bold: true,
          underline: name ? {} : undefined,
          size: 20,
          font: 'Calibri',
          color: '0F172A',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: nip ? `NIP. ${nip}` : 'NIP. ..............................',
          size: 18,
          font: 'Calibri',
          color: '475569',
        }),
      ],
    }),
  ];

  const signatureTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            children: buildSignerParagraphs(
              'Mengetahui,',
              'Kepala Madrasah,',
              namaKepala,
              nipKepala
            ),
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            children: buildSignerParagraphs(
              tempatTanggal,
              'Waka Bidang Sarana & Prasarana,',
              namaWaka,
              nipWaka
            ),
          }),
        ],
      }),
    ],
  });

  const subtitleText = nomorSurat
    ? `${periodeLaporan}  |  Nomor: ${nomorSurat}`
    : periodeLaporan;

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              orientation: PageOrientation.LANDSCAPE,
              width: 11906,
              height: 16838,
            },
            margin: { top: 850, bottom: 850, left: 950, right: 950 },
          },
        },
        children: [
          kopTable,
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 60 },
            children: [
              new TextRun({
                text: judulLaporan.toUpperCase(),
                bold: true,
                size: 26,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 260 },
            children: [
              new TextRun({
                text: subtitleText,
                size: 20,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),

          // BAB I: PENDAHULUAN
          new Paragraph({
            spacing: { before: 120, after: 100 },
            children: [
              new TextRun({
                text: 'I. PENDAHULUAN',
                bold: true,
                size: 23,
                color: '065F46',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: 'A. Latar Belakang',
                bold: true,
                size: 20,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: `Pengelolaan sarana dan prasarana merupakan bagian penting dalam menunjang kelancaran proses pembelajaran dan tata kelola administrasi di ${namaMadrasah}. Pendataan aset secara berkala diperlukan agar seluruh barang inventaris tercatat dengan tertib, terpantau kondisi kelayakannya, serta dapat dipertanggungjawabkan secara administratif.`,
                size: 20,
                color: '1E293B',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: 'B. Maksud dan Tujuan',
                bold: true,
                size: 20,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 220 },
            children: [
              new TextRun({
                text: 'Laporan ini disusun untuk menyajikan data menyeluruh mengenai jenis, jumlah, kondisi fisik (baik, rusak ringan, dan rusak berat), sumber dana, lokasi penyimpanan, serta alokasi penggunaan aset madrasah sebagai bahan evaluasi pemeliharaan dan perencanaan pengadaan barang pada periode berjalan.',
                size: 20,
                color: '1E293B',
                font: 'Calibri',
              }),
            ],
          }),

          // BAB II: REKAPITULASI & DAFTAR INVENTARIS ASET
          new Paragraph({
            spacing: { before: 120, after: 120 },
            children: [
              new TextRun({
                text: 'II. REKAPITULASI DAN DAFTAR INVENTARIS ASET',
                bold: true,
                size: 23,
                color: '065F46',
                font: 'Calibri',
              }),
            ],
          }),
          summaryTable,
          new Paragraph({ text: '', spacing: { after: 140 } }),
          inventoryTable,

          // BAB III: PENUTUP
          new Paragraph({
            spacing: { before: 280, after: 100 },
            children: [
              new TextRun({
                text: 'III. PENUTUP',
                bold: true,
                size: 23,
                color: '065F46',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 320 },
            children: [
              new TextRun({
                text: `Demikian laporan inventaris sarana dan prasarana ${namaMadrasah} ini disusun dengan sebenar-benarnya berdasarkan data yang tercatat hingga tanggal laporan dibuat. Semoga laporan ini dapat digunakan sebagai acuan dalam pemeliharaan, pengawasan, serta pengembangan fasilitas madrasah demi mendukung mutu pendidikan yang lebih baik.`,
                size: 20,
                color: '1E293B',
                font: 'Calibri',
              }),
            ],
          }),

          // TANDA TANGAN
          signatureTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, 'Laporan_Inventaris_Madrasah.docx');
}
