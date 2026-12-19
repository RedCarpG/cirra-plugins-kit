// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-chat.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里聊天接口的那几样（接口 1.11，docs/plugins.md §3.6、§9.16）。plugin-api.ts 全部再导出；
// 插件仓库的 sync-api 把这个文件和 plugin-api.ts、plugin-games.ts 一起复制。只放类型，不碰 Node。

import type { PluginPanel } from "./plugin-api.js";

/**
 * 一种聊天接口（接口 1.11，docs/plugins.md §3.6、§9.16）：在「💬 聊天」的「聊天模型」里多一项。主线自带 Claude 和 OpenAI 兼容接口；
 * 说话方式自成一套的（要借本机某个程序、只有自家 SDK 的）用插件加。选了它时，桌面聊天、插件开的单独对话、「让她写几句」都走它。
 * 人设、记忆、她的工具由 Cirra 交给它；气泡、打断、表情、时间这些也是 Cirra 管，插件只管把一句话交给那边、把回答一段段拿回来。
 */
export interface PluginChatProvider {
  /** 要写在 plugin.json 的 contributes.chatProviders 里；小写字母、数字、短横线，不能是 claude、openai。也是存在「聊天模型」里的值。 */
  id: string;
  /** 「聊天模型」里的名字（「Codex（ChatGPT 登录）」）。 */
  label: string;
  /** 短的名字（「Codex」）：「现在用 Codex」、出错时说。不写用 label。 */
  name?: string;
  /** 能看图（附上的截图会交给 say）。 */
  vision?: boolean;
  /** 现在用不了的原因（没装、没登录）；能用回 null。用不了时 Cirra 先用 Claude，⚠ 说一声。变了调 addProvider 回的函数。 */
  problem?(): string | null;
  /** 选中它时「💬 聊天」那一栏多出的几项（找到没有、登录、模型……）。项的 id 要以 `<id>.` 开头。 */
  settings?: PluginPanel;
  /** 开一段对话（桌面上换会话、单独对话开一段、写一段字时各开一个）。 */
  open(options: PluginChatOpen): PluginChatThread;
}

export interface PluginChatOpen {
  /** 开场提示：人设、记忆、上次聊到（单独对话、公开场合的各有各的）。 */
  system: string;
  /** 她的工具：本机的 MCP 端口（Streamable HTTP，带 `Authorization: Bearer <token>`，只听 127.0.0.1），第一次要时才开。这段对话不给工具是 null。 */
  tools: (() => Promise<{ url: string; token: string }>) | null;
  /** 能不能用那边自带的网上搜索（公开场合、写一段字时是 false）。 */
  webSearch: boolean;
  /** 一次性的（写一段字）：不用留记录。 */
  ephemeral: boolean;
  /** 这段对话可以放东西的空文件夹（插件的数据文件夹下面，Cirra 建好的）。 */
  dir: string;
}

export interface PluginChatSay {
  /** 附上的截图（JPEG 的 base64）。只有 vision 的才会有。 */
  image?: string;
  /** 这一句处理的是别人写的东西（剪贴板、拖来的）：不用工具、不上网搜。 */
  noTools?: boolean;
  /** 你点了停、或者会话关了：停下（之后 resolve 或 reject 都行，这一句都当打断了）。 */
  signal: AbortSignal;
  /** 新说出来的字（不是整段）。 */
  onText(delta: string): void;
  /** 一段说完了（后面可能还有一段，会画成新的一段）。 */
  onBlockEnd?(): void;
}

/** 一段对话：一次一句，前一句说完 Cirra 才给下一句。 */
export interface PluginChatThread {
  /** 说一句，说完 resolve。出错抛 Error，可以带 code（PluginChatErrorCode），Cirra 照着告诉你（没登录、额度、用量、网络）。 */
  say(text: string, options: PluginChatSay): Promise<void>;
  close(): void;
}

export type PluginChatErrorCode = "auth" | "billing" | "limit" | "network";
