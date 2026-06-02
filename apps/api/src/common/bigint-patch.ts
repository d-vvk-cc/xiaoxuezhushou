/**
 * 给 BigInt 装一个 toJSON：返回 string。
 *
 * 背景：Prisma 读 BIGINT 列会拿到 JS bigint 值，`JSON.stringify(123n)` 默认
 * 抛 "Do not know how to serialize a BigInt"。我们约定对外 id 一律 string
 * （`toView()` 里会显式转），但 service 偶尔漏调 `toView()` 就会炸。
 *
 * 这里是兜底：全局补丁只影响 JSON 序列化路径（NestJS 响应拦截器 → 内置 JSON）。
 * 对 Prisma 内部 where 过滤没有任何影响——Prisma 读的是运行时的 bigint 类型本身，
 * 走的是自己那套 BSON/PG 序列化，不会触发 toJSON。
 *
 * 必须在 main.ts bootstrap() **最开头** import 一次，确保先于拦截器生效。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(BigInt.prototype as any).toJSON = function (): string {
  return this.toString();
};

export {};
