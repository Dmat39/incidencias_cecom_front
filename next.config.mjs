/** @type {import('next').NextConfig} */
const nextConfig = {
  // Direcciones antiguas que alguien puede tener guardadas
  async redirects() {
    return [
      { source: '/alertas-sjl/mapa', destination: '/mapa', permanent: false },
      { source: '/alertas-sjl', destination: '/validacion', permanent: false },
      { source: '/vecinos-app', destination: '/usuarios', permanent: false },
      { source: '/svi/:path*', destination: '/validacion', permanent: false },
    ];
  },
};

export default nextConfig;
