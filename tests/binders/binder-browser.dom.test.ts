// @vitest-environment jsdom
/**
 * The binder browser (approved mockup, 2026-11-29) in a DOM: each card row has its computed page · pocket, an
 * enlargeable thumbnail, and the SAME Remove button every other screen uses; the sort is saved to the binder and
 * re-orders both halves; search narrows the list; a half holding more than it can says so.
 */
import { createElement } from "react";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BrowseInput, BrowseShelvedCopy } from "@/lib/surfaces/binder-browse";

const saveBinderSort = vi.fn();
const moveFromBinder = vi.fn();
const waitingCopyFor = vi.fn();
const removeCopy = vi.fn();
const lookupAnswer = vi.fn();
const lookupMoveOptions = vi.fn();
vi.mock("@/app/(ui)/binders/browse-actions", () => ({
  saveBinderSort: (...a: unknown[]) => saveBinderSort(...a),
  moveFromBinder: (...a: unknown[]) => moveFromBinder(...a),
  waitingCopyFor: (...a: unknown[]) => waitingCopyFor(...a),
  loadBinderBrowse: vi.fn(),
}));
vi.mock("@/app/(ui)/look/actions", () => ({
  removeCopy: (...a: unknown[]) => removeCopy(...a),
  lookupAnswer: (...a: unknown[]) => lookupAnswer(...a),
  lookupMoveOptions: (...a: unknown[]) => lookupMoveOptions(...a),
  moveFromLookup: vi.fn(),
  searchCatalog: vi.fn(),
}));
vi.mock("@/app/(ui)/backfill/actions", () => ({ searchWaiting: vi.fn(async () => []) }));
vi.mock("@/app/(ui)/_components/line-popup-actions", () => ({ lineModelAction: vi.fn() }));

const { BinderBrowser } = await import("@/app/(ui)/binders/BinderBrowser");

let n = 0;
function card(name: string, over: Partial<BrowseShelvedCopy> = {}): BrowseShelvedCopy {
  n++;
  return {
    copyId: `copy-${name}`,
    tcgdexId: `sv1-${n}`,
    name,
    dexId: null,
    setId: "sv1",
    setName: "Scarlet & Violet",
    releaseDate: "2023-03-31",
    localId: String(n),
    setCardCountOfficial: null,
    variant: "normal",
    imageUrl: "https://assets.example/sv1/" + n,
    addedAt: "2026-01-01T00:00:00Z",
    half: "front",
    band: "red",
    ...over,
  };
}

function input(over: Partial<BrowseInput> = {}): BrowseInput {
  return {
    binder: { id: "b1", name: "Binder 1", pages: 2, pocketsPerPage: 9, backHalfStartPage: 2 },
    bandOrder: ["red", "orange"],
    sort: "alpha",
    shelved: [
      card("Vulpix", { dexId: 37 }),
      card("Charmander", { dexId: 4 }),
      card("Machop", { band: "orange", dexId: 66 }),
    ],
    lines: [],
    blocks: [],
    ...over,
  };
}
const BANDS = [
  { key: "red", display: "Red" },
  { key: "orange", display: "Orange" },
];

const rowNames = () =>
  [...document.querySelectorAll(".bb-row:not(.bb-line) .nm")].map((e) => e.textContent?.trim());

beforeEach(() => {
  for (const f of [
    saveBinderSort,
    moveFromBinder,
    waitingCopyFor,
    removeCopy,
    lookupAnswer,
    lookupMoveOptions,
  ])
    f.mockReset();
});
afterEach(cleanup);

describe("binder browser · list", () => {
  it("lists every card in band order, with its page · pocket, an enlargeable thumbnail, Move and Remove", () => {
    render(createElement(BinderBrowser, { input: input(), bands: BANDS, onChanged: vi.fn() }));
    expect(rowNames()).toEqual(["Charmander", "Vulpix", "Machop"]);
    const rows = [...document.querySelectorAll(".bb-row:not(.bb-line)")] as HTMLElement[];
    expect(rows[0].textContent).toContain("PG 1 · 1");
    expect(rows[2].textContent).toContain("PG 1 · 3");
    for (const r of rows) {
      expect(within(r).getByRole("button", { name: /^Enlarge / })).toBeTruthy();
      expect(within(r).getByRole("button", { name: /Move/ })).toBeTruthy();
      expect(within(r).getByRole("button", { name: /^Remove / })).toBeTruthy();
    }
  });

  it("changing the sort saves it to the binder and re-orders at once", async () => {
    saveBinderSort.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    render(createElement(BinderBrowser, { input: input(), bands: BANDS, onChanged: vi.fn() }));
    await user.selectOptions(screen.getByRole("combobox"), "dex");
    expect(saveBinderSort).toHaveBeenCalledWith("b1", "dex");
    // Inside red: Charmander (4) before Vulpix (37). Bands keep their rainbow order.
    expect(rowNames()).toEqual(["Charmander", "Vulpix", "Machop"]);
    await user.selectOptions(screen.getByRole("combobox"), "new");
    expect(saveBinderSort).toHaveBeenLastCalledWith("b1", "new");
  });

  it("a sort that does not save is put back, and says so", async () => {
    saveBinderSort.mockResolvedValue({ ok: false, error: "permission denied" });
    const user = userEvent.setup();
    render(createElement(BinderBrowser, { input: input(), bands: BANDS, onChanged: vi.fn() }));
    await user.selectOptions(screen.getByRole("combobox"), "dex");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Could not save the sort"),
    );
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("alpha");
  });

  it("Remove is the shared two-tap Remove, then the binder is read again", async () => {
    removeCopy.mockResolvedValue({ ok: true, lookup: null });
    const onChanged = vi.fn(async () => {});
    const user = userEvent.setup();
    render(createElement(BinderBrowser, { input: input(), bands: BANDS, onChanged }));
    await user.click(screen.getByRole("button", { name: "Remove Vulpix" }));
    expect(removeCopy).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Yes, remove" }));
    expect(removeCopy).toHaveBeenCalledWith("copy-Vulpix");
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });

  it("search narrows the list and counts the matches", async () => {
    const user = userEvent.setup();
    render(createElement(BinderBrowser, { input: input(), bands: BANDS, onChanged: vi.fn() }));
    await user.type(screen.getByRole("searchbox"), "char");
    expect(rowNames()).toEqual(["Charmander"]);
    expect(document.body.textContent).toContain("1 match");
  });

  it("a half holding more than it can says by how much, and marks the extra cards OVER", () => {
    const many = Array.from({ length: 11 }, (_, i) => card(`Card ${String(i).padStart(2, "0")}`));
    render(
      createElement(BinderBrowser, {
        input: input({ shelved: many }),
        bands: BANDS,
        onChanged: vi.fn(),
      }),
    );
    expect(document.body.textContent).toContain("2 more than fit");
    expect(document.querySelectorAll(".bb-tag.bb-overt")).toHaveLength(2);
  });
});

describe("binder browser · pages", () => {
  it("shows the page as a 3×3, and a tapped pocket offers Move and Remove", async () => {
    const user = userEvent.setup();
    render(createElement(BinderBrowser, { input: input(), bands: BANDS, onChanged: vi.fn() }));
    await user.click(screen.getByRole("button", { name: "Pages" }));
    const pockets = document.querySelectorAll(".bb-page .bb-pk");
    expect(pockets.length).toBe(18); // two pages of nine
    await user.click(screen.getByRole("button", { name: /Charmander/ }));
    const sheet = screen.getByRole("dialog", { name: "Charmander" });
    expect(within(sheet).getByRole("button", { name: /Move/ })).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "Remove Charmander" })).toBeTruthy();
  });
});
