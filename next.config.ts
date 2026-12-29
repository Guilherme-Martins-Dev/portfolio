import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Por padrão o plugin usa src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

// No `next dev`, o Velite recompila os estudos de caso em MDX a cada mudança.
// Em build, typecheck e testes ele roda antes, pelos scripts do package.json (content:build).
if (process.argv.includes("dev") && !process.env.VELITE_STARTED) {
  process.env.VELITE_STARTED = "1";
  void import("velite").then((velite) => velite.build({ watch: true, clean: false }));
}

if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_SITE_URL?.trim()) {
  const reserva = process.env.VERCEL_PROJECT_PRODUCTION_URL ? "o domínio de produção da Vercel" : "http://localhost:3000";
  console.warn(`NEXT_PUBLIC_SITE_URL não definida: canonical, sitemap, robots e Open Graph usam ${reserva}.`);
}

// 'unsafe-inline': as páginas são estáticas e o layout tem scripts inline (sem nonce por requisição).
// 'unsafe-eval' existe só no `next dev`, onde o React e o Next o usam.
const devEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
const turnstile = "https://challenges.cloudflare.com";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${turnstile}${devEval}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self' blob: ${turnstile}`,
  `frame-src ${turnstile}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
