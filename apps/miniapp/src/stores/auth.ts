/**
 * 轻量 module-level 鉴权态。
 * - 启动时从 Storage 还原
 * - login/bindPhone 成功后写回
 * - 401 清空 + reLaunch
 *
 * 故意不上 zustand / valtio：Sprint 1 只需两个页面联调，保持依赖最小。
 */
import Taro from '@tarojs/taro';

const KEY_TOKEN = 'xxkc:token';
const KEY_PARENT = 'xxkc:parent';

export interface ParentUser {
  id: string;
  unionId: string;
  phone: string | null;
  nickname?: string | null;
}

let _token: string | null = null;
let _parent: ParentUser | null = null;

// 模块加载即还原，保证首屏 onLoad 时 getToken() 已有值
try {
  _token = Taro.getStorageSync(KEY_TOKEN) || null;
  const raw = Taro.getStorageSync(KEY_PARENT);
  _parent = raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
} catch {
  _token = null;
  _parent = null;
}

export function getToken(): string | null {
  return _token;
}

export function getParent(): ParentUser | null {
  return _parent;
}

export function isLoggedIn(): boolean {
  return !!_token;
}

export function hasBoundPhone(): boolean {
  return !!_parent?.phone;
}

export function setAuth(token: string, parent: ParentUser) {
  _token = token;
  _parent = parent;
  Taro.setStorageSync(KEY_TOKEN, token);
  Taro.setStorageSync(KEY_PARENT, JSON.stringify(parent));
}

export function setParent(parent: ParentUser) {
  _parent = parent;
  Taro.setStorageSync(KEY_PARENT, JSON.stringify(parent));
}

export function clearAuth() {
  _token = null;
  _parent = null;
  try {
    Taro.removeStorageSync(KEY_TOKEN);
    Taro.removeStorageSync(KEY_PARENT);
  } catch {
    // ignore
  }
}
