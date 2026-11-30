'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { login, logout } from '@/lib/server/session';
import { clientIpFrom, loginGuard, tooManyAttemptsMessage } from '@/lib/server/rateLimit';

/**
 * Client IP as seen by the reverse proxy. nginx sets X-Real-IP; the Caddy host
 * sets X-Forwarded-For only, and Caddy rebuilds that header itself rather than
 * trusting what the caller sent (see clientIpFrom).
 */
async function clientIp(): Promise<string> {
  const store = await headers();
  return clientIpFrom((name) => store.get(name));
}

export async function loginAction(formData: FormData): Promise<void> {
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const ip = await clientIp();

  const gate = loginGuard.check(email, ip);
  if (!gate.allowed) {
    redirect(`/login?error=${encodeURIComponent(tooManyAttemptsMessage(gate.retryAfterSeconds))}`);
  }

  const result = await login(email, password);
  if (!result.ok) {
    loginGuard.fail(email, ip);
    redirect(`/login?error=${encodeURIComponent(result.error ?? 'Login failed')}`);
  }
  loginGuard.succeed(email, ip);
  redirect('/');
}

export async function logoutAction(): Promise<void> {
  await logout();
  // Signing out now lands on the public front door, not the password box.
  redirect('/');
}