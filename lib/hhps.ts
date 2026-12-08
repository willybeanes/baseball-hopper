/**
 * HHPS (Hard-Hit Possibility Space) types, storage URLs, and client utilities.
 */

// Where the HHPS files live. NEXT_PUBLIC_HHPS_BASE (a Vercel environment variable) points at the Cloudflare R2
// copy, which the Swing+ job writes to once its R2 secrets are set (Dec 2026: off Supabase Storage to fit the free
// plan; all 17,825 files copied by hhps/copy_to_r2.py in swingplus). Unset, the files load from the Supabase
// bucket as before. Same folder layout in both.
const STORAGE_BASE = (supabaseUrl: string) =>
  process.env.NEXT_PUBLIC_HHPS_BASE?.replace(/\/+$/, "") ||
  `${supabaseUrl}/storage/v1/object/public/hhps-players`;

/** Which side of the matchup the explorer is grouped by. Pitcher files live under pitchers/<season>/ in the same bucket. */
export type Side = "hitter" | "pitcher";

/** Which games the maps cover. Regular season keeps the original <season>/ paths; the others live under <season>/post|all/. */
export type Games = "reg" | "post" | "all";
export const GAMES: { value: Games; label: string }[] = [
  { value: "reg", label: "Regular season" },
  { value: "post", label: "Postseason" },
  { value: "all", label: "Both" },
];
export function parseGames(v: string | undefined): Games {
  return v === "post" || v === "all" ? v : "reg";
}

function seasonBase(supabaseUrl: string, season: number, side: Side = "hitter", games: Games = "reg") {
  const dir = games === "reg" ? `${season}` : `${season}/${games}`;
  if (side === "pitcher") {
    // NEXT_PUBLIC_HHPS_PITCHER_BASE points the pitcher maps at another origin (local build output while developing).
    const override = process.env.NEXT_PUBLIC_HHPS_PITCHER_BASE;
    return override ? `${override}/${dir}` : `${STORAGE_BASE(supabaseUrl)}/pitchers/${dir}`;
  }
  return `${STORAGE_BASE(supabaseUrl)}/${dir}`;
}

export const SEASONS = [2026, 2025, 2024] as const;
export type Season = (typeof SEASONS)[number];

// ── Types matching engine output ──────────────────────────────────────────────

export interface HHPSLeaderboardRow {
  mlbam: number;
  season: number;
  name: string;
  stand: "R" | "L" | "S";
  split: "A" | "R" | "L";
  pa_total: number;
  bip: number;
  hh_rate: number | null;
  brl_rate: number | null;
  bip_hard_in3: number;
  sw_hard_in3: number;
  bip_brl_in3: number;
  sw_brl_in3: number;
  bip_hard_rank: number | null;
  sw_hard_rank: number | null;
  bip_brl_rank: number | null;
  sw_brl_rank: number | null;
  qualified: boolean;
  bip_soft_in3?: number | null;   // soft-hit cubes (rows published before soft-hit are null)
  sw_soft_in3?: number | null;
  bip_soft_rank?: number | null;
  sw_soft_rank?: number | null;
  sw_whiff_in3?: number | null;   // whiff cubes (null for rows published before the whiff map)
  sw_whiff_rank?: number | null;  // 1 = most whiff cubes
  whiff_rate?: number | null;     // whiffs / swings for this split
  swings?: number | null;
}

/** Cubes as parallel arrays, ready for Plotly scatter3d. */
export interface CubeData {
  x: number[];
  y: number[];
  z: number[];
  c: number[]; // probability rate, used as marker color
}

export interface SplitPayload {
  stand?: "R" | "L";
  bip_hard: number[][];
  sw_hard: number[][];
  bip_brl: number[][];
  sw_brl: number[][];
  bat_target_hard: [number, number, number] | null;
  bat_target_brl: [number, number, number] | null;
  // Extra cubes between the slider's low end and the fixed bar (threshold slider loosening).
  // Whiff map (per swing only): cubes where at least half of swings miss, plus the loose extras for the slider.
  sw_whiff?: number[][];
  sw_whiff_lo?: number[][];
  // Soft-hit map: any ball in play under 95 mph; fixed bars 80% of BIP / 35% of swings.
  bip_soft?: number[][];
  sw_soft?: number[][];
  bip_soft_lo?: number[][];
  sw_soft_lo?: number[][];
  bat_target_soft?: [number, number, number] | null;
  bat_target_whiff?: [number, number, number] | null;
  bip_hard_lo?: number[][];
  sw_hard_lo?: number[][];
  bip_brl_lo?: number[][];
  sw_brl_lo?: number[][];
}

export interface PlayerJson {
  mlbam: number;
  name: string;
  stand: "R" | "L" | "S";
  zone: { plate_off_body: number; sz_bot: number; sz_top: number };
  splits: { A: SplitPayload; R: SplitPayload; L: SplitPayload; F?: SplitPayload; B?: SplitPayload; O?: SplitPayload; RF?: SplitPayload; LF?: SplitPayload; RB?: SplitPayload; LB?: SplitPayload; RO?: SplitPayload; LO?: SplitPayload };
}

export interface LeagueJson {
  R: LeagueEntry;
  L: LeagueEntry;
}

interface LeagueEntry {
  stand: "R" | "L";
  zone: { plate_off_body: number; sz_bot: number; sz_top: number };
  splits: { A: SplitPayload; R: SplitPayload; L: SplitPayload; F?: SplitPayload; B?: SplitPayload; O?: SplitPayload; RF?: SplitPayload; LF?: SplitPayload; RB?: SplitPayload; LB?: SplitPayload; RO?: SplitPayload; LO?: SplitPayload };
}

export interface MetaJson {
  built: string;
  max_game_date: string;
  support_cloud: [number, number, number][];
  support_cloud_sw?: [number, number, number][];   // swing space (wider than contact space), for the whiff map
  thresholds: Record<string, number>;
  slider?: Record<string, [number, number]>;        // per "<mode>_<outcome>": [min, max] for the threshold slider
  league_rates?: Record<string, number>;            // league-average rate per "<mode>_<outcome>"
  qual_pa: number;
}

/** Individual events for the circles view: [x, y, z, code, exitVelo|null, pitcherHand, pitchGroup, gamePk, atBat, pitchNo, missIn]; code 1 whiff, 2 hard-hit, 3 barrel. */
export type EventPoint = [
  number, number, number, number, number | null, string, string,
  (number | null)?, (number | null)?, (number | null)?, (number | null)?,   // game_pk, at_bat_number, pitch_number, miss distance (in)
  string?,                                                                   // how the PA ended: S D T H O K or ""
];
export interface PointsJson { build?: number; mlbam: number; season: number; pts: EventPoint[] }

/** Per-event pitch flight, aligned index for index with PointsJson.pts (same `build`). Integers x 100:
 *  [x0, z0, vx, vy, vz, ax, ay, az] at y = 50 ft (Statcast frame), or null when unavailable. */
export interface TrajFile { build: number; mlbam: number; season: number; n: number; t: (number[] | null)[] }

export interface FigureJson {
  body: PlotlyMesh;
  hands: [number, number, number];
  bat_len: number;
}

export interface PlotlyMesh {
  x: number[];
  y: number[];
  z: number[];
  i: number[];
  j: number[];
  k: number[];
}

// ── URL helpers ───────────────────────────────────────────────────────────────

export function playerJsonUrl(supabaseUrl: string, season: number, mlbam: number, side: Side = "hitter", games: Games = "reg") {
  return `${seasonBase(supabaseUrl, season, side, games)}/players/${mlbam}.json`;
}
export function leagueJsonUrl(supabaseUrl: string, season: number, side: Side = "hitter", games: Games = "reg") {
  return `${seasonBase(supabaseUrl, season, side, games)}/league.json`;
}
export function metaJsonUrl(supabaseUrl: string, season: number, side: Side = "hitter", games: Games = "reg") {
  return `${seasonBase(supabaseUrl, season, side, games)}/meta.json`;
}
export function pointsJsonUrl(supabaseUrl: string, season: number, mlbam: number, side: Side = "hitter", games: Games = "reg") {
  return `${seasonBase(supabaseUrl, season, side, games)}/points/${mlbam}.json`;
}
export function trajJsonUrl(supabaseUrl: string, season: number, mlbam: number, side: Side = "hitter", games: Games = "reg") {
  return `${seasonBase(supabaseUrl, season, side, games)}/traj/${mlbam}.json`;
}
/** Postseason / both leaderboards are files (the hhps_*leaderboard tables hold regular-season rows). */
export function leaderboardJsonUrl(supabaseUrl: string, season: number, side: Side, games: Exclude<Games, "reg">) {
  return `${seasonBase(supabaseUrl, season, side, games)}/leaderboard.json`;
}
/** The hitter figure is shared: the pitcher explorer draws the same generic body. */
export function figureJsonUrl(supabaseUrl: string, season: number) {
  return `${STORAGE_BASE(supabaseUrl)}/${season}/figure.json`;
}

/** Deep-link into the 3D Swing Explorer. */
export function hhpsUrl(
  mlbamId: number,
  opts?: { thr?: number; wthr?: number; whiff?: boolean; view?: "circles"; paths?: boolean; types?: string; res?: string; outcome?: "hard" | "barrel" | "whiff" | "soft"; mode?: "contact" | "swing"; hand?: "all" | "R" | "L" | "F" | "B" | "O" | "RF" | "LF" | "RB" | "LB" | "RO" | "LO"; season?: number; side?: Side; games?: Games },
): string {
  const params = new URLSearchParams({ player: String(mlbamId) });
  if (opts?.season) params.set("season", String(opts.season));
  if (opts?.games && opts.games !== "reg") params.set("games", opts.games);
  if (opts?.thr !== undefined) params.set("thr", String(opts.thr));
  if (opts?.whiff) params.set("whiff", "1");
  if (opts?.wthr !== undefined) params.set("wthr", String(opts.wthr));
  if (opts?.view) params.set("view", opts.view);
  if (opts?.paths) params.set("paths", "1");
  if (opts?.types) params.set("types", opts.types);
  if (opts?.res) params.set("res", opts.res);
  if (opts?.outcome) params.set("outcome", opts.outcome);
  if (opts?.mode) params.set("mode", opts.mode);
  if (opts?.hand) params.set("hand", opts.hand);
  return `${opts?.side === "pitcher" ? "/hhps/pitchers" : "/hhps"}?${params}`;
}

// ── Data transforms ───────────────────────────────────────────────────────────

/** Convert [[x,y,z,rate],...] from the engine to parallel arrays for Plotly. */
export function cubesFromList(list: number[][]): CubeData {
  const x: number[] = [],
    y: number[] = [],
    z: number[] = [],
    c: number[] = [];
  for (const [cx, cy, cz, cr] of list) {
    x.push(cx);
    y.push(cy);
    z.push(cz);
    c.push(cr);
  }
  return { x, y, z, c };
}

/** Get the right cube list from a split payload for the current toggles. */
export function getCubeList(
  payload: SplitPayload,
  mode: "bip" | "sw",
  outcome: "hard" | "brl" | "whiff" | "soft",
  /** Custom threshold (rate). Omit for the fixed bar exactly as published. */
  thr?: number | null,
  /** The fixed bar, so we know whether a custom value loosens or tightens. */
  fixedThr?: number,
): CubeData {
  const key = `${mode}_${outcome}` as keyof SplitPayload;
  const base = (payload[key] as number[][] | undefined) ?? [];   // absent when a season's files predate this outcome
  if (thr == null || fixedThr === undefined) return cubesFromList(base);
  const loose = thr < fixedThr ? ((payload[`${key}_lo` as keyof SplitPayload] as number[][] | undefined) ?? []) : [];
  return cubesFromList([...base, ...loose].filter((c) => c[3] >= thr));
}

/** Get the bat centroid for the current outcome. */
export function getBatTarget(
  payload: SplitPayload,
  outcome: "hard" | "brl" | "whiff" | "soft",
): [number, number, number] | null {
  if (outcome === "whiff") return payload.bat_target_whiff ?? null;
  if (outcome === "soft") return payload.bat_target_soft ?? null;
  return outcome === "hard" ? payload.bat_target_hard : payload.bat_target_brl;
}

/** Mirror x-coordinates for LHH (sg = -1). */
export function flipX(arr: number[], sg: 1 | -1): number[] {
  return sg === 1 ? arr : arr.map((v) => v * -1);
}

// ── Bat mesh ──────────────────────────────────────────────────────────────────
// Ported from figure_mesh.py's bat() function.

function cross(a: [number,number,number], b: [number,number,number]): [number,number,number] {
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}
function norm(a: [number,number,number]): [number,number,number] {
  const l = Math.sqrt(a[0]**2+a[1]**2+a[2]**2);
  return [a[0]/l, a[1]/l, a[2]/l];
}
function add(a: [number,number,number], b: [number,number,number], s=1): [number,number,number] {
  return [a[0]+b[0]*s, a[1]+b[1]*s, a[2]+b[2]*s];
}

function capsule(
  p0: [number,number,number], p1: [number,number,number],
  r0: number, r1: number, nseg = 14,
): PlotlyMesh {
  const ax = [p1[0]-p0[0], p1[1]-p0[1], p1[2]-p0[2]] as [number,number,number];
  const u = norm(ax);
  const tmp: [number,number,number] = Math.abs(u[0]) < 0.9 ? [1,0,0] : [0,1,0];
  const v = norm(cross(u, tmp));
  const w = cross(u, v);
  const verts: [number,number,number][] = [];
  const faces: [number,number,number][] = [];

  const rings: [[number,number,number], number][] = [[p0, r0], [p1, r1]];
  for (const [c, r] of rings) {
    for (let n = 0; n < nseg; n++) {
      const t = (2 * Math.PI * n) / nseg;
      verts.push([
        c[0] + r * (Math.cos(t) * v[0] + Math.sin(t) * w[0]),
        c[1] + r * (Math.cos(t) * v[1] + Math.sin(t) * w[1]),
        c[2] + r * (Math.cos(t) * v[2] + Math.sin(t) * w[2]),
      ]);
    }
  }
  for (let i = 0; i < nseg; i++) {
    const j = (i + 1) % nseg;
    faces.push([i, j, nseg + i]);
    faces.push([j, nseg + j, nseg + i]);
  }
  verts.push(p0); verts.push(p1);
  const c0 = verts.length - 2, c1 = verts.length - 1;
  for (let i = 0; i < nseg; i++) {
    const j = (i + 1) % nseg;
    faces.push([c0, j, i]);
    faces.push([c1, nseg + i, nseg + j]);
  }
  const x: number[] = [], y: number[] = [], z: number[] = [];
  for (const vt of verts) { x.push(vt[0]); y.push(vt[1]); z.push(vt[2]); }
  const ii: number[] = [], jj: number[] = [], kk: number[] = [];
  for (const [a, b, c] of faces) { ii.push(a); jj.push(b); kk.push(c); }
  return { x, y, z, i: ii, j: jj, k: kk };
}

function mergeMeshes(parts: PlotlyMesh[]): PlotlyMesh {
  const x: number[] = [], y: number[] = [], z: number[] = [];
  const ii: number[] = [], jj: number[] = [], kk: number[] = [];
  let off = 0;
  for (const p of parts) {
    x.push(...p.x); y.push(...p.y); z.push(...p.z);
    for (let n = 0; n < p.i.length; n++) {
      ii.push(p.i[n] + off); jj.push(p.j[n] + off); kk.push(p.k[n] + off);
    }
    off += p.x.length;
  }
  return { x, y, z, i: ii, j: jj, k: kk };
}

/** Build bat mesh from the hands position and bat centroid target. */
export function buildBatMesh(
  hands: [number, number, number],
  target: [number, number, number],
): PlotlyMesh {
  const diff: [number,number,number] = [target[0]-hands[0], target[1]-hands[1], target[2]-hands[2]];
  const u = norm(diff);
  const knob = add(hands, u, -2);
  const end = add(knob, u, 34);
  const mid1 = add(knob, u, 12);
  const mid2 = add(knob, u, 24);
  return mergeMeshes([
    capsule(knob, mid1, 0.6, 0.55),
    capsule(mid1, mid2, 0.55, 1.1),
    capsule(mid2, end, 1.1, 1.3),
  ]);
}


// ── Stance at contact (Savant batting-stance data; table hhps_stance) ────────────────────────

export interface StanceRow {
  mlbam: number;
  season: number;
  side: "L" | "R";
  period: string;               // "S" whole season, "M04".."M10" month
  pitch_hand: "A" | "R" | "L";
  stance_depth: number | null;  // in behind the front of the plate = the strike-zone plane's distance out front of him
  stance_off_plate: number | null;
  contact_ball_depth: number | null;
  foot_sep0: number | null; foot_sep1: number | null; foot_sep2: number | null;       // stance / release / contact, inches
  foot_angle0: number | null; foot_angle1: number | null; foot_angle2: number | null; // degrees, - closed / + open
  stride: number | null;
  contact_depth: number | null;
  x_shift: number | null;
  raw?: Record<string, number> | null;  // Savant's averaged toe/heel coordinates in feet (avg_<foot><part>_<x|y><0|1|2>)
}

const STANCE_COLS =
  "mlbam,season,side,period,pitch_hand,stance_depth,stance_off_plate,contact_ball_depth," +
  "foot_sep0,foot_sep1,foot_sep2,foot_angle0,foot_angle1,foot_angle2,stride,contact_depth,x_shift";

async function stanceQuery(supabaseUrl: string, anonKey: string, filter: string, cols = STANCE_COLS): Promise<StanceRow[]> {
  const res = await fetch(`${supabaseUrl}/rest/v1/hhps_stance?${filter}&select=${cols}`, {
    headers: { apikey: anonKey },
  });
  if (!res.ok) return [];
  return (await res.json()) as StanceRow[];
}

/** Every stance row (season, months, vs-hand) for one hitter and season, including the raw foot coordinates. */
export function fetchStance(supabaseUrl: string, anonKey: string, mlbam: number, season: number) {
  return stanceQuery(supabaseUrl, anonKey, `mlbam=eq.${mlbam}&season=eq.${season}`, `${STANCE_COLS},raw`);
}

/** All hitters' whole-season, all-pitcher rows, for league medians. */
export function fetchLeagueStance(supabaseUrl: string, anonKey: string, season: number) {
  return stanceQuery(supabaseUrl, anonKey, `season=eq.${season}&period=eq.S&pitch_hand=eq.A&limit=2000`);
}

export type StanceMedians = Partial<Record<keyof StanceRow, number>>;

export function stanceMedians(rows: StanceRow[]): StanceMedians {
  const out: StanceMedians = {};
  const keys: (keyof StanceRow)[] = [
    "stance_depth", "stance_off_plate", "contact_depth", "stride",
    "foot_sep0", "foot_sep1", "foot_sep2", "foot_angle0", "foot_angle1", "foot_angle2",
  ];
  for (const k of keys) {
    const v = rows.map((r) => r[k] as number | null).filter((x): x is number => typeof x === "number").sort((a, b) => a - b);
    if (v.length) out[k] = v[Math.floor(v.length / 2)];
  }
  return out;
}

/** Best whole-season row for a bat side and split (vs-hand row if the split is by hand, else all pitchers). */
export function pickStance(rows: StanceRow[], side: "L" | "R" | undefined, splitCode: string): StanceRow | undefined {
  const hand = splitCode[0] === "R" || splitCode[0] === "L" ? splitCode[0] : "A";
  const season = rows.filter((r) => r.period === "S" && (!side || r.side === side));
  return season.find((r) => r.pitch_hand === hand) ?? season.find((r) => r.pitch_hand === "A") ?? rows.find((r) => r.period === "S");
}
