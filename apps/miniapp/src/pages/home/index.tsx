import { useCallback, useState } from 'react';
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro';
import { api, BindingView, ChildView } from '../../services/api';
import { isLoggedIn, hasBoundPhone, getParent } from '../../stores/auth';
import './index.scss';

type LoadState = 'idle' | 'loading' | 'error';

const PUBLISHER_LABEL: Record<string, string> = {
  pep: '人教版',
  bsd: '北师大版',
  sjedu: '苏教版',
};

function gradeLabel(g: number): string {
  return ['一', '二', '三', '四', '五', '六'][g - 1] ?? String(g) + '年级';
}
function termLabel(t: number): string {
  return t === 1 ? '上册' : '下册';
}

export default function Home() {
  const [state, setState] = useState<LoadState>('idle');
  const [children, setChildren] = useState<ChildView[]>([]);
  const [activeChildId, setActiveChildId] = useState<string | null>(null);
  const [bindings, setBindings] = useState<BindingView[]>([]);

  const parent = getParent();

  const loadData = useCallback(async () => {
    setState('loading');
    try {
      const list = await api.listChildren();
      setChildren(list);
      if (list.length === 0) {
        setActiveChildId(null);
        setBindings([]);
      } else {
        const cid = activeChildId && list.find((c) => c.id === activeChildId)
          ? activeChildId
          : list[0].id;
        setActiveChildId(cid);
        const bs = await api.listBindings(cid);
        setBindings(bs);
      }
      setState('idle');
    } catch {
      setState('error');
    }
  }, [activeChildId]);

  useDidShow(() => {
    // 未登录 → 回入驻页（兜底；用户手动进首页路由时会触发）
    if (!isLoggedIn()) {
      Taro.reLaunch({ url: '/pages/onboard/index' });
      return;
    }
    loadData();
  });

  usePullDownRefresh(() => {
    loadData().finally(() => Taro.stopPullDownRefresh());
  });

  async function onSwitchChild(child: ChildView) {
    setActiveChildId(child.id);
    try {
      const bs = await api.listBindings(child.id);
      setBindings(bs);
    } catch {
      // toast 已在 api 层
    }
  }

  function goAddChild() {
    Taro.navigateTo({ url: '/pages/child-edit/index' });
  }

  function goPickBinding() {
    if (!activeChildId) return;
    Taro.navigateTo({ url: `/pages/binding-pick/index?childId=${activeChildId}` });
  }

  function goBindPhone() {
    Taro.reLaunch({ url: '/pages/onboard/index' });
  }

  function comingSoon() {
    Taro.showToast({ title: 'Sprint 2 上线', icon: 'none' });
  }

  const activeChild = children.find((c) => c.id === activeChildId) ?? null;
  // 同孩子 + 同学科在 DB 层只会有一条绑定（0001 DDL UNIQUE(child_id, subject)），
  // 这里拿第 0 条即可；MVP 只支持 math，未来多学科再按 subject 过滤。
  const primaryBinding = bindings[0] ?? null;

  function goUnitList() {
    if (!primaryBinding) return;
    const title =
      (PUBLISHER_LABEL[primaryBinding.textbook.publisher] ?? primaryBinding.textbook.publisher) +
      ' · ' +
      gradeLabel(primaryBinding.textbook.grade) +
      '年级' +
      termLabel(primaryBinding.textbook.term);
    Taro.navigateTo({
      url: `/pages/unit-list/index?textbookId=${primaryBinding.textbook.id}&title=${encodeURIComponent(title)}`,
    });
  }

  return (
    <View className="home">
      {/* 顶部：问候 + 手机号引导 */}
      <View className="home__header">
        <View>
          <Text className="home__greet">你好{parent?.nickname ? `，${parent.nickname}` : ''}</Text>
          <Text className="home__sub">今天陪孩子一起学点什么？</Text>
        </View>
      </View>

      {!hasBoundPhone() && (
        <View className="home__banner" onClick={goBindPhone}>
          <Text className="home__banner-text">⚠ 你还没绑定手机号，点这里去绑定</Text>
        </View>
      )}

      {/* 孩子切换条 */}
      <ScrollView scrollX className="home__children" enableFlex>
        {children.map((c) => (
          <View
            key={c.id}
            className={`home__chip ${c.id === activeChildId ? 'home__chip--on' : ''}`}
            onClick={() => onSwitchChild(c)}
          >
            <Text className="home__chip-name">{c.nickname}</Text>
            <Text className="home__chip-meta">{gradeLabel(c.grade)}</Text>
          </View>
        ))}
        <View className="home__chip home__chip--add" onClick={goAddChild}>
          <Text className="home__chip-plus">+</Text>
          <Text className="home__chip-meta">添加孩子</Text>
        </View>
      </ScrollView>

      {/* 空态 or 主教材卡片 */}
      {state === 'loading' && children.length === 0 ? (
        <View className="home__placeholder">
          <Text>加载中…</Text>
        </View>
      ) : state === 'error' ? (
        <View className="home__placeholder home__placeholder--error">
          <Text>加载失败</Text>
          <Button className="home__retry" onClick={loadData}>
            重试
          </Button>
        </View>
      ) : children.length === 0 ? (
        <View className="home__empty">
          <Text className="home__empty-emoji">🧒</Text>
          <Text className="home__empty-title">先给孩子建个档案</Text>
          <Text className="home__empty-sub">绑定教材后，才能给 ta 出题、讲解错题。</Text>
          <Button className="home__cta" onClick={goAddChild}>
            添加第一个孩子
          </Button>
        </View>
      ) : (
        <>
          <View className="home__textbook">
            <View className="home__textbook-head">
              <Text className="home__textbook-title">当前教材</Text>
              <Text className="home__textbook-action" onClick={goPickBinding}>
                {primaryBinding ? '切换' : '去选教材'}
              </Text>
            </View>
            {primaryBinding ? (
              <View className="home__textbook-body">
                <Text className="home__textbook-main">
                  {PUBLISHER_LABEL[primaryBinding.textbook.publisher] ?? primaryBinding.textbook.publisher} · {gradeLabel(primaryBinding.textbook.grade)}年级{termLabel(primaryBinding.textbook.term)}
                </Text>
                <Text className="home__textbook-sub">
                  {primaryBinding.textbook.subject === 'math' ? '数学' : primaryBinding.textbook.subject} · {primaryBinding.textbook.year} 年修订
                </Text>
              </View>
            ) : (
              <View className="home__textbook-body home__textbook-body--empty">
                <Text>还没给 {activeChild?.nickname ?? '孩子'} 绑定教材</Text>
              </View>
            )}
          </View>

          <View className="home__modes">
            <View className="home__mode" onClick={comingSoon}>
              <Text className="home__mode-emoji">📄</Text>
              <Text className="home__mode-title">PDF 出题</Text>
              <Text className="home__mode-desc">打印纸笔答题</Text>
            </View>
            <View className="home__mode" onClick={comingSoon}>
              <Text className="home__mode-emoji">🧠</Text>
              <Text className="home__mode-title">在线互动</Text>
              <Text className="home__mode-desc">选择 / 填空 / 判断</Text>
            </View>
          </View>

          <View className="home__secondary">
            <View className="home__sec-item" onClick={comingSoon}>
              <Text className="home__sec-title">错题本</Text>
              <Text className="home__sec-desc">自动收集 · AI 讲解</Text>
            </View>
            <View className="home__sec-item" onClick={comingSoon}>
              <Text className="home__sec-title">学习报告</Text>
              <Text className="home__sec-desc">每周自动生成</Text>
            </View>
          </View>
        </>
      )}
    </View>
  );
}
