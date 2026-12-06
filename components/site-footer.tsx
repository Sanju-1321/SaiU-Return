import Link from 'next/link';
import { PackageSearch } from 'lucide-react';

const build = process.env.NEXT_PUBLIC_BUILD_STAMP || 'v2.1.0 · 2026-12-06 19:40 IST';

export function SiteFooter() {
  return (
    <footer className="mt-8 border-t border-line bg-white/70">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-accent text-white">
              <PackageSearch className="size-4" />
            </span>
            <span className="font-[family-name:var(--font-display)] text-base font-extrabold text-ink">
              SaiU <span className="gradient-text">Return</span>
            </span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-muted">
            Built for Sai University students. Found something? Hand it in. Lost something? Post it, claim it,
            collect it at the desk.
          </p>
          <p className="mt-4 rounded-xl border border-[#f0cf9a] bg-amber-wash px-3 py-2 text-[13px] font-medium text-amber">
            Never pay to get an item back. Anything asking for money is a scam — report it.
          </p>
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Use it</p>
          <ul className="mt-2 space-y-0.5 text-sm">
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/browse">Browse the board</Link></li>
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/report/found">Hand in a found item</Link></li>
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/report/lost">Post a lost report</Link></li>
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/claims">Follow a claim</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">The fine print</p>
          <ul className="mt-2 space-y-0.5 text-sm">
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/legal/privacy">Privacy notice</Link></li>
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/legal/retention">Retention</Link></li>
            <li><Link className="inline-flex min-h-6 items-center py-1 text-ink-soft hover:text-primary" href="/staff">Desk sign-in</Link></li>
          </ul>
          <p className="mt-4 text-[11px] text-muted">Build {build}</p>
        </div>
      </div>
    </footer>
  );
}
