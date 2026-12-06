import { cn } from '@/lib/utils';

export function Avatar({ name, email, className }: { name?: string | null; email: string; className?: string }) {
  const source = (name && name.trim()) || email;
  const initials = source
    .split(/[\s.@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-[13px] font-bold text-white',
        className,
      )}
    >
      {initials || '?'}
    </span>
  );
}
