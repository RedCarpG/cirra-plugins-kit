// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-reminders.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 读你设的提醒（接口 1.52 的 cirra.reminders，docs/plugins.md §9.58）：给替她值班的插件（电脑关着时云上提醒你，
// cirra-plugins 的 docs/cloud-duty.md §5.1）。只读清单，外加一件写的事：别处说过的那一次交回来，到点就不再说。
// 只给官方（清单里是你的私事）。纯类型，插件仓库 sync-api 一起复制。

/** 接下来会响的一次。重复的提醒展开成好几次（同一个 id，不同的 at）。 */
export interface PluginReminderOccurrence {
  /** 提醒的编号（她说的「#3」）。 */
  id: number;
  /** 说好的时间（毫秒）。 */
  at: number;
  /** 到点时说的话（你让她提醒的内容，最多 100 字）。 */
  text: string;
  /** 是不是重复的提醒（每天、每周……）。 */
  repeat: boolean;
}

/** 提醒（接口 1.52）：plugin.json 的 permissions.reads 里要写 "reminders"，不然调了会出错。 */
export interface PluginRemindersHost {
  readonly reminders: {
    /** 接下来 `days` 天（1–14）里会响的每一次，按时间排；最多 500 次。 */
    upcoming(days: number): PluginReminderOccurrence[];
    /** 提醒变了（加、取消、到点取走、跳过一次）时叫一次。回取消的。 */
    onChange(fn: () => void): () => void;
    /** 这一次（id + 说好的时间）别处已经替她说过了：到点不再说，开机后也不补「错过了」。记两天。 */
    toldElsewhere(id: number, at: number): void;
  };
}
