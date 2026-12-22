export type ModKey =
  | "NO_MOD"
  | "NO_FAIL"
  | "EASY"
  | "TOUCH_DEVICE"
  | "HIDDEN"
  | "HARD_ROCK"
  | "DOUBLE_TIME"
  | "RELAX"
  | "HALF_TIME"
  | "FLASH_LIGHT"
  | "SPUN_OUT"
  | "CLASSIC";

export const MOD_BITS: Record<string, number> = {
  NM: 0,
  NO_MOD: 0,
  NF: 1,
  NO_FAIL: 1,
  EZ: 2,
  EASY: 2,
  TD: 4,
  TOUCH_DEVICE: 4,
  HD: 8,
  HIDDEN: 8,
  HR: 16,
  HARD_ROCK: 16,
  SD: 32,
  SUDDEN_DEATH: 32,
  DT: 64,
  DOUBLE_TIME: 64,
  RX: 128,
  RELAX: 128,
  HT: 256,
  HALF_TIME: 256,
  NC: 512 | 64,
  NIGHT_CORE: 512 | 64,
  FL: 1024,
  FLASH_LIGHT: 1024,
  SO: 4096,
  SPUN_OUT: 4096,
  PF: 16384 | 32,
  PERFECT: 16384 | 32,
  CL: 1 << 29,
  CLASSIC: 1 << 29,
};

export const MOD_META: Record<ModKey, { acronym: string; name: string; icon: string }> = {
  NO_MOD: { acronym: "NM", name: "No Mod", icon: "./assets/mods/NM.png" },
  HIDDEN: { acronym: "HD", name: "Hidden", icon: "./assets/mods/HD.png" },
  HARD_ROCK: { acronym: "HR", name: "Hard Rock", icon: "./assets/mods/HR.png" },
  DOUBLE_TIME: { acronym: "DT", name: "Double Time", icon: "./assets/mods/DT.png" },
  FLASH_LIGHT: { acronym: "FL", name: "Flashlight", icon: "./assets/mods/FL.png" },
  NO_FAIL: { acronym: "NF", name: "No Fail", icon: "./assets/mods/NF.png" },
  EASY: { acronym: "EZ", name: "Easy", icon: "./assets/mods/EZ.png" },
  HALF_TIME: { acronym: "HT", name: "Half Time", icon: "./assets/mods/HT.png" },
  SPUN_OUT: { acronym: "SO", name: "Spun Out", icon: "./assets/mods/SO.png" },
  TOUCH_DEVICE: { acronym: "TD", name: "Touch Device", icon: "./assets/mods/TD.png" },
  RELAX: { acronym: "RX", name: "Relax", icon: "./assets/mods/RX.png" },
  CLASSIC: { acronym: "CL", name: "Classic", icon: "./assets/mods/CL.png" },
};

export const SPEED_MODS: ModKey[] = ["DOUBLE_TIME", "HALF_TIME"];

export const MUTUALLY_EXCLUSIVE: Partial<Record<ModKey, ModKey>> = {
  HARD_ROCK: "EASY",
  EASY: "HARD_ROCK",
  DOUBLE_TIME: "HALF_TIME",
  HALF_TIME: "DOUBLE_TIME",
};

export const ACRONYM_TO_MOD_KEY: Record<string, ModKey> = {
  NF: "NO_FAIL",
  EZ: "EASY",
  TD: "TOUCH_DEVICE",
  HD: "HIDDEN",
  HR: "HARD_ROCK",
  DT: "DOUBLE_TIME",
  NC: "DOUBLE_TIME",
  RX: "RELAX",
  HT: "HALF_TIME",
  DC: "HALF_TIME",
  FL: "FLASH_LIGHT",
  SO: "SPUN_OUT",
  CL: "CLASSIC",
};

export function bitmaskFromMods(mods: ModKey[]): number {
  return mods.reduce((acc, m) => acc | (MOD_BITS[m] ?? 0), 0);
}

export function bitmaskFromAcronyms(acronyms: string[]): number {
  let mask = 0;
  for (const raw of acronyms) {
    const a = raw.trim().toUpperCase();
    if (a in MOD_BITS) {
      mask |= MOD_BITS[a];
    } else if (a === "DC") {
      mask |= MOD_BITS.HT;
    }
  }
  return mask;
}

export function modKeysFromAcronyms(acronyms: string[]): ModKey[] {
  const out = new Set<ModKey>();
  for (const raw of acronyms) {
    const key = ACRONYM_TO_MOD_KEY[raw.trim().toUpperCase()];
    if (key && key !== "CLASSIC") {
      out.add(key);
    }
  }
  return Array.from(out);
}

export function toggleModKey(current: ModKey[], target: ModKey): ModKey[] {
  const next = new Set(current);
  if (next.has(target)) {
    next.delete(target);
  } else {
    next.add(target);
    const conflict = MUTUALLY_EXCLUSIVE[target];
    if (conflict) next.delete(conflict);
  }
  return Array.from(next);
}

export function formatModAcronyms(mods: ModKey[]): string {
  const order: ModKey[] = [
    "NO_FAIL",
    "EASY",
    "TOUCH_DEVICE",
    "HIDDEN",
    "HARD_ROCK",
    "DOUBLE_TIME",
    "HALF_TIME",
    "FLASH_LIGHT",
    "SPUN_OUT",
    "RELAX",
  ];
  const active = order.filter((m) => mods.includes(m));
  if (active.length === 0) return "NM";
  return active.map((m) => MOD_META[m].acronym).join("");
}
