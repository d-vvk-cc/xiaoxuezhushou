import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '小学课程助学 · 运营后台',
  description: '内容 / 教材 / 题库运营面板',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
