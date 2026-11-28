/** @type {import('next').NextConfig} */
const nextConfig = {
  // API calls are now proxied via src/app/api/[...path]/route.ts
  // which correctly forwards Cookie and Set-Cookie headers.
  // The old rewrites() approach silently dropped Set-Cookie from
  // external domains, preventing Safari iOS from storing the auth cookie.
  async rewrites() {
    const xmasWebUrl = process.env.XMAS_WEB_URL?.replace(/\/+$/, '');
    if (!xmasWebUrl) return [];
    return [
      { source: '/christmas', destination: `${xmasWebUrl}/christmas` },
      { source: '/christmas/:path*', destination: `${xmasWebUrl}/christmas/:path*` },
      { source: '/christmas-admin', destination: `${xmasWebUrl}/christmas/admin` },
    ];
  },
};

module.exports = nextConfig;