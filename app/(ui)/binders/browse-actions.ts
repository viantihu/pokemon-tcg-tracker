"use server";

/**
 * Server actions for the binder browser (approved mockup, 2026-11-29).
 *
 * READ: one general binder's rows, shaped as `BrowseInput` for the pure layout (lib/surfaces/binder-browse). The
 * layout itself runs in the browser, so changing the sort or searching re-orders instantly without a round trip; the
 * server's job is only to say what is in the binder.
 *
 * WRITE: nothing new. Move is the same atomic `applyMove` every screen uses; Remove is Lookup's `removeCopy`; Add
 * places a copy already waiting in her haul (UIL-098: copies come from her Dex import, never from a screen) through
 * that same Move. The one write that is new is the binder's sort (0043), a single column under `binder`'s own policy.
 *
 * Every action returns a result and never throws to the client (UIL-035).
 */

import { applyMove, loadMoveOptions, moveNameLookups } from "@/lib/line";
import type { MoveDestination } from "@/lib/line/types";
import type { LineChoice } from "@/lib/line/popup";
import { getOwnerContext } from "@/lib/plan";
import { loadWaiting, waitingKey } from "@/lib/backfill";
import {
  binderBlockRepo,
  binderRepo,
  catalogCardRepo,
  colorBandRepo,
  copyRepo,
  evolutionLineRepo,
  lineSlotRepo,
  type DbClient,
  type Row,
} from "@/lib/repo";
import {
  isBrowseSort,
  type BrowseBlockInput,
  type BrowseInput,
  type BrowseLineInput,
  type BrowseShelvedCopy,
  type BrowseSort,
} from "@/lib/surfaces";
import { errorMessage } from "@/lib/errors";

export interface BrowseBinderTab {
  id: string;
  name: string;
  type: "general" | "specialty";
}

export interface BrowseBand {
  key: string;
  display: string;
}

export type BrowseLoad =
  | {
      ok: true;
      tabs: BrowseBinderTab[];
      bands: BrowseBand[];
      /** Null when she has no general binder (the screen shows the capacity overview only). */
      input: BrowseInput | null;
    }
  | { ok: false; error: string };

const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v ?? ""));

/** Every binder as a tab, and one general binder's contents (the first, when none is asked for). */
export async function loadBinderBrowse(binderId?: string | null): Promise<BrowseLoad> {
  try {
    const { db } = await getOwnerContext();
    const [binders, bandRows] = await Promise.all([
      binderRepo.list(db),
      colorBandRepo.listOrdered(db),
    ]);
    const ordered = [...binders].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime() ||
        a.id.localeCompare(b.id),
    );
    const tabs: BrowseBinderTab[] = ordered.map((b) => ({
      id: b.id,
      name: b.name,
      type: b.type === "specialty" ? "specialty" : "general",
    }));
    const bands = bandRows.map((b) => ({ key: b.band, display: b.display_name }));
    const generals = ordered.filter((b) => b.type === "general");
    const binder = generals.find((b) => b.id === binderId) ?? generals[0];
    if (!binder) return { ok: true, tabs, bands, input: null };
    return {
      ok: true,
      tabs,
      bands,
      input: await readBinder(
        db,
        binder,
        bands.map((b) => b.key),
      ),
    };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

async function readBinder(
  db: DbClient,
  binder: Row<"binder">,
  bandOrder: string[],
): Promise<BrowseInput> {
  const [front, back, allLines, allSlots, allBlocks] = await Promise.all([
    copyRepo.listShelvedInSection(db, binder.id, "front"),
    copyRepo.listShelvedInSection(db, binder.id, "back"),
    evolutionLineRepo.listAll(db),
    lineSlotRepo.listAll(db),
    binderBlockRepo.listAll(db),
  ]);
  const lineRows = allLines.filter((l) => l.binder_id === binder.id);
  const lineIds = new Set(lineRows.map((l) => l.id));
  const slotRows = allSlots.filter((s) => lineIds.has(s.line_id));
  const blockRows = allBlocks.filter((b) => b.binder_id === binder.id);

  // Slot copies can live outside this binder (data drift); their card is still needed to name the line.
  const knownCopy = new Map([...front, ...back].map((c) => [c.id, c]));
  const strayIds = [
    ...new Set(
      [...slotRows.map((s) => s.copy_id), ...blockRows.map((b) => b.copy_id)].filter(
        (id): id is string => !!id && !knownCopy.has(id),
      ),
    ),
  ];
  const strays = strayIds.length
    ? await Promise.all(strayIds.map((id) => copyRepo.getByPk(db, id)))
    : [];
  const copyById = new Map(knownCopy);
  for (const c of strays) if (c) copyById.set(c.id, c);

  const cardIds = [
    ...new Set(
      [
        ...[...copyById.values()].map((c) => c.catalog_card_id),
        ...slotRows.map((s) => s.target_catalog_card_id),
      ].filter((id): id is string => !!id),
    ),
  ];
  const cards = cardIds.length ? await catalogCardRepo.listByIds(db, cardIds) : [];
  const cardById = new Map(cards.map((c) => [c.tcgdex_id, c]));
  const nameOfCopy = (copyId: string | null) => {
    const c = copyId ? copyById.get(copyId) : undefined;
    return c ? (cardById.get(c.catalog_card_id)?.name ?? null) : null;
  };

  const toShelved = (c: Row<"copy">, half: "front" | "back"): BrowseShelvedCopy => {
    const card = cardById.get(c.catalog_card_id);
    return {
      copyId: c.id,
      tcgdexId: c.catalog_card_id,
      name: card?.name ?? c.catalog_card_id,
      dexId: card?.dex_id?.[0] ?? null,
      setId: card?.set_id ?? null,
      setName: card?.set_name ?? null,
      releaseDate: card?.set_release_date ?? null,
      localId: card?.local_id ?? null,
      setCardCountOfficial: card?.set_card_count_official ?? null,
      variant: c.variant,
      imageUrl: card?.image_url ?? null,
      addedAt: iso(c.acquired_at ?? c.created_at),
      half,
      band: c.color_band,
    };
  };

  const slotsByLine = new Map<string, Row<"line_slot">[]>();
  for (const s of slotRows) slotsByLine.set(s.line_id, [...(slotsByLine.get(s.line_id) ?? []), s]);

  const lines: BrowseLineInput[] = lineRows.map((l) => {
    const slots = [...(slotsByLine.get(l.id) ?? [])].sort((a, b) => a.stage_index - b.stage_index);
    // Named as the Lines page names it: its lowest stage that names a card (lib/line/popup's "CHARMANDER LINE").
    const rootName =
      slots
        .map(
          (s) =>
            nameOfCopy(s.copy_id) ??
            (s.target_catalog_card_id ? cardById.get(s.target_catalog_card_id)?.name : null),
        )
        .find((n): n is string => !!n) ?? `Species #${l.root_dex_id}`;
    return {
      id: l.id,
      rootName,
      rootDexId: l.root_dex_id,
      band: l.color_band,
      status: l.status,
      createdAt: iso(l.created_at),
      slots: slots.map((s) => ({
        id: s.id,
        stageIndex: s.stage_index,
        stage: s.stage,
        state: s.state,
        copyId: s.copy_id,
        targetName: s.target_catalog_card_id
          ? (cardById.get(s.target_catalog_card_id)?.name ?? null)
          : null,
      })),
    };
  });

  const blocks: BrowseBlockInput[] = blockRows.map((b) => ({
    id: b.id,
    half: b.half === "front" ? "front" : "back",
    pocketCount: b.pocket_count,
    material: b.material,
    lineId: b.line_id,
    lineSlotId: b.line_slot_id,
    copyName: nameOfCopy(b.copy_id),
  }));

  return {
    binder: {
      id: binder.id,
      name: binder.name,
      pages: binder.pages,
      pocketsPerPage: binder.pockets_per_page,
      backHalfStartPage: binder.back_half_start_page,
    },
    bandOrder,
    sort: isBrowseSort(binder.browse_sort) ? binder.browse_sort : "alpha",
    shelved: [...front.map((c) => toShelved(c, "front")), ...back.map((c) => toShelved(c, "back"))],
    lines,
    blocks,
  };
}

/** Save the order she keeps this binder in (0043). Applies to both halves. */
export async function saveBinderSort(
  binderId: string,
  sort: BrowseSort,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isBrowseSort(sort)) return { ok: false, error: "That is not a sort the binder knows." };
  try {
    const { db } = await getOwnerContext();
    await binderRepo.update(db, binderId, { browse_sort: sort });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

/** Move one card from the browser: the same atomic write as Lines, Lookup and the Haul Plan (`applyMove`). */
export async function moveFromBinder(
  copyId: string,
  destination: MoveDestination,
  lineChoice?: LineChoice,
): Promise<{ ok: true; label: string } | { ok: false; error: string }> {
  try {
    const { db } = await getOwnerContext();
    const options = await loadMoveOptions(db);
    const res = await applyMove(db, { copyId, destination, lineChoice }, moveNameLookups(options));
    return { ok: true, label: res.destinationLabel };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

/**
 * The copy to place for "Add a card found here": the oldest copy of that printing and Dex variant still waiting in
 * her haul (the Backfill rule, lib/backfill/waiting.ts). Null when none is waiting any more (a stale pick).
 */
export async function waitingCopyFor(
  tcgdexId: string,
  dexVariantRaw: string,
): Promise<{ ok: true; copyId: string | null } | { ok: false; error: string }> {
  try {
    const { db } = await getOwnerContext();
    const pool = await loadWaiting(db);
    return { ok: true, copyId: pool.get(waitingKey(tcgdexId, dexVariantRaw))?.copyIds[0] ?? null };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
