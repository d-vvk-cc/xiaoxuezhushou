import { useEffect, useState } from 'react';
import { View, Text, Button } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { api, UnitView } from '../../services/api';
import './index.scss';

type LoadState = 'loading' | 'ok' | 'error' | 'empty';

export default function UnitList() {
  const router = useRouter();
  const textbookId = (router.params.textbookId as string | undefined) ?? '';
  const textbookTitle = decodeURIComponent((router.params.title as string | undefined) ?? '');

  const [state, setState] = useState<LoadState>('loading');
  const [units, setUnits] = useState<UnitView[]>([]);

  useEffect(() => {
    if (!textbookId) {
      setState('error');
      Taro.showToast({ title: '缺少 textbookId', icon: 'none' });
      return;
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textbookId]);

  async function load() {
    setState('loading');
    try {
      const rows = await api.listUnits(textbookId);
      setUnits(rows);
      setState(rows.length === 0 ? 'empty' : 'ok');
    } catch {
      setState('error');
    }
  }

  function onPickUnit(u: UnitView) {
    // Sprint 3 才接上"出题向导 PP-05"；现在点一下先给个提示
    Taro.showToast({
      title: `已选：${u.title}（出题向导 Sprint 3 开放）`,
      icon: 'none',
      duration: 2000,
    });
  }

  return (
    <View className="units">
      {textbookTitle && (
        <View className="units__header">
          <Text className="units__header-tag">当前教材</Text>
          <Text className="units__header-title">{textbookTitle}</Text>
        </View>
      )}

      {state === 'loading' && (
        <View className="units__placeholder">
          <Text>加载中…</Text>
        </View>
      )}

      {state === 'empty' && (
        <View className="units__placeholder">
          <Text className="units__placeholder-emoji">📖</Text>
          <Text>这本教材还在入库中，稍后再来看看。</Text>
        </View>
      )}

      {state === 'error' && (
        <View className="units__placeholder units__placeholder--error">
          <Text>加载失败</Text>
          <Button className="units__retry" onClick={load}>
            重试
          </Button>
        </View>
      )}

      {state === 'ok' && (
        <View className="units__list">
          {units.map((u) => (
            <View key={u.id} className="units__item" onClick={() => onPickUnit(u)}>
              <View className="units__item-idx">
                <Text>{u.idx}</Text>
              </View>
              <View className="units__item-body">
                <Text className="units__item-title">{u.title}</Text>
                <Text className="units__item-meta">
                  {u.kpCount > 0 ? `涉及 ${u.kpCount} 个知识点` : '知识点整理中'}
                </Text>
              </View>
              <Text className="units__item-chev">›</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
