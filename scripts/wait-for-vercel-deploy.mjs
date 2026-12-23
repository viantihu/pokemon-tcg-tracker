/**
 * Wait until Vercel has published THIS commit, so deploy.yml's smoke checks the new build, not the last one.
 *
 * Vercel's Git integration builds the app in parallel with this workflow and reports each build as a commit
 * status named "Vercel" on the commit's SHA, for Production (main) and Preview (develop) alike. Until that
 * status is `success`, the environment's URL may still serve the previous build, and a check that passes
 * against it proves nothing about this one. That gap let a green smoke stand beside a broken build before.
 *
 * This used to read GitHub deployments created by `vercel[bot]`. Vercel makes one for a Preview build but made
 * none for the first Production release (63d5c06), so smoke timed out there beside a live, healthy build.
 *
 *   GITHUB_TOKEN=… GITHUB_REPOSITORY=owner/repo SHA=<commit> [TIMEOUT_S=900] node scripts/wait-for-vercel-deploy.mjs
 */

const POLL_MS = 20_000;

/** The commit status Vercel's Git integration writes. */
const VERCEL_CONTEXT = "Vercel";

/**
 * The state of Vercel's build for a commit, from the commit's latest statuses (one per context): `ready` once
 * Vercel's own status is `success`, `failed` when it is `failure` or `error`, `pending` otherwise (not
 * reported yet, or still building). Any other context is ignored, whatever it says.
 */
export function vercelState(statuses) {
  const state = statuses.find((s) => s.context === VERCEL_CONTEXT)?.state;
  if (state === "success") return "ready";
  if (state === "failure" || state === "error") return "failed";
  return "pending";
}

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`GitHub API ${path.split("?")[0]} returned HTTP ${res.status}`);
  return res.json();
}

/** GitHub's combined status: the latest status of each context on the commit. */
async function latestStatuses(repo, sha) {
  return (await gh(`/repos/${repo}/commits/${sha}/status?per_page=100`)).statuses;
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const sha = process.env.SHA;
  if (!repo || !sha || !process.env.GITHUB_TOKEN) {
    throw new Error("GITHUB_TOKEN, GITHUB_REPOSITORY and SHA must be set");
  }
  const deadline = Date.now() + Number(process.env.TIMEOUT_S ?? 900) * 1000;
  for (;;) {
    const state = vercelState(await latestStatuses(repo, sha));
    console.log(`Vercel build for ${sha.slice(0, 7)}: ${state}`);
    if (state === "ready") return;
    if (state === "failed")
      throw new Error(`Vercel's build for ${sha.slice(0, 7)} failed, so nothing new is serving`);
    if (Date.now() + POLL_MS > deadline) {
      throw new Error(
        `Vercel reported no ready build for ${sha.slice(0, 7)} in time, so a smoke check would test the ` +
          `previous build. Check the Vercel dashboard for this commit.`,
      );
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

const invokedDirectly =
  process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (invokedDirectly) {
  main().catch((error) => {
    console.log(`::error::${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
}
