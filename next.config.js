const withNextIntl = require("next-intl/plugin")("./src/i18n.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Pin the workspace root to this project (a stray bun.lock exists in the
  // parent directory, which made Next.js infer the wrong Turbopack root).
  turbopack: {
    root: __dirname,
  },
  experimental: {
    agentUpgrade: "security",
  },
  // TypeScript checking done separately via `bun run type-check`
  // Disabled in build to avoid OOM on large codebases
  typescript: {
    ignoreBuildErrors: true,
  },
  // Keep server-only packages out of the bundle. Resend lazily imports the
  // optional `@react-email/render` dependency (only used for React email
  // components, which we don't use â€” we send plain HTML), so bundling it makes
  // the build fail to resolve that module. Externalizing loads it via Node's
  // native require at runtime instead.
  serverExternalPackages: ["resend"],
  // The Vercel optimizer is not used (see docs/systems/image-delivery.md):
  // AppImage resizes through each source CDN or serves files as-is. Empty
  // allowlists make /_next/image refuse every URL, so crawlers replaying old
  // srcset URLs cannot consume the Hobby transformation quota.
  images: {
    remotePatterns: [],
    localPatterns: [],
  },
  // Enable compression
  compress: true,
  // Enable React strict mode
  reactStrictMode: true,
  // Disable X-Powered-By header for security
  poweredByHeader: false,
  // Disable trailing slashes
  trailingSlash: false,
  async rewrites() {
    return {
      // Covers stored as "/assets/no-cover.png" in the database get the WebP
      // build of the same artwork (99 KB). The PNG stays the master edited by
      // scripts/dev/recolor-no-cover.ts.
      beforeFiles: [{ source: "/assets/no-cover.png", destination: "/assets/no-cover.webp" }],
    };
  },
  // Security headers for all routes + CORS for API routes only
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET, POST, PUT, DELETE, OPTIONS" },
          { key: "Access-Control-Allow-Headers", value: "Content-Type, Authorization" },
        ],
      },
    ];
  },
};

module.exports = withNextIntl(nextConfig);
