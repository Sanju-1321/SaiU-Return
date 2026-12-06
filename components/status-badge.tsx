import { Badge } from '@/components/ui/badge';
import { CLAIM_STATUS_LABEL, STATUS_LABEL } from '@/lib/copy';

const ITEM_VARIANT: Record<string, 'found' | 'lost' | 'warn' | 'muted' | 'danger' | 'default'> = {
  available: 'found',
  claim_pending: 'warn',
  claim_approved: 'warn',
  recovered: 'default',
  expired: 'muted',
  quarantined: 'muted',
  pending_moderation: 'muted',
};

const CLAIM_VARIANT: Record<string, 'found' | 'warn' | 'muted' | 'danger' | 'default'> = {
  submitted: 'warn',
  under_review: 'warn',
  approved: 'default',
  handover_confirmed: 'found',
  rejected: 'danger',
  withdrawn: 'muted',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={ITEM_VARIANT[status] ?? 'muted'}>{STATUS_LABEL[status] ?? status}</Badge>;
}

export function ClaimStatusBadge({ status }: { status: string }) {
  return <Badge variant={CLAIM_VARIANT[status] ?? 'muted'}>{CLAIM_STATUS_LABEL[status] ?? status}</Badge>;
}
