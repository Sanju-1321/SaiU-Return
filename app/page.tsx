import Link from 'next/link';
import { ArrowRight, MapPin, PackageSearch, Search, ShieldCheck, Sparkles, Timer, Trophy, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ItemCard } from '@/components/item-card';
import { CategoryIcon } from '@/components/category-icon';
import { EmptyState } from '@/components/empty-state';
import { SafetyPanel } from '@/components/safety-panel';
import { recentItems, publicStats } from '@/lib/public-item';
import { CATEGORIES, site } from '@/lib/copy';
import { retention } from '@/lib/retention';
import { currentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [items, stats, user] = await Promise.all([recentItems(6), publicStats(), currentUser()]);

  return (
    <div className="space-y-16">
      {/* hero */}
      <section className="hero-mesh relative overflow-hidden rounded-3xl border border-line px-5 py-10 sm:px-10 sm:py-14">
        <div className="grain pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative">
          <Badge variant="accent" className="mb-4">
            <Sparkles className="size-3" /> Sai University lost &amp; found
          </Badge>
          <h1 className="max-w-2xl text-[38px] leading-[1.03] sm:text-6xl">
            Lost it?
            <br />
            <span className="gradient-text">Let&apos;s get it back.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-base">{site.blurb}</p>

          <form action="/browse" method="get" role="search" className="mt-7 flex max-w-xl flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input
                name="q"
                type="search"
                placeholder="Black airpods, blue bottle, library…"
                aria-label="Search found items"
                className="h-12 pl-10 text-base"
                autoComplete="off"
              />
            </div>
            <Button type="submit" size="lg" className="h-12">
              Search the board <ArrowRight className="size-4" />
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-semibold text-ink-soft">
            <span className="flex items-center gap-1.5"><PackageSearch className="size-4 text-primary" /> {stats.available} waiting at the desk</span>
            <span className="flex items-center gap-1.5"><Trophy className="size-4 text-mint" /> {stats.recovered} already returned</span>
            <span className="flex items-center gap-1.5"><Timer className="size-4 text-accent" /> listings close after {retention.listingDays} days</span>
          </div>
        </div>
      </section>

      {/* two actions */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href={user ? '/report/lost' : '/auth/signin?next=/report/lost'}
          className="card-lift group relative overflow-hidden rounded-2xl border border-line bg-white p-6"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-sky-wash text-sky"><Search className="size-5" /></span>
          <h2 className="mt-4 text-xl">I lost something</h2>
          <p className="mt-1.5 text-sm text-muted">
            Post it in 30 seconds. Finders search lost reports first — that is how most items come back.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary group-hover:gap-2 transition-all">
            Post a lost report <ArrowRight className="size-4" />
          </span>
        </Link>

        <Link
          href={user ? '/report/found' : '/auth/signin?next=/report/found'}
          className="card-lift group relative overflow-hidden rounded-2xl border border-line bg-white p-6"
        >
          <span className="grid size-11 place-items-center rounded-xl bg-mint-wash text-mint"><PackageSearch className="size-5" /></span>
          <h2 className="mt-4 text-xl">I found something</h2>
          <p className="mt-1.5 text-sm text-muted">
            Hand it in, add one photo and one proof question. The desk holds it until the owner comes.
          </p>
          <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-primary group-hover:gap-2 transition-all">
            List a found item <ArrowRight className="size-4" />
          </span>
        </Link>
      </section>

      {/* recent */}
      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl">Fresh on the board</h2>
            <p className="mt-1 text-sm text-muted">Found items are physically at {process.env.DESK_NAME || 'the security desk'}. Lost reports are from students still looking.</p>
          </div>
          <Button asChild variant="outline" size="sm" className="hidden shrink-0 sm:inline-flex">
            <Link href="/browse">See all <ArrowRight className="size-4" /></Link>
          </Button>
        </div>

        {items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => <ItemCard key={item.refCode} item={item} />)}
          </div>
        ) : (
          <EmptyState
            icon={PackageSearch}
            title="The board is quiet right now"
            body={site.emptyBoard}
          >
            <Button asChild><Link href="/report/found">List a found item</Link></Button>
            <Button asChild variant="outline"><Link href="/report/lost">Post a lost report</Link></Button>
          </EmptyState>
        )}
      </section>

      {/* how it works */}
      <section className="rounded-3xl border border-line bg-white p-6 sm:p-10">
        <h2 className="text-2xl sm:text-3xl">How it actually works</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          No group chats, no guessing whose bag that is. Three steps and the item is out of the drawer.
        </p>
        <ol className="mt-7 grid gap-6 sm:grid-cols-3">
          {[
            { icon: Search, title: 'Search or post', body: 'Look through what has been handed in. If it is not there yet, post a lost report so finders can match it.' },
            { icon: UserCheck, title: 'Claim with proof', body: 'Every item carries one question only the owner could answer. Answer it and the desk checks it.' },
            { icon: ShieldCheck, title: 'Collect at the desk', body: 'Approved claims get a one-time code. Show it at the desk with your student ID and walk out with your stuff.' },
          ].map((step, i) => (
            <li key={step.title} className="relative rounded-2xl border border-line bg-canvas p-5">
              <span className="absolute right-4 top-4 font-[family-name:var(--font-display)] text-4xl font-extrabold text-primary-wash">{i + 1}</span>
              <span className="grid size-10 place-items-center rounded-xl bg-primary-wash text-primary"><step.icon className="size-5" /></span>
              <h3 className="mt-3 text-base">{step.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* categories + safety */}
      <section className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="rounded-2xl border border-line bg-white p-6">
          <h2 className="text-xl">What turns up most</h2>
          <p className="mt-1 text-sm text-muted">Tap a category to jump straight to it.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <Link
                key={c.value}
                href={`/browse?category=${c.value}`}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3.5 py-2 text-[13px] font-semibold text-ink-soft transition-colors hover:border-primary hover:bg-primary-wash hover:text-primary-strong"
              >
                <CategoryIcon category={c.value} className="size-4" /> {c.label}
              </Link>
            ))}
          </div>
          <p className="mt-5 flex items-center gap-1.5 text-[13px] text-muted">
            <MapPin className="size-3.5" /> Zones: library, lecture halls, cafeteria, hostels, sports complex, main gate.
          </p>
        </div>
        <SafetyPanel />
      </section>
    </div>
  );
}
