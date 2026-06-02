import { defineConfig } from '@tarojs/cli';

export default defineConfig(async (merge, { command, mode }) => {
  const baseConfig = {
    projectName: 'xxkc-miniapp',
    date: '2026-04-22',
    designWidth: 750,
    deviceRatio: { 640: 2.34 / 2, 750: 1, 828: 1.81 / 2 } as Record<number, number>,
    sourceRoot: 'src',
    outputRoot: 'dist',
    plugins: [] as string[],
    defineConstants: {
      // 会在 process.env 上注入，见 env.d.ts
      'process.env.XXKC_API_BASE': JSON.stringify(process.env.XXKC_API_BASE || 'http://127.0.0.1:3000/api/v1'),
    },
    copy: {
      patterns: [] as Array<{ from: string; to: string }>,
      options: {},
    },
    framework: 'react',
    compiler: {
      type: 'webpack5',
      prebundle: { enable: false },
    },
    cache: { enable: false },
    mini: {
      postcss: {
        pxtransform: { enable: true, config: {} },
        cssModules: {
          enable: false,
          config: { namingPattern: 'module' as const, generateScopedName: '[name]__[local]___[hash:base64:5]' },
        },
      },
    },
    h5: {
      publicPath: '/',
      staticDirectory: 'static',
      postcss: {
        autoprefixer: { enable: true, config: {} },
        cssModules: {
          enable: false,
          config: { namingPattern: 'module' as const, generateScopedName: '[name]__[local]___[hash:base64:5]' },
        },
      },
    },
  };

  // 生产态可以在这里覆盖；MVP 先统一一份
  if (mode === 'production') {
    return merge({}, baseConfig, {});
  }
  return merge({}, baseConfig, {});
});
