import { Check, Circle, Dot } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fmtDateTime } from '@/lib/format';

export type TimelineStep = {
  key: string;
  label: string;
  at?: string | null;
  state: 'done' | 'current' | 'todo';
  text: string;
};

export function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="relative space-y-1 border-l-2 border-line pl-6">
      {steps.map((step) => (
        <li key={step.key} className="relative pb-5 last:pb-0">
          <span
            className={cn(
              'absolute -left-[31px] grid size-5 place-items-center rounded-full border-2 bg-white',
              step.state === 'done' && 'border-primary bg-primary text-white',
              step.state === 'current' && 'border-accent text-accent ring-4 ring-accent-wash',
              step.state === 'todo' && 'border-line-strong text-muted',
            )}
            aria-hidden
          >
            {step.state === 'done' ? <Check className="size-3" strokeWidth={3} /> : step.state === 'current' ? <Dot className="size-4" /> : <Circle className="size-2" />}
          </span>
          <p className={cn('text-sm font-bold', step.state === 'todo' ? 'text-muted' : 'text-ink')}>
            {step.label}
            <span className="sr-only">{` — ${step.state}`}</span>
          </p>
          {step.at && <p className="text-[12px] text-muted">{fmtDateTime(step.at)}</p>}
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-soft">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
