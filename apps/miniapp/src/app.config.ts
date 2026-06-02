export default defineAppConfig({
  // Day 5 只把入驻页 + 首页 + 孩子编辑 + 教材选择这 4 页挂上；
  // 错题本 / 报告 / 我的 留到 Sprint 2+ 再加
  pages: [
    'pages/onboard/index',
    'pages/home/index',
    'pages/child-edit/index',
    'pages/binding-pick/index',
    'pages/unit-list/index',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#FFFFFF',
    navigationBarTitleText: '小学课程助学',
    navigationBarTextStyle: 'black',
    backgroundColor: '#F6F7FB',
  },
  // tabBar 等 4 个 tab 齐了再开；MVP 首页单页面入口
});
