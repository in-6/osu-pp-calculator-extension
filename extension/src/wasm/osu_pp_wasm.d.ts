/* tslint:disable */
/* eslint-disable */
/**
 * Return metadata for all 5 pinned `rosu-pp` algorithms.
 */
export function listAlgorithms(): any;
/**
 * Persistent parsed beatmap handle holding raw `.osu` bytes and lazily caching
 * per-algorithm backend representations for 0ms switching in the popup.
 */
export class BeatmapSession {
  free(): void;
  calculateDifficulty(request: any): any;
  calculatePerformance(request: any): any;
  constructor(bytes: Uint8Array);
  baseInfo(target_mode?: string | null): any;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
  readonly memory: WebAssembly.Memory;
  readonly __wbg_beatmapsession_free: (a: number, b: number) => void;
  readonly beatmapsession_baseInfo: (a: number, b: number, c: number, d: number) => void;
  readonly beatmapsession_calculateDifficulty: (a: number, b: number, c: number) => void;
  readonly beatmapsession_calculatePerformance: (a: number, b: number, c: number) => void;
  readonly beatmapsession_new: (a: number, b: number, c: number) => void;
  readonly listAlgorithms: (a: number) => void;
  readonly __wbindgen_export_0: (a: number, b: number) => number;
  readonly __wbindgen_export_1: (a: number, b: number, c: number, d: number) => number;
  readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;
/**
* Instantiates the given `module`, which can either be bytes or
* a precompiled `WebAssembly.Module`.
*
* @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
*
* @returns {InitOutput}
*/
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
* If `module_or_path` is {RequestInfo} or {URL}, makes a request and
* for everything else, calls `WebAssembly.instantiate` directly.
*
* @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
*
* @returns {Promise<InitOutput>}
*/
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
