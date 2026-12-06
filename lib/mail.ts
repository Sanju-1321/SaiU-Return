import type { Email } from './email/templates';

export type Transport = 'brevo' | 'smtp' | 'console' | 'none';

/** Which provider will actually deliver, in the order the code tries them. */
export function mailTransport(): Transport {
  if (process.env.BREVO_API_KEY) return 'brevo';
  if (process.env.SMTP_HOST) return 'smtp';
  return 'console';
}

function parseFrom(raw: string): { name: string; email: string } {
  const value = (raw || '').trim();
  const match = /^(.*)<([^>]+)>\s*$/.exec(value);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '') || 'SaiU Return';
    return { name, email: match[2].trim() };
  }
  return { name: 'SaiU Return', email: value || 'no-reply@saiuniversity.edu.in' };
}

/**
 * One send path for every message.
 *
 * Brevo first: it is a plain HTTPS POST, which is what a serverless function
 * wants. SMTP stays as an option (Brevo's own relay works there too), and the
 * console is a local convenience only — on a deployment it is an error, because
 * a code that never arrives looks exactly like a code that was never sent.
 */
export async function sendMail(message: { to: string } & Email): Promise<{ delivered: boolean; transport: Transport }> {
  const from = parseFrom(process.env.MAIL_FROM || 'SaiU Return <no-reply@saiuniversity.edu.in>');
  const transport = mailTransport();

  if (transport === 'brevo') {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      signal: AbortSignal.timeout(12_000),
      headers: {
        'api-key': process.env.BREVO_API_KEY as string,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: from,
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
        // Transactional only: no marketing list, no unsubscribe required.
        tags: ['saiu-return'],
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      if (res.status === 401) {
        throw new Error('Brevo rejected the API key (401). Use a Transactional email key, not an SMTP key.');
      }
      if (res.status === 400 && /sender/i.test(body)) {
        throw new Error(
          `Brevo does not recognise the From address (${from.email}) as a verified sender. ` +
            'Add it under Settings → Senders, Domains, IPs → Senders, or set MAIL_FROM to a verified address. ' +
            'Run `npm run mail:test` to list what is verified.',
        );
      }
      throw new Error(`Brevo refused the message (${res.status}): ${body.slice(0, 300)}`);
    }
    return { delivered: true, transport };
  }

  if (transport === 'smtp') {
    const nodemailer = await import('nodemailer');
    const port = Number(process.env.SMTP_PORT ?? 587);
    const mailer = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 12_000,
      greetingTimeout: 12_000,
      socketTimeout: 15_000,
    });
    await mailer.sendMail({
      from: `${from.name} <${from.email}>`,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    return { delivered: true, transport };
  }

  // No provider. DEV_OTP=1 is the documented local opt-in; anything else is a
  // misconfiguration and must fail loudly.
  if (process.env.NODE_ENV === 'production' && process.env.DEV_OTP !== '1') {
    throw new Error(
      'No mail provider configured. Set BREVO_API_KEY (or SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS) ' +
        'in Vercel → Settings → Environment Variables, then redeploy.',
    );
  }
  console.log(`\n[mail:console] to=${message.to}\n  ${message.subject}\n  ${message.text.replace(/\n/g, '\n  ')}\n`);
  return { delivered: false, transport };
}
