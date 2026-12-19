import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-ocean-900 md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function ComingSoon({ phase, children }: { phase: number; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-sand-200 bg-white/70 p-8 text-center">
      <p className="text-sm font-bold uppercase tracking-wider text-terracotta-500">Prochaine escale : phase {phase}</p>
      <p className="mt-2 text-muted">{children}</p>
    </div>
  );
}
