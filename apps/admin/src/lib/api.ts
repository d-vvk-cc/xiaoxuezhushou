/**
 * 后台 → /api/v1 的 fetch 封装（浏览器端使用）。
 *
 * 设计：
 * - token 放 httpOnly=false 的 cookie（简化 MVP；上线前切 httpOnly + csrf token）
 * - 响应统一 { ok:true, data } / { ok:false, code, errorKey, message }
 * - 401 → 清 cookie，跳登录
 */

export interface ApiOk<T> { ok: true; data: T }
export interface ApiErr { ok: false; code: number; errorKey: string; message: string; requestId?: string }
export type ApiResp<T> = ApiOk<T> | ApiErr;

export class BusinessError extends Error {
  code: number;
  errorKey: string;
  constructor(e: ApiErr) {
    super(e.message);
    this.code = e.code;
    this.errorKey = e.errorKey;
  }
}

const TOKEN_COOKIE = 'xxkc_admin_token';

export function setAdminToken(token: string, ttlSec: number) {
  // ttl 略短于 JWT 本身，避免边界态
  const maxAge = Math.max(60, ttlSec - 60);
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

export function clearAdminToken() {
  document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function getAdminToken(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp('(?:^|; )' + TOKEN_COOKIE + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  const token = getAdminToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api/v1${path}`, { ...init, headers });
  const body = (await res.json()) as ApiResp<T>;

  if (!body.ok) {
    if (res.status === 401) {
      clearAdminToken();
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    throw new BusinessError(body);
  }
  return body.data;
}

// ---- admin/auth ----

export interface AdminLoginResp {
  token: string;
  tokenTtlSeconds: number;
  admin: { id: string; email: string; nickname: string | null; role: 'root' | 'ops' | 'content' };
}

// ---- admin/textbooks ----

export type AdminTextbookStatus = 'draft' | 'reprocessing' | 'published' | 'retired';

export interface AdminTextbookView {
  id: string;
  subject: string;
  publisher: string;
  grade: number;
  term: number;
  versionYear: number;
  status: AdminTextbookStatus;
  coverUrl: string | null;
  createdAt: string;
}

export interface ListTextbooksParams {
  subject?: string;
  publisher?: string;
  grade?: number;
  term?: number;
  status?: AdminTextbookStatus;
}

export interface CreateTextbookInput {
  subject: string;
  publisher: string;
  grade: number;
  term: number;
  versionYear: number;
  coverUrl?: string;
}

function qs(params: Record<string, unknown>): string {
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== '',
  );
  if (entries.length === 0) return '';
  return '?' + entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&');
}

export const adminApi = {
  login: (email: string, password: string) =>
    request<AdminLoginResp>('/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () =>
    request<AdminLoginResp['admin']>('/admin/auth/me', { method: 'GET' }),

  listTextbooks: (params: ListTextbooksParams = {}) =>
    request<AdminTextbookView[]>(`/admin/textbooks${qs(params)}`),

  createTextbook: (input: CreateTextbookInput) =>
    request<AdminTextbookView>('/admin/textbooks', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  publishTextbook: (id: string) =>
    request<AdminTextbookView>(`/admin/textbooks/${id}/publish`, { method: 'POST' }),

  retireTextbook: (id: string) =>
    request<AdminTextbookView>(`/admin/textbooks/${id}/retire`, { method: 'POST' }),
};
