/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  allowedDevOrigins:["192.168.10.26"],
  async rewrites() {
    return [
      {
        source: '/src/new-folders/:path*',
        destination: '/api/media/:path*',
      },
    ];
  },
};

export default nextConfig;
