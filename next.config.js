/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // mysql2 dipakai di server saja; jangan di-bundle (Next 15/16)
  serverExternalPackages: ["mysql2"],
};

module.exports = nextConfig;
