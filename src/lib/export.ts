import path from "path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import bidiFactory from "bidi-js";

const bidi = bidiFactory();
const ARABIC_OR_PERSIAN_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PDF_RTL_FEATURES = ["liga"] as unknown as PDFKit.Mixins.TextOptions["features"];
const RTL_MIRROR_MAP: Record<string, string> = {
  "(": ")",
  ")": "(",
  "[": "]",
  "]": "[",
  "{": "}",
  "}": "{",
};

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
 * Prepares a single line for PDFKit + fontkit rendering.
 * fontkit automatically shapes Arabic/Persian letters and reverses the entire
 * RTL line into visual LTR order when `features` is provided, so embedded LTR
 * runs (Latin codes, numbers, dates) are pre-reversed and paired RTL brackets
 * are mirrored beforehand.
 */
export function preparePdfLine(text: string): {
  text: string;
  isRtl: boolean;
} {
  if (!text) return { text: "", isRtl: false };
  if (!ARABIC_OR_PERSIAN_RE.test(text)) {
    return { text, isRtl: false };
  }

  const levels = bidi.getEmbeddingLevels(text, "rtl");
  let out = "";
  let i = 0;
  while (i < text.length) {
    const lvl = levels.levels[i];
    let j = i + 1;
    while (j < text.length && levels.levels[j] === lvl) j++;
    if (lvl % 2 === 0) {
      for (let k = j - 1; k >= i; k--) {
        out += text[k];
      }
    } else {
      for (let k = i; k < j; k++) {
        out += RTL_MIRROR_MAP[text[k]] ?? text[k];
      }
    }
    i = j;
  }

  return { text: out, isRtl: true };
}

export function shapePersianForPdf(text: string): string {
  return preparePdfLine(text).text;
}

function measurePdfLineWidth(
  doc: PDFKit.PDFDocument,
  logicalLine: string
): number {
  const prepared = preparePdfLine(logicalLine);
  return doc.widthOfString(
    prepared.text,
    prepared.isRtl ? { features: PDF_RTL_FEATURES } : undefined
  );
}

function wrapLogicalTextForPdf(
  doc: PDFKit.PDFDocument,
  rawText: string,
  maxWidth: number
): string[] {
  const clean = rawText.replace(/\r\n/g, "\n").trim();
  if (!clean) return [""];

  const lines: string[] = [];
  for (const paragraph of clean.split("\n")) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measurePdfLineWidth(doc, candidate) <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = "";
      }

      if (measurePdfLineWidth(doc, word) <= maxWidth) {
        current = word;
      } else {
        // Break overly long unspaced tokens (e.g. long serial numbers) cleanly
        let chunk = "";
        for (const ch of word) {
          const nextChunk = chunk + ch;
          if (chunk && measurePdfLineWidth(doc, nextChunk) > maxWidth) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk = nextChunk;
          }
        }
        current = chunk;
      }
    }
    if (current) lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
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
    font: fontRegular,
  });

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.registerFont("Vazir", fontRegular);
  doc.registerFont("VazirBold", fontBold);

  const pageWidth =
    doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const startX = doc.page.margins.left;

  // Title & subtitle (wrapped in logical order so multi-line headers stay RTL-ordered)
  doc.font("VazirBold").fontSize(14).fillColor("#0f172a");
  let y = doc.page.margins.top;
  const titleLineHeight = doc.currentLineHeight(true) + 2;
  for (const line of wrapLogicalTextForPdf(doc, title, pageWidth)) {
    const p = preparePdfLine(line);
    doc.text(p.text, startX, y, {
      width: pageWidth,
      align: "right",
      lineBreak: false,
      ...(p.isRtl ? { features: PDF_RTL_FEATURES } : {}),
    });
    y += titleLineHeight;
  }

  doc.font("Vazir").fontSize(9).fillColor("#475569");
  y += 2;
  const subLineHeight = doc.currentLineHeight(true) + 2;
  for (const line of wrapLogicalTextForPdf(doc, subtitle, pageWidth)) {
    const p = preparePdfLine(line);
    doc.text(p.text, startX, y, {
      width: pageWidth,
      align: "right",
      lineBreak: false,
      ...(p.isRtl ? { features: PDF_RTL_FEATURES } : {}),
    });
    y += subLineHeight;
  }

  y += 10;

  // RTL column layout: render columns from right to left
  const totalWeight = columns.reduce((s, c) => s + (c.width ?? 20), 0);
  const colWidths = columns.map(
    (c) => ((c.width ?? 20) / totalWeight) * pageWidth
  );
  const maxPageY = doc.page.height - doc.page.margins.bottom;

  function prepareRowLayout(cells: string[], isHeader: boolean) {
    doc.font(isHeader ? "VazirBold" : "Vazir").fontSize(isHeader ? 8.5 : 8);
    const lineHeight = doc.currentLineHeight(true) + 2;
    const wrappedCells = cells.map((cell, i) =>
      wrapLogicalTextForPdf(doc, cell, Math.max(20, colWidths[i] - 8))
    );
    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
    const padY = 5;
    const rowHeight = Math.max(isHeader ? 24 : 22, maxLines * lineHeight + padY * 2);
    return { wrappedCells, lineHeight, padY, rowHeight };
  }

  function renderRow(
    layout: ReturnType<typeof prepareRowLayout>,
    rowY: number,
    isHeader: boolean,
    zebra: boolean
  ): number {
    const { wrappedCells, lineHeight, padY, rowHeight } = layout;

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
      const cellWidth = Math.max(20, w - 8);
      const lines = wrappedCells[i];

      for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        const prepared = preparePdfLine(lines[lineIdx]);
        doc.text(
          prepared.text,
          cellX + 4,
          rowY + padY + lineIdx * lineHeight,
          {
            width: cellWidth,
            align: "right",
            lineBreak: false,
            ...(prepared.isRtl ? { features: PDF_RTL_FEATURES } : {}),
          }
        );
      }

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

  const headerTexts = columns.map((c) => c.header);
  const headerLayout = prepareRowLayout(headerTexts, true);
  y = renderRow(headerLayout, y, true, false);

  rows.forEach((row, idx) => {
    const values = columns.map((c) => String(c.getValue(row)));
    const rowLayout = prepareRowLayout(values, false);
    if (y + rowLayout.rowHeight > maxPageY) {
      doc.addPage();
      y = doc.page.margins.top;
      y = renderRow(headerLayout, y, true, false);
    }
    y = renderRow(rowLayout, y, false, idx % 2 === 1);
  });

  doc.end();
  return done;
}
