/**
 * Group the Haul Plan by WHERE a card goes (issue #492): front half, back half, bulk, specialty.
 *
 * The plan's own order is colour band → basics / non-basics → A–Z (lib/plan/group.ts), which mirrors how she
 * sorts a stack. Grouped by location, that same order runs INSIDE each place, so she works one binder half (or the
 * bulk box) to the end before picking up the next, instead of switching binders card by card.
 *
 * A card's location is her Move override when she set one (UIL-037), else the plan's own action — the same
 * source the row's chip reads (`displayFor`), so a card never sits under one place while its chip names another.
 *
 * Pure: no I/O, no React. The worklist, the spotlight cursor and the step-through all walk `flattenSections`, so
 * the list on screen and the order "Done → next" follows cannot disagree.
 */

import type { MoveDestination } from "@/lib/line/types";
import type { PlanBandGroup, PlanItem } from "@/lib/plan";

/** How the worklist is grouped. "colour" is the plan's own order; "location" puts where-it-goes first. */
export type PlanGroupBy = "colour" | "location";

export type PlanLocation = "front" | "back" | "bulk" | "specialty";

/** Work order of the places, as the issue names them. */
export const LOCATION_ORDER: readonly PlanLocation[] = ["front", "back", "bulk", "specialty"];

export const LOCATION_LABEL: Record<PlanLocation, string> = {
  front: "FRONT HALF",
  back: "BACK HALF · LINES",
  bulk: "BULK",
  specialty: "SPECIALTY",
};

/** Where a card goes: her override when set, else the plan's action. */
export function locationOf(item: PlanItem, override?: MoveDestination): PlanLocation {
  if (override) {
    switch (override.kind) {
      case "shelf":
        return override.half === "back" ? "back" : "front";
      case "block":
        return "back";
      case "bulk":
        return "bulk";
      case "collection":
        return "specialty";
    }
  }
  switch (item.action) {
    case "FILL":
    case "NEWLINE":
    case "SWAP":
    case "PULL":
      return "back";
    case "BULK":
      return "bulk";
    case "SPEC":
      return "specialty";
    case "FRONT":
    default:
      return "front";
  }
}

/** A band group as the worklist shows it, with the key its fold state is stored under. */
export interface ViewBandGroup extends PlanBandGroup {
  /**
   * The band key in colour mode (so folds parked before #492 still apply); `${location}|${bandKey}` in location
   * mode, so folding Red under the front half does not fold Red under bulk. A band key is `[a-z_]+`, so `|` cannot
   * collide with one, nor with `subgroupKey`'s `:`.
   */
  foldKey: string;
}

/** One place's slice of the plan; `location` is null in colour mode (a single, unheaded section). */
export interface PlanSection {
  location: PlanLocation | null;
  count: number;
  groups: ViewBandGroup[];
}

export function locationFoldKey(location: PlanLocation, bandKey: string): string {
  return `${location}|${bandKey}`;
}

/**
 * The worklist's sections for a grouping mode. Colour mode is the plan exactly as routed, empty bands included
 * (their rainbow slot stays reserved). Location mode keeps the band → basics → A–Z order inside each place, and
 * shows only the places and bands that hold a card: ten reserved empty bands under each of four places would bury
 * the cards she is shelving.
 */
export function planSections(
  groups: readonly PlanBandGroup[],
  groupBy: PlanGroupBy,
  overrides: Record<string, MoveDestination> = {},
): PlanSection[] {
  if (groupBy !== "location") {
    const view = groups.map((g) => ({ ...g, foldKey: g.bandKey }));
    return [{ location: null, count: view.reduce((n, g) => n + g.count, 0), groups: view }];
  }
  const sections: PlanSection[] = [];
  for (const location of LOCATION_ORDER) {
    const view: ViewBandGroup[] = [];
    for (const g of groups) {
      const subgroups = g.subgroups
        .map((s) => ({
          ...s,
          rows: s.rows.filter((it) => locationOf(it, overrides[it.incomingId]) === location),
        }))
        .filter((s) => s.rows.length > 0);
      const count = subgroups.reduce((n, s) => n + s.rows.length, 0);
      if (count > 0) {
        view.push({
          bandKey: g.bandKey,
          count,
          subgroups,
          foldKey: locationFoldKey(location, g.bandKey),
        });
      }
    }
    const count = view.reduce((n, g) => n + g.count, 0);
    if (count > 0) sections.push({ location, count, groups: view });
  }
  return sections;
}

/** Every card in worklist order: the order the spotlight and the step-through walk. */
export function flattenSections(sections: readonly PlanSection[]): PlanItem[] {
  return sections.flatMap((s) => s.groups.flatMap((g) => g.subgroups.flatMap((sub) => sub.rows)));
}

/** The grouping she last chose, kept across visits (issue #492: "the setting should be sticky"). */
export const GROUP_BY_KEY = "binderops.plan-group-by.v1";

export function readGroupBy(): PlanGroupBy {
  if (typeof window === "undefined") return "colour";
  try {
    return window.localStorage.getItem(GROUP_BY_KEY) === "location" ? "location" : "colour";
  } catch {
    return "colour";
  }
}

export function writeGroupBy(groupBy: PlanGroupBy): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GROUP_BY_KEY, groupBy);
  } catch {
    // Unavailable storage only means the choice is not remembered next visit.
  }
}
