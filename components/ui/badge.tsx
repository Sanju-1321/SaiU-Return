import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider',
  {
    variants: {
      variant: {
        default: 'bg-primary-wash text-primary-strong',
        found: 'bg-mint-wash text-mint',
        lost: 'bg-sky-wash text-sky',
        warn: 'bg-amber-wash text-amber',
        muted: 'bg-[#f1eff7] text-muted',
        danger: 'bg-danger-wash text-danger',
        outline: 'border border-line-strong text-ink-soft',
        accent: 'bg-accent-wash text-accent',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
