/**
 * 和 apps/api 的全局响应协议对齐：
 *   成功 → { ok: true, data }
 *   失败 → { ok: false, code, errorKey, message, requestId }
 *
 * 这里把成功 unwrap 成 data；失败扔 BusinessError（上层页面 toast）。
 */
import Taro from '@tarojs/taro';
import { getToken, clearAuth } from '../stores/auth';

const API_BASE = process.env.XXKC_API_BASE || 'http://127.0.0.1:3000/api/v1';

export interface BusinessErrorPayload {
  code: number;
  errorKey: string;
  message: string;
  requestId?: string;
}

export class BusinessError extends Error {
  readonly code: number;
  readonly errorKey: string;
  readonly requestId?: string;

  constructor(p: BusinessErrorPayload) {
    super(p.message);
    this.code = p.code;
    this.errorKey = p.errorKey;
    this.requestId = p.requestId;
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';

interface RequestOptions {
  method?: Method;
  data?: unknown;
  /** 不走鉴权（登录前用；默认 false） */
  noAuth?: boolean;
  /** 不自动弹 toast（默认 false — 只有 401 会自动跳登录） */
  silent?: boolean;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const header: Record<string, string> = { 'Content-Type': 'application/json' };
  if (!opts.noAuth) {
    const token = getToken();
    if (token) header['Authorization'] = `Bearer ${token}`;
  }

  let res: Taro.request.SuccessCallbackResult<unknown>;
  try {
    res = await Taro.request({
      url: API_BASE + path,
      method: (opts.method ?? 'GET') as keyof Taro.request.Method,
      data: opts.data,
      header,
      timeout: 15000,
    });
  } catch (e: unknown) {
    const msg = (e as { errMsg?: string })?.errMsg ?? '网络异常';
    if (!opts.silent) Taro.showToast({ title: msg.replace('request:fail ', ''), icon: 'none' });
    throw new BusinessError({ code: 9500, errorKey: 'NETWORK_ERROR', message: msg });
  }

  const body = res.data as { ok?: boolean; data?: T } & BusinessErrorPayload;

  if (res.statusCode === 401 || body?.errorKey === 'UNAUTHORIZED') {
    clearAuth();
    Taro.reLaunch({ url: '/pages/onboard/index' });
    throw new BusinessError({ code: 1006, errorKey: 'UNAUTHORIZED', message: '登录已过期' });
  }

  if (!body || body.ok !== true) {
    const err = new BusinessError({
      code: body?.code ?? 9000,
      errorKey: body?.errorKey ?? 'INTERNAL_ERROR',
      message: body?.message ?? '服务异常，稍后再试',
      requestId: body?.requestId,
    });
    if (!opts.silent) Taro.showToast({ title: err.message, icon: 'none' });
    throw err;
  }

  return body.data as T;
}

/* ---------- 领域接口封装（Day 5 使用到的）---------- */

export interface WxLoginResult {
  token: string;
  tokenTtlSeconds: number;
  isNew: boolean;
  parentUser: { id: string; unionId: string; phone: string | null; nickname?: string | null };
}

export interface BindPhoneResult {
  token: string;
  tokenTtlSeconds: number;
  parentUser: WxLoginResult['parentUser'];
}

export interface ChildView {
  id: string;
  nickname: string;
  gender: 'male' | 'female' | 'other';
  grade: number;
  birthday: string;
  status: string;
  createdAt: string;
}

export interface GradeWarning {
  code: 'GRADE_AGE_MISMATCH';
  message: string;
  meta: { grade: number; expectedAge: number; actualAge: number };
}

export interface ChildMutationResult {
  child: ChildView;
  warnings: GradeWarning[];
}

export interface TextbookView {
  id: string;
  subject: string;
  publisher: string;
  grade: number;
  term: number;
  year: number;
  status: string;
}

export interface BindingView {
  id: string;
  childId: string;
  subject: string;
  createdAt: string;
  textbook: TextbookView;
}

export const api = {
  wxLogin: (code: string, nickname?: string, avatarUrl?: string) =>
    request<WxLoginResult>('/auth/wx-login', {
      method: 'POST',
      data: { code, nickname, avatarUrl },
      noAuth: true,
    }),

  sendSmsCode: (phone: string) =>
    request<{ ttlSeconds: number }>('/auth/send-sms-code', {
      method: 'POST',
      data: { phone },
      noAuth: true,
    }),

  bindPhone: (phone: string, code: string) =>
    request<BindPhoneResult>('/auth/bind-phone', {
      method: 'POST',
      data: { phone, code },
    }),

  me: () => request<{ parentId: string; unionId: string; phone: string | null }>('/auth/me'),

  listChildren: () => request<ChildView[]>('/children'),
  createChild: (data: { nickname: string; gender: string; grade: number; birthday: string }) =>
    request<ChildMutationResult>('/children', { method: 'POST', data }),

  listBindings: (childId: string) =>
    request<BindingView[]>(`/children/${childId}/bindings`),
  createBinding: (childId: string, textbookId: string) =>
    request<BindingView>(`/children/${childId}/bindings`, {
      method: 'POST',
      data: { textbookId },
    }),

  /** MVP 的"挑教材"页只提供筛选（未来加分页） */
  listTextbooks: (params: { subject?: string; grade?: number; term?: number; publisher?: string }) =>
    request<TextbookView[]>(
      '/textbooks?' +
        Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
          .join('&'),
    ),

  listUnits: (textbookId: string) =>
    request<UnitView[]>(`/units?textbookId=${encodeURIComponent(textbookId)}`),

  listKpByUnit: (unitId: string) =>
    request<KnowledgePointView[]>(`/knowledge-points?unitId=${encodeURIComponent(unitId)}`),
};

export interface UnitView {
  id: string;
  textbookId: string;
  level: number;
  idx: number;
  title: string;
  status: string;
  kpCount: number;
}

export interface KnowledgePointView {
  id: string;
  code: string;
  title: string;
  subject: string;
  description: string | null;
}
