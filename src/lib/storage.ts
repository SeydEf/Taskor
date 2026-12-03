import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export function getUploadRoot(): string {
  return path.resolve(process.cwd(), process.env.UPLOAD_DIR || "./uploads");
}

export function validateUploadFile(file: {
  size: number;
  type: string;
  name: string;
}): { ok: true } | { ok: false; error: string } {
  if (!file.name.trim()) {
    return { ok: false, error: "نام فایل نامعتبر است." };
  }
  if (file.size <= 0) {
    return { ok: false, error: "فایل خالی است." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "حداکثر حجم مجاز فایل ۱۵ مگابایت است." };
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      ok: false,
      error: "فرمت فایل مجاز نیست (فقط تصویر، PDF، متن، CSV، Word و Excel مجاز است).",
    };
  }
  return { ok: true };
}

export function resolveSafeStoragePath(storageKey: string): string {
  // Prevent path traversal: storageKey must be a clean basename
  const safeKey = path.basename(storageKey);
  if (safeKey !== storageKey || !/^[a-zA-Z0-9._-]+$/.test(safeKey)) {
    throw new Error("Invalid storage key");
  }
  return path.join(getUploadRoot(), safeKey);
}

export async function saveLocalFile(
  buffer: Buffer,
  originalName: string
): Promise<string> {
  const root = getUploadRoot();
  await mkdir(root, { recursive: true });
  const ext = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 12);
  const storageKey = `${randomUUID()}${ext}`;
  const fullPath = resolveSafeStoragePath(storageKey);
  await writeFile(fullPath, buffer);
  return storageKey;
}

export async function readLocalFile(storageKey: string): Promise<Buffer> {
  const fullPath = resolveSafeStoragePath(storageKey);
  return readFile(fullPath);
}

export async function deleteLocalFile(storageKey: string): Promise<void> {
  try {
    const fullPath = resolveSafeStoragePath(storageKey);
    await unlink(fullPath);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      throw err;
    }
  }
}
