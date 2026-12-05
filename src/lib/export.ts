import { Asset } from '../types';
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType, ImageRun, PageOrientation } from 'docx';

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

export function exportToPDF(assets: Asset[]) {
  const doc = new jsPDF('landscape');
  doc.setFontSize(16);
  doc.text("Data Inventaris Madrasah", 14, 15);
  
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
      { content: 'Tanggal', rowSpan: 2, styles: { valign: 'middle' } }
    ],
    [
      { content: 'Baik', styles: { halign: 'center' } },
      { content: 'Rusak Ringan', styles: { halign: 'center' } },
      { content: 'Rusak Berat', styles: { halign: 'center' } }
    ]
  ];

  const tableRows: any[][] = [];

  assets.forEach((asset, index) => {
    const assetData = [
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
      asset.tanggal
    ];
    tableRows.push(assetData);
  });

  autoTable(doc, {
    head: tableHeaders as any,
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
    }
  });

  doc.save("Inventaris_Madrasah.pdf");
}

export async function exportToDocx(assets: Asset[]) {
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [500, 800, 1800, 1200, 1000, 800, 800, 800, 800, 1200, 1500, 1500, 1000],
    rows: [
      new TableRow({
        children: [
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "No.", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Gambar", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Nama Barang", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Kategori", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Jenis", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Jumlah", bold: true })] })] }),
          new TableCell({ columnSpan: 3, children: [new Paragraph({ children: [new TextRun({ text: "Kondisi", bold: true })], alignment: 'center' })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Sumber Dana", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Lokasi", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Alokasi", bold: true })] })] }),
          new TableCell({ rowSpan: 2, children: [new Paragraph({ children: [new TextRun({ text: "Tanggal", bold: true })] })] }),
        ]
      }),
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Baik", bold: true })], alignment: 'center' })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Rusak Ringan", bold: true })], alignment: 'center' })] }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: "Rusak Berat", bold: true })], alignment: 'center' })] }),
        ]
      }),
      ...assets.map((asset, index) => {
        let imageParagraph = new Paragraph("");
        if (asset.gambar) {
          try {
            const imageBytes = base64ToUint8Array(asset.gambar);
            const rawExt = getExtensionFromBase64(asset.gambar);
            const imageType = rawExt === 'jpeg' ? 'jpg' : rawExt;
            imageParagraph = new Paragraph({
              children: [
                new ImageRun({
                  data: imageBytes,
                  type: imageType as any,
                  transformation: {
                    width: 40,
                    height: 40,
                  },
                }),
              ],
            });
          } catch (e) {
            console.error("Failed to add image to Docx", e);
          }
        }

        return new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(String(index + 1))] }),
            new TableCell({ children: [imageParagraph] }),
            new TableCell({ children: [new Paragraph(asset.namaBarang || '-')] }),
            new TableCell({ children: [new Paragraph(asset.kategoriBarang || '-')] }),
            new TableCell({ children: [new Paragraph(asset.jenisBarang || '-')] }),
            new TableCell({ children: [new Paragraph(String(asset.jumlahBarang || 0))] }),
            new TableCell({ children: [new Paragraph(String(asset.kondisiBaik || 0))] }),
            new TableCell({ children: [new Paragraph(String(asset.kondisiRusakRingan || 0))] }),
            new TableCell({ children: [new Paragraph(String(asset.kondisiRusakBerat || 0))] }),
            new TableCell({ children: [new Paragraph(asset.sumberDana || '-')] }),
            new TableCell({ children: [new Paragraph(asset.lokasiPenyimpanan || '-')] }),
            new TableCell({ children: [new Paragraph(asset.alokasiPenggunaan || '-')] }),
            new TableCell({ children: [new Paragraph(asset.tanggal || '-')] }),
          ]
        });
      })
    ],
  });

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            orientation: PageOrientation.LANDSCAPE,
            width: 11906,
            height: 16838,
          },
        },
      },
      children: [
        new Paragraph({ children: [new TextRun({ text: "Data Inventaris Madrasah", bold: true, size: 28 })] }),
        new Paragraph({ text: "" }),
        table
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Inventaris_Madrasah.docx";
  link.click();
  window.URL.revokeObjectURL(url);
}
