import path from "path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { PersianShaper } from "arabic-persian-reshaper";
import bidiFactory from "bidi-js";

const bidi = bidiFactory();

export interface ExportColumn<T> {
  key?: string;
  header: string;
  width?: number;
  isNumeric?: boolean;
  getValue: (row: T) => string | number;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const safe = /^[=+@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCsvBuffer<T>(
  columns: ExportColumn<T>[],
  rows: T[]
): Buffer {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(",");
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(c.getValue(row))).join(",")
  );
  const csv = "\uFEFF" + [headerLine, ...dataLines].join("\r\n");
  return Buffer.from(csv, "utf8");
}

export async function buildExcelBuffer<T>(
  sheetName: string,
  columns: ExportColumn<T>[],
  rows: T[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName.slice(0, 31), {
    views: [{ rightToLeft: true }],
  });

  sheet.columns = columns.map((c) => ({
    header: c.header,
    width: c.width ?? 20,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF1F5F9" },
  };
  headerRow.alignment = { horizontal: "right", vertical: "middle" };

  for (const row of rows) {
    const values = columns.map((c) => c.getValue(row));
    const added = sheet.addRow(values);
    added.alignment = { horizontal: "right", vertical: "middle" };
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Shapes Persian/Arabic contextual glyphs and reorders mixed RTL/LTR runs
 * into visual left-to-right order for PDFKit rendering.
 */
export function shapePersianForPdf(text: string): string {
  if (!text) return "";
  const shaped = PersianShaper.convertArabic(text);
  const levels = bidi.getEmbeddingLevels(shaped, "rtl");
  const indices = bidi.getReorderedIndices(shaped, levels);
  return indices.map((idx) => shaped[idx]).join("");
}

export async function buildPdfBuffer<T>(
  title: string,
  subtitle: string,
  columns: ExportColumn<T>[],
  rows: T[]
): Promise<Buffer> {
  const fontRegular = path.resolve(
    process.cwd(),
    "node_modules/vazirmatn/fonts/ttf/Vazirmatn-Regular.ttf"
  );
  const fontBold = path.resolve(
    process.cwd(),
    "node_modules/vazirmatn/fonts/ttf/Vazirmatn-Bold.ttf"
  );

  const doc = new PDFDocument({
    size: "A4",
    layout: columns.length > 5 ? "landscape" : "portrait",
    margin: 32,
  });

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.registerFont("Vazir", fontRegular);
  doc.registerFont("VazirBold", fontBold);

  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const startX = doc.page.margins.left;

  // Header
  doc.font("VazirBold").fontSize(14).fillColor("#0f172a");
  doc.text(shapePersianForPdf(title), startX, doc.page.margins.top, {
    width: pageWidth,
    align: "right",
  });

  doc.font("Vazir").fontSize(9).fillColor("#475569");
  doc.text(shapePersianForPdf(subtitle), startX, doc.y + 4, {
    width: pageWidth,
    align: "right",
  });

  let y = doc.y + 14;
  // RTL column layout: render columns from right to left
  const totalWeight = columns.reduce((s, c) => s + (c.width ?? 20), 0);
  const colWidths = columns.map(
    (c) => ((c.width ?? 20) / totalWeight) * pageWidth
  );

  function drawRow(
    cells: string[],
    rowY: number,
    isHeader: boolean,
    zebra: boolean
  ): number {
    const rowHeight = isHeader ? 24 : 22;
    if (isHeader) {
      doc.rect(startX, rowY, pageWidth, rowHeight).fill("#e2e8f0");
    } else if (zebra) {
      doc.rect(startX, rowY, pageWidth, rowHeight).fill("#f8fafc");
    }

    doc
      .font(isHeader ? "VazirBold" : "Vazir")
      .fontSize(isHeader ? 8.5 : 8)
      .fillColor("#0f172a");

    let rightCursor = startX + pageWidth;
    for (let i = 0; i < columns.length; i++) {
      const w = colWidths[i];
      const cellX = rightCursor - w;
      const text = shapePersianForPdf(cells[i].slice(0, 60));
      doc.text(text, cellX + 4, rowY + 6, {
        width: w - 8,
        align: "right",
        lineBreak: false,
        ellipsis: true,
      });
      rightCursor -= w;
    }

    doc
      .moveTo(startX, rowY + rowHeight)
      .lineTo(startX + pageWidth, rowY + rowHeight)
      .lineWidth(0.5)
      .strokeColor("#cbd5e1")
      .stroke();

    return rowY + rowHeight;
  }

  y = drawRow(
    columns.map((c) => c.header),
    y,
    true,
    false
  );

  const maxY = doc.page.height - doc.page.margins.bottom - 24;
  rows.forEach((row, idx) => {
    if (y > maxY) {
      doc.addPage();
      y = doc.page.margins.top;
      y = drawRow(
        columns.map((c) => c.header),
        y,
        true,
        false
      );
    }
    const values = columns.map((c) => String(c.getValue(row)));
    y = drawRow(values, y, false, idx % 2 === 1);
  });

  doc.end();
  return done;
}
