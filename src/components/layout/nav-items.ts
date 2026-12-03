export interface NavItem {
  href: string;
  label: string;
  iconName:
    | "LayoutDashboard"
    | "CalendarCheck2"
    | "CalendarDays"
    | "Gauge"
    | "KanbanSquare"
    | "FolderKanban"
    | "Users"
    | "Wrench"
    | "ReceiptText"
    | "History"
    | "BarChart3"
    | "Settings";
  enabled: boolean;
  phaseLabel?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "داشبورد", iconName: "LayoutDashboard", enabled: true },
  { href: "/daily", label: "برنامه امروز", iconName: "CalendarCheck2", enabled: false, phaseLabel: "فاز ۳" },
  { href: "/calendar", label: "تقویم شمسی", iconName: "CalendarDays", enabled: false, phaseLabel: "فاز ۳" },
  { href: "/capacity", label: "ظرفیت نیروها", iconName: "Gauge", enabled: false, phaseLabel: "فاز ۴" },
  { href: "/tasks", label: "وظایف و کانبان", iconName: "KanbanSquare", enabled: false, phaseLabel: "فاز ۳" },
  { href: "/projects", label: "پروژه‌ها", iconName: "FolderKanban", enabled: false, phaseLabel: "فاز ۲" },
  { href: "/team", label: "افراد و تیم‌ها", iconName: "Users", enabled: false, phaseLabel: "فاز ۲" },
  { href: "/equipment", label: "تجهیزات و تعمیرات", iconName: "Wrench", enabled: false, phaseLabel: "فاز ۵" },
  { href: "/invoices", label: "فاکتورها", iconName: "ReceiptText", enabled: false, phaseLabel: "فاز ۵" },
  { href: "/activity", label: "تاریخچه عملیات", iconName: "History", enabled: false, phaseLabel: "فاز ۶" },
  { href: "/reports", label: "گزارش‌ها", iconName: "BarChart3", enabled: false, phaseLabel: "فاز ۶" },
  { href: "/settings", label: "تنظیمات", iconName: "Settings", enabled: true },
];
