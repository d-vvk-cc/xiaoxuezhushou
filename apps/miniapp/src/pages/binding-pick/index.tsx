import { useEffect, useState } from 'react';
import { View, Text, Button } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { api, BusinessError, TextbookView } from '../../services/api';
import './index.scss';

const PUBLISHER_OPTIONS = [
  { value: 'pep', label: '人教版' },
  { value: 'bsd', label: '北师大版' },
];

// MVP：年级 × 学期在上一页已定，选教材页只让用户在几家出版社之间切
// 为避免跨页传参复杂度，这里默认拉"数学 · 二年级 · 下册"；真实应用可换成从 props/路由
// 带进来 child.grade（Sprint 2 做）
const DEFAULT_QUERY = { subject: 'math', grade: 2, term: 2 };

export default function BindingPick() {
  const router = useRouter();
  const childId = (router.params.childId as string | undefined) ?? '';
  const isFirst = router.params.first === '1';

  const [publisher, setPublisher] = useState<string>('pep');
  const [list, setList] = useState<TextbookView[]>([]);
  const [loading, setLoading] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!childId) {
      Taro.showToast({ title: '缺少 childId', icon: 'none' });
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publisher]);

  async function load() {
    setLoading(true);
    try {
      const rows = await api.listTextbooks({ ...DEFAULT_QUERY, publisher });
      setList(rows);
      setPickedId(rows[0]?.id ?? null);
    } catch {
      // toast 已在 api 层
    } finally {
      setLoading(false);
    }
  }

  async function onConfirm() {
    if (!pickedId || !childId) return;
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.createBinding(childId, pickedId, true);
      Taro.showToast({ title: '已绑定', icon: 'success' });
      setTimeout(() => {
        // 首次添加完孩子 → 直接回首页；否则回到上一页（家长切换教材场景）
        if (isFirst) {
          Taro.reLaunch({ url: '/pages/home/index' });
        } else {
          Taro.navigateBack();
        }
      }, 500);
    } catch (e: unknown) {
      if (e instanceof BusinessError && e.errorKey === 'TEXTBOOK_BINDING_DUP') {
        Taro.showToast({ title: '这本教材已绑定过了', icon: 'none' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View className="pick">
      <Text className="pick__hint">先选出版社，再挑册次。可随时在首页切换。</Text>

      <View className="pick__tabs">
        {PUBLISHER_OPTIONS.map((p) => (
          <View
            key={p.value}
            className={`pick__tab ${p.value === publisher ? 'pick__tab--on' : ''}`}
            onClick={() => setPublisher(p.value)}
          >
            <Text>{p.label}</Text>
          </View>
        ))}
      </View>

      <View className="pick__list">
        {loading ? (
          <View className="pick__placeholder">加载中…</View>
        ) : list.length === 0 ? (
          <View className="pick__placeholder">
            这个出版社暂时还没录入二年级下册数学教材。
          </View>
        ) : (
          list.map((t) => (
            <View
              key={t.id}
              className={`pick__item ${pickedId === t.id ? 'pick__item--on' : ''}`}
              onClick={() => setPickedId(t.id)}
            >
              <View className="pick__item-radio">
                {pickedId === t.id && <View className="pick__item-radio-dot" />}
              </View>
              <View className="pick__item-body">
                <Text className="pick__item-title">
                  数学 · {t.grade === 2 ? '二' : t.grade} 年级{t.term === 2 ? '下册' : '上册'}
                </Text>
                <Text className="pick__item-sub">
                  {PUBLISHER_OPTIONS.find((p) => p.value === t.publisher)?.label ?? t.publisher} · {t.year}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <Button
        className="pick__confirm"
        loading={submitting}
        disabled={!pickedId}
        onClick={onConfirm}
      >
        {isFirst ? '完成设置' : '确认使用这本'}
      </Button>
    </View>
  );
}
