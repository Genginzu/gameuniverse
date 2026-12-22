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
  // components, which we don't use — we send plain HTML), so bundling it makes
  // the build fail to resolve that module. Externalizing loads it via Node's
  // native require at runtime instead.
  serverExternalPackages: ["resend"],
  // Optimize images
  images: {
    // Explicit allowlist (no "**"): the optimizer must not proxy arbitrary hosts.
    // Rebuild it from prod data with scripts/db/image-hosts-inventory.sql.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.igdb.com",
        port: "",
        pathname: "/igdb/image/upload/**",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        port: "",
        pathname: "/vi/**",
      },
      {
        protocol: "https",
        hostname: "avatars.steamstatic.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "avatars.akamai.steamstatic.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "avatars.cloudflare.steamstatic.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images-eds-ssl.xboxlive.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "cdn.discordapp.com",
        port: "",
        pathname: "/avatars/**",
      },
      {
        protocol: "https",
        hostname: "cdn-api.pandascore.co",
        port: "",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "store.playstation.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.gog.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "store.steampowered.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.microsoft.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "static-assets-prod.epicgames.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.nintendo.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "kwlomzswurveyywcoivy.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "vilgzbeifmimflyttwhr.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
    ],
    formats: ["image/webp", "image/avif"],
  },
  // Enable compression
  compress: true,
  // Enable React strict mode
  reactStrictMode: true,
  // Disable X-Powered-By header for security
  poweredByHeader: false,
  // Disable trailing slashes
  trailingSlash: false,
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
