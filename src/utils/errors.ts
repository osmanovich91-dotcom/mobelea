/** Maps Supabase / Postgres errors to translation keys. */
export function errorKey(err: unknown): string {
  const e = err as { message?: string; code?: string; status?: number; name?: string } | null;
  const msg = (e?.message ?? '').toLowerCase();
  const code = e?.code ?? '';
  if (!e) return 'errors.generic';
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'errors.network';
  if (msg.includes('invalid login credentials')) return 'errors.invalidCredentials';
  if (msg.includes('already registered') || msg.includes('already exists') || code === 'user_already_exists' || code === 'phone_exists' || code === 'email_exists') return 'errors.userExists';
  if (msg.includes('token has expired') || msg.includes('otp') && msg.includes('invalid') || code === 'otp_expired') return 'errors.invalidCode';
  if (msg.includes('sms') && (msg.includes('provider') || msg.includes('unsupported') || msg.includes('disabled'))) return 'errors.smsNotConfigured';
  if (code === 'phone_provider_disabled' || code === 'sms_send_failed') return 'errors.smsNotConfigured';
  if (msg.includes('rate_limited') || msg.includes('rate limit') || code === 'over_request_rate_limit' || code === 'over_sms_send_rate_limit' || e.status === 429) return 'errors.rateLimited';
  if (msg.includes('verify your phone')) return 'errors.verifyPhone';
  if (msg.includes('blocked')) return 'errors.blocked';
  if (msg.includes('not available')) return 'errors.notAvailable';
  if (code === '23505' && msg.includes('slug')) return 'errors.slugTaken';
  if (code === '42501' || msg.includes('row-level security') || msg.includes('forbidden')) return 'errors.forbidden';
  return 'errors.generic';
}
