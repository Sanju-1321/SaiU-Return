import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { one, q } from './db';
import { retention } from './retention';
import { sendMail, signInMessage } from './mail';
import { EVENTS, emit } from './events';

export const SESSION_COOKIE = 'saiu_session';

export type Role = 'student' | 'staff' | 'admin';
export type SessionUser = { id: string; email: string; name: string; role: Role };

const secret = () => process.env.SESSION_SECRET || 'dev-only-secret-change-me';
const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const tokenHash = (token: string) => sha256(`${token}.${secret()}`);
const codeHash = (email: string, code: string) => sha256(`${email}:${code}:${secret()}`);

const listFromEnv = (name: string) =>
  (process.env[name] ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

export const allowedDomains = () => {
  const list = listFromEnv('ALLOWED_EMAIL_DOMAINS');
  return list.length ? list : ['saiuniversity.edu.in'];
};
export const staffEmails = () => listFromEnv('STAFF_EMAILS');
export const adminEmails = () => listFromEnv('ADMIN_EMAILS');

export const normaliseEmail = (email: string) => String(email ?? '').trim().toLowerCase();
export const domainOf = (email: string) => {
  const at = email.lastIndexOf('@');
  return at < 0 ? '' : email.slice(at + 1);
};

export function isAllowedEmail(email: string) {
  const domain = domainOf(normaliseEmail(email));
  return domain !== '' && allowedDomains().includes(domain);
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
  const row = await one<{ id: string; email: string; name: string; role: Role; suspended_at: string | null }>(
    `select u.id, u.email, u.name, u.role, u.suspended_at
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [tokenHash(token)],
  );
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
    return {
      ok: false as const,
      error: `Use your university email (${allowedDomains().map((d) => `@${d}`).join(' or ')}).`,
    };
  }
  if ((await recentCount('email', email)) >= 5) {
    return { ok: false as const, error: 'Too many codes for this address. Try again in an hour.' };
  }
  if (ip !== 'unknown' && (await recentCount('ip', ip)) >= 20) {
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

  const delivered = await sendMail({ to: email, ...signInMessage(code, retention.otpMinutes) });
  // Explicit opt-in only. DEV_OTP is never set on a public deployment; the
  // verify screen labels the code as demo mode when it is.
  const showOnScreen = process.env.DEV_OTP === '1';
  if (showOnScreen) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('[security] DEV_OTP=1 with NODE_ENV=production — sign-in codes are visible on screen. Unset it.');
    }
    console.log(`[dev] sign-in code for ${email}: ${code}`);
  }

  return {
    ok: true as const,
    email,
    devCode: showOnScreen && delivered.transport === 'console' ? code : null,
  };
}

export async function verifyOtp(emailInput: string, code: string) {
  const email = normaliseEmail(emailInput);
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
    return { ok: false as const, error: 'That code does not match. Check the six digits.' };
  }

  await q('update otp_codes set consumed_at = now() where email = $1 and consumed_at is null', [email]);

  const role = roleForEmail(email);
  const user = await one<{ id: string; suspended_at: string | null }>(
    `insert into users (email, role, verified_at) values ($1, $2, now())
       on conflict (email) do update set
         verified_at = coalesce(users.verified_at, now()),
         role = case
                  when users.role = 'admin' then 'admin'
                  when users.role = 'staff' and excluded.role = 'student' then 'staff'
                  else excluded.role
                end
       returning id, suspended_at`,
    [email, role],
  );
  if (!user) return { ok: false as const, error: 'Could not sign you in. Try again.' };
  if (user.suspended_at) {
    return { ok: false as const, error: 'This account is suspended. Contact the security desk.' };
  }
  return { ok: true as const, user };
}
