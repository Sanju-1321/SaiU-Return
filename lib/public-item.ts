import { one, q } from './db';
import { categoryLabel } from './copy';
import { expandQuery } from './search';

export type ItemStatus =
  | 'pending_moderation' | 'available' | 'claim_pending'
  | 'claim_approved' | 'recovered' | 'expired' | 'quarantined';

export type ItemRow = {
  id: string;
  ref_code: string;
  type: 'lost' | 'found';
  status: ItemStatus;
  title: string;
  category: string;
  zone: string;
  spot: string | null;
  event_date: string;
  public_description: string;
  verification_question: string | null;
  verification_answer: string | null;
  private_notes: string | null;
  sensitive_hidden_photo: boolean;
  custody_label: string;
  reporter_id: string | null;
  reporter_contact: string | null;
  alerts_opt_in: boolean;
  created_at: string;
  expires_at: string;
  recovered_at: string | null;
};

export type PublicItem = {
  refCode: string;
  type: 'lost' | 'found';
  status: ItemStatus;
  title: string;
  category: string;
  categoryLabel: string;
  zoneLabel: string;
  spot?: string;
  eventDate: string;
  publicDescription: string;
  custodyLabel: string;
  photoIds: string[];
  photoAlts: string[];
  verificationQuestion?: string;
  createdAt: string;
};

/** Every field a browser may see. Add a column and it stays private until it
 *  is listed here — the DTO is built by hand, never spread from the row. */
export const PUBLIC_ITEM_FIELDS = [
  'refCode', 'type', 'status', 'title', 'category', 'categoryLabel',
  'zoneLabel', 'spot', 'eventDate', 'publicDescription', 'custodyLabel',
  'photoIds', 'photoAlts', 'verificationQuestion', 'createdAt',
] as const;

export const FORBIDDEN_KEY = /answer|phone|email|serial|bin|notes|contact|token|hash|reporter/i;

/** Bump when stored photos are replaced wholesale, so browsers refetch them. */
export const MEDIA_VERSION = '3';

export function toPublicItem(
  row: ItemRow,
  photos: { id: string; alt_text: string }[] = [],
): PublicItem {
  const visible = row.sensitive_hidden_photo ? [] : photos;
  return {
    refCode: row.ref_code,
    type: row.type,
    status: row.status,
    title: row.title,
    category: row.category,
    categoryLabel: categoryLabel(row.category),
    zoneLabel: row.zone,
    spot: row.spot ?? undefined,
    eventDate: row.event_date,
    publicDescription: row.public_description,
    custodyLabel: row.custody_label,
    photoIds: visible.map((p) => `${p.id}?v=${MEDIA_VERSION}`),
    photoAlts: visible.map((p) => p.alt_text),
    verificationQuestion: row.verification_question ?? undefined,
    createdAt: row.created_at,
  };
}

export async function getPublicItem(refCode: string): Promise<PublicItem | null> {
  const row = await one<ItemRow>('select * from items where ref_code = $1', [refCode]);
  if (!row) return null;
  const photos = row.sensitive_hidden_photo
    ? []
    : await q<{ id: string; alt_text: string }>(
        'select id, alt_text from item_photos where item_id = $1 order by created_at',
        [row.id],
      );
  return toPublicItem(row, photos);
}

export type BrowseFilters = {
  q: string;
  type: string;
  category: string;
  zone: string;
  from: string;
  to: string;
  sort: 'newest' | 'match';
  page: number;
};

const PAGE_SIZE = 12;

export async function browse(filters: BrowseFilters) {
  const where: string[] = [`status in ('available','claim_pending','claim_approved')`];
  const params: unknown[] = [];
  const push = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (filters.type) where.push(`type = ${push(filters.type)}`);
  if (filters.category) where.push(`category = ${push(filters.category)}`);
  if (filters.zone) where.push(`zone = ${push(filters.zone)}`);
  if (filters.from) where.push(`event_date >= ${push(filters.from)}`);
  if (filters.to) where.push(`event_date <= ${push(filters.to)}`);

  for (const group of expandQuery(filters.q)) {
    const clauses = group.map((term) => {
      const p = push(`%${term}%`);
      return `(title ilike ${p} or public_description ilike ${p} or category ilike ${p} or zone ilike ${p} or coalesce(spot,'') ilike ${p})`;
    });
    where.push(`(${clauses.join(' or ')})`);
  }

  const clause = where.join(' and ');
  const totalRow = await one<{ n: string }>(`select count(*)::int as n from items where ${clause}`, params);
  const total = Number(totalRow?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page), pages);

  const limit = push(PAGE_SIZE);
  const offset = push((page - 1) * PAGE_SIZE);
  const rows = await q<ItemRow>(
    `select * from items where ${clause}
      order by ${filters.sort === 'newest' ? 'created_at desc' : 'created_at desc'}
      limit ${limit} offset ${offset}`,
    params,
  );

  const photos = rows.length
    ? await q<{ id: string; item_id: string; alt_text: string }>(
        `select id, item_id, alt_text from item_photos where item_id = any($1::uuid[]) order by created_at`,
        [rows.map((r) => r.id)],
      )
    : [];

  const byItem = new Map<string, { id: string; alt_text: string }[]>();
  for (const p of photos) {
    const list = byItem.get(p.item_id) ?? [];
    list.push({ id: p.id, alt_text: p.alt_text });
    byItem.set(p.item_id, list);
  }

  return {
    items: rows.map((row) => toPublicItem(row, byItem.get(row.id) ?? [])),
    total,
    page,
    pages,
  };
}

export async function recentItems(limit = 6): Promise<PublicItem[]> {
  const rows = await q<ItemRow>(
    `select * from items where status in ('available','claim_pending','claim_approved')
      order by created_at desc limit $1`,
    [limit],
  );
  if (!rows.length) return [];
  const photos = await q<{ id: string; item_id: string; alt_text: string }>(
    `select id, item_id, alt_text from item_photos where item_id = any($1::uuid[])`,
    [rows.map((r) => r.id)],
  );
  return rows.map((row) =>
    toPublicItem(row, photos.filter((p) => p.item_id === row.id).map((p) => ({ id: p.id, alt_text: p.alt_text }))),
  );
}

export type ViewerState = {
  canClaim: boolean;
  isOwn: boolean;
  existingClaim: { refCode: string; status: string } | null;
  status: ItemStatus | null;
};

export async function viewerState(refCode: string, userId: string | null): Promise<ViewerState> {
  const row = await one<{ id: string; status: ItemStatus; reporter_id: string | null }>(
    'select id, status, reporter_id from items where ref_code = $1',
    [refCode],
  );
  if (!row) return { canClaim: false, isOwn: false, existingClaim: null, status: null };

  const isOwn = Boolean(userId) && row.reporter_id === userId;
  const claim = userId
    ? await one<{ ref_code: string; status: string }>(
        `select ref_code, status from claims
          where item_id = $1 and claimant_id = $2
            and status in ('submitted','under_review','approved','handover_confirmed')
          order by created_at desc limit 1`,
        [row.id, userId],
      )
    : null;

  return {
    canClaim: Boolean(userId) && !isOwn && row.status === 'available' && !claim,
    isOwn,
    existingClaim: claim ? { refCode: claim.ref_code, status: claim.status } : null,
    status: row.status,
  };
}

export async function publicStats() {
  const row = await one<{ recovered: string; available: string; handed_in: string }>(
    `select
       (select count(*)::int from items where type = 'found' and recovered_at is not null) as recovered,
       (select count(*)::int from items where status = 'available') as available,
       (select count(*)::int from items where type = 'found') as handed_in`,
  );
  return {
    recovered: Number(row?.recovered ?? 0),
    available: Number(row?.available ?? 0),
    handedIn: Number(row?.handed_in ?? 0),
  };
}
