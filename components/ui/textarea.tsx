import * as React from 'react';
import { cn } from '@/lib/utils';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[92px] w-full rounded-xl border border-line-strong bg-white px-3.5 py-2.5 text-[15px] text-ink shadow-sm transition-colors',
        'placeholder:text-muted/70 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/15',
        'aria-invalid:border-danger aria-invalid:ring-danger/15',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
