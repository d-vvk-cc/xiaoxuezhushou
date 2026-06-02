import { useEffect, useState } from 'react';
import { View, Text, Button, Input } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { api, BusinessError } from '../../services/api';
import { isLoggedIn, setAuth, setParent, hasBoundPhone } from '../../stores/auth';
import './index.scss';

type Step = 'welcome' | 'binding';

// 统一跳首页的工具：用 reLaunch 清掉 onboard 栈
function goHome() {
  Taro.reLaunch({ url: '/pages/home/index' });
}

export default function Onboard() {
  const [step, setStep] = useState<Step>('welcome');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // 已登录 + 已绑手机号 → 直接进首页（短路冷启动）
  useDidShow(() => {
    if (isLoggedIn() && hasBoundPhone()) {
      goHome();
    }
  });

  // 倒计时
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  async function onLoginTap() {
    if (submitting) return;
    setSubmitting(true);
    try {
      // 1. 拉 wx code
      const { code: wxCode } = await Taro.login();
      if (!wxCode) throw new Error('wx.login 没拿到 code');

      // 2. 顺便要一下 userProfile（非必须；MOCK 模式下也不影响）
      let nickname: string | undefined;
      let avatarUrl: string | undefined;
      try {
        const profile = await Taro.getUserProfile({
          desc: '用于展示你的昵称和头像',
        });
        nickname = profile.userInfo.nickName;
        avatarUrl = profile.userInfo.avatarUrl;
      } catch {
        // 用户拒绝授权就算了，后端允许空
      }

      // 3. 换 token
      const res = await api.wxLogin(wxCode, nickname, avatarUrl);
      setAuth(res.token, res.parentUser);

      // 4. 已绑手机号 → 直接进；否则进绑定流
      if (res.parentUser.phone) {
        goHome();
      } else {
        setStep('binding');
      }
    } catch (e: unknown) {
      const msg = e instanceof BusinessError ? e.message : '登录失败，请重试';
      Taro.showToast({ title: msg, icon: 'none' });
    } finally {
      setSubmitting(false);
    }
  }

  async function onSendCode() {
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      Taro.showToast({ title: '请输入正确的手机号', icon: 'none' });
      return;
    }
    if (sending || countdown > 0) return;
    setSending(true);
    try {
      const res = await api.sendSmsCode(phone);
      Taro.showToast({ title: `已发送（${res.ttlSeconds}s 内有效）`, icon: 'none' });
      setCountdown(60);
    } catch {
      // api 层已 toast
    } finally {
      setSending(false);
    }
  }

  async function onBindPhone() {
    if (!/^1[3-9]\d{9}$/.test(phone) || !/^\d{6}$/.test(code)) {
      Taro.showToast({ title: '手机号/验证码格式不对', icon: 'none' });
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await api.bindPhone(phone, code);
      setAuth(res.token, res.parentUser);
      goHome();
    } catch {
      // api 层已 toast
    } finally {
      setSubmitting(false);
    }
  }

  async function onSkipBinding() {
    // 允许跳过：后续首页/出题等强校验点再引导回来绑手机号
    const parent = isLoggedIn();
    if (parent) goHome();
  }

  return (
    <View className="onboard">
      <View className="onboard__hero">
        <View className="onboard__logo">
          <Text className="onboard__logo-emoji">📚</Text>
        </View>
        <Text className="onboard__brand">小学课程助学</Text>
        <Text className="onboard__tagline">对齐教材 · 错题驱动 · AI 讲解</Text>
      </View>

      {step === 'welcome' && (
        <View className="onboard__card">
          <Text className="onboard__card-title">几分钟就能跑起来</Text>
          <View className="onboard__steps">
            <View className="onboard__step">
              <Text className="onboard__step-num">1</Text>
              <Text className="onboard__step-text">微信一键登录</Text>
            </View>
            <View className="onboard__step">
              <Text className="onboard__step-num">2</Text>
              <Text className="onboard__step-text">绑手机号 · 方便找回</Text>
            </View>
            <View className="onboard__step">
              <Text className="onboard__step-num">3</Text>
              <Text className="onboard__step-text">添加孩子 · 选教材</Text>
            </View>
          </View>
          <Button
            className="onboard__btn onboard__btn--primary"
            loading={submitting}
            onClick={onLoginTap}
          >
            微信一键登录
          </Button>
          <Text className="onboard__disclaimer">
            点击登录即表示同意《用户协议》和《隐私政策》。
          </Text>
        </View>
      )}

      {step === 'binding' && (
        <View className="onboard__card">
          <Text className="onboard__card-title">绑定手机号</Text>
          <Text className="onboard__card-sub">
            用来接收学习提醒、找回账号。不会用作任何营销。
          </Text>

          <View className="onboard__field">
            <Text className="onboard__label">手机号</Text>
            <Input
              className="onboard__input"
              type="number"
              maxlength={11}
              placeholder="11 位手机号"
              value={phone}
              onInput={(e) => setPhone(e.detail.value)}
            />
          </View>

          <View className="onboard__field">
            <Text className="onboard__label">验证码</Text>
            <View className="onboard__field-row">
              <Input
                className="onboard__input onboard__input--code"
                type="number"
                maxlength={6}
                placeholder="6 位验证码"
                value={code}
                onInput={(e) => setCode(e.detail.value)}
              />
              <Button
                className="onboard__send-btn"
                loading={sending}
                disabled={countdown > 0 || !/^1[3-9]\d{9}$/.test(phone)}
                onClick={onSendCode}
              >
                {countdown > 0 ? `${countdown}s` : '发送验证码'}
              </Button>
            </View>
          </View>

          <Button
            className="onboard__btn onboard__btn--primary"
            loading={submitting}
            onClick={onBindPhone}
          >
            完成绑定
          </Button>
          <Button className="onboard__btn onboard__btn--ghost" onClick={onSkipBinding}>
            稍后再说
          </Button>
        </View>
      )}
    </View>
  );
}
