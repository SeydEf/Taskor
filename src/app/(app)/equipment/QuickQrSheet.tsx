"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy, ExternalLink, Printer } from "lucide-react";
import type { EquipmentStatus } from "@prisma/client";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { Badge, Button } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";

export interface QrSheetEquipment {
  id: string;
  name: string;
  trackingCode: string;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  storageLocation: string | null;
  status: EquipmentStatus;
  qrSvg: string;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function printEquipmentLabel(eq: QrSheetEquipment) {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  const metaLine = [eq.brand, eq.model].filter(Boolean).join(" • ");
  doc.open();
  doc.write(`<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>برچسب ${escapeHtml(eq.trackingCode)}</title>
<style>
  body { font-family: Tahoma, Arial, sans-serif; margin: 0; padding: 16px; display: flex; justify-content: center; }
  .label { border: 1.5px solid #0f172a; border-radius: 12px; padding: 14px 18px; text-align: center; width: 240px; }
  .qr { width: 148px; height: 148px; margin: 0 auto 8px; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .code { font-family: monospace; font-size: 15px; font-weight: bold; letter-spacing: 0.5px; margin: 4px 0; direction: ltr; }
  .name { font-size: 13px; font-weight: bold; color: #0f172a; margin: 4px 0 2px; }
  .sub { font-size: 11px; color: #475569; margin: 2px 0; }
  .sn { font-family: monospace; font-size: 11px; color: #334155; direction: ltr; margin-top: 4px; }
</style>
</head>
<body>
  <div class="label">
    <div class="qr">${eq.qrSvg}</div>
    <div class="code">${escapeHtml(eq.trackingCode)}</div>
    <div class="name">${escapeHtml(eq.name)}</div>
    ${metaLine ? `<div class="sub">${escapeHtml(metaLine)}</div>` : ""}
    ${eq.serialNumber ? `<div class="sn">SN: ${escapeHtml(eq.serialNumber)}</div>` : ""}
  </div>
</body>
</html>`);
  doc.close();

  const cleanup = () => {
    setTimeout(() => iframe.remove(), 400);
  };

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    cleanup();
  }, 150);
}

interface QuickQrSheetProps {
  equipment: QrSheetEquipment | null;
  onClose: () => void;
}

export function QuickQrSheet({ equipment, onClose }: QuickQrSheetProps) {
  const [copied, setCopied] = useState(false);

  if (!equipment) return null;

  const st = EQUIPMENT_STATUS_LABELS[equipment.status];

  async function handleCopyCode() {
    if (!equipment) return;
    try {
      await navigator.clipboard.writeText(equipment.trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in non-secure contexts
    }
  }

  return (
    <ResponsiveSheet
      open={Boolean(equipment)}
      onClose={onClose}
      title="برچسب و کد QR تجهیز"
      headerBadge={<Badge className={st.className}>{st.label}</Badge>}
      maxWidthClass="sm:max-w-sm"
      footer={
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1"
            onClick={() => printEquipmentLabel(equipment)}
          >
            <Printer className="h-4 w-4" />
            <span>چاپ برچسب</span>
          </Button>
          <Link
            href={`/equipment/${equipment.id}`}
            onClick={onClose}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 active:scale-[0.98]"
          >
            <ExternalLink className="h-4 w-4" />
            <span>پرونده کامل</span>
          </Link>
        </div>
      }
    >
      <div className="flex flex-col items-center text-center gap-4 py-1">
        <div
          className="h-44 w-44 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-700 [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: equipment.qrSvg }}
        />

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-sm font-bold text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            dir="ltr"
          >
            <span>{equipment.trackingCode}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>
          {copied && (
            <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              کد رهگیری کپی شد
            </p>
          )}
          <p className="text-base font-bold text-slate-900 dark:text-white pt-1">
            {equipment.name}
          </p>
          {(equipment.brand || equipment.model) && (
            <p className="text-xs text-slate-500">
              {[equipment.brand, equipment.model].filter(Boolean).join(" • ")}
            </p>
          )}
          {equipment.serialNumber && (
            <p className="font-mono text-xs text-slate-500" dir="ltr">
              SN: {equipment.serialNumber}
            </p>
          )}
          {equipment.storageLocation && (
            <p className="text-xs text-slate-500">
              محل فعلی: {equipment.storageLocation}
            </p>
          )}
        </div>
      </div>
    </ResponsiveSheet>
  );
}
