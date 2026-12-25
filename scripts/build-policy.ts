export function publicConfig(
  mode: string,
  serving: boolean,
  env: Record<string, string | undefined>,
) {
  if (!serving && mode === 'staging') {
    const url = env.BRIDGE_STAGING_SUPABASE_URL;
    const key = env.BRIDGE_STAGING_PUBLISHABLE_KEY;
    if (
      !url ||
      !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) ||
      !key ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
    ) {
      throw Error(
        'Staging requires a dedicated Supabase HTTPS project origin and publishable key.',
      );
    }
    return { url, key };
  }
  const key = serving ? env.BRIDGE_LOCAL_PUBLIC_KEY : '';
  if (key && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
    throw Error('Invalid local publishable key.');
  return key ? { url: 'http://127.0.0.1:57321', key } : { url: '', key: '' };
}

export function headers(url: string) {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "connect-src 'self'" + (url ? ' ' + url : ''),
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
  ].join('; ');
  return [
    '/*',
    '  Content-Security-Policy: ' + policy,
    '  Referrer-Policy: no-referrer',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Strict-Transport-Security: max-age=31536000',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '',
  ].join('\n');
}
