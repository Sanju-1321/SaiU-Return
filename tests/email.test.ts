import test from 'node:test';
import assert from 'node:assert/strict';
import {
  claimApprovedEmail, claimReceivedEmail, finderThanksEmail, handoverConfirmedEmail, signInCodeEmail,
} from '../lib/email/templates';
import { mailTransport } from '../lib/mail';

process.env.NEXT_PUBLIC_SITE_URL = 'https://saiureturn.vercel.app';

test('the sign-in email carries the code and a working link', () => {
  const email = signInCodeEmail('428913', 10);
  assert.match(email.subject, /428913/);
  assert.match(email.html, /4 2 8 9 1 3/, 'digits are spaced so they are easy to read aloud');
  assert.match(email.html, /https:\/\/saiureturn\.vercel\.app\/auth\/signin/);
  assert.match(email.text, /428913/);
  assert.equal(email.text.includes('<'), false, 'the text twin has no markup');
});

test('links are absolute and use the configured site URL', () => {
  for (const email of [
    claimReceivedEmail({ claimRef: 'CLM-0007', itemTitle: 'Black earbuds', itemRef: 'LF-2026-0001' }),
    claimApprovedEmail({ claimRef: 'CLM-0007', itemTitle: 'Black earbuds' }),
    handoverConfirmedEmail({ itemTitle: 'Black earbuds', itemRef: 'LF-2026-0001', claimRef: 'CLM-0007' }),
    finderThanksEmail({ itemTitle: 'Black earbuds', itemRef: 'LF-2026-0001' }),
  ]) {
    const links = [...email.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    for (const href of links) {
      assert.ok(href.startsWith('https://saiureturn.vercel.app/'), `${href} must be absolute`);
    }
    assert.ok(links.some((h) => h.includes('/claims/') || h.includes('/browse') || h.includes('/report/found')));
  }
});

test('the approved email never contains a handover code', () => {
  const email = claimApprovedEmail({ claimRef: 'CLM-0007', itemTitle: 'Black earbuds' });
  // Strip colours and the claim reference, then look for the handover alphabet
  // (no 0/1/I/O/S/5) as a standalone six-character token.
  const stripped = email.html
    .replace(/#[0-9a-fA-F]{3,8}/g, '')
    .replace(/CLM-\d{4}/g, '')
    .replace(/LF-\d{4}-\d{4}/g, '');
  assert.equal(/\b[2-9A-HJ-NP-Z]{6}\b/.test(stripped), false, 'no code-like token may appear');
  assert.match(email.text, /shown once/i, 'the email says where the code lives instead');
});

test('a trailing slash in the site URL does not double up', () => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://saiureturn.vercel.app/';
  const email = claimApprovedEmail({ claimRef: 'CLM-0007', itemTitle: 'x' });
  assert.equal(email.html.includes('vercel.app//'), false);
  process.env.NEXT_PUBLIC_SITE_URL = 'https://saiureturn.vercel.app';
});

test('the transport is chosen in a documented order', () => {
  const saved = { ...process.env };
  delete process.env.BREVO_API_KEY;
  delete process.env.SMTP_HOST;
  assert.equal(mailTransport(), 'console');
  process.env.SMTP_HOST = 'smtp.example.com';
  assert.equal(mailTransport(), 'smtp');
  process.env.BREVO_API_KEY = 'xkeysib-test';
  assert.equal(mailTransport(), 'brevo', 'Brevo wins over SMTP when both are set');
  process.env = saved;
});
