import type { ReactNode } from "react";
import { Icon } from "@iconify/react";

interface DashedEmptyStateProps {
  icon: string;
  title: ReactNode;
  description?: ReactNode;
  /** Optional call to action rendered under the description. */
  children?: ReactNode;
}

/** Editorial empty state: dashed frame, accent icon disc, muted texts (same look as the reviews one). */
export function DashedEmptyState({ icon, title, description, children }: DashedEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 px-4 py-12 text-center">
      <div className="bg-editorial-accent/15 text-editorial-accent mb-3 grid size-16 place-items-center rounded-full">
        <Icon icon={icon} className="h-7 w-7" aria-hidden />
      </div>
      <h3 className="text-lg font-medium text-slate-400">{title}</h3>
      {description && <p className="mt-1 max-w-[50ch] text-sm text-slate-500">{description}</p>}
      {children && <div className="mt-4 flex flex-col gap-2 sm:flex-row">{children}</div>}
    </div>
  );
}
