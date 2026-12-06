
type Message = { to: string; subject: string; text: string };

/**
 * One relay for all outbound mail. Resend if configured, otherwise SMTP,
 * otherwise the server log — so a laptop with no mail account still works.
 */
export async function sendMail(message: Message): Promise<{ delivered: boolean; transport: string }> {
  const from = process.env.MAIL_FROM || 'SaiU Return <no-reply@saiuniversity.edu.in>';

  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
    });
    if (!res.ok) throw new Error(`Resend refused the message: ${res.status} ${await res.text()}`);
    return { delivered: true, transport: 'resend' };
  }

  if (process.env.SMTP_HOST) {
    const nodemailer = await import('nodemailer');
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    await transport.sendMail({ from, to: message.to, subject: message.subject, text: message.text });
    return { delivered: true, transport: 'smtp' };
  }

  // No transport on a real deployment means nobody can sign in, so fail loudly
  // rather than pretend the mail went out. DEV_OTP=1 is the documented local
  // opt-in (a production build on a laptop) and keeps console delivery working.
  if (process.env.NODE_ENV === 'production' && process.env.DEV_OTP !== '1') {
    throw new Error(
      'No mail transport configured. Set RESEND_API_KEY (or SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS) ' +
        'in Vercel → Settings → Environment Variables, then redeploy.',
    );
  }
  console.log(`\n[mail:console] to=${message.to}\n  ${message.subject}\n  ${message.text.replace(/\n/g, '\n  ')}\n`);
  return { delivered: false, transport: 'console' };
}

export function signInMessage(code: string, minutes: number): Omit<Message, 'to'> {
  return {
    subject: `${code} is your SaiU Return code`,
    text:
      `Your SaiU Return sign-in code is ${code}.\n\n` +
      `It works once and expires in ${minutes} minutes. If you did not ask to sign in, ignore this message — ` +
      'nobody can use the code without it reaching this mailbox.',
  };
}
