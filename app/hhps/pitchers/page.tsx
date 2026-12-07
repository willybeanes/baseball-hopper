import type { Metadata } from "next";

import { Suspense } from "react";

import HHPSClientShell from "@/components/hhps/HHPSClientShell";

export const metadata: Metadata = {
  title: "3D Pitch Explorer — Baseball Hopper",
  description:
    "3D map of where each pitcher's pitches get hit hard, barreled, hit softly or swung through, in the space around the hitter's body.",
};

// A static page: the address-bar settings and the leaderboard are read in the browser
// (HHPSClientShell, /api/hhps-leaderboard), so a visit runs no function and Vercel's CDN serves it.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export default function HHPSPitchersPage() {
  return (
    <Suspense>
      <HHPSClientShell side="pitcher" supabaseUrl={SUPABASE_URL} />
    </Suspense>
  );
}
