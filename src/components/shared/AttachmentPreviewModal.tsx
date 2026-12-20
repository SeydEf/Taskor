"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import { toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import type { AttachmentRow } from "./FileAttachmentsCard";

export type AttachmentKind =
  | "image"
  | "pdf"
  | "text"
  | "csv"
  | "xlsx"
  | "docx"
  | "other";

export function getAttachmentKind(att: {
  mimeType: string;
  fileName: string;
}): AttachmentKind {
  const mime = (att.mimeType || "").toLowerCase();
  const ext = att.fileName.split(".").pop()?.toLowerCase() ?? "";

  if (
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "gif"].includes(ext)
  ) {
    return "image";
  }
  if (mime === "application/pdf" || ext === "pdf") {
    return "pdf";
  }
  if (mime === "text/csv" || ext === "csv") {
    return "csv";
  }
  if (mime === "text/plain" || ext === "txt") {
    return "text";
  }
  if (
    mime ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    ext === "xlsx"
  ) {
    return "xlsx";
  }
  if (
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "docx"
  ) {
    return "docx";
  }
  return "other";
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${toPersianDigits(bytes)} بایت`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${toPersianDigits(kb)} کیلوبایت`;
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  return `${toPersianDigits(mb)} مگابایت`;
}

function parseCsvRows(raw: string): string[][] {
  const cleaned = raw.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const MAX_TABLE_ROWS = 500;

interface SpreadsheetSheet {
  name: string;
  rows: string[][];
  truncated: boolean;
}

interface AttachmentPreviewModalProps {
  attachments: AttachmentRow[];
  activeIndex: number | null;
  onChangeIndex: (index: number | null) => void;
}

export function AttachmentPreviewModal({
  attachments,
  activeIndex,
  onChangeIndex,
}: AttachmentPreviewModalProps) {
  const isOpen = activeIndex !== null && activeIndex >= 0 && activeIndex < attachments.length;
  const current = isOpen ? attachments[activeIndex] : null;
  const kind = useMemo(
    () => (current ? getAttachmentKind(current) : "other"),
    [current]
  );

  // Image controls
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Async preview states
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [csvRawMode, setCsvRawMode] = useState(false);
  const [sheets, setSheets] = useState<SpreadsheetSheet[]>([]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [docxHtml, setDocxHtml] = useState<string | null>(null);

  const canPrev = isOpen && activeIndex > 0;
  const canNext = isOpen && activeIndex < attachments.length - 1;

  const goPrev = useCallback(() => {
    if (canPrev) onChangeIndex(activeIndex - 1);
  }, [canPrev, activeIndex, onChangeIndex]);

  const goNext = useCallback(() => {
    if (canNext) onChangeIndex(activeIndex + 1);
  }, [canNext, activeIndex, onChangeIndex]);

  const close = useCallback(() => {
    onChangeIndex(null);
  }, [onChangeIndex]);

  // Reset state when switching files
  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setLoadError(null);
    setTextContent(null);
    setCsvRawMode(false);
    setSheets([]);
    setActiveSheetIdx(0);
    setDocxHtml(null);
  }, [current?.id]);

  // Keyboard navigation + body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowRight") {
        // In RTL layout, right arrow moves to previous item
        goPrev();
      } else if (e.key === "ArrowLeft") {
        // In RTL layout, left arrow moves to next item
        goNext();
      } else if (kind === "image" && (e.key === "+" || e.key === "=")) {
        e.preventDefault();
        setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))));
      } else if (kind === "image" && e.key === "-") {
        e.preventDefault();
        setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))));
      } else if (kind === "image" && e.key === "0") {
        e.preventDefault();
        setZoom(1);
        setRotation(0);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, close, goPrev, goNext, kind]);

  // Load text / CSV / XLSX / DOCX previews
  useEffect(() => {
    if (!current) return;
    if (kind === "image" || kind === "pdf" || kind === "other") return;

    const controller = new AbortController();
    let cancelled = false;

    async function loadPreview() {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(`/api/attachments/${current!.id}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error("دریافت فایل از سرور ناموفق بود.");
        }

        if (kind === "text" || kind === "csv") {
          const text = await res.text();
          if (!cancelled) setTextContent(text);
        } else if (kind === "xlsx") {
          const buf = await res.arrayBuffer();
          const XLSX = await import("xlsx");
          const wb = XLSX.read(buf, { type: "array" });
          const parsedSheets: SpreadsheetSheet[] = wb.SheetNames.map((name) => {
            const ws = wb.Sheets[name];
            const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
              header: 1,
              defval: "",
              blankrows: false,
            });
            const truncated = matrix.length > MAX_TABLE_ROWS;
            const rows = matrix
              .slice(0, MAX_TABLE_ROWS)
              .map((r) =>
                (Array.isArray(r) ? r : []).map((cell) =>
                  cell === null || cell === undefined ? "" : String(cell)
                )
              );
            return { name, rows, truncated };
          });
          if (!cancelled) {
            setSheets(parsedSheets);
            setActiveSheetIdx(0);
          }
        } else if (kind === "docx") {
          const buf = await res.arrayBuffer();
          const [mammothMod, domPurifyMod] = await Promise.all([
            import("mammoth"),
            import("dompurify"),
          ]);
          const result = await mammothMod.default.convertToHtml({
            arrayBuffer: buf,
          });
          const DOMPurify = domPurifyMod.default;
          const sanitized = DOMPurify.sanitize(result.value, {
            USE_PROFILES: { html: true },
          });
          if (!cancelled) setDocxHtml(sanitized);
        }
      } catch (err) {
        if (controller.signal.aborted || cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "خطا در بارگذاری پیش‌نمایش فایل."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadPreview();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [current, kind]);

  const csvRows = useMemo(() => {
    if (kind !== "csv" || textContent === null) return [];
    return parseCsvRows(textContent).slice(0, MAX_TABLE_ROWS);
  }, [kind, textContent]);

  const csvTruncated = useMemo(() => {
    if (kind !== "csv" || textContent === null) return false;
    return parseCsvRows(textContent).length > MAX_TABLE_ROWS;
  }, [kind, textContent]);

  if (!isOpen || !current || typeof document === "undefined") {
    return null;
  }

  const inlineUrl = `/api/attachments/${current.id}`;
  const downloadUrl = `/api/attachments/${current.id}?download=1`;
  const activeSheet = sheets[activeSheetIdx];

  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label={`پیش‌نمایش ${current.fileName}`}
      className="no-print fixed inset-0 z-[70] flex items-center justify-center sm:p-5"
    >
      {/* Backdrop */}
      <div
        className="sheet-backdrop-in fixed inset-0 bg-slate-950/80 backdrop-blur-xs"
        onClick={close}
      />

      {/* Modal Container */}
      <div className="sheet-enter-up relative z-10 flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl dark:bg-slate-900 sm:h-[90vh] sm:max-w-6xl sm:rounded-2xl sm:border sm:border-slate-700/60">
        {/* Header Toolbar */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {kind === "image" ? (
                <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : kind === "xlsx" || kind === "csv" ? (
                <FileSpreadsheet className="h-4 w-4 text-green-600 dark:text-green-400" />
              ) : (
                <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {current.fileName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {formatFileSize(current.sizeBytes)}
                {attachments.length > 1 && (
                  <>
                    {" "}
                    • {toPersianDigits(activeIndex + 1)} از{" "}
                    {toPersianDigits(attachments.length)}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {kind === "image" && (
              <div className="hidden sm:flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/70 me-1">
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  title="کوچک‌نمایی"
                  aria-label="کوچک‌نمایی"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="min-w-[3.2rem] text-center text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {toPersianDigits(Math.round(zoom * 100))}٪
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  title="بزرگ‌نمایی"
                  aria-label="بزرگ‌نمایی"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  title="چرخش ۹۰ درجه"
                  aria-label="چرخش ۹۰ درجه"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                {(zoom !== 1 || rotation !== 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setRotation(0);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    title="بازنشانی"
                    aria-label="بازنشانی نمایش"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {kind === "csv" && textContent !== null && (
              <button
                type="button"
                onClick={() => setCsvRawMode((v) => !v)}
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer me-1"
              >
                {csvRawMode ? "نمایش جدول" : "متن خام"}
              </button>
            )}

            <a
              href={inlineUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              title="بازکردن در تب جدید"
              aria-label="بازکردن در تب جدید"
            >
              <ExternalLink className="h-4 w-4" />
            </a>

            <a
              href={downloadUrl}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 text-xs font-medium text-white hover:bg-blue-700 sm:px-3"
              title="دانلود فایل"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">دانلود</span>
            </a>

            <button
              type="button"
              onClick={close}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
              title="بستن (Esc)"
              aria-label="بستن پیش‌نمایش"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Excel Sheet Tabs */}
        {kind === "xlsx" && sheets.length > 1 && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60">
            {sheets.map((sheet, idx) => (
              <button
                key={sheet.name}
                type="button"
                onClick={() => setActiveSheetIdx(idx)}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                  idx === activeSheetIdx
                    ? "bg-blue-600 text-white"
                    : "bg-white text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                )}
              >
                {sheet.name}
              </button>
            ))}
          </div>
        )}

        {/* Main Preview Viewport */}
        <div className="relative flex-1 overflow-auto bg-slate-100 dark:bg-slate-950">
          {loading && (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              <p className="text-sm">در حال آماده‌سازی پیش‌نمایش...</p>
            </div>
          )}

          {!loading && loadError && (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 p-6 text-center">
              <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                {loadError}
              </p>
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                <span>دانلود فایل</span>
              </a>
            </div>
          )}

          {!loading && !loadError && kind === "image" && (
            <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
              <img
                src={inlineUrl}
                alt={current.fileName}
                onDoubleClick={() => setZoom((z) => (z === 1 ? 1.75 : 1))}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                }}
                className="max-h-full max-w-full rounded-lg object-contain shadow-lg transition-transform duration-150 select-none"
                draggable={false}
              />
            </div>
          )}

          {!loading && !loadError && kind === "pdf" && (
            <iframe
              src={inlineUrl}
              title={current.fileName}
              className="h-full w-full border-0 bg-white"
            />
          )}

          {!loading && !loadError && kind === "text" && textContent !== null && (
            <div className="mx-auto max-w-4xl p-4 sm:p-6">
              <pre
                dir="auto"
                className="overflow-x-auto whitespace-pre-wrap break-words rounded-2xl border border-slate-200 bg-white p-4 font-sans text-sm leading-7 text-slate-800 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                {textContent || "فایل متنی خالی است."}
              </pre>
            </div>
          )}

          {!loading && !loadError && kind === "csv" && textContent !== null && (
            <div className="p-3 sm:p-5">
              {csvRawMode ? (
                <pre
                  dir="auto"
                  className="mx-auto max-w-5xl overflow-x-auto whitespace-pre-wrap break-words rounded-2xl border border-slate-200 bg-white p-4 font-mono text-xs leading-6 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  {textContent}
                </pre>
              ) : (
                <SpreadsheetTable
                  rows={csvRows}
                  truncated={csvTruncated}
                />
              )}
            </div>
          )}

          {!loading && !loadError && kind === "xlsx" && activeSheet && (
            <div className="p-3 sm:p-5">
              <SpreadsheetTable
                rows={activeSheet.rows}
                truncated={activeSheet.truncated}
              />
            </div>
          )}

          {!loading && !loadError && kind === "docx" && docxHtml !== null && (
            <div className="mx-auto max-w-4xl p-4 sm:p-6">
              <article
                dir="auto"
                className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-7 text-slate-800 shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:ps-6 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-300 [&_td]:px-2.5 [&_td]:py-1.5 [&_th]:border [&_th]:border-slate-300 [&_th]:bg-slate-100 [&_th]:px-2.5 [&_th]:py-1.5 [&_th]:font-semibold dark:[&_td]:border-slate-700 dark:[&_th]:border-slate-700 dark:[&_th]:bg-slate-800 [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-lg [&_a]:text-blue-600 [&_a]:underline dark:[&_a]:text-blue-400"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          )}

          {!loading && !loadError && kind === "other" && (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 p-6 text-center">
              <FileText className="h-12 w-12 text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                پیش‌نمایش مستقیم برای این فرمت پشتیبانی نمی‌شود.
              </p>
              <a
                href={downloadUrl}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Download className="h-4 w-4" />
                <span>دانلود فایل</span>
              </a>
            </div>
          )}
        </div>

        {/* Footer Controls (Mobile Image Zoom + Prev/Next Navigation) */}
        {(attachments.length > 1 || kind === "image") && (
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] dark:border-slate-800 dark:bg-slate-900 sm:px-4 sm:py-2.5">
            {attachments.length > 1 ? (
              <button
                type="button"
                onClick={goPrev}
                disabled={!canPrev}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
                <span>قبلی</span>
              </button>
            ) : (
              <span />
            )}

            {kind === "image" && (
              <div className="flex sm:hidden items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  aria-label="کوچک‌نمایی"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  aria-label="چرخش ۹۰ درجه"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))
                  }
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  aria-label="بزرگ‌نمایی"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
              </div>
            )}

            {attachments.length > 1 ? (
              <button
                type="button"
                onClick={goNext}
                disabled={!canNext}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>بعدی</span>
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <span />
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

function SpreadsheetTable({
  rows,
  truncated,
}: {
  rows: string[][];
  truncated: boolean;
}) {
  if (rows.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        این جدول داده‌ای ندارد.
      </p>
    );
  }

  const maxCols = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const header = rows[0] ?? [];
  const bodyRows = rows.slice(1);

  return (
    <div className="space-y-2">
      {truncated && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          فقط {toPersianDigits(MAX_TABLE_ROWS)} ردیف اول نمایش داده شده است. برای مشاهده کامل، فایل را دانلود کنید.
        </p>
      )}
      <div className="overflow-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full border-collapse text-xs">
          <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
            <tr>
              <th className="w-10 border-b border-e border-slate-200 px-2 py-2 text-center font-medium text-slate-400 dark:border-slate-700">
                #
              </th>
              {Array.from({ length: maxCols }).map((_, cIdx) => (
                <th
                  key={`h-${cIdx}`}
                  dir="auto"
                  className="whitespace-nowrap border-b border-e border-slate-200 px-3 py-2 text-right font-bold text-slate-800 dark:border-slate-700 dark:text-slate-100"
                >
                  {header[cIdx] ?? ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {bodyRows.map((row, rIdx) => (
              <tr
                key={`r-${rIdx}`}
                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
              >
                <td className="border-e border-slate-100 px-2 py-1.5 text-center text-slate-400 tabular-nums dark:border-slate-800">
                  {toPersianDigits(rIdx + 2)}
                </td>
                {Array.from({ length: maxCols }).map((_, cIdx) => (
                  <td
                    key={`c-${rIdx}-${cIdx}`}
                    dir="auto"
                    className="whitespace-nowrap border-e border-slate-100 px-3 py-1.5 text-slate-700 dark:border-slate-800 dark:text-slate-200"
                  >
                    {row[cIdx] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
