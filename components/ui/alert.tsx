import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva('relative w-full rounded-xl border px-4 py-3 text-sm [&>svg]:size-4', {
  variants: {
    variant: {
      default: 'border-line bg-white text-ink-soft',
      info: 'border-[#c7ddf5] bg-sky-wash text-sky',
      success: 'border-[#a7e3cd] bg-mint-wash text-[#0b6b52]',
      warning: 'border-[#f0cf9a] bg-amber-wash text-amber',
      destructive: 'border-[#f3b6b6] bg-danger-wash text-danger',
      dev: 'border-[#c9c0f5] bg-[#f4f1ff] text-primary-strong',
    },
  },
  defaultVariants: { variant: 'default' },
});

export function Alert({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>) {
  return <div role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}
