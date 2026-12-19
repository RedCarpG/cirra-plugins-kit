// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-cloud.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 云端连接（接口 1.54 的 cirra.cloud，docs/plugins.md §9.60；设计在 cirra-plugins 的 docs/cloud-hub.md §4）。
// 你自己部署的服务端（cirra-cloud）的地址和设备密钥只在主线存一份，在「云端」插件那一栏里填一次；
// 别的插件写明要碰哪几个地址，由主线替它发请求、带上密钥。密钥不交给任何插件：设备密钥能读写服务端上的全部数据（包括记忆），
// 经主线转，每个插件只碰得到自己声明的那几个地址。
// 只给官方（以后开放第三方插件时再看）。纯类型，插件仓库 sync-api 一起复制。

/** 连接现在怎样。 */
export interface PluginCloudStatus {
  /** 地址和密钥都填了。 */
  configured: boolean;
  /** 服务端地址（https://…，或者本机、局域网的 http://）；没填是 null。 */
  url: string | null;
  /** 密钥存了没有（主线刚起来、还没问过凭据管理器是 null）。只告诉有没有，不给值。 */
  hasToken: boolean | null;
}

/** 替插件发的一个请求。Authorization 由主线加，插件写了也会被换掉。 */
export interface PluginCloudRequest {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  headers?: Record<string, string>;
  /** JSON 的字（插件自己 JSON.stringify）；写了就带 Content-Type: application/json。 */
  body?: string;
  /** 不写默认等 15 秒。 */
  signal?: AbortSignal;
}

/**
 * plugin.json 的 permissions.cloud（接口 1.54）：
 * - 地址名单，像 `["/v1/duty/parcels"]`：只能请求这几个地址（和它们下面的，`/v1/duty/parcels/x` 也算）；以 `/*` 结尾的算前缀。都要以 `/v1/` 开头。
 * - `"manage"`：设置这条连接（`configure`），也能请求 `/v1/` 下面的任何地址。只给「云端」插件（memory-sync）。
 */
export interface PluginCloudPermission {
  cloud?: string[] | "manage";
}

/** 云端连接（接口 1.54）：plugin.json 的 permissions.cloud 要写，不然调了会出错（status 例外，谁都能看填没填）。 */
export interface PluginCloudHost {
  readonly cloud: {
    /** 现在怎样。同步的。 */
    status(): PluginCloudStatus;
    /** 地址、密钥变了时叫一次。回取消的。 */
    onChange(fn: (status: PluginCloudStatus) => void): () => void;
    /**
     * 替插件发一个请求：`path` 是 `/v1/...`（可以带 `?…`），要在 permissions.cloud 的名单里。
     * 没填好、地址不在名单里直接抛错；连不上照 fetch 抛；服务端回的不管几，原样给（插件自己看 status）。
     */
    fetch(path: string, init?: PluginCloudRequest): Promise<Response>;
    /**
     * 设置连接（只给 permissions.cloud 是 "manage" 的）：`url` 换地址（空串是清掉）、`token` 换密钥（null 是删掉）。
     * 地址不对（不是 https，又不在本机、局域网）抛错，什么都不改。
     */
    configure(next: { url?: string; token?: string | null }): Promise<void>;
  };
}
