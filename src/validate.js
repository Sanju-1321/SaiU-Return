'use strict';

const { CATEGORIES, ZONES } = require('./copy');

const CATEGORY_VALUES = CATEGORIES.map((c) => c.value);
const ZONE_VALUES = ZONES;

const today = () => new Date().toISOString().slice(0, 10);

function text(value) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
}

function checkLength(errors, key, value, { min = 0, max = 500, label, hint }) {
  if (value.length < min) {
    errors[key] = hint || `${label} needs at least ${min} characters.`;
    return false;
  }
  if (value.length > max) {
    errors[key] = `${label} is too long — keep it under ${max} characters.`;
    return false;
  }
  return true;
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** A found-item intake. Returns errors keyed by field and the values to re-render. */
function validateFound(body) {
  const values = {
    title: text(body.title),
    category: text(body.category),
    zone: text(body.zone),
    spot: text(body.spot),
    event_date: text(body.event_date),
    public_description: text(body.public_description),
    verification_question: text(body.verification_question),
    verification_answer: text(body.verification_answer),
    private_notes: text(body.private_notes),
    sensitive: body.sensitive === 'on',
    consent: body.consent === 'on',
  };
  const errors = {};

  checkLength(errors, 'title', values.title, {
    min: 3, max: 90, label: 'A short title',
    hint: 'Give it a short title, like "Black wireless earbuds".',
  });
  if (!CATEGORY_VALUES.includes(values.category)) errors.category = 'Choose a category.';
  if (!ZONE_VALUES.includes(values.zone)) errors.zone = 'Choose where you found it.';
  checkLength(errors, 'spot', values.spot, { max: 80, label: 'The exact spot' });
  if (!validDate(values.event_date)) {
    errors.event_date = 'Use a date in dd/mm/yyyy form.';
  } else if (values.event_date > today()) {
    errors.event_date = 'Use a date today or earlier.';
  }
  checkLength(errors, 'public_description', values.public_description, {
    min: 10, max: 600, label: 'The description',
    hint: 'Describe it in a line or two — colour, size, anything on it. Do not put the serial number here.',
  });
  checkLength(errors, 'verification_question', values.verification_question, {
    min: 8, max: 140, label: 'The verification question',
    hint: 'Ask one question only the owner could answer, like "What is the lock screen photo?".',
  });
  checkLength(errors, 'verification_answer', values.verification_answer, {
    min: 2, max: 120, label: 'The answer',
    hint: 'Add the answer. Only staff will see it.',
  });
  checkLength(errors, 'private_notes', values.private_notes, { max: 400, label: 'Notes for staff' });
  if (!values.consent) {
    errors.consent = 'Tick the box so we know you agree to the listing being published.';
  }

  return { values, errors, ok: Object.keys(errors).length === 0 };
}

function validateLost(body) {
  const values = {
    title: text(body.title),
    category: text(body.category),
    zone: text(body.zone),
    event_date: text(body.event_date),
    public_description: text(body.public_description),
    contact: text(body.contact),
    alerts_opt_in: body.alerts_opt_in === 'on',
    consent: body.consent === 'on',
  };
  const errors = {};

  checkLength(errors, 'title', values.title, {
    min: 3, max: 90, label: 'A short title',
    hint: 'Give it a short title, like "Blue steel water bottle".',
  });
  if (!CATEGORY_VALUES.includes(values.category)) errors.category = 'Choose a category.';
  if (!ZONE_VALUES.includes(values.zone)) errors.zone = 'Choose where you last had it.';
  if (!validDate(values.event_date)) {
    errors.event_date = 'Use a date in dd/mm/yyyy form.';
  } else if (values.event_date > today()) {
    errors.event_date = 'Use a date today or earlier.';
  }
  checkLength(errors, 'public_description', values.public_description, {
    min: 10, max: 600, label: 'The description',
    hint: 'Describe it so a finder recognises it. Leave out serial numbers and your ID details.',
  });
  checkLength(errors, 'contact', values.contact, {
    max: 120, label: 'How to reach you',
  });
  if (!values.consent) {
    errors.consent = 'Tick the box to publish the lost report without your contact details.';
  }

  return { values, errors, ok: Object.keys(errors).length === 0 };
}

function validateClaim(body) {
  const values = {
    answer: text(body.answer),
    extra_proof: text(body.extra_proof),
    consent: body.consent === 'on',
  };
  const errors = {};
  checkLength(errors, 'answer', values.answer, {
    min: 2, max: 300, label: 'Your answer',
    hint: 'Answer the question above so staff can check it.',
  });
  checkLength(errors, 'extra_proof', values.extra_proof, { max: 500, label: 'Extra proof' });
  if (!values.consent) {
    errors.consent = 'Tick the box to confirm the item is yours and you know a false claim can suspend your account.';
  }
  return { values, errors, ok: Object.keys(errors).length === 0 };
}

module.exports = { validateFound, validateLost, validateClaim, today, validDate };
