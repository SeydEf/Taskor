import type { ReactNode } from "react";
import { Card } from "@/components/ui/primitives";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <Card className="p-8 text-center flex flex-col items-center justify-center gap-2">
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
        {title}
      </p>
      {description && (
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}
