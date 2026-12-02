// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-sky.ts，提交 60c0ffc58d5a324e6044b053e7b0c27b1b0a55fa。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// 天象（接口 1.47 的 cirra.sky，docs/plugins.md §9.52）：给一个时间和地点，主线在本机算月相、日出日落、往后若干天的天象事件。
// 不联网、不要 key、不用权限；给的是数据，不是「她要说的话」。以后对外。
// 纯类型和常量，插件仓库 sync-api 一起复制。

/**
 * 在哪看天：纬度、经度（度，北、东为正）。cirra.place() 回的 PluginPlace 可以直接传。
 * timeZone 是 IANA 时区名（"Asia/Tokyo"），用来定「当地的哪一天」；没写、不认识的按经度估（每 15° 一小时，不管夏令时）。
 */
export interface PluginSkyPlace {
  latitude: number;
  longitude: number;
  timeZone?: string;
}

/** 月相的八个名字：四个正相（朔、上弦、望、下弦）只在离那一刻约半天以内，别的时候是中间那四个。 */
export type PluginMoonPhaseName = "new" | "waxing-crescent" | "first-quarter" | "waxing-gibbous" | "full" | "waning-gibbous" | "last-quarter" | "waning-crescent";

/** 某一刻的月亮。月相、亮面和地点无关；在天上哪儿、几点升落要地点，没有地点是 null。 */
export interface PluginSkyMoon {
  /** 月相 0–1：0 新月，0.25 上弦，0.5 满月，0.75 下弦（月亮和太阳的黄经差 ÷ 360）。 */
  phase: number;
  /** 亮面占圆面的多少，0–1。 */
  illumination: number;
  name: PluginMoonPhaseName;
  /** 这一刻之后最近的新月、满月（毫秒）。 */
  nextNew: number;
  nextFull: number;
  /** 这一刻在天上的高度、方位（度；高度是负的就是在地平线下，方位 0 北、90 东）。没有地点是 null。 */
  altitude: number | null;
  azimuth: number | null;
  /** 这一刻之后最近的月出、月落（毫秒）。没有地点、一天之内不升不落（极地）是 null。 */
  rise: number | null;
  set: number | null;
}

/** 当地某一天的太阳（都是毫秒）。 */
export interface PluginSkySun {
  /** 这一天是当地的哪天，YYYY-MM-DD。 */
  date: string;
  /** 日出、日落；这一天没有（极昼、极夜）是 null。 */
  rise: number | null;
  set: number | null;
  /** 正午（太阳过中天）。 */
  noon: number;
  /** 天亮、天黑（民用晨昏蒙影，太阳在地平线下 6°）；这一天没有是 null。 */
  dawn: number | null;
  dusk: number | null;
  /** 一整天不落是 "day"，一整天不升是 "night"，平常是 null。 */
  polar: "day" | "night" | null;
}

export type PluginSkyEventKind = "solarEclipse" | "lunarEclipse" | "opposition" | "elongation" | "conjunction" | "meteors" | "supermoon";
export type PluginSkyPlanet = "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn";
/** 七个主要的流星雨：象限仪、天琴、宝瓶 η、英仙、猎户、狮子、双子。 */
export type PluginSkyShower = "QUA" | "LYR" | "ETA" | "PER" | "ORI" | "LEO" | "GEM";

interface PluginSkyEventBase {
  /** 同一件事每次算出来都一样（种类-谁-当地日期），拿它去重。 */
  id: string;
  /** 中文的名字：「英仙座流星雨」「月全食」「木星冲日」「金星东大距」「金星合木星」「超级月亮」。 */
  title: string;
  /** 该看的那一刻（毫秒）：visible 时是天黑着、它最高（日月食是离食甚最近、还在地平线上）的那一刻；看不到时是事件本身的时刻。 */
  at: number;
  /** at 在当地是哪天，YYYY-MM-DD。 */
  date: string;
  /** 在这个地点看不看得到（不管天气）：天够黑、它够高。 */
  visible: boolean;
  /** 从 at 起值得看多久（分钟）。 */
  minutes: number;
  /** at 那一刻往哪看（度）。 */
  altitude: number;
  azimuth: number;
}

/** 一件天象。按 kind 分，各自多几项。 */
export type PluginSkyEvent = PluginSkyEventBase &
  (
    | { kind: "solarEclipse"; type: "partial" | "annular" | "total"; /** 太阳被遮去多少，0–1 */ obscuration: number; peak: number; start: number; end: number }
    | { kind: "lunarEclipse"; type: "penumbral" | "partial" | "total"; obscuration: number; peak: number; start: number; end: number; /** 从头到尾月亮都在地平线上 */ whole: boolean }
    | { kind: "opposition"; body: PluginSkyPlanet }
    | { kind: "elongation"; body: PluginSkyPlanet; /** 晨星还是昏星 */ side: "morning" | "evening"; /** 离太阳多少度 */ degrees: number }
    | { kind: "conjunction"; body: PluginSkyPlanet; other: PluginSkyPlanet; /** 两颗相距多少度 */ degrees: number }
    | { kind: "meteors"; shower: PluginSkyShower; /** 理想条件下每小时多少颗 */ zhr: number; /** 那时月亮在天上的话亮面多少，不在是 0 */ moonLit: number; /** 辐射点（度） */ ra: number; dec: number }
    | { kind: "supermoon"; /** 满月离地球多少公里 */ km: number }
  );

/** events() 一次最多看多少天、没写看多少天。 */
export const PLUGIN_SKY_DAYS_MAX = 366;
export const PLUGIN_SKY_DAYS_DEFAULT = 30;

export interface PluginSkyEventsOptions {
  /** 从哪一刻起（毫秒）；没写是现在。 */
  from?: number;
  /** 往后看几天（1 到 PLUGIN_SKY_DAYS_MAX）；没写是 PLUGIN_SKY_DAYS_DEFAULT。 */
  days?: number;
  place?: PluginSkyPlace;
}

/**
 * 插件拿到的 cirra.sky。三个都是同步的、本机算的。
 * place 没给就用 cirra.place()（「天气」里设的城市）；也没设城市：moon 照样给月相（升落、方位是 null），sun 回 null，events 回空的。
 * 时间不是有限的数、纬度经度出了范围会抛错。
 */
export interface PluginSky {
  /** at 那一刻的月亮（毫秒，没写是现在）。 */
  moon(at?: number, place?: PluginSkyPlace): PluginSkyMoon;
  /** day 那一刻所在的当地那一天的太阳（毫秒，没写是现在）。没有地点是 null。 */
  sun(day?: number, place?: PluginSkyPlace): PluginSkySun | null;
  /** 往后若干天的天象，按 at 先后。没有地点是空的。 */
  events(opts?: PluginSkyEventsOptions): PluginSkyEvent[];
}

/** CirraHost 上的那一项（接口 1.47）。不用权限。以后对外。 */
export interface PluginSkyHost {
  readonly sky: PluginSky;
}
