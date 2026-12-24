import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The JLPT lookup reads kuromoji's dictionary files from disk.
  serverExternalPackages: ['kuromoji'],
  outputFileTracingIncludes: {
    '/api/jlptLevels': ['./node_modules/kuromoji/dict/**/*'],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
      {
        protocol: 'https',
        hostname: 'my-bilingual-reader.uk',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
