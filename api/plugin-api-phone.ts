// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-phone.ts，提交 4048370559f713bb152c2e3e1fb7487c9e996527。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 手机上看和用插件（接口 1.65 的 cirra.phone，docs/plugins.md §9.72、docs/phone-app.md）：主人在设置里打开「手机」、扫码配对过的手机，
// 能打开 Cirra 的手机网页。插件自己决定手机上给看什么、能点什么；没报的插件在手机上不出现，设置里别的内容也不会出去。
// plugin.json 的 contributes 里要写 "phone": true（打开前给你看）。纯类型，插件仓库 sync-api 一起复制。

import type { SetResult, SettingSection, SettingValues } from "./settings-schema.js";

/** 手机首页「今天」里的一行。 */
export interface PluginPhoneLine {
  /** 一句要紧的（「08:12 出门，坐 08:26 的火车」），最多 80 字。 */
  text: string;
  /** 第二行小字，最多 120 字。 */
  detail?: string;
  /** warn 要留意（取消、晚点），good 一切正常；不写就是平常。 */
  tone?: "good" | "warn";
}

/** 一个插件在手机上的样子。每次手机来看才叫，算得慢的自己记着上一次的；最多等 12 秒。 */
export interface PluginPhoneView {
  /** 首页「今天」里的几行（最多 4 行）；没有要紧事回空的，首页就不出现。 */
  today?(): readonly PluginPhoneLine[] | Promise<readonly PluginPhoneLine[]>;
  /**
   * 点进去那一页，写法和设置描述一样。手机只画 status、list、action；要密码的、选文件的、开小窗、开网址的不画。
   * 放进来的都会到手机上：密钥、账号、本机路径别放。
   */
  page(): { sections: SettingSection[]; values: SettingValues } | Promise<{ sections: SettingSection[]; values: SettingValues }>;
  /** 点了 page 里的按钮（或者表里一行的操作）。Cirra 先查过这个按钮现在就在 page 里、填的都是它要的。 */
  action?(item: string, action: string, params: Record<string, unknown>): SetResult | Promise<SetResult>;
}

/** 手机（接口 1.65）。plugin.json 的 contributes 里要写 "phone": true，不然调了会出错。 */
export interface PluginPhoneHost {
  readonly phone: {
    /** 报这个插件在手机上的样子；再报一次是换掉。回撤掉的；插件关了自动撤掉。 */
    show(view: PluginPhoneView): () => void;
    /**
     * 自己的工具页面（toolPage.set 报的那个）也能在手机上打开。Cirra 在这台电脑上开一个只听本机的转发，配对过的手机才进得去。
     * `address`：打开前要一个新的登录地址（和 toolPage 报的同一个来源，一次性的登录写在 # 后面）；不给就用报过的地址、不带 # 后面。
     * 取不到回 null，手机上写「打不开」。地址不记日志。回撤掉的。
     */
    toolPage(address?: () => Promise<string | null>): () => void;
  };
}
