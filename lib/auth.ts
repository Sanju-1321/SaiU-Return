import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { one, q } from './db';
import { retention } from './retention';
import { sendMail } from './mail';
import { signInCodeEmail } from './email/templates';
import {
  defaultDomains,
  describeDomains,
  domainConfig,
  domainOf,
  isAllowedEmail as isAllowedEmailIn,
  normaliseEmail,
  parseDomains,
} from './domains';
import { EVENTS, emit } from './events';

export const SESSION_COOKIE = 'saiu_session';

export type Role = 'student' | 'staff' | 'admin';
export type SessionUser = { id: string; email: string; name: string; role: Role };

/**
 * Sessions and sign-in codes are keyed on this. A blank value would make every
 * stored hash reproducible, so in production it must be a real secret.
 */
const secret = () => {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'SESSION_SECRET is missing or shorter than 32 characters. Run `openssl rand -base64 32` and set it ' +
          'in Vercel → Settings → Environment Variables, then redeploy.',
      );
    }
    return 'dev-only-secret-change-me';
  }
  return value;
};
const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const tokenHash = (token: string) => sha256(`${token}.${secret()}`);
const codeHash = (email: string, code: string) => sha256(`${email}:${code}:${secret()}`);

const listFromEnv = (name: string) => parseDomains(process.env[name]);

export const allowedDomains = defaultDomains;
export const staffEmails = () => listFromEnv('STAFF_EMAILS');
export const adminEmails = () => listFromEnv('ADMIN_EMAILS');
export { normaliseEmail, domainOf };

export function isAllowedEmail(email: string) {
  return isAllowedEmailIn(email, allowedDomains());
}

export function roleForEmail(email: string): Role {
  const clean = normaliseEmail(email);
  if (adminEmails().includes(clean)) return 'admin';
  if (staffEmails().includes(clean)) return 'staff';
  return 'student';
}

/* ------------------------------------------------------------- sessions */

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  // A database blip must not take the whole site down: an anonymous visitor is
  // a safe degradation, a 500 on every page is not.
  let row: { id: string; email: string; name: string; role: Role; suspended_at: string | null } | null = null;
  try {
    row = await one(
      `select u.id, u.email, u.name, u.role, u.suspended_at
         from sessions s join users u on u.id = s.user_id
        where s.token_hash = $1 and s.expires_at > now()`,
      [tokenHash(token)],
    );
  } catch (error) {
    console.error('[auth] session lookup failed:', (error as Error).message);
    return null;
  }
  if (!row || row.suspended_at) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export async function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + retention.sessionDays * 86_400_000);
  await q('insert into sessions (token_hash, user_id, expires_at) values ($1, $2, $3)', [
    tokenHash(token),
    userId,
    expires.toISOString(),
  ]);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await q('delete from sessions where token_hash = $1', [tokenHash(token)]);
  store.delete(SESSION_COOKIE);
}

export async function requireUser(nextPath = '/') {
  const user = await currentUser();
  if (!user) redirect(`/auth/signin?next=${encodeURIComponent(nextPath)}`);
  return user;
}

export async function requireStaff(nextPath = '/staff') {
  const user = await requireUser(nextPath);
  if (user.role !== 'staff' && user.role !== 'admin') redirect('/?denied=staff');
  return user;
}

export async function requireAdmin(nextPath = '/admin') {
  const user = await requireUser(nextPath);
  if (user.role !== 'admin') redirect('/?denied=admin');
  return user;
}

export async function clientIp() {
  const h = await headers();
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}

/* ------------------------------------------------------------------ OTP */

async function recentCount(column: 'email' | 'ip', value: string, minutes = 60) {
  const row = await one<{ n: string }>(
    `select count(*)::int as n from otp_codes
      where ${column} = $1 and created_at > now() - ($2 || ' minutes')::interval`,
    [value, String(minutes)],
  );
  return Number(row?.n ?? 0);
}

export async function requestOtp(emailInput: string, ip: string) {
  const email = normaliseEmail(emailInput);
  if (!isAllowedEmail(email)) {
    const config = domainConfig();
    const allowed = describeDomains(config.domains).join(' or ');
    const typed = domainOf(email) || 'that address';
    console.warn(`[auth] refused sign-in for @${typed}; allowed: ${config.domains.join(', ')}`);
    return {
      ok: false as const,
      error: config.configured
        ? `@${typed} is not allowed. Sign in with ${allowed}. If your address is on a school subdomain like scds., the admin needs to add *.saiuniversity.edu.in to ALLOWED_EMAIL_DOMAINS.`
        : `Sign-in is not configured yet: ALLOWED_EMAIL_DOMAINS is unset, so only ${allowed} works. The admin must set it to "saiuniversity.edu.in,*.saiuniversity.edu.in" in Vercel and redeploy.`,
    };
  }
  const last = await one<{ seconds: number }>(
    `select extract(epoch from (now() - max(created_at)))::int as seconds
       from otp_codes where email = $1`,
    [email],
  );
  const cooldown = 20;
  if (last?.seconds !== null && last?.seconds !== undefined && last.seconds < cooldown) {
    return { ok: false as const, error: `A code was just sent. Wait ${cooldown - last.seconds} seconds, then ask again.` };
  }
  if ((await recentCount('email', email)) >= 5) {
    return { ok: false as const, error: 'Too many codes for this address. Try again in an hour.' };
  }
  // A whole campus can share one public IP, so the network cap is generous; the
  // per-address limits above are what actually stop abuse.
  if (ip !== 'unknown' && (await recentCount('ip', ip)) >= 200) {
    return { ok: false as const, error: 'Too many codes from this network. Try again in an hour.' };
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const expires = new Date(Date.now() + retention.otpMinutes * 60_000);
  await q('insert into otp_codes (email, code_hash, expires_at, ip) values ($1, $2, $3, $4)', [
    email,
    codeHash(email, code),
    expires.toISOString(),
    ip,
  ]);
  await emit(EVENTS.otpRequested, { props: { domain: domainOf(email) } });

  let delivered: { delivered: boolean; transport: string };
  try {
    delivered = await sendMail({ to: email, ...signInCodeEmail(code, retention.otpMinutes) });
  } catch (error) {
    // Roll the row back so a mail outage does not burn the hourly quota.
    await q('delete from otp_codes where email = $1 and consumed_at is null', [email]).catch(() => undefined);
    console.error('[mail] delivery failed:', (error as Error).message);
    return {
      ok: false as const,
      error: 'We could not send the code just now. Try again in a minute, or ask the desk for help.',
    };
  }

  // Demo mode is opt-in and loud: it is never set in .env.example, the app
  // logs an error when it is combined with NODE_ENV=production, and /api/health
  // lists it as a problem.
  const showOnScreen = process.env.DEV_OTP === '1';
  if (process.env.DEV_OTP === '1' && process.env.NODE_ENV === 'production') {
    console.error('[security] DEV_OTP is set on a production deployment and is being ignored. Unset it.');
  }
  if (showOnScreen) console.log(`[dev] sign-in code for ${email}: ${code}`);

  return {
    ok: true as const,
    email,
    devCode: showOnScreen && delivered.transport === 'console' ? code : null,
  };
}

export async function verifyOtp(emailInput: string, code: string) {
  const email = normaliseEmail(emailInput);
  if (!isAllowedEmail(email)) {
    return { ok: false as const, error: 'That address is not allowed to sign in.' };
  }

  const row = await one<{ id: string; code_hash: string; expires_at: string; attempts: number }>(
    `select id, code_hash, expires_at, attempts from otp_codes
      where email = $1 and consumed_at is null
      order by created_at desc limit 1`,
    [email],
  );
  if (!row) return { ok: false as const, error: 'Ask for a new code.' };
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return { ok: false as const, error: 'That code has expired. Ask for a new one.' };
  }
  if (row.attempts >= 5) {
    return { ok: false as const, error: 'Too many wrong attempts. Ask for a new code.' };
  }

  await q('update otp_codes set attempts = attempts + 1 where id = $1', [row.id]);
  if (codeHash(email, String(code ?? '').trim()) !== row.code_hash) {
    return { ok: false as const, error: 'That code does not match. Check the six digits and try again.' };
  }

  // Claim the row atomically: two parallel submits of the same code must not
  // both produce a session.
  const claimed = await one<{ id: string }>(
    'update otp_codes set consumed_at = now() where id = $1 and consumed_at is null returning id',
    [row.id],
  );
  if (!claimed) return { ok: false as const, error: 'That code was already used. Ask for a new one.' };

  const role = roleForEmail(email);
  // An admin's explicit change (role_override) is authoritative; otherwise the
  // environment lists decide, so removing an address from ADMIN_EMAILS really
  // does revoke it on the next sign-in.
  const user = await one<{ id: string; suspended_at: string | null }>(
    `insert into users (email, role, verified_at) values ($1, $2, now())
       on conflict (email) do update set
         verified_at = coalesce(users.verified_at, now()),
         role = coalesce(users.role_override, excluded.role)
       returning id, suspended_at`,
    [email, role],
  );
  if (!user) return { ok: false as const, error: 'Could not sign you in. Try again.' };
  if (user.suspended_at) {
    return { ok: false as const, error: 'This account is suspended. Contact the security desk.' };
  }
  return { ok: true as const, user };
}
