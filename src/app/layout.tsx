import type { Metadata } from "next";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/700.css";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/ThemeProvider";

export const metadata: Metadata = {
  title: "تسکور | سامانه مدیریت عملیات و پروژه‌ها",
  description: "سامانه جامع مدیریت عملیات، پروژه‌ها، وظایف، ظرفیت نیروها و تجهیزات",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="min-h-screen antialiased selection:bg-blue-500/20">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
