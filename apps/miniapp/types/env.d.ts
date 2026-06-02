/// <reference types="@tarojs/taro" />

declare namespace NodeJS {
  interface ProcessEnv {
    /** 编译时注入：见 config/index.ts defineConstants */
    readonly XXKC_API_BASE: string;
    readonly TARO_ENV: 'weapp' | 'swan' | 'alipay' | 'tt' | 'h5' | 'rn' | 'quickapp' | 'qq' | 'jd';
  }
}

declare module '*.scss';
declare module '*.png';
declare module '*.svg';
