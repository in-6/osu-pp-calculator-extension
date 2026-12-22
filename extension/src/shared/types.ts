export type GameMode = "osu" | "taiko" | "catch" | "mania";
export type ClientMode = "lazer" | "stable";
export type PerfLayoutMode = "simple" | "advanced";
export type LanguageSetting = "auto" | "zh" | "en";
export type ResolvedLanguage = "zh" | "en";

export interface AlgorithmInfo {
  id: number;
  name: string;
  version: string;
  details: string;
  isDefault: boolean;
  supportsLazerSliderAccuracy: boolean;
  supportsStructuredMods: boolean;
  supportsReadingSkill: boolean;
  supportsLegacyTotalScore: boolean;
}

export interface BeatmapHeaderInfo {
  beatmapSetId: number;
  beatmapId: number;
  mode: GameMode;
  title: string;
  artist: string;
  difficultyName: string;
  creator?: string;
  lastUpdated?: string;
}

export interface ParsedScoreContext {
  scoreId: number;
  scoreUrl: string;
  player: string | null;
  rank: string | null;
  client: ClientMode;
  mods: string[];
  modsBitmask: number;
  modsJson: string | null;
  clockRate: number | null;
  accuracy: number | null; // 0..100
  combo: number | null;
  n300: number;
  n100: number;
  n50: number;
  misses: number;
  nGeki: number;
  nKatu: number;
  sliderEndHits: number | null;
  largeTickHits: number | null;
  smallTickHits: number | null;
  legacyTotalScore: number | null;
}

export type PageContext =
  | { kind: "beatmap"; header: BeatmapHeaderInfo }
  | { kind: "score"; header: BeatmapHeaderInfo; score: ParsedScoreContext };

export interface BeatmapInfoDto {
  mode: GameMode;
  bpm: number;
  ar: number;
  od: number;
  cs: number;
  hp: number;
  nObjects: number;
  nCircles: number;
  nSliders: number;
  nSpinners: number;
  nLargeTicks: number;
  isConvert: boolean;
}

export interface CalcRequest {
  algorithmId?: number;
  mode?: GameMode;
  client?: ClientMode;
  mods?: number;
  modsJson?: string | null;
  clockRate?: number | null;
  passedObjects?: number | null;
  accuracy?: number | null;
  combo?: number | null;
  misses?: number | null;
  n300?: number | null;
  n100?: number | null;
  n50?: number | null;
  nGeki?: number | null;
  nKatu?: number | null;
  largeTickHits?: number | null;
  smallTickHits?: number | null;
  sliderEndHits?: number | null;
  legacyTotalScore?: number | null;
}

export interface DifficultyDto {
  algorithmId: number;
  algorithmName: string;
  algorithmVersion: string;
  mode: GameMode;
  stars: number;
  aim: number | null;
  speed: number | null;
  flashlight: number | null;
  reading: number | null;
  sliderFactor: number | null;
  stamina: number | null;
  rhythm: number | null;
  color: number | null;
  taikoReading: number | null;
  ar: number;
  od: number;
  cs: number;
  hp: number;
  clockRate: number;
  bpm: number;
  maxCombo: number;
  nObjects: number;
  nCircles: number;
  nSliders: number;
  nSpinners: number;
  nLargeTicks: number;
  nFruits: number;
  nDroplets: number;
  nTinyDroplets: number;
  nHoldNotes: number;
  isConvert: boolean;
}

export interface PerformanceDto {
  algorithmId: number;
  algorithmName: string;
  algorithmVersion: string;
  mode: GameMode;
  pp: number;
  ppAim: number | null;
  ppSpeed: number | null;
  ppAccuracy: number | null;
  ppFlashlight: number | null;
  ppReading: number | null;
  ppDifficulty: number | null;
  effectiveMissCount: number | null;
  comboBasedEstimatedMissCount: number | null;
  scoreBasedEstimatedMissCount: number | null;
  aimEstimatedSliderBreaks: number | null;
  speedEstimatedSliderBreaks: number | null;
  difficulty: DifficultyDto;
}

export interface ExtensionConfig {
  algorithmId: number;
  defaultClient: ClientMode;
  defaultPerfMode: PerfLayoutMode;
  showQuickTable: boolean;
  language: LanguageSetting;
}

export const DEFAULT_ALGORITHM_ID = 20260706;

export const DEFAULT_CONFIG: ExtensionConfig = {
  algorithmId: DEFAULT_ALGORITHM_ID,
  defaultClient: "lazer",
  defaultPerfMode: "simple",
  showQuickTable: true,
  language: "auto",
};
