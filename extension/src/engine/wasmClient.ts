import initWasm, {
  BeatmapSession as RawBeatmapSession,
  listAlgorithms as rawListAlgorithms,
} from "../wasm/osu_pp_wasm.js";
import wasmUrl from "../wasm/osu_pp_wasm_bg.wasm?url";
import type {
  AlgorithmInfo,
  BeatmapInfoDto,
  CalcRequest,
  DifficultyDto,
  GameMode,
  PerformanceDto,
} from "../shared/types";

let initPromise: Promise<void> | null = null;
let cachedAlgorithms: AlgorithmInfo[] | null = null;

export function ensureWasmReady(): Promise<void> {
  if (!initPromise) {
    initPromise = initWasm({ module_or_path: wasmUrl }).then(() => undefined);
  }
  return initPromise;
}

export async function getAlgorithms(): Promise<AlgorithmInfo[]> {
  await ensureWasmReady();
  if (!cachedAlgorithms) {
    cachedAlgorithms = rawListAlgorithms() as AlgorithmInfo[];
  }
  return cachedAlgorithms;
}

export class BeatmapCalcSession {
  private inner: RawBeatmapSession;
  private freed = false;

  private constructor(inner: RawBeatmapSession) {
    this.inner = inner;
  }

  static async create(bytes: Uint8Array): Promise<BeatmapCalcSession> {
    await ensureWasmReady();
    const inner = new RawBeatmapSession(bytes);
    return new BeatmapCalcSession(inner);
  }

  baseInfo(mode?: GameMode): BeatmapInfoDto {
    this.assertAlive();
    return this.inner.baseInfo(mode) as BeatmapInfoDto;
  }

  calculateDifficulty(req: CalcRequest): DifficultyDto {
    this.assertAlive();
    return this.inner.calculateDifficulty(req) as DifficultyDto;
  }

  calculatePerformance(req: CalcRequest): PerformanceDto {
    this.assertAlive();
    return this.inner.calculatePerformance(req) as PerformanceDto;
  }

  free(): void {
    if (!this.freed) {
      this.freed = true;
      this.inner.free();
    }
  }

  private assertAlive(): void {
    if (this.freed) {
      throw new Error("BeatmapCalcSession has already been freed");
    }
  }
}
