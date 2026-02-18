/**
 * Configuration sécurité globale
 */
export default {
  session: {
    cookie_secure: process.env.NODE_ENV === 'production',
    cookie_httponly: true,
    cookie_samesite: 'Lax',
    regenerate_on_login: true,
  },
  admin: {
    allowed_ips: (process.env.ADMIN_ALLOWED_IPS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    require_2fa: false,
    rate_limit: { window_sec: 60, max: 30 },
  },
  csrf: { enabled: true },
  audit: { enabled: true },
};
