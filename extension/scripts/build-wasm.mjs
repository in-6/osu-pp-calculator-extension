import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "../..");
const wasmCrateDir = resolve(repoRoot, "wasm");
const outDir = resolve(repoRoot, "extension/src/wasm");
const wasmArtifact = resolve(
  wasmCrateDir,
  "target/wasm32-unknown-unknown/release/osu_pp_wasm.wasm"
);

mkdirSync(outDir, { recursive: true });

console.log("[1/2] Compiling osu-pp-wasm for wasm32-unknown-unknown (release)...");
execFileSync(
  "cargo",
  [
    "build",
    "--manifest-path",
    resolve(wasmCrateDir, "Cargo.toml"),
    "--target",
    "wasm32-unknown-unknown",
    "--release",
    "--offline",
  ],
  { stdio: "inherit" }
);

const wasmBindgenBin =
  process.env.WASM_BINDGEN_BIN ||
  (existsSync(resolve(repoRoot, ".tools/wasm-bindgen"))
    ? resolve(repoRoot, ".tools/wasm-bindgen")
    : "wasm-bindgen");

console.log(`[2/2] Running ${wasmBindgenBin} --target web -> ${outDir}`);
execFileSync(
  wasmBindgenBin,
  [
    "--target",
    "web",
    "--out-dir",
    outDir,
    "--out-name",
    "osu_pp_wasm",
    wasmArtifact,
  ],
  { stdio: "inherit" }
);

console.log("WASM build complete!");
