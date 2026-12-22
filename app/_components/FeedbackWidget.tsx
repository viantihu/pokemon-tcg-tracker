/**
 * BugDrop's "report a problem" button (UIL-110), rendered by the root layout. Nothing renders unless
 * `NEXT_PUBLIC_FEEDBACK_REPO` is set (lib/feedback.ts).
 *
 * A plain synchronous <script>, exactly as BugDrop documents it, and not next/script: BugDrop says not to
 * load it async or deferred, because it reads its data-* settings as it loads, and next/script injects
 * every script after the page has loaded.
 */

import { BUGDROP_SRC } from "@/lib/feedback";

export function FeedbackWidget({ repo }: { repo: string | null }) {
  if (!repo) return null;
  return (
    // eslint-disable-next-line @next/next/no-sync-scripts -- BugDrop requires synchronous loading (see above).
    <script src={BUGDROP_SRC} data-repo={repo} data-theme="light" data-color="#6d7b3c" />
  );
}
