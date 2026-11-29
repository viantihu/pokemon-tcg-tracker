/**
 * The binder browser's layout (lib/surfaces/binder-browse): the order a binder sits in, and the page and pocket that
 * order gives every card. Positions are computed, never stored, so these tests pin the ORDER and the pocket
 * accounting — the same accounting as the `binder_section` view, so the browser and every capacity number agree.
 */
import { describe, expect, it } from "vitest";
import {
  browseMatches,
  buildBinderLayout,
  compareLocalId,
  type BrowseInput,
  type BrowseItem,
  type BrowseShelvedCopy,
} from "@/lib/surfaces";

let n = 0;
function card(p: Partial<BrowseShelvedCopy> & { name: string }): BrowseShelvedCopy {
  n++;
  return {
    copyId: p.copyId ?? `c${n}`,
    tcgdexId: p.tcgdexId ?? `x-${n}`,
    name: p.name,
    dexId: p.dexId ?? null,
    setId: p.setId ?? "sv1",
    setName: p.setName ?? "Scarlet & Violet",
    releaseDate: p.releaseDate ?? "2023-03-31",
    localId: p.localId ?? String(n),
    setCardCountOfficial: null,
    variant: "normal",
    imageUrl: null,
    addedAt: p.addedAt ?? "2026-01-01T00:00:00Z",
    half: p.half ?? "front",
    band: p.band === undefined ? "red" : p.band,
  };
}

function base(over: Partial<BrowseInput> = {}): BrowseInput {
  return {
    binder: { id: "b1", name: "Binder 1", pages: 4, pocketsPerPage: 9, backHalfStartPage: 3 },
    bandOrder: ["red", "orange", "yellow"],
    sort: "alpha",
    shelved: [],
    lines: [],
    blocks: [],
    ...over,
  };
}

const names = (items: BrowseItem[]) =>
  items.map((i) =>
    i.kind === "card"
      ? i.card.name
      : i.kind === "gap"
        ? `gap:${i.stage}`
        : i.kind === "block"
          ? `block:${i.label}`
          : `need:${i.stage}`,
  );

describe("front half", () => {
  it("lays bands out in her rainbow order, her sort inside each band, pockets continuous across pages", () => {
    const shelved = [
      card({ name: "Vulpix", band: "red" }),
      card({ name: "Machop", band: "orange" }),
      card({ name: "Charmander", band: "red" }),
      ...Array.from({ length: 8 }, (_, i) => card({ name: `Ponyta ${i}`, band: "red" })),
    ];
    const L = buildBinderLayout(base({ shelved }));
    const front = L.items.filter((i) => i.half === "front");
    expect(names(front)[0]).toBe("Charmander");
    expect(names(front).slice(-2)).toEqual(["Vulpix", "Machop"]);
    // 11 cards: page 1 holds nine, the tenth is page 2 pocket 1.
    expect(front.map((i) => ("page" in i ? [i.page, i.pocket] : null))[9]).toEqual([2, 1]);
    expect(L.front).toMatchObject({
      capacity: 18,
      cards: 11,
      free: 7,
      over: 0,
      firstPage: 1,
      lastPage: 2,
    });
  });

  it("each sort orders the same cards differently, and a band-less card is listed last rather than dropped", () => {
    const shelved = [
      card({
        name: "Zubat",
        dexId: 41,
        setId: "base1",
        releaseDate: "1999-01-09",
        localId: "57",
        addedAt: "2026-03-01T00:00:00Z",
      }),
      card({
        name: "Abra",
        dexId: 63,
        setId: "sv1",
        releaseDate: "2023-03-31",
        localId: "2",
        addedAt: "2026-02-01T00:00:00Z",
      }),
      card({
        name: "Bulbasaur",
        dexId: 1,
        setId: "sv1",
        releaseDate: "2023-03-31",
        localId: "10",
        addedAt: "2026-04-01T00:00:00Z",
      }),
      card({ name: "Lost", band: null }),
    ];
    const order = (sort: BrowseInput["sort"]) =>
      names(buildBinderLayout(base({ shelved, sort })).items);
    expect(order("alpha")).toEqual(["Abra", "Bulbasaur", "Zubat", "Lost"]);
    expect(order("dex")).toEqual(["Bulbasaur", "Zubat", "Abra", "Lost"]);
    expect(order("set")).toEqual(["Zubat", "Abra", "Bulbasaur", "Lost"]); // oldest set first; 2 before 10
    expect(order("new")).toEqual(["Abra", "Zubat", "Bulbasaur", "Lost"]);
  });
});

describe("back half", () => {
  const lineInput = (over: Partial<BrowseInput> = {}) => {
    const charm = card({ name: "Charmander", half: "back", copyId: "charm" });
    const meleon = card({ name: "Charmeleon", half: "back", copyId: "meleon" });
    const growl = card({ name: "Growlithe", half: "back", copyId: "growl", dexId: 58 });
    const stray = card({ name: "Magmar", half: "back", copyId: "stray" });
    return base({
      shelved: [charm, meleon, growl, stray],
      lines: [
        {
          id: "L-charm",
          rootName: "Charmander",
          rootDexId: 4,
          band: "red",
          status: "open",
          createdAt: "2026-02-01T00:00:00Z",
          slots: [
            {
              id: "s2",
              stageIndex: 2,
              stage: "Stage2",
              state: "placeholder",
              copyId: null,
              targetName: "Charizard ex",
            },
            {
              id: "s0",
              stageIndex: 0,
              stage: "Basic",
              state: "filled",
              copyId: "charm",
              targetName: null,
            },
            {
              id: "s1",
              stageIndex: 1,
              stage: "Stage1",
              state: "filled",
              copyId: "meleon",
              targetName: null,
            },
          ],
        },
        {
          id: "L-growl",
          rootName: "Growlithe",
          rootDexId: 58,
          band: "red",
          status: "open",
          createdAt: "2026-01-01T00:00:00Z",
          slots: [
            {
              id: "g0",
              stageIndex: 0,
              stage: "Basic",
              state: "filled",
              copyId: "growl",
              targetName: null,
            },
            {
              id: "g1",
              stageIndex: 1,
              stage: "Stage1",
              state: "block",
              copyId: null,
              targetName: null,
            },
          ],
        },
        {
          id: "L-vulp",
          rootName: "Vulpix",
          rootDexId: 37,
          band: "red",
          status: "open",
          createdAt: "2026-03-01T00:00:00Z",
          slots: [
            {
              id: "v0",
              stageIndex: 0,
              stage: "Basic",
              state: "block",
              copyId: null,
              targetName: null,
            },
            {
              id: "v1",
              stageIndex: 1,
              stage: "Stage1",
              state: "placeholder",
              copyId: null,
              targetName: null,
            },
          ],
        },
      ],
      blocks: [
        {
          id: "bk1",
          half: "back",
          pocketCount: 1,
          material: "basicEnergy",
          lineId: "L-vulp",
          lineSlotId: "v0",
          copyName: null,
        },
        {
          id: "bk2",
          half: "back",
          pocketCount: 2,
          material: "basicEnergy",
          lineId: null,
          lineSlotId: null,
          copyName: null,
        },
      ],
      ...over,
    });
  };

  it("starts on the back half's first page, stages in evolution order, lines in her sort, loose cards after", () => {
    const L = buildBinderLayout(lineInput());
    const back = L.items.filter((i) => i.half === "back");
    expect(names(back)).toEqual([
      "Charmander",
      "Charmeleon",
      "gap:Stage2",
      "Growlithe",
      "need:Stage1",
      "block:Basic energy",
      "gap:Stage1",
      "Magmar",
      "block:Basic energy",
      "block:Basic energy",
    ]);
    const first = back[0];
    expect(first.kind === "card" && [first.page, first.pocket]).toEqual([3, 1]);
    // The open block need holds no pocket: Growlithe is pocket 4, the energy right after it is pocket 5.
    const energy = back[5];
    expect(energy.kind === "block" && energy.pocket).toBe(5);
    expect(L.lines["L-charm"]).toMatchObject({ filled: 2, total: 3 });
    expect(L.lines["L-vulp"]).toMatchObject({ filled: 1, total: 2 });
  });

  it("the sort applies to lines too: by Pokédex number (4, 37, 58), and newest last by when each line started", () => {
    const L = buildBinderLayout(lineInput({ sort: "dex" }));
    const roots = L.items.filter(
      (i) => i.half === "back" && i.kind !== "need" && i.lineId && i.stage === "Basic",
    );
    expect(roots.map((i) => i.lineId)).toEqual(["L-charm", "L-vulp", "L-growl"]);
    const newest = buildBinderLayout(lineInput({ sort: "new" })).items.filter(
      (i) => i.half === "back" && i.lineId && i.stage === "Basic",
    );
    expect(newest.map((i) => i.lineId)).toEqual(["L-growl", "L-charm", "L-vulp"]);
  });

  it("counts pockets exactly as the binder_section view does: shelved + block pockets + open placeholders", () => {
    const L = buildBinderLayout(lineInput());
    // 4 shelved + 3 block pockets (1 + 2) + 2 placeholders = 9 used of 18.
    expect(L.back).toMatchObject({ capacity: 18, cards: 4, blocks: 3, gaps: 2, free: 9, over: 0 });
  });
});

describe("a half holding more than it can", () => {
  it("keeps every card, past the last page, and says by how much", () => {
    const shelved = Array.from({ length: 21 }, (_, i) =>
      card({ name: `Card ${String(i).padStart(2, "0")}` }),
    );
    const L = buildBinderLayout(base({ shelved }));
    const front = L.items.filter((i) => i.half === "front");
    expect(front).toHaveLength(21);
    expect(L.front).toMatchObject({ capacity: 18, over: 3, free: 0 });
    expect(front.filter((i) => "over" in i && i.over)).toHaveLength(3);
    expect(
      front.every(
        (i) => !("over" in i) || i.over === (i.kind === "card" && i.card.name >= "Card 18"),
      ),
    ).toBe(true);
  });

  it("a binder with no back half is all front", () => {
    const L = buildBinderLayout(
      base({
        binder: { id: "b", name: "B", pages: 2, pocketsPerPage: 9, backHalfStartPage: null },
      }),
    );
    expect(L.front.capacity).toBe(18);
    expect(L.back.capacity).toBe(0);
    expect(L.backStartPage).toBe(3);
  });
});

describe("search and collector numbers", () => {
  it("matches name, set, number, and set + number typed together", () => {
    const c = card({
      name: "Charmander",
      setId: "OBF",
      setName: "Obsidian Flames",
      localId: "026",
    });
    for (const q of ["char", "obsidian", "026", "obf 026", "obf026", "OBF"])
      expect(browseMatches(c, q)).toBe(true);
    expect(browseMatches(c, "pikachu")).toBe(false);
    expect(browseMatches(c, "")).toBe(false);
  });

  it("orders printed numbers numerically, with letter numbers after", () => {
    expect(["10", "TG05", "2", "100"].sort(compareLocalId)).toEqual(["2", "10", "100", "TG05"]);
  });
});
