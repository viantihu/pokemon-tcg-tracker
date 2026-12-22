/**
 * UIL-110 — the BugDrop feedback widget. Off unless NEXT_PUBLIC_FEEDBACK_REPO names a repository; never this
 * app's own repository (screenshots can show a collection). The root layout is rendered for real (fonts
 * stubbed), so the wiring is checked and not only the helper.
 */
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BUGDROP_SRC, feedbackRepo } from "@/lib/feedback";

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "font-sans" }),
  Geist_Mono: () => ({ variable: "font-mono" }),
}));

async function renderPage(repo: string | undefined) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_FEEDBACK_REPO", repo as string);
  const mod = await import("@/app/layout");
  const Layout = mod.default as (props: { children: ReactElement }) => ReactElement;
  return renderToStaticMarkup(Layout({ children: createElement("main", { id: "page" }, "page") }));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("UIL-110 · feedback widget", () => {
  it("unset or blank: no widget", async () => {
    for (const v of [undefined, "", "   "]) {
      expect(await renderPage(v)).not.toContain(BUGDROP_SRC);
    }
  });

  it("set: one synchronous script pointed at that repository", async () => {
    const html = await renderPage("viantihu/tcg-feedback-testing");
    expect(html).toContain(
      `<script src="${BUGDROP_SRC}" data-repo="viantihu/tcg-feedback-testing"`,
    );
    expect(html.split(BUGDROP_SRC)).toHaveLength(2);
    const tag = html.slice(html.indexOf("<script"), html.indexOf("</script>"));
    expect(tag).not.toMatch(/\basync\b|\bdefer\b/);
  });

  it("after the page, so it never sits above the content", async () => {
    const html = await renderPage("viantihu/tcg-feedback-testing");
    expect(html.indexOf(BUGDROP_SRC)).toBeGreaterThan(html.indexOf('id="page"'));
  });

  it("never this app's own repository, in any case", () => {
    expect(feedbackRepo("viantihu/pokemon-tcg-tracker")).toBeNull();
    expect(feedbackRepo("Viantihu/Pokemon-TCG-Tracker")).toBeNull();
  });

  it("anything not shaped owner/name is off, not passed through", () => {
    for (const v of [
      "tcg-feedback",
      "https://github.com/a/b",
      "a/b/c",
      'a/b" onload="x',
      "/b",
      "a/",
    ]) {
      expect(feedbackRepo(v)).toBeNull();
    }
    expect(feedbackRepo("  viantihu/tcg-feedback  ")).toBe("viantihu/tcg-feedback");
  });
});
