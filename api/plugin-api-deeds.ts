// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-deeds.ts，提交 999ed8e8d3254a07f0cb5c71b24a7a2f8de3b05d。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里事迹的那几样（接口 1.37，docs/plugins.md §9.42，设计在 docs/ecosystem.md §2）。plugin-api.ts 全部再导出；
// 插件仓库的 sync-api 把这个文件和 plugin-api.ts 一起复制。只放类型和常量，不碰 Node。

/** 事迹的轻重：small 只让她接下来可以提；medium 再进当天日记；big 再进长期记忆（带来源）。规则写死，模型不判断。 */
export type PluginDeedWeight = "small" | "medium" | "big";
export const PLUGIN_DEED_WEIGHTS: readonly PluginDeedWeight[] = ["small", "medium", "big"];

/** 报一件事（cirra.deeds.report）。 */
export interface PluginDeed {
  /** 插件自己起的类别（"clear"、"stage"、"streak"）：小写字母开头，小写字母、数字、短横线、下划线，最多 32 个。 */
  kind: string;
  weight: PluginDeedWeight;
  /** 一句话，写成她能照着说的事实（「第一次通关了方寸远征」）。空白并成一个空格；超过 80 字截掉。 */
  text: string;
  /** 去重用：同一个插件的同一个 kind + ref 只记一次（重启以后也算）。最多 80 字，不能有换行这类控制字符。不写不去重。 */
  ref?: string;
}

/** 报了以后怎样：recorded 记下了；duplicate 这个 kind + ref 记过了；over-limit 今天这一档报满了，丢掉。 */
export type PluginDeedOutcome = "recorded" | "duplicate" | "over-limit";

/** 上限（主线管，插件不用自己数）。daily：每个插件每天每一档最多几条，超了丢掉。 */
export const DEED_LIMITS = {
  text: 80,
  kind: 32,
  ref: 80,
  daily: { small: 60, medium: 10, big: 2 } satisfies Record<PluginDeedWeight, number>,
} as const;

/** 事迹（接口 1.37）：plugin.json 的 permissions 里要写 "deeds": true。只能报，不能读、不能改她的记忆。 */
export interface PluginDeedsPermission {
  /** 告诉她发生了什么（接口 1.37 的 cirra.deeds）。 */
  deeds?: boolean;
}

export interface PluginDeedsHost {
  /** 事迹（接口 1.37，§9.42）：要 "deeds": true，不然调了出错。kind、ref、weight 不对也抛错（写明哪里不对）。 */
  readonly deeds: {
    report(deed: PluginDeed): PluginDeedOutcome;
  };
}
