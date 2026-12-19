// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-connectors.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// claude.ai 账号连接器（接口 1.14，docs/plugins.md §9.19）和「改的工具每次问你」（接口 1.53，§9.59）。
// 2026-12-17 从 plugin-api.ts 拆出来（那边快到 600 行）。纯类型，插件仓库 sync-api 一起复制。

/**
 * 要挂进她 Claude 会话的一个 claude.ai 账号连接器（接口 1.14，docs/plugins.md §9.19）：Cirra 在你的 claude.ai 账号上按名字找，
 * 找到了挂进她的 Claude 会话（只在「💬 聊天」选的是 Claude 时）和早上的日程播报。只读的工具免确认；写的她看不到。
 * 打开插件前给你看：「用你 claude.ai 账号上的连接器：…」。
 */
export interface PluginConnector {
  /** 连接器在 claude.ai 里的名字（mcpServerStatus 里的），比如 "claude.ai Google Calendar"。 */
  name: string;
  /** 在她会话里叫什么：小写字母开头，小写字母、数字、下划线；工具名是 mcp__<server>__<工具>。不能和别的插件的重。 */
  server: string;
  /** 只读的工具（免确认）。 */
  read: string[];
  /** 写的工具（放进 disallowedTools，她看不到）。几个名单以外的工具她看得到、用不了（Cirra 拒绝），尽量写全。 */
  write?: string[];
  /**
   * 接口 1.53：改东西、但可以让她用的工具。插件用 connectors.guard 登记了检查才挂出来（没登记和 write 一样她看不到）；
   * 她每调一次：先交给插件的 check（可以拒、可以改参数），再在气泡里问你，点了才真调；没有「以后都允许」。只在聊天会话里，早上播报不给。
   */
  ask?: string[];
  /** 接口 1.15：true 时插件打开不挂，插件调 connectors.use(server, true) 才去找、挂上（每个连接器一个开关）。 */
  optional?: boolean;
  /** 接口 1.16：哪一类（和别的插件的 provides 对）。有直连的插件提供这一类且开着时不挂。 */
  kind?: string;
}

/** 早上播报里的一段日程（接口 1.14）：告诉她怎么查今天的安排、要不要设会前提醒。要的连接器都连上了才用。 */
export interface PluginAgenda {
  /** 这一段叫什么（「Google 日历」）。 */
  label: string;
  /** 写给她的话：用哪些工具查、查哪些、要不要设提醒（她有 list_reminders、set_reminder）。 */
  prompt: string;
  /** 要的连接器（contributes.connectors 里的 server）；都连上了才用这一段。 */
  needs?: string[];
}

/** 气泡里给你看的确认卡（接口 1.53）。 */
export interface PluginConnectorCard {
  /** 第一行：做什么（「改日程「牙医」」），最多 60 字。 */
  title: string;
  /** 下面几行：前后对比、在哪个日历、发不发通知……最多 8 行、每行 120 字。 */
  lines: string[];
  /** 「好」那个按钮写什么（「删掉」）；不写是「好」。最多 8 字。 */
  allow?: string;
}

/** check 的结论：拒（原因回给她），或者照 input 调、先拿 card 问你。`token` 原样带回 applied，插件自己认是哪一次。 */
export type PluginConnectorVerdict = { deny: string } | { input: Record<string, unknown>; card: PluginConnectorCard; token?: string };

/** 连接器的一次调用和结果（只读的 seen、改的 applied 都给）。`text` 是结果里的文字拼起来（多半是 JSON）。 */
export interface PluginConnectorCall {
  tool: string;
  input: Record<string, unknown>;
  text: string;
  /** 连接器报错了（applied 时：没改成）。 */
  error?: boolean;
  /** check 回的 token。 */
  token?: string;
}

/** applied 回给主线的：`note` 交给她（这一步的结果后面附一句，比如「记得改会前提醒」），`undo` 是气泡里「撤回」按钮替你发的话（1 分钟内有效）。 */
export interface PluginConnectorAfter {
  note?: string;
  undo?: string;
}

/** 接口 1.53 的 connectors.guard(server, guard)：ask 名单里的工具每次调之前、之后都经过这里。只给官方。 */
export interface PluginConnectorGuard {
  /** 她要调 ask 名单里的工具了。超过 20 秒、抛错都当拒。 */
  check(tool: string, input: Record<string, unknown>): Promise<PluginConnectorVerdict> | PluginConnectorVerdict;
  /** 你点了「好」、调完了（不管成不成）。 */
  applied?(call: PluginConnectorCall): Promise<PluginConnectorAfter | void> | PluginConnectorAfter | void;
  /** 她调了这个连接器的只读工具（get_event 这种），结果给插件看一眼（比如记下改之前的样子）。 */
  seen?(call: PluginConnectorCall): void;
}
