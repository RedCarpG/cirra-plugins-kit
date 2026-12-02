// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-character.ts，提交 60c0ffc58d5a324e6044b053e7b0c27b1b0a55fa。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里「她的形象」的那几样（接口 1.40，docs/plugins.md §9.45，设计在 docs/ecosystem.md §4）。plugin-api.ts 全部再导出；
// 插件仓库的 sync-api 把这个文件和 plugin-api.ts 一起复制。只放类型和常量，不碰 Node。
//
// 小游戏想知道桌面上现在是谁：名字、主色，网页里还能拿到头像和像素图（主角换成她）。不要权限：名字和主色不敏感。
// 图只在插件的网页里给（和 cirra.theme 一样由壳发过去）；后台（cirra.character）只有 id、名字、主色。
// 只能本机用的包（pack.json 的 "private": true）不给图；Live2D、3D 的人物没有像素图。游戏要有自己的退路。

/** 名字最多多少个字（多的截掉）。 */
export const PLUGIN_CHARACTER_NAME_MAX = 40;
/** 主色的样子："#rrggbb"。 */
export const PLUGIN_CHARACTER_ACCENT = /^#[0-9a-fA-F]{6}$/;
/** 头像最长的一边（像素）：壳把人物包里的小图缩到这么大再给。 */
export const PLUGIN_CHARACTER_AVATAR_SIDE = 256;
/** 像素图整张最长的一边（像素）：比这大的不给（sprite 是 null）。 */
export const PLUGIN_CHARACTER_SHEET_SIDE = 4096;

/** 插件后台读到的：现在的人物。 */
export interface PluginCharacter {
  /** 人物的 id（character.json 的 id，"cloud" 是自带的云朵）。 */
  id: string;
  /** 气泡里说的名字。 */
  name: string;
  /**
   * 人物主色 "#rrggbb"：你在「外观 ▸ 配色」里给这个人物单独挑了颜色就是挑的那个；没挑是 character.json 写的 accent，
   * 再没有是从小图自动取的；都没有是 null。
   */
  accent: string | null;
}

/** 像素图的一个动画：每一帧在整张图上的左上角（像素），一帧多大看 sprite.frame。 */
export interface CirraSpriteAnimation {
  frames: [number, number][];
  /** 一秒几帧。 */
  fps: number;
  loop: boolean;
}

/** 精灵人物的像素图。 */
export interface CirraCharacterSprite {
  /** 整张图，"data:image/png;base64,…"。 */
  url: string;
  /** 一帧的宽、高（像素）。每一帧一样大。 */
  frame: [number, number];
  /**
   * 动画名 → 帧。至少有 idle、drift、poke、held、thinking、happy、sad、surprised、sleepy、worried（她的每个状态一个）；
   * 人物自己多写的也在。画的时候脚底在一帧的底边中间。
   */
  animations: Record<string, CirraSpriteAnimation>;
}

/** 插件网页里读到的：比后台多头像和像素图。 */
export interface CirraCharacter extends PluginCharacter {
  /** 头像小图 "data:image/png;base64,…"（最长边 256 像素）。人物包没写 thumbnail、只能本机用的包是 null。 */
  avatar: string | null;
  /** 像素图。Live2D、3D 的人物，只能本机用的包，图太大、帧不一样大的是 null。 */
  sprite: CirraCharacterSprite | null;
}

/** 页面里的 cirra.character（window.js 给；老 Cirra 没有，用前写 `if (cirra.character)`）。 */
export interface CirraPageCharacter {
  /** 壳还没发来（页面 ready 之前）是 null。 */
  now(): CirraCharacter | null;
  /** 换了人物、主色取到了、你改了她的颜色就调；注册时已经有了马上调一次。回一个取消函数。 */
  onChange(fn: (character: CirraCharacter) => void): () => void;
}

/** 插件后台的 cirra.character（老 Cirra 没有，用前写 `if (cirra.character)`）。 */
export interface PluginCharacterApi {
  /** 桌宠窗口还没报上来（刚启动的一两秒）是 null。 */
  now(): PluginCharacter | null;
  /** 换了人物、主色变了（取到了、你改了她的颜色）就调。回一个取消函数；关插件时自动收回。 */
  onChange(fn: (character: PluginCharacter) => void): () => void;
}

/** CirraHost 继承它（plugin-api.ts 快到 600 行，放这里）。 */
export interface PluginCharacterHost {
  /** 她的形象（接口 1.40，§9.45）：现在的人物是谁、主色。不要权限。 */
  readonly character: PluginCharacterApi;
}
