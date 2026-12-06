'use strict';

/** Every user-facing string that is not a field label lives here, so the voice
 *  stays the same across screens and can be reviewed in one place. */
const copy = {
  productName: 'SaiU Return',
  tagline: 'Everything handed in at Sai University ends up on this board — search it, or post what you lost.',

  safety: [
    'Never pay to get an item back. Anything asking for money, gift cards or a deposit is a scam — report it.',
    'Collect your item from the security desk in person, in daylight.',
    'Do not post ID photos, your address, phone number or full serial numbers in a description.',
  ],

  emptyBoard:
    'Nothing is on the board yet. If you have lost something, post a lost report — it is the fastest way back.',
  noResults:
    'Nothing matches those filters yet. Try a wider date range or a different zone, or post a lost report so we can alert you.',
  emptyClaims: 'You have no claims yet. When you claim an item you can follow it here.',
  expired:
    'This listing has expired and the item has moved to long-term storage. Ask at the security desk with the reference code.',

  foundIntro:
    'Hand an item in. Photograph it, say where you found it, and ask one question only the owner could answer. The question is public; your answer to it stays private.',
  lostIntro:
    'Post what you lost. We use it to alert you to possible matches. Your contact details are never published.',

  photoNotice: 'Location data and camera details are removed from your photo before it is stored.',

  claimIntro: 'To claim this, tell us the answer to the question above. Staff check it against the item before releasing it.',

  handoverOnce: 'Show this code at the desk. Do not share it with anyone.',

  finderThanks:
    'Thank you for handing this in. We will tell you when the owner collects it.',
};

const CATEGORIES = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'phone', label: 'Phone' },
  { value: 'laptop', label: 'Laptop or tablet' },
  { value: 'bag', label: 'Bag or backpack' },
  { value: 'keys', label: 'Keys' },
  { value: 'bottle', label: 'Water bottle' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'books', label: 'Books or notes' },
  { value: 'jewellery', label: 'Jewellery or watch' },
  { value: 'sports', label: 'Sports equipment' },
  { value: 'other', label: 'Something else' },
];

const ZONES = [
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
];

const STATUS_LABEL = {
  pending_moderation: 'In review',
  available: 'Available',
  claim_pending: 'Claim under review',
  claim_approved: 'Claim approved',
  recovered: 'Recovered',
  expired: 'Expired',
  quarantined: 'Held at desk',
};

const CLAIM_STATUS_LABEL = {
  submitted: 'Submitted',
  under_review: 'Under review',
  approved: 'Approved',
  rejected: 'Not approved',
  handover_confirmed: 'Handed over',
  withdrawn: 'Withdrawn',
};

const REASON_CODES = {
  answer_mismatch: 'Answer did not match the item',
  insufficient_proof: 'Not enough proof provided',
  already_claimed: 'Item already claimed by someone else',
  duplicate: 'Duplicate claim',
  suspicious: 'Suspicious activity — referred to security',
};

module.exports = { copy, CATEGORIES, ZONES, STATUS_LABEL, CLAIM_STATUS_LABEL, REASON_CODES };
