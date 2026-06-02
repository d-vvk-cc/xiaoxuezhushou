/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 后台调 API 时走同域代理，避免 CORS 和 secure cookie 问题
  // 开发：/api/* → http://localhost:3000/api/*
  // 生产：Nginx/Caddy 同域反代，这里的 rewrite 只在 dev 生效
  async rewrites() {
    const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:3000';
    return [
      { source: '/api/:path*', destination: `${apiBase}/api/:path*` },
    ];
  },
};

module.exports = nextConfig;
