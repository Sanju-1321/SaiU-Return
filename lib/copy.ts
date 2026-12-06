export const site = {
  name: 'SaiU Return',
  tagline: 'Lost something? We probably have it.',
  blurb:
    'The campus lost and found that actually works. Hand in what you found, claim what is yours, and watch it come home.',
  safety: [
    'Never pay to get an item back. Anything asking for money, gift cards or a deposit is a scam — report it.',
    'Collect from the desk in person, in daylight.',
    'Do not post ID photos, your address, phone number or full serial numbers.',
  ],
  emptyBoard:
    'The board is quiet right now. If you have lost something, post a lost report — it is the fastest way back.',
  noResults:
    'Nothing matches those filters yet. Try a wider date range, another zone, or post a lost report so we can alert you.',
  emptyClaims: 'No claims yet. When you claim an item you can follow every step from here.',
  expired:
    'This listing has expired and the item has moved to long-term storage. Ask at the desk with the reference code.',
  handoverOnce: 'Show this code at the desk. Do not share it with anyone.',
  photoNotice: 'Location data, camera details and timestamps are stripped from your photo before it is stored.',
};

export const CATEGORIES = [
  { value: 'electronics', label: 'Electronics', emoji: '🎧' },
  { value: 'phone', label: 'Phone', emoji: '📱' },
  { value: 'laptop', label: 'Laptop / tablet', emoji: '💻' },
  { value: 'bag', label: 'Bag / backpack', emoji: '🎒' },
  { value: 'keys', label: 'Keys', emoji: '🔑' },
  { value: 'bottle', label: 'Water bottle', emoji: '🥤' },
  { value: 'clothing', label: 'Clothing', emoji: '🧥' },
  { value: 'books', label: 'Books / notes', emoji: '📚' },
  { value: 'jewellery', label: 'Jewellery / watch', emoji: '⌚' },
  { value: 'sports', label: 'Sports gear', emoji: '🏸' },
  { value: 'other', label: 'Something else', emoji: '📦' },
] as const;

export const ZONES = [
  'Central Library — ground floor',
  'Central Library — 2nd floor',
  'Academic Block A',
  'Academic Block B',
  'Lecture Hall Complex',
  'Cafeteria / Food Court',
  'Hostel Block C',
  'Hostel Block D',
  'Sports Complex',
  'Main Gate',
  'Shuttle stop',
] as const;

export const STATUS_LABEL: Record<string, string> = {
  pending_moderation: 'In review',
  available: 'Available',
  claim_pending: 'Claim under review',
  claim_approved: 'Claim approved',
  recovered: 'Recovered',
  expired: 'Expired',
  quarantined: 'Held at desk',
};

export const CLAIM_STATUS_LABEL: Record<string, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  approved: 'Approved',
  rejected: 'Not approved',
  handover_confirmed: 'Handed over',
  withdrawn: 'Withdrawn',
};

export const REASON_CODES: Record<string, string> = {
  answer_mismatch: 'Answer did not match the item',
  insufficient_proof: 'Not enough proof provided',
  already_claimed: 'Item already claimed by someone else',
  duplicate: 'Duplicate claim',
  suspicious: 'Suspicious activity — referred to security',
};

export const ROLE_LABEL: Record<string, string> = {
  student: 'Student',
  staff: 'Desk staff',
  admin: 'Admin',
};

export function categoryLabel(value: string): string {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}
