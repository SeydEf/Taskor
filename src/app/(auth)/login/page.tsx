import { redirect } from "next/navigation";
import { getSession } from "@/modules/auth/session";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getSession();
  if (session?.role === "ADMIN") {
    redirect("/");
  }

  const { next } = await searchParams;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="fixed top-4 end-4">
        <ThemeToggle />
      </div>
      <LoginForm nextPath={next} />
    </div>
  );
}
