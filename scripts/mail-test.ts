/**
 * Tells you which senders Brevo has actually verified, then sends one test
 * message. Run it after adding BREVO_API_KEY and MAIL_FROM:
 *
 *   npm run mail:test -- you@example.com
 *
 * It reads .env.local, so you can keep the key out of your shell history.
 */
import { readFileSync, existsSync } from 'node:fs';

function loadEnvLocal() {
  if (!existsSync('.env.local')) return;
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const value = match[2].replace(/^["']|["']$/g, '');
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }
}

function parseFrom(raw: string) {
  const match = /^(.*)<([^>]+)>\s*$/.exec(raw || '');
  return match ? { name: match[1].trim(), email: match[2].trim() } : { name: 'SaiU Return', email: (raw || '').trim() };
}

async function main() {
  loadEnvLocal();
  const key = process.env.BREVO_API_KEY;
  const from = parseFrom(process.env.MAIL_FROM || '');
  const to = process.argv[2] || from.email;

  if (!key) {
    console.error('BREVO_API_KEY is not set. Put it in .env.local (or export it) and try again.');
    process.exit(1);
  }
  console.log(`From: ${from.name} <${from.email || '(MAIL_FROM not set)'}>`);
  console.log(`To:   ${to}\n`);

  // 1. What has Brevo actually verified?
  let sendersRes: Response;
  try {
    sendersRes = await fetch('https://api.brevo.com/v3/senders', {
      headers: { 'api-key': key, accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    console.error('Could not reach api.brevo.com. Check your network or firewall, then try again.');
    process.exit(1);
  }
  if (!sendersRes.ok) {
    console.error(`Could not list senders (${sendersRes.status}): ${(await sendersRes.text()).slice(0, 300)}`);
    console.error('A 401 here means the key is wrong or is not a Transactional email key.');
    process.exit(1);
  }
  const senders = (await sendersRes.json()) as { senders?: { email: string; name?: string; active?: boolean }[] };
  const list = senders.senders ?? [];
  console.log(`Verified senders on this account (${list.length}):`);
  for (const sender of list) {
    const flag = sender.active === false ? 'inactive' : 'active';
    const match = sender.email.toLowerCase() === from.email.toLowerCase() ? '  ← matches MAIL_FROM' : '';
    console.log(`  ${sender.email.padEnd(42)} ${flag}${match}`);
  }
  const known = list.some((s) => s.email.toLowerCase() === from.email.toLowerCase());
  if (!known) {
    console.log(
      `\n⚠  ${from.email || 'MAIL_FROM'} is NOT in that list. Brevo will reject every send.\n` +
        '   Either set MAIL_FROM to one of the addresses above, or add this address under\n' +
        '   Settings → Senders, Domains, IPs → Senders → Add a sender and enter the 6-digit code\n' +
        '   Brevo emails to it. Authenticating the whole domain verifies every address at once.\n',
    );
  }

  // 2. Send one real message.
  let res: Response;
  try {
    res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: from.name, email: from.email },
        to: [{ email: to }],
        subject: 'SaiU Return test message',
        htmlContent: '<p>This is a test from <strong>SaiU Return</strong>. If you can read this, sign-in codes will arrive too.</p>',
        textContent: 'This is a test from SaiU Return. If you can read this, sign-in codes will arrive too.',
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    console.error('Could not reach api.brevo.com to send. Check your network, then try again.');
    process.exit(1);
  }

  const body = await res.text();
  if (!res.ok) {
    console.error(`\nSend failed (${res.status}): ${body.slice(0, 500)}`);
    if (res.status === 400 && /sender/i.test(body)) {
      console.error('\nThat is Brevo rejecting the From address. Verify it under Senders, or change MAIL_FROM.');
    }
    process.exit(1);
  }
  console.log(`\nSent. Brevo response: ${body.slice(0, 200)}`);
  console.log('Check the inbox — if it landed in spam, the domain is not authenticated yet (DKIM/DMARC).');
}

main().catch((error) => {
  console.error('Mail test failed:', error.message);
  process.exit(1);
});
