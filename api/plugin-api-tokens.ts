// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-tokens.ts，提交 cd1a164eb097d95be1bb957a4caef002f272de10。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里凭证的那几样（接口 1.38，docs/plugins.md §9.43，设计在 docs/ecosystem.md §3）。plugin-api.ts 全部再导出；
// 插件仓库的 sync-api 把这个文件和 plugin-api.ts 一起复制。只放类型和常量，不碰 Node。
//
// 凭证是一条「发生过」的记录：有或者没有，没有数量，不能花掉、不能转给别人。以后要是有通用货币（ecosystem.md §8），
// 那是「有多少」，另存另算（tokens.json 里和凭证分开放），不会改这里的样子。

/** 凭证的 id：「<发的插件 id>.<名字>」。名字是小写字母或数字开头，小写字母、数字、短横线、下划线，最多 40 个。 */
export const PLUGIN_TOKEN_ID = /^([a-z][a-z0-9-]{1,39})\.([a-z0-9][a-z0-9_-]{0,39})$/;

/** 发一个凭证时给的（cirra.tokens.grant 的第二个参数）。 */
export interface PluginTokenGrant {
  /** 叫什么（「远征通关」）。1–24 个字，超了抛错。 */
  name: string;
  /** 一句说明（「第一次通关了方寸远征」）。1–80 个字，超了抛错。空白并成一个空格。 */
  text: string;
  /** 小图标：一个表情或一两个字（「🗡」「通」），最多 8 个字符。不写就没有。 */
  icon?: string;
}

/** 插件读到的一个凭证。 */
export interface PluginToken {
  id: string;
  name: string;
  text: string;
  icon?: string;
  /** 谁发的：插件 id，和发的时候它叫什么（卸了以后也知道是谁）。 */
  from: { plugin: string; name: string };
  /** 什么时候发的（毫秒）。 */
  at: number;
  /** 发它的插件现在不在了（卸载了）。凭证照样留着、照样认；装回来又是 false。 */
  sourceGone: boolean;
}

/** grant 的结果：granted 新记下了；already 早就有了（不重复记，名字和说明照旧）；over-limit 超了上限（或者插件已经关了），没记。 */
export type PluginTokenGrantOutcome = "granted" | "already" | "over-limit";

/** onChange 收到的：新发了一个（granted），或者你在 Cirra 里删了一个（removed）。只有这个插件看得到的才收到。 */
export interface PluginTokenChange {
  type: "granted" | "removed";
  token: PluginToken;
}

/** 上限（主线管）。perPlugin：一个插件最多有几个凭证；daily：一个插件一天最多新发几个；accepts：plugin.json 最多认几个。 */
export const TOKEN_LIMITS = {
  name: 24,
  text: 80,
  icon: 8,
  accepts: 50,
  perPlugin: 200,
  daily: 20,
} as const;

/** 发凭证（接口 1.38）：plugin.json 的 permissions 里写 "tokens": true 才能 grant。读不要这一档。 */
export interface PluginTokensPermission {
  /** 发凭证：在 Cirra 这里记一条「你达成过」。只能发自己名下的。 */
  tokens?: boolean;
}

/** plugin.json 顶层的 accepts（接口 1.38）：认别的插件发的哪几个凭证（完整 id），写了才读得到。最多 50 个。 */
export interface PluginTokensManifest {
  accepts?: string[];
}

export interface PluginTokensHost {
  /**
   * 凭证（接口 1.38，§9.43）。看得到的只有：自己发的，和 plugin.json 的 accepts 里写了的。
   * grant 要 "tokens": true，id 要是「<自己的插件 id>.<名字>」，不对就抛错（写明哪里不对）。插件不能收回、删掉已经发的。
   */
  readonly tokens: {
    grant(id: string, token: PluginTokenGrant): PluginTokenGrantOutcome;
    /** 有没有。id 不是自己的、也没写在 accepts 里的抛错。 */
    has(id: string): boolean;
    /** 看得到的全部（先发的在前）。 */
    list(): PluginToken[];
    /** 看得到的凭证变了。回撤掉的；插件关掉时自动撤。 */
    onChange(fn: (change: PluginTokenChange) => void): () => void;
  };
}
