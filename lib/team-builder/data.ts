// Loads the Team Builder snapshot from the copy built into the site (public/data/team-builder).
// The daily refresh commits it, and that commit redeploys the site (scripts/vercel-ignore.sh).
// Until 2026-11 the page read it from Supabase Storage first, so new data didn't need a redeploy;
// that stopped working when the Supabase project was restricted over its storage quota.

const DATA = '/data/team-builder'

export async function loadJson<T>(path: string): Promise<T> {
  const r = await fetch(`${DATA}/${path}`)
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return (await r.json()) as T
}
