/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Используем export для статической генерации HTML
  output: 'export',
  // Отключаем image optimization для статики
  images: {
    unoptimized: true,
  },
  // rewrites удалены - в export режиме не работают
  // API запросы должны идти напрямую к серверу через NEXT_PUBLIC_API_URL
};

module.exports = nextConfig;

