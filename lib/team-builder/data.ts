// Loads the Team Builder snapshot. The daily refresh commits it to public/data/team-builder on
// main, and the page reads that commit straight from GitHub (public repo; GitHub's copy updates
// within about 5 minutes), so new data doesn't need a Vercel redeploy. A redeploy would throw
// away every cached page on the site, which was costly (Dec 2026). If GitHub can't be reached,
// the copy built into the site (the same files as of the last deploy) is the fallback.
// scripts/vercel-ignore.sh skips the build for these data-only commits.

const DATA = 'https://raw.githubusercontent.com/willybeanes/baseball-hopper/main/public/data/team-builder'
const LOCAL_DATA = '/data/team-builder'

export async function loadJson<T>(path: string): Promise<T> {
  try {
    const r = await fetch(`${DATA}/${path}`, { signal: AbortSignal.timeout(5000) })
    if (r.ok) return (await r.json()) as T
  } catch {
    // fall through to the built-in copy
  }
  const r = await fetch(`${LOCAL_DATA}/${path}`)
  if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return (await r.json()) as T
}
