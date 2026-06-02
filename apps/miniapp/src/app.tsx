import { PropsWithChildren } from 'react';
import { useLaunch } from '@tarojs/taro';
import './app.scss';

function App({ children }: PropsWithChildren<unknown>) {
  useLaunch(() => {
    // 冷启动：这里只做非阻塞的副作用。登录态在 onboard/home 页 onShow 里各自拉。
    // eslint-disable-next-line no-console
    console.log('[xxkc-miniapp] launched');
  });

  // children 就是首页（由 app.config.ts 的 pages[0] 决定）
  return children;
}

export default App;
