/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // Disable image optimization for Electron
  images: {
    unoptimized: true,
  },
  // Ensure trailing slashes handling for static export
  trailingSlash: false,
  // Optimize for static export
  distDir: 'out',
  // Disable server features
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
}

module.exports = nextConfig
