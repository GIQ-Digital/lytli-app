import { withWorkflow } from "workflow/next"

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  // Google sign-in only works on app.lytli.com, so pages opened on the Vercel address go
  // there. API and workflow routes stay put: cron jobs and webhooks don't follow redirects.
  async redirects() {
    return [
      {
        source: "/:path((?!api/|_next/|\\.well-known/|.*\\.).*)",
        has: [{ type: "host", value: "lytli.vercel.app" }],
        destination: "https://app.lytli.com/:path",
        permanent: false,
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ]
  },
}

export default withWorkflow(nextConfig)
