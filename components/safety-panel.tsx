import { ShieldAlert } from 'lucide-react';
import { site } from '@/lib/copy';

export function SafetyPanel({ compact = false }: { compact?: boolean }) {
  return (
    <aside className="rounded-2xl border border-[#f0cf9a] bg-amber-wash p-4">
      <p className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-amber">
        <ShieldAlert className="size-4" /> Stay safe
      </p>
      <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-[#7c4a09]">
        {(compact ? site.safety.slice(0, 2) : site.safety).map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-amber" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
