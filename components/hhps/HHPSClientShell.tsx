"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { SEASONS, parseGames, type Games, type HHPSLeaderboardRow, type Season, type Side } from "@/lib/hhps";

const loading = (
  <div className="flex items-center justify-center h-64 text-[var(--dim)] text-sm">
    Loading explorer…
  </div>
);

const HHPSExplorer = dynamic(() => import("./HHPSExplorer"), {
  ssr: false,
  loading: () => loading,
});

type Hand = "all" | "R" | "L" | "F" | "B" | "O" | "RF" | "LF" | "RB" | "LB" | "RO" | "LO";
const num = (v: string | null) => (v && Number.isFinite(Number(v)) ? Number(v) : undefined);

/**
 * Reads the explorer's settings from the address bar and loads the leaderboard for the chosen
 * season and games from /api/hhps-leaderboard (cached at Vercel's CDN), so the page itself stays
 * static: a visit no longer runs a function or carries the ~1 MB leaderboard in its HTML.
 * Switching season or games updates the address bar, and this loads the matching leaderboard.
 */
export default function HHPSClientShell({ side = "hitter", supabaseUrl }: { side?: Side; supabaseUrl: string }) {
  const params = useSearchParams();
  const seasonParam = Number(params.get("season"));
  const season: Season = (SEASONS as readonly number[]).includes(seasonParam) ? (seasonParam as Season) : SEASONS[0];
  const games: Games = parseGames(params.get("games") ?? undefined);

  // The leaderboard and the season/games it belongs to: the explorer gets them together, so it never
  // sees a season paired with another season's rows. Until a switch loads, the previous one stays up.
  const [loaded, setLoaded] = useState<{ rows: HHPSLeaderboardRow[]; season: Season; games: Games } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const q = new URLSearchParams({ side, season: String(season), games });
    fetch(`/api/hhps-leaderboard?${q}`)
      .then((r) => (r.ok ? (r.json() as Promise<HHPSLeaderboardRow[]>) : []))
      .catch(() => [] as HHPSLeaderboardRow[])
      .then((rows) => {
        if (!cancelled) setLoaded({ rows, season, games });
      });
    return () => {
      cancelled = true;
    };
  }, [side, season, games]);

  if (!loaded) return loading;
  return (
    <HHPSExplorer
      side={side}
      leaderboard={loaded.rows}
      season={loaded.season}
      games={loaded.games}
      supabaseUrl={supabaseUrl}
      initialWhiff={params.get("whiff") === "1"}
      initialWthr={num(params.get("wthr"))}
      initialView={params.get("view") === "circles" ? "circles" : "cubes"}
      initialThr={num(params.get("thr"))}
      initialPlayer={num(params.get("player"))}
      initialOutcome={(params.get("outcome") as "hard" | "barrel" | "whiff" | "soft" | null) ?? "hard"}
      initialPaths={params.get("paths") === "1"}
      initialTypes={params.get("types") ?? undefined}
      initialRes={params.get("res") ?? undefined}
      initialMode={(params.get("mode") as "contact" | "swing" | null) ?? "contact"}
      initialHand={(params.get("hand") as Hand | null) ?? "all"}
    />
  );
}
