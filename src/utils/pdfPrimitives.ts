import { AnalyticsDashboardResponse } from '../types/analytics.types';

export const PDF_COLORS = {
  brandTeal: '#0F766E',
  slateDark: '#1E293B',
  slateMuted: '#475569',
  border: '#CBD5E1',
  rowAlt: '#F8FAFC',
  white: '#FFFFFF',
} as const;

export interface PdfTableColumn {
  label: string;
  width: number;
  align?: 'left' | 'right' | 'center';
}

export function truncatePdfText(text: string, maxChars: number): string {
  if (text.length <= maxChars) {
    return text;
  }
  return `${text.slice(0, Math.max(1, maxChars - 3))}...`;
}

export function ensurePdfSpace(doc: PDFKit.PDFDocument, neededHeight: number): void {
  const bottomLimit = doc.page.height - doc.page.margins.bottom - 24;
  if (doc.y + neededHeight > bottomLimit) {
    doc.addPage();
  }
}

export function drawPdfHeaderBanner(
  doc: PDFKit.PDFDocument,
  report: AnalyticsDashboardResponse
): void {
  const startX = doc.page.margins.left;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const topY = doc.page.margins.top;

  doc.rect(startX, topY, width, 66).fill(PDF_COLORS.brandTeal);

  doc
    .font('Helvetica-Bold')
    .fontSize(16)
    .fillColor(PDF_COLORS.white)
    .text('DentaCare Connect', startX + 16, topY + 12);

  doc
    .font('Helvetica')
    .fontSize(10.5)
    .fillColor('#CCFBF1')
    .text(
      'Administrative Analytics & Clinical Follow-up Compliance Audit',
      startX + 16,
      topY + 34
    );

  const periodText = report.dateRange.isAllTime
    ? `Period: All Time (through ${report.dateRange.endDate})`
    : `Period: ${report.dateRange.startDate} to ${report.dateRange.endDate}`;

  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(PDF_COLORS.white)
    .text(periodText, startX + width - 210, topY + 16, { width: 194, align: 'right' })
    .text(
      `Generated: ${report.generatedAt.slice(0, 16).replace('T', ' ')} UTC`,
      startX + width - 210,
      topY + 32,
      { width: 194, align: 'right' }
    );

  doc.y = topY + 78;
}

export function drawPdfSectionHeading(doc: PDFKit.PDFDocument, title: string): void {
  ensurePdfSpace(doc, 42);
  doc.moveDown(0.5);
  const startX = doc.page.margins.left;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc
    .font('Helvetica-Bold')
    .fontSize(11.5)
    .fillColor(PDF_COLORS.brandTeal)
    .text(title, startX, doc.y);

  const lineY = doc.y + 3;
  doc
    .moveTo(startX, lineY)
    .lineTo(startX + width, lineY)
    .lineWidth(1)
    .strokeColor(PDF_COLORS.border)
    .stroke();

  doc.y = lineY + 8;
}

function drawPdfTableHeader(
  doc: PDFKit.PDFDocument,
  columns: readonly PdfTableColumn[],
  startX: number
): void {
  const totalWidth = columns.reduce((acc, col) => acc + col.width, 0);
  const headerY = doc.y;
  const rowHeight = 20;

  doc.rect(startX, headerY, totalWidth, rowHeight).fill(PDF_COLORS.brandTeal);

  let cursorX = startX;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(PDF_COLORS.white);
  for (const col of columns) {
    doc.text(col.label, cursorX + 5, headerY + 6, {
      width: col.width - 10,
      align: col.align ?? 'left',
      lineBreak: false,
    });
    cursorX += col.width;
  }

  doc.y = headerY + rowHeight;
}

export function drawPdfTable(
  doc: PDFKit.PDFDocument,
  columns: readonly PdfTableColumn[],
  rows: ReadonlyArray<ReadonlyArray<string>>,
  emptyMessage: string
): void {
  const startX = doc.page.margins.left;
  const totalWidth = columns.reduce((acc, col) => acc + col.width, 0);
  const rowHeight = 19;

  ensurePdfSpace(doc, 48);
  drawPdfTableHeader(doc, columns, startX);

  if (rows.length === 0) {
    doc.rect(startX, doc.y, totalWidth, 24).fillAndStroke(PDF_COLORS.rowAlt, PDF_COLORS.border);
    doc
      .font('Helvetica-Oblique')
      .fontSize(8.5)
      .fillColor(PDF_COLORS.slateMuted)
      .text(emptyMessage, startX + 8, doc.y + 7, { width: totalWidth - 16 });
    doc.y += 28;
    return;
  }

  rows.forEach((cells, rowIndex) => {
    const bottomLimit = doc.page.height - doc.page.margins.bottom - 24;
    if (doc.y + rowHeight > bottomLimit) {
      doc.addPage();
      drawPdfTableHeader(doc, columns, startX);
    }

    const rowY = doc.y;
    const bgColor = rowIndex % 2 === 1 ? PDF_COLORS.rowAlt : PDF_COLORS.white;
    doc.rect(startX, rowY, totalWidth, rowHeight).fill(bgColor);
    doc
      .moveTo(startX, rowY + rowHeight)
      .lineTo(startX + totalWidth, rowY + rowHeight)
      .lineWidth(0.5)
      .strokeColor(PDF_COLORS.border)
      .stroke();

    let cursorX = startX;
    doc.font('Helvetica').fontSize(8).fillColor(PDF_COLORS.slateDark);
    columns.forEach((col, colIndex) => {
      doc.text(cells[colIndex] ?? '', cursorX + 5, rowY + 5, {
        width: col.width - 10,
        align: col.align ?? 'left',
        lineBreak: false,
      });
      cursorX += col.width;
    });

    doc.y = rowY + rowHeight;
  });

  doc.moveDown(0.5);
}

export function drawPdfPageFooters(doc: PDFKit.PDFDocument): void {
  const pageRange = doc.bufferedPageRange();
  for (let i = 0; i < pageRange.count; i += 1) {
    doc.switchToPage(pageRange.start + i);
    const footerY = doc.page.height - doc.page.margins.bottom + 4;
    const startX = doc.page.margins.left;
    const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor(PDF_COLORS.slateMuted)
      .text('DentaCare Connect Clinic Audit Report — Confidential', startX, footerY, {
        width: width / 2,
        lineBreak: false,
      })
      .text(`Page ${i + 1} of ${pageRange.count}`, startX + width / 2, footerY, {
        width: width / 2,
        align: 'right',
        lineBreak: false,
      });
  }
}
