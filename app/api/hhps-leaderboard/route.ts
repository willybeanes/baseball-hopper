import { NextRequest, NextResponse } from "next/server";

import { SEASONS, parseGames, type Season } from "@/lib/hhps";
import { getHhpsLeaderboard } from "@/lib/hhpsLeaderboard";

// The 3D Swing / Pitch Explorer leaderboard for one side, season and set of games (~1 MB, every
// split). The pages used to build it into the HTML on every visit, which ran a function and re-sent
// the whole leaderboard each time (Vercel Fast Origin Transfer). Served from here, Vercel's CDN keeps
// one copy of each of the few combinations for a week; it only changes when the Swing+ job runs.
const CACHE = "public, s-maxage=604800, stale-while-revalidate=86400"; // OFFSEASON: s-maxage=86400 during the season

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const side = q.get("side") === "pitcher" ? "pitcher" : "hitter";
  const season = Number(q.get("season"));
  if (!(SEASONS as readonly number[]).includes(season)) {
    return NextResponse.json({ error: "Unknown season" }, { status: 400 });
  }
  const games = parseGames(q.get("games") ?? undefined);

  const rows = await getHhpsLeaderboard(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    side,
    season as Season,
    games,
  );
  // An empty answer is a failure or a season with no maps yet: don't keep it for a week.
  return NextResponse.json(rows, {
    headers: { "Cache-Control": rows.length ? CACHE : "public, s-maxage=300" },
  });
}
