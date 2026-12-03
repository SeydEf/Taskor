import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toPersianDigits } from "@/lib/persian";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  buildHref: (page: number) => string;
}

export function Pagination({
  page,
  pageSize,
  total,
  buildHref,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-2 pt-3 text-sm">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)} (مجموع{" "}
        {toPersianDigits(total)} مورد)
      </p>

      <div className="flex items-center gap-1.5">
        {page > 1 ? (
          <Link
            href={buildHref(page - 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-3.5 w-3.5" />
            <span>قبلی</span>
          </Link>
        ) : (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-100 px-2.5 text-xs text-slate-300 dark:border-slate-800 dark:text-slate-600">
            <ChevronRight className="h-3.5 w-3.5" />
            <span>قبلی</span>
          </span>
        )}

        {page < totalPages ? (
          <Link
            href={buildHref(page + 1)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
          >
            <span>بعدی</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-100 px-2.5 text-xs text-slate-300 dark:border-slate-800 dark:text-slate-600">
            <span>بعدی</span>
            <ChevronLeft className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}
