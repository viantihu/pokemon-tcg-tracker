/**
 * The binder browser on real Postgres (PGlite, every migration).
 *
 * The browser lays out what the `binder_section` view counts, so the two can never disagree: for every half, the
 * browser's cards + blocks + gaps and its free pockets equal the view's shelved + block pockets + open placeholders
 * and `free_pockets`. A copy in ANOTHER binder never shows here. And the sort (0043) is saved to the binder, defaults
 * to A–Z, and refuses a value it does not know.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import type { DbClient } from "@/lib/repo";
import { buildBinderLayout } from "@/lib/surfaces";
import {
  asSuperuser,
  freshRpcDb,
  OWNER,
  seedCatalogCards,
  seedHaulCopies,
} from "../support/pglite-rpc";
import { pgliteClient } from "../support/pglite-client";

vi.mock("@/lib/plan/session", () => ({
  getOwnerContext: async () => ({ db: pgliteClient(db) as DbClient, ownerId: OWNER }),
  SEEDED_OWNER_ID: "00000000-0000-0000-0000-000000000001",
}));

const { loadBinderBrowse, saveBinderSort } = await import("@/app/(ui)/binders/browse-actions");

const B1 = "b1000000-0000-4000-8000-000000000001";
const B2 = "b2000000-0000-4000-8000-000000000002";
const LINE = "11000000-0000-4000-8000-000000000001";
const id = (n: number) => `c0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

let db: PGlite;
beforeEach(async () => {
  db = await freshRpcDb();
  await asSuperuser(db);
  await db.query(
    `insert into binder (id, owner_id, name, type, pages, pockets_per_page, back_half_start_page, created_at)
       values ($1, $3, 'Binder 1', 'general', 4, 9, 3, now() - interval '1 day'),
              ($2, $3, 'Binder 2', 'general', 4, 9, 3, now())`,
    [B1, B2, OWNER],
  );
  await seedCatalogCards(db, ["sv1-1", "sv1-2", "sv1-3", "sv1-4", "sv1-5"]);
  await seedHaulCopies(db, [
    { id: id(1), catalogCardId: "sv1-1" },
    { id: id(2), catalogCardId: "sv1-2" },
    { id: id(3), catalogCardId: "sv1-3" },
    { id: id(4), catalogCardId: "sv1-4" },
    { id: id(5), catalogCardId: "sv1-5" },
  ]);
  const shelve = (copy: string, binder: string, half: string) =>
    db.query(
      `update copy set role = 'shelved', binder_id = $2, binder_half = $3, color_band = 'red' where id = $1`,
      [copy, binder, half],
    );
  await shelve(id(1), B1, "front");
  await shelve(id(2), B1, "front");
  await shelve(id(3), B1, "back");
  await shelve(id(4), B1, "back"); // in no line: listed after the band's lines
  await shelve(id(5), B2, "front"); // another binder: never shown in Binder 1
  await db.query(
    `insert into evolution_line (id, owner_id, root_dex_id, color_band, binder_id, status)
       values ($1, $2, 4, 'red', $3, 'open')`,
    [LINE, OWNER, B1],
  );
  await db.query(
    `insert into line_slot (owner_id, line_id, stage_index, stage, state, copy_id)
       values ($1, $2, 0, 'Basic', 'filled', $3)`,
    [OWNER, LINE, id(3)],
  );
  await db.query(
    `update copy set line_slot_id = (select id from line_slot where copy_id = $1) where id = $1`,
    [id(3)],
  );
  await db.query(
    `insert into line_slot (owner_id, line_id, stage_index, stage, state) values ($1, $2, 1, 'Stage1', 'placeholder')`,
    [OWNER, LINE],
  );
  await db.query(
    `insert into binder_block (owner_id, binder_id, half, pocket_count, purpose, material)
       values ($1, $2, 'back', 2, 'collection-reserve', 'basicEnergy')`,
    [OWNER, B1],
  );
});
afterEach(async () => {
  await db.close();
});

describe("binder browser · on real Postgres", () => {
  it("counts every half exactly as the binder_section view does, and shows only this binder's cards", async () => {
    const res = await loadBinderBrowse(B1);
    if (!res.ok || !res.input) throw new Error(res.ok ? "no input" : res.error);
    expect(res.tabs.map((t) => t.name)).toEqual(["Binder 1", "Binder 2"]);
    expect(res.input.shelved.map((c) => c.copyId).sort()).toEqual([id(1), id(2), id(3), id(4)]);

    const layout = buildBinderLayout(res.input);
    await asSuperuser(db);
    const view = await db.query<{
      half: string;
      shelved_count: number;
      block_pockets: number;
      open_placeholders: number;
      free_pockets: number;
    }>(`select * from binder_section where binder_id = $1`, [B1]);
    for (const row of view.rows) {
      const half = layout[row.half as "front" | "back"];
      expect(half.cards, row.half).toBe(Number(row.shelved_count));
      expect(half.blocks, row.half).toBe(Number(row.block_pockets));
      expect(half.gaps, row.half).toBe(Number(row.open_placeholders));
      expect(half.free, row.half).toBe(Number(row.free_pockets));
    }
    // The back half: the line (its Basic, then its gap), the loose card, then the blocked pockets.
    const back = layout.items.filter((i) => i.half === "back").map((i) => i.kind);
    expect(back).toEqual(["card", "gap", "card", "block", "block"]);
  });

  it("the sort is A–Z until she changes it, is saved to the binder, and an unknown sort is refused", async () => {
    const first = await loadBinderBrowse(B1);
    expect(first.ok && first.input?.sort).toBe("alpha");
    expect(await saveBinderSort(B1, "set")).toEqual({ ok: true });
    const again = await loadBinderBrowse(B1);
    expect(again.ok && again.input?.sort).toBe("set");
    // Binder 2 keeps its own.
    const other = await loadBinderBrowse(B2);
    expect(other.ok && other.input?.sort).toBe("alpha");
    expect((await saveBinderSort(B1, "bogus" as never)).ok).toBe(false);
    await asSuperuser(db);
    await expect(
      db.query(`update binder set browse_sort = 'bogus' where id = $1`, [B1]),
    ).rejects.toThrow(/binder_browse_sort_known/);
  });
});
