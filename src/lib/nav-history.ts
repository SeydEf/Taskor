export interface NavHistoryEntry {
  pathname: string;
  url: string;
}

const NAV_STACK_KEY = "taskor:nav-stack";
const CONVERTING_PATH_KEY = "taskor:converting-from";
const MAX_STACK_SIZE = 20;

export function pushNavStackEntry(
  stack: NavHistoryEntry[],
  entry: NavHistoryEntry,
  prunePathname?: string | null
): NavHistoryEntry[] {
  const cleaned = prunePathname
    ? stack.filter((item) => item.pathname !== prunePathname)
    : [...stack];

  const top = cleaned[cleaned.length - 1];
  if (top && top.pathname === entry.pathname) {
    cleaned[cleaned.length - 1] = entry;
  } else {
    cleaned.push(entry);
  }

  return cleaned.slice(-MAX_STACK_SIZE);
}

export function resolveSmartBackTarget(
  stack: NavHistoryEntry[],
  currentPathname: string
): { index: number; entry: NavHistoryEntry } | null {
  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].pathname !== currentPathname) {
      return { index: i, entry: stack[i] };
    }
  }
  return null;
}

export function getSmartBackLabel(href: string, fallbackLabel: string): string {
  const pathname = href.split("?")[0] || "/";
  if (pathname === "/") return "بازگشت به داشبورد";
  if (pathname === "/daily") return "بازگشت به برنامه روزانه";
  if (pathname === "/calendar") return "بازگشت به تقویم شمسی";
  if (pathname === "/tasks") return "بازگشت به برد کانبان";
  if (pathname.startsWith("/tasks/")) return "بازگشت به جزئیات تسک";
  if (pathname.startsWith("/schedule/")) return "بازگشت به جزئیات برنامه";
  if (pathname === "/projects") return "بازگشت به فهرست پروژه‌ها";
  if (pathname.startsWith("/projects/")) return "بازگشت به جزئیات پروژه";
  if (pathname === "/equipment") return "بازگشت به فهرست تجهیزات";
  if (pathname.startsWith("/equipment/")) return "بازگشت به جزئیات تجهیز";
  if (pathname === "/invoices") return "بازگشت به فهرست فاکتورها";
  if (pathname.startsWith("/invoices/")) return "بازگشت به جزئیات فاکتور";
  if (pathname === "/capacity") return "بازگشت به ظرفیت نیروها";
  if (pathname === "/team") return "بازگشت به افراد و تیم‌ها";
  if (pathname === "/activity") return "بازگشت به تاریخچه عملیات";
  if (pathname === "/reports") return "بازگشت به گزارش‌ها";
  if (pathname === "/settings") return "بازگشت به تنظیمات";
  return fallbackLabel;
}

export function readNavStack(): NavHistoryEntry[] {
  try {
    const raw = window.sessionStorage.getItem(NAV_STACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is NavHistoryEntry =>
        Boolean(x) && typeof x.pathname === "string" && typeof x.url === "string"
    );
  } catch {
    return [];
  }
}

export function writeNavStack(stack: NavHistoryEntry[]): void {
  try {
    window.sessionStorage.setItem(NAV_STACK_KEY, JSON.stringify(stack));
  } catch {
    // Ignore storage errors
  }
}

export function recordNavigation(pathname: string, url: string): void {
  if (!pathname || pathname === "/login") return;
  try {
    const convertingFrom = window.sessionStorage.getItem(CONVERTING_PATH_KEY);
    const prune =
      convertingFrom && convertingFrom !== pathname ? convertingFrom : null;
    if (prune) {
      window.sessionStorage.removeItem(CONVERTING_PATH_KEY);
    }
    const next = pushNavStackEntry(readNavStack(), { pathname, url }, prune);
    writeNavStack(next);
    window.dispatchEvent(new Event("taskor:nav"));
  } catch {
    // Ignore storage errors
  }
}

export function markConvertingSourcePath(pathname: string): void {
  try {
    window.sessionStorage.setItem(CONVERTING_PATH_KEY, pathname);
  } catch {
    // Ignore storage errors
  }
}
