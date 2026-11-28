import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // ── Turbopack: anchor workspace root to avoid OneDrive parent scan ──
  turbopack: {
    root: path.resolve(__dirname),
  },

  // ── Critical: tree-shake large icon/chart libraries ────────────────
  // Without this, Next.js compiles ALL ~1000 lucide icons and the entire
  // recharts bundle on every startup — even if only 20 icons are used.
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-slot',
    ],
  },

  // ── Transpile CopilotKit ESM packages ──────────────────────────────
  transpilePackages: [
    "@copilotkit/react-core",
    "@copilotkit/react-ui",
    "@copilotkit/runtime",
    "@copilotkit/core",
    "@copilotkit/shared",
  ],

  // ── Webpack fallback config (used when --no-turbopack) ─────────────
  webpack: (config, { dev }) => {
    if (dev) {
      // Exclude .next and node_modules from the file watcher
      config.watchOptions = {
        ignored: [
          '**/node_modules/**',
          '**/.next/**',
          '**/.git/**',
        ],
        aggregateTimeout: 300,
        poll: false,
      };
    }
    return config;
  },

  // ── Disable CopilotKit telemetry ───────────────────────────────────
  env: {
    COPILOTKIT_TELEMETRY_DISABLED: "true",
    NEXT_TELEMETRY_DISABLED: "1",
  },
};

export default nextConfig;
