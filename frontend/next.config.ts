import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The repo root has its own package-lock.json (the Express backend); pin Turbopack to this app.
  turbopack: { root: path.join(__dirname) },
  // SheetJS is only used by the mock backend route handlers.
  serverExternalPackages: ['xlsx'],
  // Keep the dev badge clear of the sidebar's profile menu (bottom-left).
  devIndicators: { position: 'bottom-right' },
};

export default nextConfig;
