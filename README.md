# osu! PP Calculator

A Chrome and Edge extension for local osu! PP calculation, powered by five pinned Rust `rosu-pp` algorithms from [in-6/rosu-pp-java](https://github.com/in-6/rosu-pp-java) compiled to WebAssembly.

## Features

- **Instant Algorithm Switching**: Bundles `REWORK_20260706`, `REWORK_202510`, `REWORK_202502`, `REWORK_202411`, and `PRECSR_202210` in a single local WASM module.
- **`osu!standard` Calculator**: Supports Lazer and Stable rules, mod toggles, 0.50x–2.00x Clock Rate, Simple and Advanced inputs, Lazer slider ends and ticks, Stable Legacy Score estimation, skill PP breakdown with If FC, and a collapsible Quick PP Table.
- **All 4 Game Modes**: Also supports `osu!taiko`, `osu!catch`, and `osu!mania` across all five algorithms.
- **Beatmap & Score Page Parsing**: Works on `osu.ppy.sh/beatmapsets/...`, `/b/...`, and `osu.ppy.sh/scores/...` pages, importing score details automatically with one-click reset.
- **Local Cache & Bilingual UI**: Caches up to 50 recent `.osu` files in IndexedDB and supports English and Simplified Chinese.

## Installation

1. Download and extract a release zip, or build locally to generate `extension/dist`.
2. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the extracted folder or `extension/dist`.
4. Open any osu! beatmap or score page and click the extension icon.

## Build & Test

```bash
# Install frontend dependencies
npm --prefix extension install

# Build the extension using the bundled WASM binary
npm --prefix extension run build

# Rebuild Rust WASM and frontend from source
# Requires the wasm32-unknown-unknown target and wasm-bindgen-cli 0.2.100
npm --prefix extension run build:all

# Run tests
npm --prefix extension test
cargo test --manifest-path wasm/Cargo.toml
```

## Credits

- PP engine: [rosu-pp](https://github.com/MaxOhn/rosu-pp), [Apeuriox/rosu-pp](https://github.com/Apeuriox/rosu-pp), and [in-6/rosu-pp-java](https://github.com/in-6/rosu-pp-java)
- UI inspiration and icons: osu! pp calculator extension and osu! visual assets
- Font: Exo 2 under SIL Open Font License 1.1
