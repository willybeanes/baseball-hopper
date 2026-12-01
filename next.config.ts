import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Old shared links on the vercel.app domain → custom domain.
      // /api is left alone so the cron and any external callers keep working.
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "baseball-hopper.vercel.app" }],
        destination: "https://baseballhopper.com/:path",
        permanent: true,
      },
      // /xr embeds the xR bot's page from GitHub Pages directly; old /xr-app links go there too.
      {
        source: "/xr-app",
        destination: "https://willybeanes.github.io/xr-philosophy/app.html",
        permanent: false,
      },
    ];
  },
  // Lockout (Dec 2026): MLB pulls current players' photos from its sites, so headshots are served
  // from our saved copies in public/headshots. Anyone not saved there falls through to MLB's own
  // image. To switch back after the lockout, point the headshot helpers at MLB again and delete
  // public/headshots and this block.
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: [
        {
          source: "/headshots/60/:id(\\d+).png",
          destination: "https://content.mlb.com/images/headshots/current/60x60/:id.png",
        },
        {
          source: "/headshots/:id(\\d+).png",
          // (No colons allowed in the destination path, so this skips MLB's q_auto and silhouette options.)
          destination: "https://img.mlbstatic.com/mlb-photos/image/upload/w_213/v1/people/:id/headshot/67/current",
        },
      ],
    };
  },
};

export default nextConfig;
