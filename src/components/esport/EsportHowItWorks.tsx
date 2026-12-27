import { Icon } from "@iconify/react";

import { KickerLabel } from "@/components/shared/KickerLabel";

export interface EsportHowItWorksStep {
  icon: string;
  title: string;
  description: string;
}

interface EsportHowItWorksProps {
  kicker: string;
  steps: EsportHowItWorksStep[];
  /** Short line under the steps (ex: where coins come from). */
  footnote?: string;
}

/** Numbered "how it works" steps shared by the Predictions and Fantasy pages. */
export function EsportHowItWorks({ kicker, steps, footnote }: EsportHowItWorksProps) {
  return (
    <section className="mb-8">
      <KickerLabel as="h2" className="mb-3">
        {kicker}
      </KickerLabel>
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="border-editorial-line bg-editorial-2 flex gap-4 rounded-2xl border p-4 sm:p-5"
          >
            <div className="bg-editorial-accent/15 text-editorial-accent relative grid size-11 shrink-0 place-items-center rounded-full">
              <Icon icon={step.icon} className="size-5" aria-hidden />
              <span className="bg-editorial-accent absolute -top-1 -right-1 grid size-5 place-items-center rounded-full text-[11px] font-bold text-white tabular-nums">
                {index + 1}
              </span>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white sm:text-base">{step.title}</h3>
              <p className="text-editorial-muted mt-1 text-sm leading-relaxed">
                {step.description}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {footnote && (
        <p className="text-editorial-muted mt-3 flex items-center gap-2 text-sm">
          <Icon icon="mdi:information-outline" className="size-4 shrink-0" aria-hidden />
          {footnote}
        </p>
      )}
    </section>
  );
}
