/**
 * Issue #492 — group the Haul Plan by location, the pure half (app/(ui)/plan/location.ts): which place a card goes
 * to, and the worklist order that grouping gives (place → band → basics / non-basics → A–Z).
 */
import { describe, expect, it } from "vitest";
import { groupPlan } from "@/lib/plan/group";
import type { PlanActionKind, PlanItem } from "@/lib/plan";
import { flattenSections, locationOf, planSections } from "@/app/(ui)/plan/location";

const item = (name: string, bandKey: string, action: PlanActionKind, isBasic = true): PlanItem => ({
  incomingId: `id-${name}`,
  tcgdexId: `sv09-${name}`,
  name,
  setId: "sv09",
  localId: "001",
  imageUrl: null,
  variant: "normal",
  stage: isBasic ? "Basic" : "Stage1",
  isBasic,
  bandKey,
  action,
  destination: "",
  reason: "",
  needsDecision: false,
});

const ITEMS = [
  item("Charmander", "red", "FRONT"),
  item("Charmeleon", "red", "FILL", false),
  item("Vulpix", "red", "BULK"),
  item("Squirtle", "blue", "FRONT"),
  item("Wartortle", "blue", "NEWLINE", false),
  item("Pikachu ex", "yellow", "SPEC"),
  item("Blastoise", "blue", "SWAP", false),
];
const GROUPS = groupPlan(ITEMS, ["red", "yellow", "blue", "pink"]);
const names = (xs: PlanItem[]) => xs.map((x) => x.name);

describe("#492 · where a card goes", () => {
  it("reads the plan's action", () => {
    expect(ITEMS.map((it) => locationOf(it))).toEqual([
      "front",
      "back",
      "bulk",
      "front",
      "back",
      "specialty",
      "back",
    ]);
  });

  it("follows her Move override over the plan's action", () => {
    const front = ITEMS[0];
    expect(locationOf(front, { kind: "bulk" })).toBe("bulk");
    expect(locationOf(front, { kind: "shelf", binderId: "b", half: "back", band: "red" })).toBe(
      "back",
    );
    expect(locationOf(front, { kind: "collection", binderId: "b", collectionId: "c" })).toBe(
      "specialty",
    );
    expect(locationOf(ITEMS[1], { kind: "block", lineId: "l", slotId: "s", binderId: "b" })).toBe(
      "back",
    );
  });
});

describe("#492 · the worklist grouped", () => {
  it("by colour is the plan exactly as routed, empty bands kept", () => {
    const sections = planSections(GROUPS, "colour");
    expect(sections).toHaveLength(1);
    expect(sections[0].location).toBeNull();
    expect(sections[0].groups.map((g) => g.foldKey)).toEqual(["red", "yellow", "blue", "pink"]);
    expect(names(flattenSections(sections))).toEqual(
      names(GROUPS.flatMap((g) => g.subgroups.flatMap((s) => s.rows))),
    );
  });

  it("by location puts each place first, band order inside it, and drops empty places and bands", () => {
    const sections = planSections(GROUPS, "location");
    expect(sections.map((s) => [s.location, s.count])).toEqual([
      ["front", 2],
      ["back", 3],
      ["bulk", 1],
      ["specialty", 1],
    ]);
    expect(sections[1].groups.map((g) => g.foldKey)).toEqual(["back|red", "back|blue"]);
    expect(names(flattenSections(sections))).toEqual([
      "Charmander",
      "Squirtle",
      "Charmeleon",
      "Blastoise",
      "Wartortle",
      "Vulpix",
      "Pikachu ex",
    ]);
  });

  it("moves a card she overrode to the place she picked", () => {
    const sections = planSections(GROUPS, "location", { "id-Charmander": { kind: "bulk" } });
    expect(
      names(
        sections
          .find((s) => s.location === "bulk")!
          .groups.flatMap((g) => g.subgroups.flatMap((s) => s.rows)),
      ),
    ).toEqual(["Charmander", "Vulpix"]);
  });
});
