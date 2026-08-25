/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@trampo/shared", "@trampo/core", "@trampo/db"],
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client"],
  },
  reactStrictMode: true,
};

export default nextConfig;
