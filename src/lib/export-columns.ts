export interface SelectableFieldOption {
  key: string;
  label: string;
  defaultSelected?: boolean;
}

export const EQUIPMENT_EXPORT_OPTIONS: SelectableFieldOption[] = [
  { key: "trackingCode", label: "کد رهگیری", defaultSelected: true },
  { key: "name", label: "نام تجهیز", defaultSelected: true },
  { key: "category", label: "دسته‌بندی", defaultSelected: true },
  { key: "brandModel", label: "برند / مدل", defaultSelected: true },
  { key: "serialNumber", label: "شماره سریال", defaultSelected: true },
  { key: "quantity", label: "تعداد", defaultSelected: true },
  { key: "status", label: "وضعیت", defaultSelected: true },
  { key: "storageLocation", label: "محل نگهداری", defaultSelected: true },
  { key: "receivedAt", label: "تاریخ ورود", defaultSelected: true },
  { key: "project", label: "پروژه", defaultSelected: true },
  { key: "task", label: "تسک مرتبط", defaultSelected: false },
  { key: "deliveredBy", label: "تحویل‌دهنده", defaultSelected: false },
  { key: "receivedBy", label: "دریافت‌کننده", defaultSelected: false },
  { key: "appearanceCondition", label: "وضعیت ظاهری", defaultSelected: false },
  { key: "faultDescription", label: "شرح خرابی / توضیحات", defaultSelected: false },
];

export const INVOICE_EXPORT_OPTIONS: SelectableFieldOption[] = [
  { key: "invoiceNumber", label: "شماره فاکتور", defaultSelected: true },
  { key: "vendor", label: "فروشنده", defaultSelected: true },
  { key: "amount", label: "مبلغ (تومان)", defaultSelected: true },
  { key: "status", label: "وضعیت", defaultSelected: true },
  { key: "deliveredBy", label: "تحویل‌دهنده", defaultSelected: true },
  { key: "receivedAt", label: "تاریخ دریافت", defaultSelected: true },
  { key: "commerceReceiver", label: "تحویل بازرگانی", defaultSelected: true },
  { key: "accountingReceiver", label: "تحویل حسابداری", defaultSelected: true },
  { key: "project", label: "پروژه", defaultSelected: true },
  { key: "issuedAt", label: "تاریخ صدور", defaultSelected: false },
  { key: "category", label: "دسته‌بندی خرید", defaultSelected: false },
  { key: "handedToCommerceAt", label: "تاریخ تحویل به بازرگانی", defaultSelected: false },
  { key: "handedToAccountingAt", label: "تاریخ تحویل به حسابداری", defaultSelected: false },
  { key: "description", label: "شرح خرید", defaultSelected: false },
  { key: "managerNotes", label: "توضیحات مدیر", defaultSelected: false },
];

export const REPORT_EMPLOYEE_EXPORT_OPTIONS: SelectableFieldOption[] = [
  { key: "name", label: "نام نیرو", defaultSelected: true },
  { key: "isActive", label: "وضعیت", defaultSelected: true },
  { key: "completedEvents", label: "برنامه انجام‌شده", defaultSelected: true },
  { key: "openEvents", label: "برنامه باز", defaultSelected: true },
  { key: "overdueEvents", label: "عقب‌افتاده", defaultSelected: true },
  { key: "scheduledEvents", label: "کل برنامه‌ها (بازه)", defaultSelected: true },
  { key: "scheduledHours", label: "ساعات برنامه‌ریزی‌شده", defaultSelected: true },
];

export const REPORT_PROJECT_EXPORT_OPTIONS: SelectableFieldOption[] = [
  { key: "code", label: "کد پروژه", defaultSelected: true },
  { key: "name", label: "نام پروژه", defaultSelected: true },
  { key: "clientName", label: "کارفرما", defaultSelected: false },
  { key: "status", label: "وضعیت", defaultSelected: true },
  { key: "totalEvents", label: "کل برنامه‌ها", defaultSelected: true },
  { key: "completedEvents", label: "تکمیل‌شده", defaultSelected: true },
  { key: "overdueEvents", label: "عقب‌افتاده", defaultSelected: true },
  { key: "completionRate", label: "پیشرفت (٪)", defaultSelected: true },
  { key: "eventsInRange", label: "برنامه‌ها (بازه)", defaultSelected: true },
  { key: "equipmentCount", label: "تجهیزات", defaultSelected: true },
  { key: "invoiceCount", label: "فاکتورها", defaultSelected: true },
];

export const REPORT_EQUIPMENT_EXPORT_OPTIONS: SelectableFieldOption[] = [
  { key: "trackingCode", label: "کد رهگیری", defaultSelected: true },
  { key: "name", label: "نام تجهیز", defaultSelected: true },
  { key: "status", label: "وضعیت", defaultSelected: true },
  { key: "quantity", label: "تعداد", defaultSelected: true },
  { key: "receivedAt", label: "تاریخ ورود", defaultSelected: true },
  { key: "project", label: "پروژه", defaultSelected: true },
  { key: "serialNumber", label: "شماره سریال", defaultSelected: false },
  { key: "storageLocation", label: "محل نگهداری", defaultSelected: false },
];

export const REPORT_INVOICE_EXPORT_OPTIONS: SelectableFieldOption[] = [
  { key: "invoiceNumber", label: "شماره فاکتور", defaultSelected: true },
  { key: "vendor", label: "فروشنده", defaultSelected: true },
  { key: "amount", label: "مبلغ (تومان)", defaultSelected: true },
  { key: "status", label: "وضعیت", defaultSelected: true },
  { key: "receivedAt", label: "تاریخ دریافت", defaultSelected: true },
  { key: "project", label: "پروژه", defaultSelected: true },
  { key: "deliveredBy", label: "تحویل‌دهنده", defaultSelected: false },
];

export function getExportOptions(
  entity: "equipment" | "invoices" | "reports",
  reportTab = "employees"
): { options: SelectableFieldOption[]; storageKey: string } {
  if (entity === "equipment") {
    return { options: EQUIPMENT_EXPORT_OPTIONS, storageKey: "export-cols:equipment" };
  }
  if (entity === "invoices") {
    return { options: INVOICE_EXPORT_OPTIONS, storageKey: "export-cols:invoices" };
  }
  switch (reportTab) {
    case "projects":
      return { options: REPORT_PROJECT_EXPORT_OPTIONS, storageKey: "export-cols:reports-projects" };
    case "equipment":
      return { options: REPORT_EQUIPMENT_EXPORT_OPTIONS, storageKey: "export-cols:reports-equipment" };
    case "invoices":
      return { options: REPORT_INVOICE_EXPORT_OPTIONS, storageKey: "export-cols:reports-invoices" };
    default:
      return { options: REPORT_EMPLOYEE_EXPORT_OPTIONS, storageKey: "export-cols:reports-employees" };
  }
}

export function resolveSelectedColumns<T extends { key?: string }>(
  columns: T[],
  colsParam: string | null | undefined,
  defaultKeys?: string[]
): T[] {
  const byKey = new Map<string, T>();
  for (const col of columns) {
    if (col.key) byKey.set(col.key, col);
  }

  if (colsParam) {
    const requested = colsParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const picked: T[] = [];
    const seen = new Set<string>();
    for (const k of requested) {
      if (seen.has(k)) continue;
      const col = byKey.get(k);
      if (col) {
        seen.add(k);
        picked.push(col);
      }
    }
    if (picked.length > 0) return picked;
  }

  if (defaultKeys && defaultKeys.length > 0) {
    const defSet = new Set(defaultKeys);
    const filtered = columns.filter((c) => !c.key || defSet.has(c.key));
    if (filtered.length > 0) return filtered;
  }

  return columns;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function printTableViaIframe(
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][]
): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    return;
  }

  const headHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const bodyHtml = rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`
    )
    .join("");

  doc.open();
  doc.write(`<!DOCTYPE html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { margin: 12mm; }
  body { font-family: Vazirmatn, Tahoma, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
  h1 { font-size: 16px; margin: 0 0 4px; }
  p { font-size: 11px; color: #475569; margin: 0 0 12px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(subtitle)}</p>
  <table>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
</body>
</html>`);
  doc.close();

  const cleanup = () => {
    setTimeout(() => iframe.remove(), 500);
  };
  win.addEventListener("afterprint", cleanup, { once: true });
  win.focus();
  win.print();
}
