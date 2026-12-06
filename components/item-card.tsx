import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { CategoryIcon } from '@/components/category-icon';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/status-badge';
import { fmtDate } from '@/lib/format';
import type { PublicItem } from '@/lib/public-item';

export function ItemCard({ item }: { item: PublicItem }) {
  return (
    <Link
      href={`/items/${item.refCode}`}
      className="card-lift group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_2px_rgba(25,17,64,0.04)]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-primary-wash via-[#f7f2ff] to-accent-wash">
        {item.photoIds.length ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/media/${item.photoIds[0]}`}
            alt={item.photoAlts[0] || `Photo of ${item.title}`}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="grid size-full place-items-center">
            <span className="grid size-16 place-items-center rounded-2xl border border-white/70 bg-white/70 text-primary shadow-sm backdrop-blur-sm">
              <CategoryIcon category={item.category} />
            </span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant={item.type === 'found' ? 'found' : 'lost'}>{item.type === 'found' ? 'Found' : 'Lost'}</Badge>
          <StatusBadge status={item.status} />
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 font-[family-name:var(--font-display)] text-[15px] font-bold leading-snug text-ink group-hover:text-primary-strong">
          {item.title}
        </h3>
        <p className="flex items-center gap-1.5 text-[13px] text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{item.zoneLabel}</span>
        </p>
        <p className="mt-auto flex items-center justify-between pt-1 text-[12px] font-medium text-muted">
          <span>{item.refCode}</span>
          <span>{fmtDate(item.eventDate)}</span>
        </p>
      </div>
    </Link>
  );
}
