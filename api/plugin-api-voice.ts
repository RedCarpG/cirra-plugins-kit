// ⟪复制自 cirra-deskpet⟫ sidecar/src/shared/plugin-api-voice.ts，提交 588f4236a255aef53486f82f3b0c30ed92675903。
// ⟪复制自 cirra-deskpet⟫ 别在这里改：改主线的那份，再在 cirra-plugins-kit 里 npm run sync-api。
// Cirra 插件接口里「她的声音」那几样：合成（接口 1.9，docs/plugins.md §9.13）、长音频转文字（接口 1.44，§9.49）。
// plugin-api.ts 全部再导出；插件仓库的 sync-api 把这个文件和 plugin-api.ts 一起复制。只放类型和常量，不碰 Node。
//
// 转文字用的是「按住说话」那个听写模型（cirra-voice 的 SenseVoice small，加 Silero VAD 切段），只在这台电脑上算，声音不上传。
// 读视频插件没字幕时用它听一遍视频的声音。以后对外：不碰主人的东西，只吃 CPU；一次只转一段，别的插件排队。

import type { PluginEmotion } from "./plugin-api.js";

/** 一段声音（接口 1.9）：16 位单声道 PCM。合成给的是这个，转文字（1.44）收的也是这个。 */
export interface PluginAudio {
  sampleRate: number;
  samples: Int16Array;
}

/** 转文字收的采样率（别的不收）。主线转成 16 kHz 再交给听写模型。 */
export const PLUGIN_TRANSCRIBE_RATES = [8000, 16000, 22050, 24000, 32000, 44100, 48000] as const;
/** 一次最多转多少秒的声音（3 小时；多的不收，抛错）。 */
export const PLUGIN_TRANSCRIBE_MAX_SECONDS = 3 * 3600;

/** 转出来的一段（接口 1.44）：从这段声音开头算的秒数，和这一段说的话（带标点）。 */
export interface PluginTranscriptSegment {
  start: number;
  end: number;
  text: string;
}

/**
 * 能不能转文字（接口 1.44）：ready 能；needsInstall 声音装了、听写模型没装（installTranscriber 问主人要不要下载）；
 * noVoice 声音都没装（主人要先在「角色 ▸ 声音」里装声音）。
 */
export type PluginTranscriberState = "ready" | "needsInstall" | "noVoice";

export interface PluginTranscribeOptions {
  /** 断了就停，Promise 抛错。 */
  signal?: AbortSignal;
  /** 转到第几秒了（每交一块调一次）。 */
  onProgress?(seconds: number): void;
}

export interface PluginVoiceHost {
  /** 她的声音（接口 1.9）：用「声音」里选的那个合成一句，念法（数字、单位、替换表）和桌面上一样。只给插件，不在桌面上念。 */
  readonly voice: {
    /** 现在能合成吗（声音服务起来了、就绪了）。 */
    ready(): boolean;
    /** 合成一句，一段一段给。没就绪抛错；signal 断了就停。 */
    synthesize(text: string, options?: { emotion?: PluginEmotion; signal?: AbortSignal }): AsyncIterable<PluginAudio>;
    /** 能不能转文字（接口 1.44）。问一次声音服务。 */
    transcriber(): Promise<PluginTranscriberState>;
    /** 听写模型没装时，在气泡里问主人要不要下载（和按住说话问的是同一个；标着是哪个插件要用）。装好了她会说一声。 */
    installTranscriber(): void;
    /**
     * 一段长声音转成文字（接口 1.44）：一块一块地给（采样率见 PLUGIN_TRANSCRIBE_RATES，可以边解码边给），
     * 主线攒成一分钟一块交给听写模型，回所有的段（按时间排）。CPU 上大约 7 倍速（10 分钟的声音一分半）。
     * 一次只转一段：别的插件同时要的排队。没装、声音服务断了、超过 PLUGIN_TRANSCRIBE_MAX_SECONDS 抛错。
     */
    transcribe(audio: AsyncIterable<PluginAudio>, options?: PluginTranscribeOptions): Promise<PluginTranscriptSegment[]>;
  };
}
