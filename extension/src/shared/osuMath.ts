import type { ClientMode } from "./types";
import type { ModKey } from "./mods";

// Official osu-web Star Rating difficulty colour spectrum (gamma 2.2 RGB linear interpolation)
const SR_DOMAIN = [0.1, 1.25, 2.0, 2.5, 3.3, 4.2, 4.9, 5.8, 6.7, 7.7, 9.0];
const SR_RANGE: [number, number, number][] = [
  [0x42, 0x90, 0xfb], // 0.1★
  [0x4f, 0xc0, 0xff], // 1.25★
  [0x4f, 0xff, 0xd5], // 2.0★
  [0x7c, 0xff, 0x4f], // 2.5★
  [0xf6, 0xf0, 0x5c], // 3.3★
  [0xff, 0x80, 0x68], // 4.2★
  [0xff, 0x4e, 0x6f], // 4.9★
  [0xc6, 0x45, 0xb8], // 5.8★
  [0x65, 0x63, 0xde], // 6.7★
  [0x18, 0x15, 0x8e], // 7.7★
  [0x00, 0x00, 0x00], // 9.0★+
];

export function getStarBadgeStyle(stars: number): {
  backgroundColor: string;
  color: string;
} {
  let rgb: [number, number, number];
  if (!Number.isFinite(stars) || stars <= SR_DOMAIN[0]) {
    rgb = SR_RANGE[0];
  } else if (stars >= SR_DOMAIN[SR_DOMAIN.length - 1]) {
    rgb = SR_RANGE[SR_RANGE.length - 1];
  } else {
    let i = 0;
    while (i < SR_DOMAIN.length - 2 && stars > SR_DOMAIN[i + 1]) i++;
    const t = (stars - SR_DOMAIN[i]) / (SR_DOMAIN[i + 1] - SR_DOMAIN[i]);
    const g = 2.2;
    const c1 = SR_RANGE[i];
    const c2 = SR_RANGE[i + 1];
    rgb = [0, 1, 2].map((ch) => {
      const v1 = Math.pow(c1[ch] / 255, g);
      const v2 = Math.pow(c2[ch] / 255, g);
      return Math.round(Math.pow(v1 + (v2 - v1) * t, 1 / g) * 255);
    }) as [number, number, number];
  }
  return {
    backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
    color: stars >= 6.5 ? "#FFE959" : "#111111",
  };
}

/** Smart stat formatting: 9.00 -> "9.0", 9.333 -> "9.33", 9.50 -> "9.5" */
export function formatStat(val: number | undefined | null): string {
  if (val == null || !Number.isFinite(val)) return "-";
  const s = val.toFixed(2);
  return s.endsWith("0") ? s.slice(0, -1) : s;
}

export function formatPP(
  pp: number,
  opts?: { digits?: number; suffix?: boolean; approx?: boolean }
): string {
  const digits = opts?.digits ?? 2;
  const suffix = opts?.suffix ?? true;
  const approx = opts?.approx ?? false;
  const safe = Number.isFinite(pp) ? pp : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(safe);
  return `${approx ? "~" : ""}${formatted}${suffix ? "pp" : ""}`;
}

export function formatAcc(accPercent: number): string {
  if (!Number.isFinite(accPercent)) return "0.00%";
  return `${accPercent.toFixed(2)}%`;
}

export function formatBpm(bpm: number): string {
  if (!Number.isFinite(bpm)) return "0";
  return bpm.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
}

export function calculateOsuAccuracyPercent(params: {
  client: ClientMode;
  n300: number;
  n100: number;
  n50: number;
  misses: number;
  sliderEnds: number;
  maxSliders: number;
  sliderTicks: number;
  maxLargeTicks: number;
}): number {
  const {
    client,
    n300,
    n100,
    n50,
    misses,
    sliderEnds,
    maxSliders,
    sliderTicks,
    maxLargeTicks,
  } = params;
  const baseTotal = n300 + n100 + n50 + misses;
  if (baseTotal <= 0) return 100;
  if (client === "stable") {
    return ((300 * n300 + 100 * n100 + 50 * n50) / (300 * baseTotal)) * 100;
  }
  const num =
    300 * n300 +
    100 * n100 +
    50 * n50 +
    150 * sliderEnds +
    30 * sliderTicks;
  const den = 300 * baseTotal + 150 * maxSliders + 30 * maxLargeTicks;
  return den > 0 ? (num / den) * 100 : 100;
}

/**
 * Convert a target osu!standard accuracy percentage into realistic `(n300, n100, n50, misses)`
 * counts by filling 100s first and keeping `n50 = 0` whenever reachable (matching osu-tools'
 * simulation logic and avoiding rosu-pp 4.x's `Fast` generator that dumps errors into 50s).
 */
export function generateOsuHitResultsFromAccuracy(params: {
  accuracyPercent: number;
  totalObjects: number;
  misses: number;
  useLazerSliderAcc: boolean;
  nSliders: number;
  nLargeTicks: number;
}): { n300: number; n100: number; n50: number; misses: number } {
  const total = Math.max(0, Math.round(params.totalObjects));
  const misses = Math.max(0, Math.min(total, Math.round(params.misses)));
  const remain = total - misses;
  if (total <= 0 || remain <= 0) {
    return { n300: 0, n100: 0, n50: 0, misses };
  }

  const acc = Math.max(0, Math.min(100, params.accuracyPercent)) / 100;
  const tickMax = params.useLazerSliderAcc
    ? 150 * Math.max(0, params.nSliders) + 30 * Math.max(0, params.nLargeTicks)
    : 0;
  // Assume full slider ends & large ticks (same baseline as rosu-pp when omitted)
  const tickScore = tickMax;
  const targetScore = acc * (300 * total + tickMax) - tickScore;

  if (targetScore >= 300 * remain) {
    return { n300: remain, n100: 0, n50: 0, misses };
  }
  if (targetScore >= 100 * remain) {
    const n300 = Math.max(0, Math.min(remain, Math.round((targetScore - 100 * remain) / 200)));
    return { n300, n100: remain - n300, n50: 0, misses };
  }
  if (targetScore > 50 * remain) {
    const n100 = Math.max(0, Math.min(remain, Math.round((targetScore - 50 * remain) / 50)));
    return { n300: 0, n100, n50: remain - n100, misses };
  }
  return { n300: 0, n100: 0, n50: remain, misses };
}

export type GradeKey = "SS" | "S" | "A" | "B" | "C" | "D";

export function calculateGradeOsuFromHits(params: {
  n300: number;
  n100: number;
  n50: number;
  misses: number;
  client?: ClientMode;
  accPercent?: number;
}): GradeKey {
  const { n300, n100, n50, misses, client, accPercent } = params;
  const total = n300 + n100 + n50 + misses;
  if (total <= 0) return "SS";
  if (client === "lazer" && accPercent !== undefined) {
    if (accPercent >= 100 - 1e-6 && misses === 0) return "SS";
    if (accPercent >= 95 && misses === 0) return "S";
    if (accPercent >= 90) return "A";
    if (accPercent >= 80) return "B";
    if (accPercent >= 70) return "C";
    return "D";
  }
  const noMiss = misses === 0;
  if (n300 === total) return "SS";
  if (n300 > 0.9 * total && noMiss && n50 <= 0.01 * total) return "S";
  if ((n300 > 0.8 * total && noMiss) || n300 > 0.9 * total) return "A";
  if ((n300 > 0.7 * total && noMiss) || n300 > 0.8 * total) return "B";
  if (n300 > 0.6 * total) return "C";
  return "D";
}

export function calculateGradeOsuFromSimple(params: {
  accPercent: number;
  misses: number;
}): GradeKey {
  const { accPercent, misses } = params;
  if (accPercent >= 100 - 1e-6 && misses === 0) return "SS";
  if (accPercent >= 95 && misses === 0) return "S";
  if (accPercent >= 90 || (accPercent >= 85 && misses === 0)) return "A";
  if (accPercent >= 80 || (accPercent >= 75 && misses === 0)) return "B";
  if (accPercent >= 70) return "C";
  return "D";
}

export function calculateTaikoAccuracyPercent(n300: number, n100: number, misses: number): number {
  const total = n300 + n100 + misses;
  return total > 0 ? ((n300 + 0.5 * n100) / total) * 100 : 100;
}

export function calculateGradeTaiko(n300: number, n100: number, misses: number): GradeKey {
  const total = n300 + n100 + misses;
  if (total <= 0 || n300 === total) return "SS";
  const noMiss = misses === 0;
  if (n300 >= 0.9 * total && noMiss) return "S";
  if ((n300 >= 0.8 * total && noMiss) || n300 >= 0.9 * total) return "A";
  if ((n300 >= 0.7 * total && noMiss) || n300 >= 0.8 * total) return "B";
  if (n300 >= 0.6 * total) return "C";
  return "D";
}

export function calculateCatchAccuracyPercent(params: {
  fruits: number;
  drops: number;
  droplets: number;
  missesFruitsAndDrops: number;
  missedDroplets: number;
}): number {
  const { fruits, drops, droplets, missesFruitsAndDrops, missedDroplets } = params;
  const total = fruits + drops + droplets;
  if (total <= 0) return 100;
  const hit = Math.max(0, fruits + drops - missesFruitsAndDrops) + Math.max(0, droplets - missedDroplets);
  return (hit / total) * 100;
}

export function calculateGradeCatch(accPercent: number): GradeKey {
  if (accPercent >= 100 - 1e-6) return "SS";
  if (accPercent >= 98.01) return "S";
  if (accPercent >= 94.01) return "A";
  if (accPercent >= 90.01) return "B";
  if (accPercent >= 85.01) return "C";
  return "D";
}

export function calculateManiaAccuracyPercent(params: {
  n320: number;
  n300: number;
  n200: number;
  n100: number;
  n50: number;
  misses: number;
}): number {
  const { n320, n300, n200, n100, n50, misses } = params;
  const total = n320 + n300 + n200 + n100 + n50 + misses;
  if (total <= 0) return 100;
  return (
    ((300 * (n320 + n300) + 200 * n200 + 100 * n100 + 50 * n50) / (300 * total)) *
    100
  );
}

export function calculateGradeMania(accPercent: number): GradeKey {
  if (accPercent >= 100 - 1e-6) return "SS";
  if (accPercent >= 95) return "S";
  if (accPercent >= 90) return "A";
  if (accPercent >= 80) return "B";
  if (accPercent >= 70) return "C";
  return "D";
}

export function getGradeIconPath(grade: GradeKey | string, mods: ModKey[]): string {
  const g = grade.toUpperCase();
  if (g === "XH" || g === "SSH") return "./assets/grades/SSH.png";
  if (g === "X") {
    return mods.includes("HIDDEN") || mods.includes("FLASH_LIGHT")
      ? "./assets/grades/SSH.png"
      : "./assets/grades/SS.png";
  }
  if (g === "SH") return "./assets/grades/SH.png";
  const silver = mods.includes("HIDDEN") || mods.includes("FLASH_LIGHT");
  if (g === "SS") return silver ? "./assets/grades/SSH.png" : "./assets/grades/SS.png";
  if (g === "S") return silver ? "./assets/grades/SH.png" : "./assets/grades/S.png";
  if (g === "A") return "./assets/grades/A.png";
  if (g === "B") return "./assets/grades/B.png";
  if (g === "C") return "./assets/grades/C.png";
  return "./assets/grades/D.png";
}

export function beatmapCoverUrl(beatmapSetId: number): string {
  return `https://assets.ppy.sh/beatmaps/${beatmapSetId}/covers/cover@2x.jpg`;
}
