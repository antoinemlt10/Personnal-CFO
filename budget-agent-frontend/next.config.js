/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permet les requêtes vers le backend local
  async rewrites() {
    return [];
  },
};

module.exports = nextConfig;
