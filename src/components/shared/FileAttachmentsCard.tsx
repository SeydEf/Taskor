"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Trash2,
  Upload,
} from "lucide-react";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toPersianDigits } from "@/lib/persian";
import { Button, Card } from "@/components/ui/primitives";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  AttachmentPreviewModal,
  getAttachmentKind,
  type AttachmentKind,
} from "./AttachmentPreviewModal";

export interface AttachmentRow {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date | string;
}

interface FileAttachmentsCardProps {
  entityType: "PROJECT" | "TASK" | "SCHEDULE_EVENT" | "EQUIPMENT" | "INVOICE";
  entityId: string;
  attachments: AttachmentRow[];
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${toPersianDigits(bytes)} بایت`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${toPersianDigits(kb)} کیلوبایت`;
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  return `${toPersianDigits(mb)} مگابایت`;
}

function AttachmentBadge({
  att,
  kind,
}: {
  att: AttachmentRow;
  kind: AttachmentKind;
}) {
  if (kind === "image") {
    return (
      <img
        src={`/api/attachments/${att.id}`}
        alt={att.fileName}
        loading="lazy"
        className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
      />
    );
  }

  if (kind === "pdf") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
        <FileText className="h-5 w-5" />
      </span>
    );
  }

  if (kind === "xlsx" || kind === "csv") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
        <FileSpreadsheet className="h-5 w-5" />
      </span>
    );
  }

  if (kind === "docx") {
    return (
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
        <FileText className="h-5 w-5" />
      </span>
    );
  }

  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
      <FileText className="h-5 w-5" />
    </span>
  );
}

export function FileAttachmentsCard({
  entityType,
  entityId,
  attachments,
}: FileAttachmentsCardProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("entityType", entityType);
      fd.append("entityId", entityId);

      const res = await fetch("/api/attachments", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "خطا در آپلود فایل.");
      } else {
        router.refresh();
      }
    } catch {
      setError("خطا در ارتباط با سرور.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error ?? "خطا در حذف فایل.");
      } else {
        router.refresh();
      }
    } catch {
      setError("خطا در حذف فایل.");
    }
  }

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="h-4 w-4 text-slate-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            فایل‌ها و پیوست‌ها ({toPersianDigits(attachments.length)})
          </h3>
        </div>

        <div>
          <input
            ref={inputRef}
            type="file"
            onChange={handleFileChange}
            className="hidden"
            accept="image/jpeg,image/png,image/webp,application/pdf,.csv,.txt,.xlsx,.docx"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? "در حال آپلود..." : "افزودن فایل"}</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {attachments.length === 0 ? (
        <p className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
          هنوز فایلی پیوست نشده است (حداکثر ۱۵ مگابایت).
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {attachments.map((att, idx) => {
            const kind = getAttachmentKind(att);
            return (
              <li
                key={att.id}
                className="py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <button
                  type="button"
                  onClick={() => setPreviewIndex(idx)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-right rounded-xl p-1 -m-1 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  title="پیش‌نمایش فایل"
                >
                  <AttachmentBadge att={att} kind={kind} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800 hover:text-blue-600 dark:text-slate-200 dark:hover:text-blue-400">
                      {att.fileName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatFileSize(att.sizeBytes)} •{" "}
                      {formatJalaliDateTime(att.createdAt)}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => setPreviewIndex(idx)}
                    title="پیش‌نمایش"
                    aria-label="پیش‌نمایش فایل"
                  >
                    <Eye className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  </Button>
                  <a
                    href={`/api/attachments/${att.id}?download=1`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    title="دانلود"
                    aria-label="دانلود فایل"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                  <ConfirmDialog
                    triggerIcon={<Trash2 className="h-4 w-4 text-rose-500" />}
                    triggerAriaLabel="حذف فایل"
                    triggerVariant="ghost"
                    triggerSize="icon"
                    triggerClassName="h-8 w-8"
                    title="حذف فایل پیوست"
                    description={`آیا از حذف فایل «${att.fileName}» مطمئن هستید؟ این عملیات قابل بازگشت نیست.`}
                    confirmLabel="حذف شود"
                    onConfirm={() => handleDelete(att.id)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AttachmentPreviewModal
        attachments={attachments}
        activeIndex={previewIndex}
        onChangeIndex={setPreviewIndex}
      />
    </Card>
  );
}
