/**
 * 解耦 DI token，避免 auth.service 直接依赖具体 class，方便测试替身。
 * 用法：@Inject(WX_CLIENT) private readonly wx: IWxClient
 */
export const WX_CLIENT = Symbol('WX_CLIENT');
