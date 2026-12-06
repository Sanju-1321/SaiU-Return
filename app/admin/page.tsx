import Link from 'next/link';
import {
  Activity, ArrowUpRight, ClipboardList, Cog, PackageSearch, ScrollText, ShieldCheck, Trash2, Users,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { StatCard } from '@/components/stat-card';
import { StatusBadge, ClaimStatusBadge } from '@/components/status-badge';
import { requireAdmin } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { fmtDate, fmtDateTime, pct } from '@/lib/format';
import { recoveryMetrics } from '@/lib/metrics';
import { ROLE_LABEL, STATUS_LABEL } from '@/lib/copy';
import { retention } from '@/lib/retention';
import {
  adminDecideClaimAction, adminDeleteItemAction, adminDeleteUserAction, adminRunRetentionAction,
  adminMovePhotosToBucketAction, adminSetItemStatusAction, adminSetRoleAction, adminToggleSensitiveAction, adminToggleSuspendAction,
} from '@/app/actions/admin';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin console', robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const TABS = [
  { key: 'overview', label: 'Overview', icon: Activity },
  { key: 'items', label: 'Items', icon: PackageSearch },
  { key: 'claims', label: 'Claims', icon: ClipboardList },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'events', label: 'Events', icon: Activity },
  { key: 'audit', label: 'Audit log', icon: ScrollText },
  { key: 'maintenance', label: 'Maintenance', icon: Cog },
] as const;

const STATUSES = ['pending_moderation', 'available', 'claim_pending', 'claim_approved', 'recovered', 'expired', 'quarantined'];

const one_ = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin('/admin');
  const sp = await searchParams;
  const tab = (TABS.some((t) => t.key === one_(sp.tab)) ? one_(sp.tab) : 'overview') as (typeof TABS)[number]['key'];
  const note = one_(sp.note);
  const itemFilter = one_(sp.status);
  const search = one_(sp.q).slice(0, 60);

  const m = await recoveryMetrics(60);
  const totals = await one<{ items: string; claims: string; users: string; events: string; audit: string; photos: string }>(
    `select
       (select count(*)::int from items) as items,
       (select count(*)::int from claims) as claims,
       (select count(*)::int from users) as users,
       (select count(*)::int from events) as events,
       (select count(*)::int from audit_log) as audit,
       (select count(*)::int from item_photos) as photos`,
  );

  const items = tab === 'items'
    ? await q<any>(
        `select ref_code, title, type, status, zone, category, created_at, expires_at,
                sensitive_hidden_photo, verification_answer, reporter_contact
           from items
          where ($1 = '' or status = $1)
            and ($2 = '' or title ilike '%' || $2 || '%' or ref_code ilike '%' || $2 || '%')
          order by created_at desc limit 60`,
        [itemFilter, search],
      )
    : [];

  const claims = tab === 'claims'
    ? await q<any>(
        `select c.ref_code, c.status, c.answer, c.extra_proof, c.reason_code, c.created_at,
                c.handover_code, c.handover_code_seen_at, i.ref_code as item_ref, i.title as item_title,
                u.email as claimant_email
           from claims c join items i on i.id = c.item_id join users u on u.id = c.claimant_id
          order by c.created_at desc limit 60`,
      )
    : [];

  const users = tab === 'users'
    ? await q<any>(
        `select u.id, u.email, u.name, u.role, u.verified_at, u.suspended_at, u.created_at,
                (select count(*)::int from items where reporter_id = u.id) as items,
                (select count(*)::int from claims where claimant_id = u.id) as claims
           from users u order by u.created_at desc limit 100`,
      )
    : [];

  const events = tab === 'events'
    ? await q<any>('select name, props, created_at, item_id, claim_id from events order by created_at desc limit 60')
    : [];

  const auditRows = tab === 'audit'
    ? await q<any>('select actor_email, action, target, detail, created_at from audit_log order by created_at desc limit 80')
    : [];

  const activeUser = admin.email;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="accent" className="mb-2"><ShieldCheck className="size-3" /> Supreme authority</Badge>
          <h1 className="text-3xl sm:text-4xl">Admin <span className="gradient-text">console</span></h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every item, claim, account and event in one place. Every action here is written to the audit log with your email on it.
          </p>
        </div>
        <div className="text-right text-[12px] text-muted">
          <p>Signed in as</p>
          <p className="font-mono font-bold text-ink">{activeUser}</p>
        </div>
      </header>

      {note && <Alert variant="info">Action completed: <strong>{note.replaceAll('_', ' ')}</strong></Alert>}

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1" aria-label="Admin sections">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin?tab=${t.key}`}
            aria-current={tab === t.key ? 'page' : undefined}
            className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors ${
              tab === t.key ? 'bg-primary-wash text-primary-strong' : 'text-muted hover:bg-canvas hover:text-ink'
            }`}
          >
            <t.icon className="size-4" /> {t.label}
          </Link>
        ))}
      </nav>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Recovery rate" value={pct(m.recoveryRate)} icon={ShieldCheck} tone="primary" hint={`${m.recovered} of ${m.handedIn} in 60 days`} />
            <StatCard label="Items" value={Number(totals?.items ?? 0)} icon={PackageSearch} tone="mint" hint={`${m.available} available · ${m.claimPending} pending`} />
            <StatCard label="Claims" value={Number(totals?.claims ?? 0)} icon={ClipboardList} tone="amber" hint={`${m.openClaims} open right now`} />
            <StatCard label="Accounts" value={Number(totals?.users ?? 0)} icon={Users} tone="accent" hint={`${Number(totals?.photos ?? 0)} photos stored`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="text-lg">Funnel, last {m.windowDays} days</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {m.funnel.map((step) => (
                  <li key={step.label} className="flex items-center justify-between border-b border-line py-1.5 last:border-0">
                    <span className="text-muted">{step.label}</span>
                    <span className="font-mono font-bold text-ink">{step.value}</span>
                  </li>
                ))}
                <li className="flex items-center justify-between py-1.5">
                  <span className="text-muted">Median days to recovery</span>
                  <span className="font-mono font-bold text-ink">{m.medianDays === null ? '—' : m.medianDays.toFixed(1)}</span>
                </li>
              </ul>
            </section>

            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="text-lg">Board state</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {[
                  ['Available', m.available], ['Claim pending', m.claimPending], ['Claim approved', m.claimApproved],
                  ['Recovered', m.recovered], ['Expired', m.expired], ['Quarantined', m.quarantined],
                  ['Lost reports', m.lostReports], ['Events stored', Number(totals?.events ?? 0)],
                  ['Audit entries', Number(totals?.audit ?? 0)],
                ].map(([label, value]) => (
                  <li key={String(label)} className="flex items-center justify-between border-b border-line py-1.5 last:border-0">
                    <span className="text-muted">{label}</span>
                    <span className="font-mono font-bold text-ink">{value}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {tab === 'items' && (
        <section className="space-y-3">
          <form action="/admin" method="get" className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-3 sm:flex-row">
            <input type="hidden" name="tab" value="items" />
            <Input name="q" defaultValue={search} placeholder="Search title or reference…" aria-label="Search items" />
            <Select name="status" defaultValue={itemFilter} aria-label="Filter by status" className="sm:w-52">
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </Select>
            <Button type="submit" variant="outline">Filter</Button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-[#f7f4ff] text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-3 py-2 text-left">Item</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-left">Proof answer</th>
                  <th className="px-3 py-2 text-left">Change status</th>
                  <th className="px-3 py-2 text-left">Delete</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.ref_code} className="border-t border-line align-top">
                    <td className="px-3 py-3">
                      <Link href={`/items/${item.ref_code}`} className="font-semibold text-primary hover:underline">{item.title}</Link>
                      <p className="font-mono text-[11px] text-muted">{item.ref_code} · {item.type} · {fmtDate(item.created_at)}</p>
                      <p className="text-[11px] text-muted">{item.zone}</p>
                    </td>
                    <td className="px-3 py-3"><StatusBadge status={item.status} /></td>
                    <td className="max-w-[14rem] px-3 py-3 text-[12px] text-ink-soft">
                      {item.verification_answer ?? '—'}
                      <p className="text-[11px] text-muted">{item.reporter_contact ?? ''}</p>
                    </td>
                    <td className="px-3 py-3">
                      <form action={adminSetItemStatusAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="ref" value={item.ref_code} />
                        <Select name="status" defaultValue={item.status} className="h-9 w-40 text-[13px]">
                          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                        </Select>
                        <Button type="submit" size="sm" variant="outline">Set</Button>
                      </form>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <form action={adminToggleSensitiveAction}>
                          <input type="hidden" name="ref" value={item.ref_code} />
                          <Button type="submit" size="sm" variant="ghost">
                            {item.sensitive_hidden_photo ? 'Show photo' : 'Hide photo'}
                          </Button>
                        </form>
                        <form action={adminDeleteItemAction}>
                          <input type="hidden" name="ref" value={item.ref_code} />
                          <Button type="submit" size="sm" variant="outline" className="text-danger hover:border-danger hover:text-danger"><Trash2 className="size-3.5" /> Delete</Button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
                {!items.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">No items match.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="text-[12px] text-muted">Deleting an item also deletes its photos and claims. Prefer <strong>Expired</strong> or <strong>Held at desk</strong> when you only want it off the board.</p>
        </section>
      )}

      {tab === 'claims' && (
        <section className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#f7f4ff] text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-3 py-2 text-left">Claim</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-left">Answer</th>
                <th className="px-3 py-2 text-left">Code</th>
                <th className="px-3 py-2 text-left">Force</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((c) => (
                <tr key={c.ref_code} className="border-t border-line align-top">
                  <td className="px-3 py-3">
                    <Link href={`/claims/${c.ref_code}`} className="font-mono text-[12px] font-bold text-primary hover:underline">{c.ref_code}</Link>
                    <p className="text-[12px] text-ink-soft">{c.item_title}</p>
                    <p className="text-[11px] text-muted">{c.claimant_email} · {fmtDateTime(c.created_at)}</p>
                  </td>
                  <td className="px-3 py-3"><ClaimStatusBadge status={c.status} /></td>
                  <td className="max-w-[16rem] px-3 py-3 text-[12px] text-ink-soft">
                    {c.answer}
                    {c.extra_proof && <p className="text-[11px] text-muted">+ {c.extra_proof}</p>}
                    {c.reason_code && <p className="text-[11px] text-danger">{c.reason_code}</p>}
                  </td>
                  <td className="px-3 py-3 text-[12px] text-ink-soft">
                    {c.handover_code ? 'issued' : '—'}
                    <p className="text-[10px] text-muted">{c.handover_code_seen_at ? 'seen by claimant' : c.handover_code ? 'not seen yet' : ''}</p>
                  </td>
                  <td className="px-3 py-3">
                    <form action={adminDecideClaimAction} className="flex flex-wrap gap-1.5">
                      <input type="hidden" name="claim_ref" value={c.ref_code} />
                      <Button type="submit" name="decision" value="approve" size="sm" variant="outline">Approve</Button>
                      <Button type="submit" name="decision" value="reject" size="sm" variant="ghost">Reject</Button>
                      <Button type="submit" name="decision" value="handover" size="sm" variant="mint">Handed over</Button>
                      <Button type="submit" name="decision" value="reissue" size="sm" variant="ghost">Re-issue code</Button>
                    </form>
                  </td>
                </tr>
              ))}
              {!claims.length && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">No claims yet.</td></tr>}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'users' && (
        <section className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#f7f4ff] text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="px-3 py-2 text-left">Account</th>
                <th className="px-3 py-2 text-left">Role</th>
                <th className="px-3 py-2 text-left">Activity</th>
                <th className="px-3 py-2 text-left">Access</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-line align-top">
                  <td className="px-3 py-3">
                    <p className="font-semibold text-ink">{u.name || u.email.split('@')[0]}</p>
                    <p className="font-mono text-[11px] text-muted">{u.email}</p>
                    <p className="text-[11px] text-muted">joined {fmtDate(u.created_at)}</p>
                  </td>
                  <td className="px-3 py-3">
                    <form action={adminSetRoleAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="user_id" value={u.id} />
                      <Select name="role" defaultValue={u.role} className="h-9 w-32 text-[13px]">
                        <option value="student">{ROLE_LABEL.student}</option>
                        <option value="staff">{ROLE_LABEL.staff}</option>
                        <option value="admin">{ROLE_LABEL.admin}</option>
                      </Select>
                      <Button type="submit" size="sm" variant="outline">Save</Button>
                    </form>
                  </td>
                  <td className="px-3 py-3 text-[12px] text-ink-soft">
                    {u.items} listings · {u.claims} claims
                    {u.suspended_at && <p className="text-[11px] font-semibold text-danger">suspended {fmtDate(u.suspended_at)}</p>}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <form action={adminToggleSuspendAction}>
                        <input type="hidden" name="user_id" value={u.id} />
                        <Button type="submit" size="sm" variant={u.suspended_at ? 'mint' : 'ghost'}>
                          {u.suspended_at ? 'Restore' : 'Suspend'}
                        </Button>
                      </form>
                      <form action={adminDeleteUserAction}>
                        <input type="hidden" name="user_id" value={u.id} />
                        <Button type="submit" size="sm" variant="outline" className="text-danger hover:border-danger hover:text-danger" aria-label="Delete account"><Trash2 className="size-3.5" /></Button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-2 text-[12px] text-muted">Deleting an account removes their claims and listings. Suspend first if you only want to block access.</p>
        </section>
      )}

      {tab === 'events' && (
        <section className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#f7f4ff] text-[11px] uppercase tracking-wider text-muted">
              <tr><th className="px-3 py-2 text-left">Event</th><th className="px-3 py-2 text-left">Props</th><th className="px-3 py-2 text-left">When</th></tr>
            </thead>
            <tbody>
              {events.map((e, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-3 py-2 font-mono text-[12px] text-ink">{e.name}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-muted">{JSON.stringify(e.props)}</td>
                  <td className="px-3 py-2 text-[12px] text-muted">{fmtDateTime(e.created_at)}</td>
                </tr>
              ))}
              {!events.length && <tr><td colSpan={3} className="px-3 py-6 text-center text-muted">No events yet.</td></tr>}
            </tbody>
          </table>
          <p className="px-3 py-2 text-[12px] text-muted">Aggregate only — no contact details, no search strings.</p>
        </section>
      )}

      {tab === 'audit' && (
        <section className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-[#f7f4ff] text-[11px] uppercase tracking-wider text-muted">
              <tr><th className="px-3 py-2 text-left">Who</th><th className="px-3 py-2 text-left">Action</th><th className="px-3 py-2 text-left">Target</th><th className="px-3 py-2 text-left">When</th></tr>
            </thead>
            <tbody>
              {auditRows.map((a, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-soft">{a.actor_email ?? 'system'}</td>
                  <td className="px-3 py-2 text-[12px] font-semibold text-ink">{a.action}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-muted">{a.target}{a.detail ? ` · ${a.detail}` : ''}</td>
                  <td className="px-3 py-2 text-[12px] text-muted">{fmtDateTime(a.created_at)}</td>
                </tr>
              ))}
              {!auditRows.length && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted">Nothing logged yet.</td></tr>}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'maintenance' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-lg">Retention job</h2>
            <p className="mt-1 text-sm text-muted">
              Expires old listings, deletes photos of recovered items after {retention.photoAfterRecoveryDays} days, removes expired rows after
              {' '}{retention.expiredGraceDays} days, clears sessions, codes and old events. Vercel Cron runs this nightly; you can run it now.
            </p>
            <form action={adminRunRetentionAction} className="mt-4">
              <Button type="submit" variant="outline">Run retention now</Button>
            </form>
          </section>

          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="text-lg">Photos in the bucket</h2>
            <p className="mt-1 text-sm text-muted">
              Demo photos currently live inside Postgres. This copies each one into the private
              <strong> item-photos</strong> bucket and points the row at it, so the database stays small and new uploads share
              the same path. Safe to run twice — rows already in the bucket are skipped.
            </p>
            <p className="mt-2 text-[12px] text-muted">
              Requires <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code>. Currently:{' '}
              <strong>{process.env.SUPABASE_URL && (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY) ? 'configured' : 'not configured'}</strong>
            </p>
            <form action={adminMovePhotosToBucketAction} className="mt-4">
              <Button type="submit" variant="outline">Move demo photos to the bucket</Button>
            </form>
          </section>

          <section className="rounded-2xl border border-white bg-white p-5">
            <h2 className="text-lg">Configuration</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {[
                ['Allowed domains', (process.env.ALLOWED_EMAIL_DOMAINS || 'saiuniversity.edu.in')],
                ['Staff emails', process.env.STAFF_EMAILS || '—'],
                ['Admin emails', process.env.ADMIN_EMAILS || '—'],
                ['Mail transport', process.env.BREVO_API_KEY ? 'Brevo (HTTPS API)' : process.env.SMTP_HOST ? 'SMTP relay' : 'console (local only)'],
                ['Database', process.env.DATABASE_URL ? 'Postgres (pooled)' : 'embedded PGlite'],
                ['Desk name', process.env.DESK_NAME || 'Main Security Desk (Student Union 104)'],
              ].map(([label, value]) => (
                <div key={label} className="grid grid-cols-[9rem_1fr] gap-2 border-b border-line pb-1.5 last:border-0">
                  <dt className="text-[12px] text-muted">{label}</dt>
                  <dd className="break-words font-mono text-[12px] text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[12px] text-muted">Change these in Vercel → Settings → Environment Variables, then redeploy.</p>
          </section>

          <section className="rounded-2xl border border-line bg-white p-5 lg:col-span-2">
            <h2 className="text-lg">Where everything lives</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Link href="/staff" className="rounded-xl border border-line p-3 text-sm hover:border-primary">
                <span className="font-semibold text-ink">Desk queue</span>
                <span className="block text-[12px] text-muted">The same screens staff use, without switching account.</span>
              </Link>
              <Link href="/staff/metrics" className="rounded-xl border border-line p-3 text-sm hover:border-primary">
                <span className="font-semibold text-ink">Recovery metrics</span>
                <span className="block text-[12px] text-muted">Rate, median days, funnel, board health.</span>
              </Link>
              <Link href="/browse" className="rounded-xl border border-line p-3 text-sm hover:border-primary">
                <span className="font-semibold text-ink">Public board</span>
                <span className="block text-[12px] text-muted">Exactly what students see.</span>
              </Link>
              <Link href="/legal/retention" className="rounded-xl border border-line p-3 text-sm hover:border-primary">
                <span className="font-semibold text-ink">Retention page</span>
                <span className="block text-[12px] text-muted">Reads the same constants the job enforces.</span>
              </Link>
            </div>
          </section>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[12px] text-muted">
        <ArrowUpRight className="size-3.5" /> Every destructive action here is reversible only from a database backup. Vercel keeps none — take one from Supabase before a purge.
      </p>
    </div>
  );
}
