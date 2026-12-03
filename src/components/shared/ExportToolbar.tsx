"use client";

import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/primitives";

interface ExportToolbarProps {
  entity: "equipment" | "invoices" | "reports";
  queryString?: string;
}

export function ExportToolbar({ entity, queryString = "" }: ExportToolbarProps) {
  const sep = queryString ? `&${queryString}` : "";

  return (
    <div className="no-print flex flex-wrap items-center gap-1.5">
      <a
        href={`/api/export/${entity}?format=xlsx${sep}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
        <span>Excel</span>
      </a>
      <a
        href={`/api/export/${entity}?format=csv${sep}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <FileText className="h-3.5 w-3.5 text-slate-500" />
        <span>CSV</span>
      </a>
      <a
        href={`/api/export/${entity}?format=pdf${sep}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <FileText className="h-3.5 w-3.5 text-rose-600" />
        <span>PDF</span>
      </a>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9"
        onClick={() => window.print()}
      >
        <Printer className="h-3.5 w-3.5" />
        <span>چاپ</span>
      </Button>
    </div>
  );
}
