/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // The page was renamed when the friends' money became an investment; old links and open tabs keep working.
  async redirects() {
    return [
      { source: '/bagi-hasil', destination: '/investasi', permanent: false },
      { source: '/dev/bagi-hasil', destination: '/dev/investasi', permanent: false },
      { source: '/api/bagi-hasil', destination: '/api/investasi', permanent: false },
      { source: '/api/dev/bagi-hasil', destination: '/api/dev/investasi', permanent: false },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]
  },
}

export default nextConfig
