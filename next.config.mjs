/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
export default {
  output: 'export', // เว็บ static — deploy ได้ทั้ง Vercel และ GitHub Pages
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};
