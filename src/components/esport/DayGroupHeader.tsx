interface DayGroupHeaderProps {
  label: string;
  countLabel: string;
}

export function DayGroupHeader({ label, countLabel }: DayGroupHeaderProps) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-editorial-accent text-xs font-bold tracking-wider uppercase">{label}</h3>
      <span className="text-editorial-muted text-xs">{countLabel}</span>
    </div>
  );
}
