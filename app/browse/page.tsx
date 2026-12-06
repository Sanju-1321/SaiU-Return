import Link from 'next/link';
import { Filter, PackageSearch, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { ItemCard } from '@/components/item-card';
import { EmptyState } from '@/components/empty-state';
import { browse, type BrowseFilters } from '@/lib/public-item';
import { CATEGORIES, ZONES, site } from '@/lib/copy';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Browse the board' };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

function readFilters(sp: Record<string, string | string[] | undefined>): BrowseFilters {
  const page = Number(first(sp.page) || 1);
  return {
    q: first(sp.q).slice(0, 80),
    type: ['lost', 'found'].includes(first(sp.type)) ? first(sp.type) : '',
    category: CATEGORIES.some((c) => c.value === first(sp.category)) ? first(sp.category) : '',
    zone: ZONES.includes(first(sp.zone) as (typeof ZONES)[number]) ? first(sp.zone) : '',
    from: /^\d{4}-\d{2}-\d{2}$/.test(first(sp.from)) ? first(sp.from) : '',
    to: /^\d{4}-\d{2}-\d{2}$/.test(first(sp.to)) ? first(sp.to) : '',
    sort: first(sp.sort) === 'newest' ? 'newest' : 'match',
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 200) : 1,
  };
}

export default async function BrowsePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const filters = readFilters(sp);
  const { items, total, page, pages } = await browse(filters);

  const hasFilters = Boolean(filters.q || filters.type || filters.category || filters.zone || filters.from || filters.to);
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.type) params.set('type', filters.type);
  if (filters.category) params.set('category', filters.category);
  if (filters.zone) params.set('zone', filters.zone);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  const base = params.toString();

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl sm:text-4xl">
          {filters.q ? <>Results for <span className="gradient-text">“{filters.q}”</span></> : <>The <span className="gradient-text">board</span></>}
        </h1>
        <p className="text-sm text-muted">
          Found items sitting at the desk, and lost reports from across campus. {total} {total === 1 ? 'listing' : 'listings'}
          {hasFilters ? ' match your filters' : ''}.
        </p>
      </header>

      <form className="rounded-2xl border border-line bg-white p-4 sm:p-5" action="/browse" method="get">
        <div className="grid gap-3 sm:grid-cols-[1.6fr_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="q">What are you looking for?</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input id="q" name="q" type="search" defaultValue={filters.q} placeholder="Black airpods, blue bottle…" className="pl-10" autoComplete="off" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="type">Show me</Label>
            <Select id="type" name="type" defaultValue={filters.type}>
              <option value="">Everything</option>
              <option value="found">Found items</option>
              <option value="lost">Lost reports</option>
            </Select>
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
            <Select id="category" name="category" defaultValue={filters.category}>
              <option value="">Any category</option>
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="zone">Zone</Label>
            <Select id="zone" name="zone" defaultValue={filters.zone}>
              <option value="">Anywhere on campus</option>
              {ZONES.map((z) => <option key={z} value={z}>{z}</option>)}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="from">From</Label>
            <Input id="from" name="from" type="date" defaultValue={filters.from} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="to">To</Label>
            <Input id="to" name="to" type="date" defaultValue={filters.to} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="submit"><Filter className="size-4" /> Apply filters</Button>
          {hasFilters && <Button asChild variant="ghost"><Link href="/browse">Clear</Link></Button>}
          <span className="ml-auto text-[12px] text-muted">Page {page} of {pages}</span>
        </div>
      </form>

      {items.length ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => <ItemCard key={item.refCode} item={item} />)}
          </div>
          {pages > 1 && (
            <nav className="flex items-center justify-between gap-3 pt-2" aria-label="Pages">
              {page > 1 ? (
                <Button asChild variant="outline"><Link rel="prev" href={`/browse?${base}${base ? '&' : ''}page=${page - 1}`}>Previous</Link></Button>
              ) : <span />}
              <span className="text-sm text-muted">Page {page} of {pages}</span>
              {page < pages ? (
                <Button asChild variant="outline"><Link rel="next" href={`/browse?${base}${base ? '&' : ''}page=${page + 1}`}>Next</Link></Button>
              ) : <span />}
            </nav>
          )}
        </>
      ) : (
        <EmptyState
          icon={PackageSearch}
          title={hasFilters ? 'Nothing matches those filters' : 'The board is empty'}
          body={hasFilters ? site.noResults : site.emptyBoard}
        >
          {hasFilters && <Button asChild variant="outline"><Link href="/browse">Clear filters</Link></Button>}
          <Button asChild><Link href="/report/lost">Post a lost report</Link></Button>
        </EmptyState>
      )}
    </div>
  );
}
