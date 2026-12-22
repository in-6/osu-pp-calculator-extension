import { build } from "esbuild";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const shared = {
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["chrome114", "firefox115"],
  minify: true,
  sourcemap: false,
};

await Promise.all([
  build({
    ...shared,
    entryPoints: [resolve(root, "src/background/index.ts")],
    outfile: resolve(root, "dist/background.js"),
  }),
  build({
    ...shared,
    entryPoints: [resolve(root, "src/content/index.ts")],
    outfile: resolve(root, "dist/content.js"),
  }),
]);

console.log("Built dist/background.js and dist/content.js");
