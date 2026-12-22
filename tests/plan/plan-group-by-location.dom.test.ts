// @vitest-environment jsdom
/**
 * Issue #492 — "Group by: Location" through the REAL Haul Plan screen: the toggle regroups the worklist under place
 * headings, the card in her hand stays in her hand, and the choice is remembered on the next visit.
 */
import { createElement } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  DraftCard,
  DraftPayloadItem,
  LookupCard,
  RunPlanResult,
} from "@/app/(ui)/plan/plan-types";
import { PlanScreen } from "@/app/(ui)/plan/PlanScreen";
import { groupPlan } from "@/lib/plan/group";
import type { PlanActionKind, PlanItem } from "@/lib/plan";
import { GROUP_BY_KEY } from "@/app/(ui)/plan/location";

const ACTION: Record<string, PlanActionKind> = { Abra: "FRONT", Kadabra: "BULK", Machop: "FRONT" };

function route(payload: DraftPayloadItem[]): RunPlanResult {
  const items: PlanItem[] = payload.map((d) => {
    const name = d.tcgdexId.split("-")[1];
    return {
      incomingId: d.id,
      tcgdexId: d.tcgdexId,
      name,
      setId: "sv09",
      localId: "017",
      imageUrl: null,
      variant: d.variant,
      stage: "Basic",
      isBasic: true,
      bandKey: "orange",
      action: ACTION[name],
      destination: ACTION[name] === "BULK" ? "Bulk box" : "KB-001 · Front · Orange",
      reason: "",
      needsDecision: false,
    };
  });
  const groups = groupPlan(items, ["orange"]);
  return {
    groups,
    bands: groups.map((g) => ({ key: g.bandKey, count: g.count })),
    summary: { total: items.length, decisions: 0, byAction: {} },
    orderedBandKeys: ["orange"],
  };
}

vi.mock("@/app/(ui)/plan/actions", () => ({
  shelveCardAction: vi.fn(),
  getMoveOptions: vi.fn(async () => ({ binders: [], collectionsByBinder: {}, bands: [] })),
  getLineJoinOptions: vi.fn(async () => null),
  loadPendingPlacementDraft: vi.fn(async () => []),
  loadArrivals: vi.fn(async () => []),
  lookupCatalog: vi.fn(async () => []),
  refreshSpotlightAction: vi.fn(async () => ({ ok: false, error: "not used" })),
  runHaulPlan: vi.fn(async (p: DraftPayloadItem[]) => route(p)),
  planStateStamp: vi.fn(async () => "stamp-routed"),
}));
vi.mock("@/app/(ui)/look/actions", () => ({ removeCopy: vi.fn() }));

const card = (name: string): LookupCard => ({
  tcgdexId: `sv09-${name}`,
  name,
  setId: "sv09",
  setName: "Journey Together",
  localId: "017",
  setCardCountOfficial: 159,
  stage: "Basic",
  types: ["Fighting"],
  category: "Pokemon",
  trainerType: null,
  cardClass: "standard",
  imageUrl: null,
  variants: ["normal"],
});
const waiting = (name: string): DraftCard => ({
  id: `id-${name}`,
  existingCopyId: `id-${name}`,
  card: card(name),
  variant: "normal",
});
const HAUL = ["Abra", "Kadabra", "Machop"].map(waiting);

const places = () => [...document.querySelectorAll(".placehead .nm")].map((e) => e.textContent);
const spotlightName = () => document.querySelector(".spot .nm")?.textContent ?? "";

async function mount() {
  const user = userEvent.setup();
  render(createElement(PlanScreen, { stateStamp: "s", initialPending: HAUL }));
  await screen.findAllByText("Abra");
  return user;
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

describe("#492 · Group by location", () => {
  it("regroups under place headings and keeps the same card in the spotlight", async () => {
    const user = await mount();
    expect(places()).toEqual([]);
    // Colour order: A–Z within Orange. Put Kadabra (bulk) in her hand.
    await user.click(screen.getAllByText("Kadabra")[0]);
    expect(spotlightName()).toBe("Kadabra");

    await user.click(screen.getByRole("button", { name: "Location" }));
    expect(places()).toEqual(["FRONT HALF", "BULK"]);
    expect(screen.getByRole("button", { name: "Location" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(spotlightName()).toBe("Kadabra"); // not whichever card now sits at its old index
    expect(window.localStorage.getItem(GROUP_BY_KEY)).toBe("location");

    await user.click(screen.getByRole("button", { name: "Colour" }));
    expect(places()).toEqual([]);
    expect(spotlightName()).toBe("Kadabra");
  });

  it("is sticky: the next visit opens grouped the way she left it", async () => {
    window.localStorage.setItem(GROUP_BY_KEY, "location");
    await mount();
    expect(places()).toEqual(["FRONT HALF", "BULK"]);
  });
});
