import { afterEach, describe, expect, it, vi } from 'vitest';
import { credentialEmail, sendCredentialEmail, smtpSettings } from '../mailer';

// A reset that silently fails to mail is invisible to the CA, so the parts that
// can be checked without SMTP are pinned here: the composed message, the
// unspaced app password, and the safe fallback when no secret is configured.

const mail = {
  to: 'owner@example.com',
  name: 'Asha Rao',
  password: 'aB3dE5gH7jK9',
  headline: 'Your firm owner login for Acme Traders',
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('smtpSettings', () => {
  it('drops the four groups Google shows and keeps the default sender', () => {
    const settings = smtpSettings({ NEXORA_SMTP_PASS: 'fnap biod eece ahuc' });
    expect(settings.user).toBe('skmurthy1@gmail.com');
    expect(settings.pass).toBe('fnapbiodeeceahuc');
    expect(settings.configured).toBe(true);
  });

  it('is off, not broken, with no password', () => {
    expect(smtpSettings({}).configured).toBe(false);
  });
});

describe('credentialEmail', () => {
  it('carries the address, the temporary password and the sign-in link', () => {
    const composed = credentialEmail(mail, 'https://example.test');
    expect(composed.subject).toBe('Your firm owner login for Acme Traders — Nexora Books');
    expect(composed.text).toContain('owner@example.com');
    expect(composed.text).toContain('aB3dE5gH7jK9');
    expect(composed.text).toContain('https://example.test/login');
    expect(composed.text).toContain('Hello Asha Rao,');
    expect(composed.html).toContain('aB3dE5gH7jK9');
  });

  it('escapes a name that contains markup', () => {
    const composed = credentialEmail({ ...mail, name: '<img src=x onerror=alert(1)>' }, 'https://example.test');
    expect(composed.html).not.toContain('<img');
    expect(composed.html).toContain('&lt;img');
  });
});

describe('sendCredentialEmail', () => {
  it('refuses an address that cannot receive mail', async () => {
    vi.stubEnv('NEXORA_SMTP_PASS', 'fnapbiodeeceahuc');
    const result = await sendCredentialEmail({ ...mail, to: '—' });
    expect(result.sent).toBe(false);
    expect(result.detail).toMatch(/share it yourself/);
  });

  it('reports that mail is off instead of throwing when the secret is missing', async () => {
    vi.stubEnv('NEXORA_SMTP_PASS', '');
    const result = await sendCredentialEmail(mail);
    expect(result.sent).toBe(false);
    expect(result.detail).toMatch(/not configured/);
  });
});