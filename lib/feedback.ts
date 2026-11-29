/**
 * The in-app feedback widget (UIL-110): BugDrop, which files a user's report as a GitHub issue.
 *
 * Off unless `NEXT_PUBLIC_FEEDBACK_REPO` names a repository ("owner/name"). Each Vercel environment points at
 * its own private feedback repository (docs/go-live-runbook.md A10), so a Testing report never lands in
 * Production's. This app's own repository is refused: screenshots can show a user's collection.
 */

export const BUGDROP_SRC = "https://bugdrop.neonwatty.workers.dev/widget.js";

/** The app's own code repository. Never a feedback target. */
const APP_REPO = "viantihu/pokemon-tcg-tracker";

const REPO_SHAPE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

/** The repository reports go to, or null when the widget is off. */
export function feedbackRepo(value: string | undefined): string | null {
  const repo = value?.trim() ?? "";
  if (!REPO_SHAPE.test(repo)) return null;
  if (repo.toLowerCase() === APP_REPO) return null;
  return repo;
}
