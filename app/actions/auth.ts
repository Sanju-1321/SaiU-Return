'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { clientIp, createSession, destroySession, requestOtp, verifyOtp } from '@/lib/auth';
import { DEV_CODE_COOKIE, safeNext, type FormState } from '@/lib/action-state';

export async function requestCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '');
  const next = safeNext(formData.get('next'));
  const result = await requestOtp(email, await clientIp());
  if (!result.ok) return { error: result.error, values: { email } };

  if (result.devCode) {
    const store = await cookies();
    store.set(DEV_CODE_COOKIE, result.devCode, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 600 });
  }
  redirect(`/auth/verify?email=${encodeURIComponent(result.email)}&next=${encodeURIComponent(next)}`);
}

export async function verifyCodeAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '');
  const code = String(formData.get('code') ?? '');
  const next = safeNext(formData.get('next'));

  const result = await verifyOtp(email, code);
  if (!result.ok) return { error: result.error, values: { email } };

  await createSession(result.user.id);
  const store = await cookies();
  store.delete(DEV_CODE_COOKIE);
  redirect(next);
}

export async function signOutAction() {
  await destroySession();
  // The header renders the signed-in user from the cookie, so refresh the
  // layout cache before leaving.
  revalidatePath('/', 'layout');
  redirect('/');
}
