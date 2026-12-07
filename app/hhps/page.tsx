import type { Metadata } from "next";

import { Suspense } from "react";

import HHPSClientShell from "@/components/hhps/HHPSClientShell";

export const metadata: Metadata = {
  title: "3D Swing Explorer — Baseball Hopper",
  description:
    "3D map of where each hitter makes hard contact and barrels — the pockets of space around his body where a swing turns into damage.",
};

// A static page: the address-bar settings and the leaderboard are read in the browser
// (HHPSClientShell, /api/hhps-leaderboard), so a visit runs no function and Vercel's CDN serves it.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export default function HHPSPage() {
  return (
    <Suspense>
      <HHPSClientShell supabaseUrl={SUPABASE_URL} />
    </Suspense>
  );
}
