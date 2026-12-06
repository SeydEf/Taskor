"use client";

import { useState } from "react";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import {
  getExportOptions,
  printTableViaIframe,
} from "@/lib/export-columns";
import { ExportOptionsModal } from "@/components/shared/ExportOptionsModal";
import { Button } from "@/components/ui/primitives";

type ExportActionFormat = "xlsx" | "csv" | "pdf" | "print";

const FORMAT_LABELS: Record<ExportActionFormat, string> = {
  xlsx: "خروجی Excel",
  csv: "خروجی CSV",
  pdf: "خروجی PDF",
  print: "چاپ",
};

interface ExportToolbarProps {
  entity: "equipment" | "invoices" | "reports";
  queryString?: string;
}

export function ExportToolbar({ entity, queryString = "" }: ExportToolbarProps) {
  const [activeFormat, setActiveFormat] = useState<ExportActionFormat | null>(
    null
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reportTab =
    entity === "reports"
      ? new URLSearchParams(queryString).get("tab") || "employees"
      : undefined;
  const { options, storageKey } = getExportOptions(entity, reportTab);
  const sep = queryString ? `&${queryString}` : "";

  async function handleConfirm(selectedKeys: string[]) {
    if (!activeFormat) return;
    const colsQuery = `&cols=${encodeURIComponent(selectedKeys.join(","))}`;
    const url = `/api/export/${entity}?format=${activeFormat}${sep}${colsQuery}`;

    if (activeFormat !== "print") {
      setActiveFormat(null);
      window.location.assign(url);
      return;
    }

    setPending(true);
    setError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error("خطا در دریافت اطلاعات چاپ.");
      }
      const data = (await res.json()) as {
        title: string;
        subtitle: string;
        headers: string[];
        rows: string[][];
      };
      setActiveFormat(null);
      printTableViaIframe(data.title, data.subtitle, data.headers, data.rows);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "خطا در آماده‌سازی چاپ."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="no-print flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 text-xs"
          onClick={() => {
            setError(null);
            setActiveFormat("xlsx");
          }}
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
          <span>Excel</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 text-xs"
          onClick={() => {
            setError(null);
            setActiveFormat("csv");
          }}
        >
          <FileText className="h-3.5 w-3.5 text-slate-500" />
          <span>CSV</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 text-xs"
          onClick={() => {
            setError(null);
            setActiveFormat("pdf");
          }}
        >
          <FileText className="h-3.5 w-3.5 text-rose-600" />
          <span>PDF</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 text-xs"
          onClick={() => {
            setError(null);
            setActiveFormat("print");
          }}
        >
          <Printer className="h-3.5 w-3.5" />
          <span>چاپ</span>
        </Button>
      </div>

      <ExportOptionsModal
        open={activeFormat !== null}
        title={
          activeFormat
            ? `انتخاب ستون‌ها برای ${FORMAT_LABELS[activeFormat]}`
            : "انتخاب ستون‌ها"
        }
        confirmLabel={activeFormat ? FORMAT_LABELS[activeFormat] : "تأیید"}
        storageKey={storageKey}
        options={options}
        pending={pending}
        error={error}
        onClose={() => {
          if (!pending) setActiveFormat(null);
        }}
        onConfirm={handleConfirm}
      />
    </>
  );
}
