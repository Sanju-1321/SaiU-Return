import type { LucideIcon } from 'lucide-react';
import { SearchX } from 'lucide-react';

export function EmptyState({
  icon: Icon = SearchX,
  title,
  body,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-white/70 px-6 py-12 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-wash text-primary">
        <Icon className="size-6" />
      </span>
      <h3 className="mt-4 font-[family-name:var(--font-display)] text-lg font-bold text-ink">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{body}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
