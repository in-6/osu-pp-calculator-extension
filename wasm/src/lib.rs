//! Multi-version `rosu-pp` WebAssembly bridge wrapping all 5 pinned algorithms from
//! `in-6/rosu-pp-java` plus beatmap metadata/attributes helpers (`cs`, `bpm`, `clockRate`, `nLargeTicks`).

use std::collections::HashMap;

use backend_202411::Backend202411;
use backend_202502::Backend202502;
use backend_202510::Backend202510;
use backend_202607::Backend202607;
use backend_api::{
    ALGORITHM_202411, ALGORITHM_202502, ALGORITHM_202510, ALGORITHM_202607,
    ALGORITHM_PRECSR_202210, Algorithm, Backend, Beatmap as BackendBeatmap, DifficultyRequest,
    DifficultyResult, ModInput, Mode, PerformanceRequest, PerformanceResult, ScoreMode,
    capability, option, present, score_field,
};
use backend_precsr_202210::BackendPrecsr202210;
use rosu_pp_meta::{
    Beatmap as MetaBeatmap, Difficulty as MetaDifficulty, GameMods as MetaGameMods,
    any::DifficultyAttributes as MetaDifficultyAttributes, model::mode::GameMode as MetaGameMode,
};
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

const CLASSIC_BIT: u32 = 1 << 29;
pub const DEFAULT_ALGORITHM_ID: u32 = ALGORITHM_202607;

fn all_algorithms() -> [&'static Algorithm; 5] {
    [
        &backend_202607::ALGORITHM,
        &backend_202510::ALGORITHM,
        &backend_202502::ALGORITHM,
        &backend_202411::ALGORITHM,
        &backend_precsr_202210::ALGORITHM,
    ]
}

fn backend_for(id: u32) -> Result<&'static dyn Backend, String> {
    static PRECSR: BackendPrecsr202210 = BackendPrecsr202210;
    static R202411: Backend202411 = Backend202411;
    static R202502: Backend202502 = Backend202502;
    static R202510: Backend202510 = Backend202510;
    static R202607: Backend202607 = Backend202607;

    match id {
        ALGORITHM_PRECSR_202210 => Ok(&PRECSR),
        ALGORITHM_202411 => Ok(&R202411),
        ALGORITHM_202502 => Ok(&R202502),
        ALGORITHM_202510 => Ok(&R202510),
        ALGORITHM_202607 => Ok(&R202607),
        _ => Err(format!("Unknown algorithm id: {id}")),
    }
}

fn to_meta_mode(mode: Mode) -> MetaGameMode {
    match mode {
        Mode::Osu => MetaGameMode::Osu,
        Mode::Taiko => MetaGameMode::Taiko,
        Mode::Catch => MetaGameMode::Catch,
        Mode::Mania => MetaGameMode::Mania,
    }
}

fn from_meta_mode(mode: MetaGameMode) -> Mode {
    match mode {
        MetaGameMode::Osu => Mode::Osu,
        MetaGameMode::Taiko => Mode::Taiko,
        MetaGameMode::Catch => Mode::Catch,
        MetaGameMode::Mania => Mode::Mania,
    }
}

fn mode_to_str(mode: i32) -> &'static str {
    match mode {
        0 => "osu",
        1 => "taiko",
        2 => "catch",
        3 => "mania",
        _ => "osu",
    }
}

fn parse_mode_str(raw: Option<&str>, fallback: Mode) -> Result<Mode, String> {
    match raw.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
        None | Some("") => Ok(fallback),
        Some("osu") | Some("std") | Some("0") => Ok(Mode::Osu),
        Some("taiko") | Some("1") => Ok(Mode::Taiko),
        Some("catch") | Some("fruits") | Some("ctb") | Some("2") => Ok(Mode::Catch),
        Some("mania") | Some("3") => Ok(Mode::Mania),
        Some(other) => Err(format!("Unsupported mode: {other}")),
    }
}

fn parse_score_mode(raw: Option<&str>) -> ScoreMode {
    match raw.map(|s| s.trim().to_ascii_lowercase()).as_deref() {
        Some("stable") | Some("classic") => ScoreMode::Stable,
        Some("lazer") => ScoreMode::Lazer,
        _ => ScoreMode::Lazer,
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AlgorithmDto {
    pub id: u32,
    pub name: &'static str,
    pub version: &'static str,
    pub details: &'static str,
    pub is_default: bool,
    pub supports_lazer_slider_accuracy: bool,
    pub supports_structured_mods: bool,
    pub supports_reading_skill: bool,
    pub supports_legacy_total_score: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BeatmapInfoDto {
    pub mode: &'static str,
    pub bpm: f64,
    pub ar: f32,
    pub od: f32,
    pub cs: f32,
    pub hp: f32,
    pub n_objects: usize,
    pub n_circles: u32,
    pub n_sliders: u32,
    pub n_spinners: u32,
    pub n_large_ticks: u32,
    pub is_convert: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BeatmapStatsDto {
    pub ar: f64,
    pub od: f64,
    pub cs: f64,
    pub hp: f64,
    pub clock_rate: f64,
    pub bpm: f64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalcRequestDto {
    #[serde(default)]
    pub algorithm_id: Option<u32>,
    #[serde(default)]
    pub mode: Option<String>,
    /// `"lazer"` or `"stable"`
    #[serde(default)]
    pub client: Option<String>,
    #[serde(default)]
    pub mods: u32,
    #[serde(default)]
    pub mods_json: Option<String>,
    #[serde(default)]
    pub clock_rate: Option<f64>,
    #[serde(default)]
    pub passed_objects: Option<u32>,
    #[serde(default)]
    pub accuracy: Option<f64>,
    #[serde(default)]
    pub combo: Option<u32>,
    #[serde(default)]
    pub misses: Option<u32>,
    #[serde(default)]
    pub n300: Option<u32>,
    #[serde(default)]
    pub n100: Option<u32>,
    #[serde(default)]
    pub n50: Option<u32>,
    #[serde(default)]
    pub n_geki: Option<u32>,
    #[serde(default)]
    pub n_katu: Option<u32>,
    #[serde(default)]
    pub large_tick_hits: Option<u32>,
    #[serde(default)]
    pub small_tick_hits: Option<u32>,
    #[serde(default)]
    pub slider_end_hits: Option<u32>,
    #[serde(default)]
    pub legacy_total_score: Option<u32>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DifficultyDto {
    pub algorithm_id: u32,
    pub algorithm_name: &'static str,
    pub algorithm_version: &'static str,
    pub mode: &'static str,
    pub stars: f64,
    pub aim: Option<f64>,
    pub speed: Option<f64>,
    pub flashlight: Option<f64>,
    pub reading: Option<f64>,
    pub slider_factor: Option<f64>,
    pub stamina: Option<f64>,
    pub rhythm: Option<f64>,
    pub color: Option<f64>,
    pub taiko_reading: Option<f64>,
    pub ar: f64,
    pub od: f64,
    pub cs: f64,
    pub hp: f64,
    pub clock_rate: f64,
    pub bpm: f64,
    pub max_combo: u32,
    pub n_objects: u32,
    pub n_circles: u32,
    pub n_sliders: u32,
    pub n_spinners: u32,
    pub n_large_ticks: u32,
    pub n_fruits: u32,
    pub n_droplets: u32,
    pub n_tiny_droplets: u32,
    pub n_hold_notes: u32,
    pub is_convert: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformanceDto {
    pub algorithm_id: u32,
    pub algorithm_name: &'static str,
    pub algorithm_version: &'static str,
    pub mode: &'static str,
    pub pp: f64,
    pub pp_aim: Option<f64>,
    pub pp_speed: Option<f64>,
    pub pp_accuracy: Option<f64>,
    pub pp_flashlight: Option<f64>,
    pub pp_reading: Option<f64>,
    pub pp_difficulty: Option<f64>,
    pub effective_miss_count: Option<f64>,
    pub combo_based_estimated_miss_count: Option<f64>,
    pub score_based_estimated_miss_count: Option<f64>,
    pub aim_estimated_slider_breaks: Option<f64>,
    pub speed_estimated_slider_breaks: Option<f64>,
    pub difficulty: DifficultyDto,
}

fn opt_present(mask: u64, bit: u64, val: f64) -> Option<f64> {
    if mask & bit != 0 { Some(val) } else { None }
}

fn build_backend_requests(
    algo: &'static Algorithm,
    mode: Mode,
    req: &CalcRequestDto,
) -> (DifficultyRequest, PerformanceRequest) {
    let supports_lazer = algo.capabilities & capability::LAZER_SLIDER_ACCURACY != 0;
    let supports_structured = algo.capabilities & capability::STRUCTURED_MODS != 0;

    let mut option_flags = 0u64;
    let clock_rate = match req.clock_rate {
        Some(cr) if cr.is_finite() && cr > 0.0 => {
            option_flags |= option::CLOCK_RATE;
            cr
        }
        _ => 1.0,
    };
    let passed_objects = match req.passed_objects {
        Some(po) => {
            option_flags |= option::PASSED_OBJECTS;
            po
        }
        None => 0,
    };

    let score_mode = parse_score_mode(req.client.as_deref());
    let effective_score_mode = if supports_lazer && matches!(mode, Mode::Osu | Mode::Mania) {
        option_flags |= option::SCORE_MODE;
        score_mode
    } else {
        ScoreMode::Default
    };

    let mods = if let Some(ref json) = req.mods_json {
        if supports_structured && !json.trim().is_empty() {
            option_flags |= option::MODS_JSON;
            ModInput::Json(json.clone())
        } else {
            let bits = if supports_lazer {
                req.mods
            } else {
                req.mods & !CLASSIC_BIT
            };
            ModInput::Legacy(bits)
        }
    } else {
        let bits = if supports_lazer {
            req.mods
        } else {
            req.mods & !CLASSIC_BIT
        };
        ModInput::Legacy(bits)
    };

    let difficulty = DifficultyRequest {
        mode: Some(mode),
        mods,
        option_flags,
        score_mode: effective_score_mode,
        clock_rate,
        ar: 0.0,
        od: 0.0,
        cs: 0.0,
        hp: 0.0,
        passed_objects,
    };

    let mut score_fields = 0u64;
    let accuracy = match req.accuracy {
        Some(v) => {
            score_fields |= score_field::ACCURACY;
            v
        }
        None => 100.0,
    };
    let combo = match req.combo {
        Some(v) => {
            score_fields |= score_field::COMBO;
            v
        }
        None => 0,
    };
    let misses = match req.misses {
        Some(v) => {
            score_fields |= score_field::MISSES;
            v
        }
        None => 0,
    };
    let n300 = match req.n300 {
        Some(v) => {
            score_fields |= score_field::N300;
            v
        }
        None => 0,
    };
    let n100 = match req.n100 {
        Some(v) => {
            score_fields |= score_field::N100;
            v
        }
        None => 0,
    };
    let n50 = match req.n50 {
        Some(v) if mode != Mode::Taiko => {
            score_fields |= score_field::N50;
            v
        }
        _ => 0,
    };
    let n_geki = match req.n_geki {
        Some(v) if mode == Mode::Mania => {
            score_fields |= score_field::N_GEKI;
            v
        }
        _ => 0,
    };
    let n_katu = match req.n_katu {
        Some(v) if matches!(mode, Mode::Catch | Mode::Mania) => {
            score_fields |= score_field::N_KATU;
            v
        }
        _ => 0,
    };

    let is_lazer_osu =
        supports_lazer && mode == Mode::Osu && effective_score_mode != ScoreMode::Stable;
    let is_stable_osu =
        supports_lazer && mode == Mode::Osu && effective_score_mode == ScoreMode::Stable;
    let supports_legacy_score = matches!(algo.id, ALGORITHM_202510 | ALGORITHM_202607);

    let large_tick_hits = match req.large_tick_hits {
        Some(v) if is_lazer_osu => {
            score_fields |= score_field::LARGE_TICK_HITS;
            v
        }
        _ => 0,
    };
    let small_tick_hits = match req.small_tick_hits {
        Some(v) if is_lazer_osu => {
            score_fields |= score_field::SMALL_TICK_HITS;
            v
        }
        _ => 0,
    };
    let slider_end_hits = match req.slider_end_hits {
        Some(v) if is_lazer_osu => {
            score_fields |= score_field::SLIDER_END_HITS;
            v
        }
        _ => 0,
    };
    let legacy_total_score = match req.legacy_total_score {
        Some(v) if is_stable_osu && supports_legacy_score && v > 0 => {
            score_fields |= score_field::LEGACY_TOTAL_SCORE;
            v
        }
        _ => 0,
    };

    let performance = PerformanceRequest {
        difficulty: difficulty.clone(),
        score_fields,
        accuracy,
        combo,
        misses,
        n300,
        n100,
        n50,
        n_geki,
        n_katu,
        large_tick_hits,
        small_tick_hits,
        slider_end_hits,
        legacy_total_score,
    };

    (difficulty, performance)
}

fn compute_meta_stats(
    meta_map: &MetaBeatmap,
    mode: Mode,
    mods_bits: u32,
    clock_rate: Option<f64>,
) -> BeatmapStatsDto {
    let mods = MetaGameMods::from(mods_bits);
    let converted = meta_map
        .clone()
        .convert(to_meta_mode(mode), &mods)
        .unwrap_or_else(|_| meta_map.clone());
    let mut builder = converted.attributes();
    builder.mods(mods);
    if let Some(cr) = clock_rate {
        if cr.is_finite() && cr > 0.0 {
            builder.clock_rate(cr);
        }
    }
    let attrs = builder.build();
    let adjusted = attrs.apply_clock_rate();
    let eff_clock = attrs.clock_rate();
    BeatmapStatsDto {
        ar: adjusted.ar,
        od: adjusted.od,
        cs: f64::from(adjusted.cs),
        hp: f64::from(adjusted.hp),
        clock_rate: eff_clock,
        bpm: converted.bpm() * eff_clock,
    }
}

fn to_difficulty_dto(
    res: &DifficultyResult,
    algo: &'static Algorithm,
    stats: &BeatmapStatsDto,
    n_large_ticks: u32,
) -> DifficultyDto {
    DifficultyDto {
        algorithm_id: algo.id,
        algorithm_name: algo.name,
        algorithm_version: algo.version,
        mode: mode_to_str(res.mode),
        stars: res.stars,
        aim: opt_present(res.present, present::AIM, res.aim),
        speed: opt_present(res.present, present::SPEED, res.speed),
        flashlight: opt_present(res.present, present::FLASHLIGHT, res.flashlight),
        reading: opt_present(res.present, present::READING, res.reading),
        slider_factor: opt_present(res.present, present::SLIDER_FACTOR, res.slider_factor),
        stamina: opt_present(res.present, present::TAIKO_SKILLS, res.stamina),
        rhythm: opt_present(res.present, present::TAIKO_SKILLS, res.rhythm),
        color: opt_present(res.present, present::TAIKO_SKILLS, res.color),
        taiko_reading: opt_present(res.present, present::TAIKO_SKILLS, res.taiko_reading),
        ar: if res.present & present::AR != 0 {
            res.ar
        } else {
            stats.ar
        },
        od: if res.present & present::OD != 0 {
            res.od
        } else {
            stats.od
        },
        cs: stats.cs,
        hp: if res.present & present::HP != 0 {
            res.hp
        } else {
            stats.hp
        },
        clock_rate: stats.clock_rate,
        bpm: stats.bpm,
        max_combo: res.max_combo,
        n_objects: res.n_objects,
        n_circles: res.n_circles,
        n_sliders: res.n_sliders,
        n_spinners: res.n_spinners,
        n_large_ticks,
        n_fruits: res.n_fruits,
        n_droplets: res.n_droplets,
        n_tiny_droplets: res.n_tiny_droplets,
        n_hold_notes: res.n_hold_notes,
        is_convert: res.is_convert,
    }
}

fn to_performance_dto(
    res: &PerformanceResult,
    algo: &'static Algorithm,
    stats: &BeatmapStatsDto,
    n_large_ticks: u32,
) -> PerformanceDto {
    PerformanceDto {
        algorithm_id: algo.id,
        algorithm_name: algo.name,
        algorithm_version: algo.version,
        mode: mode_to_str(res.difficulty.mode),
        pp: res.pp,
        pp_aim: opt_present(res.present, present::PP_AIM, res.pp_aim),
        pp_speed: opt_present(res.present, present::PP_SPEED, res.pp_speed),
        pp_accuracy: opt_present(res.present, present::PP_ACCURACY, res.pp_accuracy),
        pp_flashlight: opt_present(res.present, present::PP_FLASHLIGHT, res.pp_flashlight),
        pp_reading: opt_present(res.present, present::PP_READING, res.pp_reading),
        pp_difficulty: opt_present(res.present, present::PP_DIFFICULTY, res.pp_difficulty),
        effective_miss_count: opt_present(
            res.present,
            present::EFFECTIVE_MISS_COUNT,
            res.effective_miss_count,
        ),
        combo_based_estimated_miss_count: opt_present(
            res.present,
            present::COMBO_BASED_ESTIMATED_MISS_COUNT,
            res.combo_based_estimated_miss_count,
        ),
        score_based_estimated_miss_count: res.score_based_estimated_miss_count,
        aim_estimated_slider_breaks: opt_present(
            res.present,
            present::AIM_ESTIMATED_SLIDER_BREAKS,
            res.aim_estimated_slider_breaks,
        ),
        speed_estimated_slider_breaks: opt_present(
            res.present,
            present::SPEED_ESTIMATED_SLIDER_BREAKS,
            res.speed_estimated_slider_breaks,
        ),
        difficulty: to_difficulty_dto(&res.difficulty, algo, stats, n_large_ticks),
    }
}

pub fn list_algorithms_native() -> Vec<AlgorithmDto> {
    all_algorithms()
        .into_iter()
        .map(|a| AlgorithmDto {
            id: a.id,
            name: a.name,
            version: a.version,
            details: a.details,
            is_default: a.id == DEFAULT_ALGORITHM_ID,
            supports_lazer_slider_accuracy: a.capabilities & capability::LAZER_SLIDER_ACCURACY != 0,
            supports_structured_mods: a.capabilities & capability::STRUCTURED_MODS != 0,
            supports_reading_skill: a.capabilities & capability::READING_SKILL != 0,
            supports_legacy_total_score: matches!(a.id, ALGORITHM_202510 | ALGORITHM_202607),
        })
        .collect()
}

/// Return metadata for all 5 pinned `rosu-pp` algorithms.
#[wasm_bindgen(js_name = listAlgorithms)]
pub fn list_algorithms() -> Result<JsValue, JsValue> {
    serde_wasm_bindgen::to_value(&list_algorithms_native())
        .map_err(|e| JsValue::from_str(&e.to_string()))
}

/// Persistent parsed beatmap handle holding raw `.osu` bytes and lazily caching
/// per-algorithm backend representations for 0ms switching in the popup.
#[wasm_bindgen]
pub struct BeatmapSession {
    raw_bytes: Vec<u8>,
    meta_map: MetaBeatmap,
    parsed_by_algo: HashMap<u32, Box<dyn BackendBeatmap>>,
    cached_osu_large_ticks: Option<u32>,
}

impl BeatmapSession {
    pub fn from_bytes_native(bytes: &[u8]) -> Result<Self, String> {
        let meta_map = MetaBeatmap::from_bytes(bytes).map_err(|e| e.to_string())?;
        meta_map
            .check_suspicion()
            .map_err(|e| format!("Suspicious beatmap: {e:?}"))?;
        Ok(Self {
            raw_bytes: bytes.to_vec(),
            meta_map,
            parsed_by_algo: HashMap::new(),
            cached_osu_large_ticks: None,
        })
    }

    fn get_or_parse_backend(&mut self, algo_id: u32) -> Result<&dyn BackendBeatmap, String> {
        if !self.parsed_by_algo.contains_key(&algo_id) {
            let backend = backend_for(algo_id)?;
            let parsed = backend
                .parse(&self.raw_bytes)
                .map_err(|e| e.to_string())?;
            self.parsed_by_algo.insert(algo_id, parsed);
        }
        Ok(self.parsed_by_algo.get(&algo_id).unwrap().as_ref())
    }

    fn osu_n_large_ticks(&mut self) -> u32 {
        if let Some(v) = self.cached_osu_large_ticks {
            return v;
        }
        let val = if self.meta_map.mode == MetaGameMode::Osu {
            match MetaDifficulty::new().lazer(true).calculate(&self.meta_map) {
                MetaDifficultyAttributes::Osu(a) => a.n_large_ticks,
                _ => 0,
            }
        } else {
            0
        };
        self.cached_osu_large_ticks = Some(val);
        val
    }

    pub fn base_info_native(&mut self, target_mode: Option<&str>) -> Result<BeatmapInfoDto, String> {
        let fallback = from_meta_mode(self.meta_map.mode);
        let mode = parse_mode_str(target_mode, fallback)?;
        let n_large_ticks = if mode == Mode::Osu {
            self.osu_n_large_ticks()
        } else {
            0
        };
        let converted = self
            .meta_map
            .clone()
            .convert(to_meta_mode(mode), &MetaGameMods::default())
            .unwrap_or_else(|_| self.meta_map.clone());
        let (mut n_circles, mut n_sliders, mut n_spinners) = (0u32, 0u32, 0u32);
        for ho in &converted.hit_objects {
            if ho.is_circle() {
                n_circles += 1;
            } else if ho.is_slider() {
                n_sliders += 1;
            } else if ho.is_spinner() {
                n_spinners += 1;
            }
        }
        Ok(BeatmapInfoDto {
            mode: mode_to_str(mode as i32),
            bpm: converted.bpm(),
            ar: converted.ar,
            od: converted.od,
            cs: converted.cs,
            hp: converted.hp,
            n_objects: converted.hit_objects.len(),
            n_circles,
            n_sliders,
            n_spinners,
            n_large_ticks,
            is_convert: converted.is_convert,
        })
    }

    pub fn calculate_difficulty_native(
        &mut self,
        req: &CalcRequestDto,
    ) -> Result<DifficultyDto, String> {
        let algo_id = req.algorithm_id.unwrap_or(DEFAULT_ALGORITHM_ID);
        let fallback = from_meta_mode(self.meta_map.mode);
        let mode = parse_mode_str(req.mode.as_deref(), fallback)?;
        let n_large_ticks = if mode == Mode::Osu {
            self.osu_n_large_ticks()
        } else {
            0
        };
        let stats = compute_meta_stats(&self.meta_map, mode, req.mods, req.clock_rate);
        let backend = self.get_or_parse_backend(algo_id)?;
        let algo = backend.algorithm();
        let (diff_req, _) = build_backend_requests(algo, mode, req);
        let res = backend.difficulty(&diff_req).map_err(|e| e.to_string())?;
        Ok(to_difficulty_dto(&res, algo, &stats, n_large_ticks))
    }

    pub fn calculate_performance_native(
        &mut self,
        req: &CalcRequestDto,
    ) -> Result<PerformanceDto, String> {
        let algo_id = req.algorithm_id.unwrap_or(DEFAULT_ALGORITHM_ID);
        let fallback = from_meta_mode(self.meta_map.mode);
        let mode = parse_mode_str(req.mode.as_deref(), fallback)?;
        let n_large_ticks = if mode == Mode::Osu {
            self.osu_n_large_ticks()
        } else {
            0
        };
        let stats = compute_meta_stats(&self.meta_map, mode, req.mods, req.clock_rate);
        let backend = self.get_or_parse_backend(algo_id)?;
        let algo = backend.algorithm();
        let (_, perf_req) = build_backend_requests(algo, mode, req);
        let res = backend.performance(&perf_req).map_err(|e| e.to_string())?;
        Ok(to_performance_dto(&res, algo, &stats, n_large_ticks))
    }
}

#[wasm_bindgen]
impl BeatmapSession {
    #[wasm_bindgen(constructor)]
    pub fn new(bytes: &[u8]) -> Result<BeatmapSession, JsValue> {
        Self::from_bytes_native(bytes).map_err(|e| JsValue::from_str(&e))
    }

    #[wasm_bindgen(js_name = baseInfo)]
    pub fn base_info(&mut self, target_mode: Option<String>) -> Result<JsValue, JsValue> {
        let info = self
            .base_info_native(target_mode.as_deref())
            .map_err(|e| JsValue::from_str(&e))?;
        serde_wasm_bindgen::to_value(&info).map_err(|e| JsValue::from_str(&e.to_string()))
    }

    #[wasm_bindgen(js_name = calculateDifficulty)]
    pub fn calculate_difficulty(&mut self, request: JsValue) -> Result<JsValue, JsValue> {
        let req: CalcRequestDto = serde_wasm_bindgen::from_value(request)
            .map_err(|e| JsValue::from_str(&format!("Invalid request: {e}")))?;
        let dto = self
            .calculate_difficulty_native(&req)
            .map_err(|e| JsValue::from_str(&e))?;
        serde_wasm_bindgen::to_value(&dto).map_err(|e| JsValue::from_str(&e.to_string()))
    }

    #[wasm_bindgen(js_name = calculatePerformance)]
    pub fn calculate_performance(&mut self, request: JsValue) -> Result<JsValue, JsValue> {
        let req: CalcRequestDto = serde_wasm_bindgen::from_value(request)
            .map_err(|e| JsValue::from_str(&format!("Invalid request: {e}")))?;
        let dto = self
            .calculate_performance_native(&req)
            .map_err(|e| JsValue::from_str(&e))?;
        serde_wasm_bindgen::to_value(&dto).map_err(|e| JsValue::from_str(&e.to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn golden_osu_bytes() -> Vec<u8> {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../vendor/rosu-pp-java/src/test/resources/golden/standard.osu"
        );
        std::fs::read(path).expect("golden standard.osu must exist")
    }

    #[test]
    fn lists_all_five_algorithms_with_202607_default() {
        let algos = list_algorithms_native();
        assert_eq!(algos.len(), 5);
        assert_eq!(algos[0].id, ALGORITHM_202607);
        assert!(algos[0].is_default);
        assert!(algos[0].supports_reading_skill);
        assert!(!algos[4].supports_lazer_slider_accuracy);
    }

    #[test]
    fn calculates_all_five_algorithms_and_ignores_unsupported_options_for_precsr() {
        let bytes = golden_osu_bytes();
        let mut session = BeatmapSession::from_bytes_native(&bytes).unwrap();
        let info = session.base_info_native(Some("osu")).unwrap();
        assert!(info.bpm > 0.0);
        assert!(info.n_objects > 0);

        for algo in list_algorithms_native() {
            let req = CalcRequestDto {
                algorithm_id: Some(algo.id),
                mode: Some("osu".into()),
                client: Some("stable".into()),
                mods: 8 | 64 | CLASSIC_BIT, // HD + DT + CL
                mods_json: None,
                clock_rate: Some(1.5),
                passed_objects: None,
                accuracy: Some(98.5),
                combo: None,
                misses: Some(1),
                n300: None,
                n100: None,
                n50: None,
                n_geki: None,
                n_katu: None,
                large_tick_hits: Some(10),
                small_tick_hits: None,
                slider_end_hits: Some(10),
                legacy_total_score: Some(1_000_000),
            };
            let perf = session
                .calculate_performance_native(&req)
                .unwrap_or_else(|e| panic!("algo {} failed: {e}", algo.name));
            assert!(perf.pp > 0.0, "algo {} pp should be > 0", algo.name);
            assert!(perf.difficulty.stars > 0.0);
            assert!(perf.difficulty.cs > 0.0);
            assert!((perf.difficulty.clock_rate - 1.5).abs() < 1e-6);
            if algo.id == ALGORITHM_202607 {
                assert!(perf.pp_reading.is_some());
                assert!(perf.difficulty.reading.is_some());
            }
        }
    }

    #[test]
    fn calculates_taiko_catch_and_mania_converts() {
        let bytes = golden_osu_bytes();
        let mut session = BeatmapSession::from_bytes_native(&bytes).unwrap();
        for mode in ["taiko", "catch", "mania"] {
            let req = CalcRequestDto {
                algorithm_id: Some(ALGORITHM_202607),
                mode: Some(mode.into()),
                client: Some("stable".into()),
                mods: 0,
                mods_json: None,
                clock_rate: None,
                passed_objects: None,
                accuracy: Some(99.0),
                combo: None,
                misses: Some(0),
                n300: None,
                n100: None,
                n50: None,
                n_geki: None,
                n_katu: None,
                large_tick_hits: None,
                small_tick_hits: None,
                slider_end_hits: None,
                legacy_total_score: None,
            };
            let perf = session.calculate_performance_native(&req).unwrap();
            assert!(perf.pp > 0.0, "mode {mode} pp should be > 0");
            assert_eq!(perf.mode, mode);
        }
    }
}
