/** @type {import('next').NextConfig} */
const nextConfig = {
  // El QR de la clase se genera en el cliente con el origen actual,
  // así funciona igual en desarrollo, LAN y despliegue público.
  reactStrictMode: true,
  // xlsx (importación de la lista oficial) corre solo en el servidor.
  serverExternalPackages: ["xlsx"],
};

export default nextConfig;
