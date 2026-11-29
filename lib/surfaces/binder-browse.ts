/**
 * The binder browser's layout (approved mockup, 2026-11-29): every pocket of one general binder, in the order the
 * binder physically sits, with a computed page and pocket for each. Pure — rows in, layout out.
 *
 * POSITIONS ARE WORKED OUT, NEVER STORED (system-design §12: "coarse location is a feature"). Nothing in the database
 * says which pocket a card is in. What she has told us is the ORDER the binder sits in: front half, bands in rainbow
 * order, then her chosen sort inside each band; back half, the same bands, lines in her chosen sort, each line's stages
 * in evolution order. Laying the pockets out continuously in that order gives the page and pocket where a card
 * SHOULD be, which is exactly what she needs when she holds the app next to the real binder to reconcile the two. A
 * change of sort changes every number, and that is correct: the numbers describe the order, not a stored address.
 *
 * WHAT TAKES A POCKET is the `binder_section` view's own accounting (0002), so the browser and the capacity numbers
 * every other screen reads can never disagree: a shelved copy, a binder block's `pocket_count`, and an open
 * placeholder in one of this binder's lines. A block STAGE that nothing fills yet (an open block need, UIL-030) holds
 * no pocket in that accounting, so it is listed as a row with no position rather than silently given one.
 *
 * MORE THAN FITS IS SHOWN, NOT HIDDEN. When a half holds more than its pages can (the count drift she reported), the
 * extra pockets are still laid out, past the half's last page, and flagged `over`. Dropping them would make the
 * browser agree with a capacity number that is itself the thing that is wrong.
 */

export type BrowseSort = "alpha" | "dex" | "set" | "new";
export const BROWSE_SORTS: readonly BrowseSort[] = ["alpha", "dex", "set", "new"];
export const BROWSE_SORT_LABEL: Record<BrowseSort, string> = {
  alpha: "A–Z name",
  dex: "Pokédex #",
  set: "Set + number",
  new: "Newest last",
};

export function isBrowseSort(v: unknown): v is BrowseSort {
  return typeof v === "string" && (BROWSE_SORTS as readonly string[]).includes(v);
}

export type BrowseHalf = "front" | "back";

/** One physical card as the browser shows it. */
export interface BrowseCard {
  copyId: string;
  tcgdexId: string;
  name: string;
  dexId: number | null;
  setId: string | null;
  setName: string | null;
  /** The set's release date (ISO), for "Set + number": oldest set first, as a binder is usually built. */
  releaseDate: string | null;
  localId: string | null;
  setCardCountOfficial: number | null;
  variant: string;
  imageUrl: string | null;
  /** When the copy was recorded (ISO), for "Newest last". */
  addedAt: string;
}

export interface BrowseShelvedCopy extends BrowseCard {
  half: BrowseHalf;
  band: string | null;
}

export interface BrowseLineSlotInput {
  id: string;
  stageIndex: number;
  stage: string;
  /** 'filled' | 'placeholder' | 'block' (line_slot.state). */
  state: string;
  copyId: string | null;
  /** The card a placeholder chases, by name, when she chose one. */
  targetName: string | null;
}

export interface BrowseLineInput {
  id: string;
  /** "Charmander" — how the Lines page names it. */
  rootName: string;
  rootDexId: number;
  band: string;
  status: string;
  createdAt: string;
  slots: BrowseLineSlotInput[];
}

export interface BrowseBlockInput {
  id: string;
  half: BrowseHalf;
  pocketCount: number;
  /** 'basicEnergy' | 'repurposedDuplicate'. */
  material: string;
  lineId: string | null;
  lineSlotId: string | null;
  /** The repurposed card's name, when the block is a duplicate. */
  copyName: string | null;
}

export interface BrowseInput {
  binder: {
    id: string;
    name: string;
    pages: number;
    pocketsPerPage: number;
    /** Null: the binder has no back half (every page is front). */
    backHalfStartPage: number | null;
  };
  /** Her rainbow order, by DB band key. Bands not in it sort after, then a band-less group last. */
  bandOrder: readonly string[];
  sort: BrowseSort;
  shelved: readonly BrowseShelvedCopy[];
  /** Lines whose `binder_id` is this binder. */
  lines: readonly BrowseLineInput[];
  /** binder_block rows of this binder. */
  blocks: readonly BrowseBlockInput[];
}

interface Placed {
  half: BrowseHalf;
  /** Null only for a block with no line, and a copy with no stored band. */
  band: string | null;
  page: number;
  pocket: number;
  /** Past the half's last page: the half holds more than it can. */
  over: boolean;
}

export type BrowseItem =
  | (Placed & {
      kind: "card";
      card: BrowseCard;
      lineId: string | null;
      stage: string | null;
    })
  | (Placed & { kind: "gap"; lineId: string; stage: string; wantName: string | null })
  | (Placed & {
      kind: "block";
      lineId: string | null;
      stage: string | null;
      material: string;
      label: string;
    })
  /** A block stage nothing fills yet: it holds no pocket in the capacity accounting, so it has no position. */
  | {
      kind: "need";
      half: "back";
      band: string;
      lineId: string;
      stage: string;
    };

export interface BrowseLine {
  id: string;
  rootName: string;
  band: string;
  status: string;
  filled: number;
  total: number;
}

export interface BrowseHalfSummary {
  capacity: number;
  /** First and last page of the half (inclusive); 0/−1 when the half has no pages. */
  firstPage: number;
  lastPage: number;
  cards: number;
  gaps: number;
  blocks: number;
  free: number;
  /** Pockets past the half's last page (0 when it fits). */
  over: number;
}

export interface BrowseLayout {
  pages: number;
  pocketsPerPage: number;
  /** The first back-half page; `pages + 1` when there is no back half. */
  backStartPage: number;
  items: BrowseItem[];
  lines: Record<string, BrowseLine>;
  front: BrowseHalfSummary;
  back: BrowseHalfSummary;
}

/** Collector numbers in printed order: "2" before "10", "TG05" after the plain numbers. */
export function compareLocalId(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const na = /^\d+$/.test(a) ? Number(a) : NaN;
  const nb = /^\d+$/.test(b) ? Number(b) : NaN;
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  if (!Number.isNaN(na)) return -1;
  if (!Number.isNaN(nb)) return 1;
  return a.localeCompare(b, undefined, { numeric: true });
}

const nullsLast = <T>(a: T | null, b: T | null, cmp: (x: T, y: T) => number): number =>
  a === null ? (b === null ? 0 : 1) : b === null ? -1 : cmp(a, b);

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** The key a sort reads. A card is its own key; a line's key is its root (see `lineKey`). */
interface SortKey {
  name: string;
  dexId: number | null;
  releaseDate: string | null;
  setId: string | null;
  localId: string | null;
  addedAt: string;
  /** Breaks every remaining tie, so the order is total and stable from one load to the next. */
  id: string;
}

const time = (iso: string) => new Date(iso).getTime() || 0;

export const SORT_COMPARE: Record<BrowseSort, (a: SortKey, b: SortKey) => number> = {
  alpha: (a, b) =>
    byName(a, b) ||
    nullsLast(a.setId, b.setId, (x, y) => x.localeCompare(y)) ||
    compareLocalId(a.localId, b.localId) ||
    a.id.localeCompare(b.id),
  dex: (a, b) =>
    nullsLast(a.dexId, b.dexId, (x, y) => x - y) || byName(a, b) || a.id.localeCompare(b.id),
  set: (a, b) =>
    nullsLast(a.releaseDate, b.releaseDate, (x, y) => x.localeCompare(y)) ||
    nullsLast(a.setId, b.setId, (x, y) => x.localeCompare(y)) ||
    compareLocalId(a.localId, b.localId) ||
    byName(a, b) ||
    a.id.localeCompare(b.id),
  new: (a, b) => time(a.addedAt) - time(b.addedAt) || byName(a, b) || a.id.localeCompare(b.id),
};

const cardKey = (c: BrowseCard): SortKey => ({
  name: c.name,
  dexId: c.dexId,
  releaseDate: c.releaseDate,
  setId: c.setId,
  localId: c.localId,
  addedAt: c.addedAt,
  id: c.copyId,
});

/**
 * A line sorts by its root: its name and species number, and for "Set + number" the printing of its lowest filled
 * stage (a line has no set of its own). "Newest last" is when the line was started.
 */
function lineKey(l: BrowseLineInput, firstCard: BrowseCard | undefined): SortKey {
  return {
    name: l.rootName,
    dexId: l.rootDexId,
    releaseDate: firstCard?.releaseDate ?? null,
    setId: firstCard?.setId ?? null,
    localId: firstCard?.localId ?? null,
    addedAt: l.createdAt,
    id: l.id,
  };
}

const MATERIAL_LABEL: Record<string, string> = {
  basicEnergy: "Basic energy",
  repurposedDuplicate: "Spare card",
};

function blockLabel(b: BrowseBlockInput): string {
  if (b.material === "repurposedDuplicate" && b.copyName) return b.copyName;
  return MATERIAL_LABEL[b.material] ?? "Filler";
}

export function buildBinderLayout(input: BrowseInput): BrowseLayout {
  const { binder, sort } = input;
  const ppp = Math.max(1, binder.pocketsPerPage);
  const pages = Math.max(0, binder.pages);
  const backStartPage =
    binder.backHalfStartPage === null ? pages + 1 : Math.min(binder.backHalfStartPage, pages + 1);
  const frontPages = Math.max(backStartPage - 1, 0);
  const backPages = Math.max(pages - frontPages, 0);
  const cmp = SORT_COMPARE[sort];

  const bandRank = new Map(input.bandOrder.map((b, i) => [b, i]));
  const bandsPresent = new Set<string>();
  for (const c of input.shelved) if (c.band) bandsPresent.add(c.band);
  for (const l of input.lines) bandsPresent.add(l.band);
  // Her rainbow order, then any band the order does not know (alphabetically), so nothing is ever dropped.
  const bands = [...input.bandOrder, ...[...bandsPresent].filter((b) => !bandRank.has(b)).sort()];

  const items: BrowseItem[] = [];
  const lines: Record<string, BrowseLine> = {};

  // ---- cursor: one pocket after another, from the start of a half ----
  let half: BrowseHalf = "front";
  let idx = 0;
  const startOf = (h: BrowseHalf) => (h === "front" ? 0 : frontPages * ppp);
  const pagesOf = (h: BrowseHalf) => (h === "front" ? frontPages : backPages);
  const place = (band: string | null): Placed => {
    const local = idx - startOf(half);
    const p: Placed = {
      half,
      band,
      page: Math.floor(idx / ppp) + 1,
      pocket: (idx % ppp) + 1,
      over: local >= pagesOf(half) * ppp,
    };
    idx++;
    return p;
  };

  // ---- front half: singles, band by band, her sort inside each band ----
  half = "front";
  idx = startOf("front");
  const frontCards = input.shelved.filter((c) => c.half === "front");
  for (const band of [...bands, null]) {
    const inBand = frontCards
      .filter((c) => (band === null ? !c.band || !bands.includes(c.band) : c.band === band))
      .sort((a, b) => cmp(cardKey(a), cardKey(b)));
    for (const c of inBand)
      items.push({ ...place(c.band), kind: "card", card: c, lineId: null, stage: null });
  }
  for (const b of input.blocks.filter((x) => x.half === "front")) {
    for (let i = 0; i < Math.max(1, b.pocketCount); i++) {
      items.push({
        ...place(null),
        kind: "block",
        lineId: null,
        stage: null,
        material: b.material,
        label: blockLabel(b),
      });
    }
  }
  const frontEnd = idx;

  // ---- back half: lines, band by band, her sort over lines; stages in order ----
  half = "back";
  idx = startOf("back");
  const backCards = input.shelved.filter((c) => c.half === "back");
  const cardById = new Map(input.shelved.map((c) => [c.copyId, c]));
  const usedCopy = new Set<string>();
  const blocksBySlot = new Map<string, BrowseBlockInput[]>();
  const blocksByLineOnly = new Map<string, BrowseBlockInput[]>();
  const lineIds = new Set(input.lines.map((l) => l.id));
  const looseBackBlocks: BrowseBlockInput[] = [];
  for (const b of input.blocks.filter((x) => x.half === "back")) {
    if (b.lineSlotId && b.lineId && lineIds.has(b.lineId)) {
      blocksBySlot.set(b.lineSlotId, [...(blocksBySlot.get(b.lineSlotId) ?? []), b]);
    } else if (b.lineId && lineIds.has(b.lineId)) {
      blocksByLineOnly.set(b.lineId, [...(blocksByLineOnly.get(b.lineId) ?? []), b]);
    } else {
      looseBackBlocks.push(b);
    }
  }

  const pushBlock = (b: BrowseBlockInput, band: string, lineId: string, stage: string | null) => {
    for (let i = 0; i < Math.max(1, b.pocketCount); i++) {
      items.push({
        ...place(band),
        kind: "block",
        lineId,
        stage,
        material: b.material,
        label: blockLabel(b),
      });
    }
  };

  for (const band of bands) {
    const bandLines = input.lines
      .filter((l) => l.band === band)
      .map((l) => {
        const ordered = [...l.slots].sort((a, b) => a.stageIndex - b.stageIndex);
        const firstCard = ordered
          .map((s) => (s.copyId ? cardById.get(s.copyId) : undefined))
          .find((c): c is BrowseShelvedCopy => !!c && c.half === "back");
        return { l, ordered, key: lineKey(l, firstCard) };
      })
      .sort((a, b) => cmp(a.key, b.key));

    for (const { l, ordered } of bandLines) {
      let filled = 0;
      for (const s of ordered) {
        const own = s.copyId ? cardById.get(s.copyId) : undefined;
        const slotBlocks = blocksBySlot.get(s.id) ?? [];
        if (own && own.half === "back" && !usedCopy.has(own.copyId)) {
          usedCopy.add(own.copyId);
          filled++;
          items.push({ ...place(band), kind: "card", card: own, lineId: l.id, stage: s.stage });
        } else if (slotBlocks.length > 0) {
          filled++;
          for (const b of slotBlocks) pushBlock(b, band, l.id, s.stage);
        } else if (s.state === "placeholder") {
          items.push({
            ...place(band),
            kind: "gap",
            lineId: l.id,
            stage: s.stage,
            wantName: s.targetName,
          });
        } else if (s.state === "block") {
          items.push({ kind: "need", half: "back", band, lineId: l.id, stage: s.stage });
        }
        // A 'filled' slot whose copy is not shelved in this back half: the copy is listed wherever it really is.
      }
      for (const b of blocksByLineOnly.get(l.id) ?? []) pushBlock(b, band, l.id, null);
      lines[l.id] = {
        id: l.id,
        rootName: l.rootName,
        band,
        status: l.status,
        filled,
        total: ordered.length,
      };
    }

    // Back-half cards in no line of this binder (UIL-056's "not in a line yet"): after the band's lines.
    const loose = backCards
      .filter((c) => c.band === band && !usedCopy.has(c.copyId))
      .sort((a, b) => cmp(cardKey(a), cardKey(b)));
    for (const c of loose) {
      usedCopy.add(c.copyId);
      items.push({ ...place(band), kind: "card", card: c, lineId: null, stage: null });
    }
  }
  // Band-less back-half cards and blocks tied to no line of this binder: last, so nothing is ever dropped.
  for (const c of backCards
    .filter((x) => !usedCopy.has(x.copyId))
    .sort((a, b) => cmp(cardKey(a), cardKey(b)))) {
    items.push({ ...place(c.band), kind: "card", card: c, lineId: null, stage: null });
  }
  for (const b of looseBackBlocks) {
    for (let i = 0; i < Math.max(1, b.pocketCount); i++) {
      items.push({
        ...place(null),
        kind: "block",
        lineId: null,
        stage: null,
        material: b.material,
        label: blockLabel(b),
      });
    }
  }
  const backEnd = idx;

  const summary = (h: BrowseHalf, used: number): BrowseHalfSummary => {
    const capacity = pagesOf(h) * ppp;
    const xs = items.filter((i) => i.half === h && i.kind !== "need");
    const firstPage = h === "front" ? 1 : backStartPage;
    return {
      capacity,
      firstPage: pagesOf(h) > 0 ? firstPage : 0,
      lastPage: pagesOf(h) > 0 ? firstPage + pagesOf(h) - 1 : -1,
      cards: xs.filter((i) => i.kind === "card").length,
      gaps: xs.filter((i) => i.kind === "gap").length,
      blocks: xs.filter((i) => i.kind === "block").length,
      free: Math.max(capacity - used, 0),
      over: Math.max(used - capacity, 0),
    };
  };

  return {
    pages,
    pocketsPerPage: ppp,
    backStartPage,
    items,
    lines,
    front: summary("front", frontEnd - startOf("front")),
    back: summary("back", backEnd - startOf("back")),
  };
}

/** What a search box matches: the name, the set, the number, and "SET NUMBER" run together ("obf 026", "obf026"). */
export function browseMatches(c: BrowseCard, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const set = (c.setId ?? "").toLowerCase();
  const no = (c.localId ?? "").toLowerCase();
  const hay = [
    c.name.toLowerCase(),
    (c.setName ?? "").toLowerCase(),
    set,
    no,
    `${set} ${no}`,
    `${set}${no}`,
  ].join("\u0001");
  return q.split(/\s+/).every((part) => hay.includes(part)) || hay.includes(q);
}
