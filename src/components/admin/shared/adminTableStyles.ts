/**
 * Shared class names of every admin table (see the design-glassmorphism
 * steering). Surfaces stay translucent but dense enough for the text to keep
 * its contrast. Change the look of all admin tables here.
 */
export const ADMIN_TABLE = {
  wrapper: "overflow-x-auto rounded-xl border border-gray-200 shadow-lg shadow-black/5 dark:border-slate-700 dark:shadow-black/20",
  table: "w-full text-left text-sm",
  thead:
    "border-b border-gray-200 bg-gray-100/90 backdrop-blur-xl dark:border-slate-700 dark:bg-slate-800/95",
  th: "px-4 py-3 text-xs font-semibold tracking-wide text-gray-700 uppercase dark:text-gray-200",
  sortButton:
    "inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-gray-700 uppercase hover:text-gray-900 dark:text-gray-200 dark:hover:text-white",
  tbody:
    "divide-y-2 divide-gray-200 bg-white/85 backdrop-blur-xl dark:divide-slate-700 dark:bg-slate-900/85 [&_td]:py-2",
  rowHover: "transition-colors hover:bg-palette-primary-500/5 dark:hover:bg-slate-800",
  empty:
    "rounded-xl border border-gray-200 bg-white/85 p-12 text-center backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900/85",
  actionButton: "min-h-[44px] min-w-[44px] md:min-h-8 md:min-w-8",
} as const;
