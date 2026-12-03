import { describe, expect, it } from "vitest";
import {
  buildCsvBuffer,
  buildExcelBuffer,
  buildPdfBuffer,
  shapePersianForPdf,
  type ExportColumn,
} from "@/lib/export";
import { equipmentSchema } from "@/modules/equipment/validators";
import { invoiceSchema, parseIntegerToman } from "@/modules/invoices/validators";

describe("equipment and invoice validators", () => {
  it("normalizes Persian quantity on equipment input", () => {
    const valid = equipmentSchema.safeParse({
      name: "سوئیچ ۲۴ پورت",
      quantity: "۱۲",
      status: "IN_REPAIR",
      receivedAt: "۱۴۰۵/۰۲/۱۰",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.quantity).toBe(12);
    }

    const zeroQty = equipmentSchema.safeParse({
      name: "تست",
      quantity: "0",
    });
    expect(zeroQty.success).toBe(false);
  });

  it("parses exact integer Toman amounts and rejects decimals or negatives", () => {
    expect(parseIntegerToman("۱٬۵۰۰٬۰۰۰")).toBe(1500000n);
    expect(parseIntegerToman("2500000")).toBe(2500000n);
    expect(parseIntegerToman("150.5")).toBeNull();
    expect(parseIntegerToman("-100")).toBeNull();

    const validInv = invoiceSchema.safeParse({
      invoiceNumber: "۱۲۳۴",
      vendor: "فروشگاه شبکه",
      amountRaw: "۱٬۲۵۰٬۰۰۰",
      status: "INITIAL",
    });
    expect(validInv.success).toBe(true);

    const decimalInv = invoiceSchema.safeParse({
      invoiceNumber: "1234",
      vendor: "فروشگاه",
      amountRaw: "12.5",
    });
    expect(decimalInv.success).toBe(false);
  });
});

describe("export generators (CSV, Excel, RTL PDF)", () => {
  interface SampleRow {
    code: string;
    name: string;
    amount: number;
  }

  const columns: ExportColumn<SampleRow>[] = [
    { header: "کد", width: 14, getValue: (r) => r.code },
    { header: "عنوان", width: 24, getValue: (r) => r.name },
    { header: "مبلغ", width: 16, isNumeric: true, getValue: (r) => r.amount },
  ];

  const rows: SampleRow[] = [
    { code: "EQ-101", name: "دوربین مداربسته", amount: 4500000 },
    { code: "=1+1", name: "تست فرمول", amount: 1000 },
  ];

  it("generates UTF-8 BOM CSV with formula-injection protection", () => {
    const buf = buildCsvBuffer(columns, rows);
    const text = buf.toString("utf8");
    expect(text.startsWith("\uFEFF")).toBe(true);
    expect(text).toContain("دوربین مداربسته");
    expect(text).toContain("'=1+1");
  });

  it("generates a valid .xlsx workbook buffer", async () => {
    const buf = await buildExcelBuffer("تجهیزات", columns, rows);
    // XLSX is a ZIP archive starting with 'PK'
    expect(buf.subarray(0, 2).toString("utf8")).toBe("PK");
    expect(buf.byteLength).toBeGreaterThan(1000);
  });

  it("shapes Persian RTL text and generates a valid PDF buffer", async () => {
    const shaped = shapePersianForPdf("تجهیز دوربین EQ-101");
    expect(shaped.length).toBeGreaterThan(5);

    const pdfBuf = await buildPdfBuffer(
      "گزارش آزمایشی",
      "تاریخ: ۱۴۰۵/۰۹/۱۳",
      columns,
      rows
    );
    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdfBuf.byteLength).toBeGreaterThan(2000);
  });
});
