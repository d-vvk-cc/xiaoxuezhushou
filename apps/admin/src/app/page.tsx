import { redirect } from 'next/navigation';

// 根路径直接重定向到 dashboard；未登录由 dashboard 内做 token 检查 → 跳 /login
export default function RootPage() {
  redirect('/dashboard');
}
