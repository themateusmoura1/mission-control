/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@aiko/shared', '@aiko/ui'],
  // Extra dev origins, for example a private network address: DEV_ORIGINS=host-a,host-b
  allowedDevOrigins: ['localhost:3000', '127.0.0.1:3000', ...(process.env.DEV_ORIGINS || '').split(',').filter(Boolean)],
};

module.exports = nextConfig;
