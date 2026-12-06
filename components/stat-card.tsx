import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: 'primary' | 'mint' | 'accent' | 'amber' | 'sky';
}) {
  const tones = {
    primary: 'bg-primary-wash text-primary',
    mint: 'bg-mint-wash text-mint',
    accent: 'bg-accent-wash text-accent',
    amber: 'bg-amber-wash text-amber',
    sky: 'bg-sky-wash text-sky',
  } as const;

  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', tones[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-2 font-[family-name:var(--font-display)] text-[28px] font-extrabold leading-none text-ink">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}
