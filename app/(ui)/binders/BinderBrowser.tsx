"use client";

/**
 * The binder browser (approved mockup, 2026-11-29) — for reconciling a physical binder with the app.
 *
 * Two views of one order. LIST is for finding and fixing: rows grouped by band, each with its computed page and
 * pocket, a thumbnail that enlarges like every other thumbnail, and Move / Remove — the same Move sheet and the same
 * Remove button as Lookup, Lines and the Haul Plan (her rule: moving or adding works the same everywhere). PAGES
 * shows what each physical page should hold, to hold next to the real one. The spine ribbon is the binder's edge,
 * one cell per page.
 *
 * The layout is computed HERE from the rows the server sent (lib/surfaces/binder-browse), so a sort change or a
 * search re-orders without a round trip. The sort is saved to the binder (0043) and applies to both halves.
 */

import { useEffect, useMemo, useState } from "react";
import type { MoveDestination, MoveOptions } from "@/lib/line/types";
import type { LineChoice } from "@/lib/line/popup";
import {
  BROWSE_SORTS,
  BROWSE_SORT_LABEL,
  browseMatches,
  buildBinderLayout,
  isBrowseSort,
  type BrowseCard,
  type BrowseInput,
  type BrowseItem,
  type BrowseLayout,
  type BrowseSort,
} from "@/lib/surfaces/binder-browse";
import { formatCollectorNumber } from "@/lib/catalog/collector-number";
import { CardFace } from "../_components/CardFace";
import { cardCaption } from "../_components/CardLightbox";
import { MoveOverlay, type MoveTargetCard } from "../_components/MoveOverlay";
import { RemoveCopyButton } from "../_components/RemoveCopyButton";
import { bandMeta } from "../_components/plan-meta";
import { lineModelAction } from "../_components/line-popup-actions";
import { LOST, reach } from "../_components/reach";
import { lookupAnswer, lookupMoveOptions, removeCopy } from "../look/actions";
import { lookupMoveTarget } from "../look/LookupScreen";
import { moveFromBinder, saveBinderSort, type BrowseBand } from "./browse-actions";
import { AddFoundCard, type AddSpot } from "./AddFoundCard";

type View = "list" | "pages";
type Filter = "all" | "gaps" | "blocks";
type Half = "front" | "back";

const VARIANT_TAG: Record<string, { label: string; cls: string }> = {
  holo: { label: "Holo", cls: "bb-holo" },
  reverse: { label: "Reverse", cls: "bb-rev" },
  firstEdition: { label: "1st Ed", cls: "" },
  wPromo: { label: "Promo", cls: "" },
};

const STAGE_WORD: Record<string, string> = { Basic: "Basic", Stage1: "Stage 1", Stage2: "Stage 2" };
const stageWord = (s: string | null) => (s ? (STAGE_WORD[s] ?? s) : "");

const pos = (i: { page: number; pocket: number }) => `PG ${i.page} · ${i.pocket}`;
const placed = (i: BrowseItem): i is Exclude<BrowseItem, { kind: "need" }> => i.kind !== "need";

function bandName(key: string | null, bands: BrowseBand[]): string {
  if (!key) return "No band";
  return bands.find((b) => b.key === key)?.display ?? bandMeta(key).display;
}

function Swatch({ band }: { band: string | null }) {
  const m = band ? bandMeta(band) : null;
  return (
    <span
      className={"chip" + (m?.dither ? " dither" : "")}
      style={{ background: m?.color ?? "var(--dead)" }}
      aria-hidden="true"
    />
  );
}

/** A pocket's colour on the spine: the band, a gap, a block, or empty. */
function pocketColor(i: BrowseItem | undefined): string {
  if (!i || !placed(i)) return "#FBF2DD";
  if (i.kind === "gap") return "#FFF6C8";
  if (i.kind === "block") return "#A89D85";
  return i.band ? bandMeta(i.band).color : "#A89D85";
}

export function BinderBrowser({
  input,
  bands,
  onChanged,
}: {
  input: BrowseInput;
  bands: BrowseBand[];
  /** Re-read the binder after a write. */
  onChanged: () => Promise<void>;
}) {
  const [sort, setSort] = useState<BrowseSort>(input.sort);
  const [view, setView] = useState<View>("list");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [moveOptions, setMoveOptions] = useState<MoveOptions | null>(null);
  const [moveTarget, setMoveTarget] = useState<MoveTargetCard | null>(null);
  const [openLine, setOpenLine] = useState(false);
  const [adding, setAdding] = useState<AddSpot | null>(null);
  /** PAGES: the pocket she tapped, offered Move and Remove (a pocket is too small for both buttons). */
  const [picked, setPicked] = useState<Extract<BrowseItem, { kind: "card" }> | null>(null);

  const layout = useMemo(() => buildBinderLayout({ ...input, sort }), [input, sort]);
  const query = q.trim();
  const isHit = (i: BrowseItem) =>
    i.kind === "card" && query !== "" && browseMatches(i.card, query);
  const hits = useMemo(
    () =>
      query ? layout.items.filter((i) => i.kind === "card" && browseMatches(i.card, query)) : [],
    [layout, query],
  );
  const binderBands = useMemo(() => {
    const keys = bands.map((b) => b.key);
    for (const i of layout.items) if (i.band && !keys.includes(i.band)) keys.push(i.band);
    return keys;
  }, [bands, layout]);
  const ppp = layout.pocketsPerPage;
  const lastPage = Math.max(layout.pages, ...layout.items.filter(placed).map((i) => i.page));

  function flash(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  }

  async function changeSort(next: string) {
    if (!isBrowseSort(next)) return;
    const prev = sort;
    setSort(next);
    const res = await reach(() => saveBinderSort(input.binder.id, next), LOST.action);
    if (!res.ok) {
      setSort(prev);
      setError(`Could not save the sort: ${res.error}`);
      return;
    }
    flash(`Sort saved for ${input.binder.name} · both halves`);
  }

  /** Open the shared Move sheet for one card, built exactly as Lookup builds it (same words, same leaves-a-line). */
  async function openMove(card: BrowseCard, initial?: MoveDestination, lineOnMount = false) {
    setError(null);
    setBusy(true);
    try {
      let opts = moveOptions;
      if (!opts) {
        const r = await reach(() => lookupMoveOptions(), LOST.read);
        if (!r.ok) {
          setError(r.error);
          return;
        }
        opts = r.options;
        setMoveOptions(opts);
      }
      const res = await reach(() => lookupAnswer(card.tcgdexId), LOST.read);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const copy = res.copies.find((c) => c.copyId === card.copyId);
      if (!res.answer || !copy) {
        setError("That card has changed since this page loaded. Reload to see where it is now.");
        return;
      }
      const target = lookupMoveTarget(res.answer, copy, res.formsALine !== false);
      setOpenLine(lineOnMount);
      setMoveTarget(initial ? { ...target, initial } : target);
    } finally {
      setBusy(false);
    }
  }

  async function onMoveConfirm(dest: MoveDestination, lineChoice?: LineChoice) {
    if (!moveTarget) return;
    const target = moveTarget;
    setBusy(true);
    setError(null);
    const res = await reach(() => moveFromBinder(target.copyId, dest, lineChoice), LOST.action);
    setBusy(false);
    setMoveTarget(null);
    if (!res.ok) {
      setError(`Could not move ${target.name}: ${res.error}`);
      return;
    }
    await onChanged();
    flash(`Moved · ${target.name} → ${res.label}`);
  }

  async function onRemove(card: BrowseCard) {
    setBusy(true);
    setError(null);
    const res = await reach(() => removeCopy(card.copyId), LOST.action);
    setBusy(false);
    if (!res.ok) {
      setError(`Could not remove ${card.name}: ${res.error}`);
      return;
    }
    setMoveTarget(null);
    await onChanged();
    flash(`Removed · ${card.name}`);
  }

  function jumpTo(p: number) {
    if (view === "pages") {
      setPage(p % 2 === 0 ? p - 1 : p);
      return;
    }
    const first = layout.items.filter(placed).find((i) => i.page >= p);
    if (first)
      document
        .getElementById(`bb-${first.half}-${first.band ?? "none"}`)
        ?.scrollIntoView({ behavior: "smooth" });
  }

  function jumpBand(half: Half, band: string | null) {
    if (view === "pages") {
      const first = layout.items.filter(placed).find((i) => i.half === half && i.band === band);
      if (first) setPage(first.page % 2 === 0 ? first.page - 1 : first.page);
      return;
    }
    document.getElementById(`bb-${half}-${band ?? "none"}`)?.scrollIntoView({ behavior: "smooth" });
  }

  function onSearch(next: string) {
    setQ(next);
    if (view === "pages" && next.trim()) {
      const first = layout.items.find(
        (i) => i.kind === "card" && browseMatches(i.card, next.trim()),
      );
      if (first && placed(first)) setPage(first.page % 2 === 0 ? first.page - 1 : first.page);
    }
  }

  const spread = page % 2 === 0 ? page - 1 : page;

  return (
    <div className="bb-wrap">
      <section className="panel bb-head">
        <div className="bb-meta u">
          {layout.pages} pages · {ppp} pockets
          {layout.back.capacity > 0
            ? ` · back half from page ${layout.backStartPage}`
            : " · no back half"}
        </div>
        <div className="bb-tools">
          <label className="bb-search">
            <input
              type="search"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Find in this binder: name, set, or number"
              aria-label="Find in this binder"
              autoComplete="off"
            />
            <span className="ct u">
              {query ? `${hits.length} match${hits.length === 1 ? "" : "es"}` : ""}
            </span>
          </label>
          <div className="segbar" role="group" aria-label="View" style={{ marginLeft: 0 }}>
            <button
              type="button"
              className={"seg u" + (view === "list" ? " on" : "")}
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              List
            </button>
            <button
              type="button"
              className={"seg u" + (view === "pages" ? " on" : "")}
              aria-pressed={view === "pages"}
              onClick={() => setView("pages")}
            >
              Pages
            </button>
          </div>
          <label className="bb-sort u">
            Sort
            <select value={sort} onChange={(e) => void changeSort(e.target.value)}>
              {BROWSE_SORTS.map((s) => (
                <option key={s} value={s}>
                  {BROWSE_SORT_LABEL[s]}
                </option>
              ))}
            </select>
            <span style={{ color: "var(--ink-3)", fontSize: 9 }}>Saved · both halves</span>
          </label>
        </div>
        <Spine
          layout={layout}
          lastPage={lastPage}
          hitPages={new Set(hits.filter(placed).map((i) => i.page))}
          current={view === "pages" ? [spread, spread + 1] : []}
          onPick={jumpTo}
        />
      </section>

      {error ? (
        <div className="alertbar" role="alert" style={{ background: "#FFD9DF" }}>
          <span>!</span>
          <b>{error}</b>
        </div>
      ) : null}

      <div className="bb-body">
        <aside className="panel bb-rail" aria-label="Bands">
          {(["front", "back"] as const).map((half) =>
            layout[half].capacity === 0 && !layout.items.some((i) => i.half === half) ? null : (
              <div key={half}>
                <h3>{half === "front" ? "Front · singles" : "Back · lines"}</h3>
                <CapBar s={layout[half]} />
                <div className="bands">
                  {[...binderBands, null].map((band) => {
                    const xs = layout.items
                      .filter((i) => i.half === half && i.band === band)
                      .filter(placed);
                    if (band === null && xs.length === 0) return null;
                    const n =
                      half === "front"
                        ? xs.length
                        : Object.values(layout.lines).filter((l) => l.band === band).length;
                    const pp = xs.length
                      ? `PG ${xs[0].page}${xs[xs.length - 1].page !== xs[0].page ? `–${xs[xs.length - 1].page}` : ""}`
                      : "Empty";
                    return (
                      <button
                        key={band ?? "none"}
                        type="button"
                        className={"bb-bandbtn" + (xs.length === 0 ? " bb-nil" : "")}
                        onClick={() => jumpBand(half, band)}
                      >
                        <Swatch band={band} />
                        <span className="nm">{bandName(band, bands)}</span>
                        <span className="ct">
                          {n}
                          {half === "back" ? " LN" : ""}
                        </span>
                        <span className="pp">{pp}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ),
          )}
        </aside>

        <section className="panel bb-main">
          <div className="bb-filters">
            {(
              [
                ["all", "Everything"],
                ["gaps", `Gaps · ${layout.front.gaps + layout.back.gaps}`],
                ["blocks", `Blocks · ${layout.front.blocks + layout.back.blocks}`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={"chiptag u" + (filter === k ? " on" : "")}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
                style={{ minHeight: 36 }}
              >
                {label}
              </button>
            ))}
            <span className="hint">Page · pocket is worked out from the sort, not stored</span>
          </div>

          {view === "list" ? (
            <ListView
              layout={layout}
              bands={bands}
              binderBands={binderBands}
              sort={sort}
              filter={filter}
              query={query}
              isHit={isHit}
              busy={busy}
              onMove={(c) => void openMove(c)}
              onRemove={onRemove}
              onAdd={(spot) => setAdding(spot)}
            />
          ) : (
            <PagesView
              layout={layout}
              spread={spread}
              lastPage={lastPage}
              query={query}
              isHit={isHit}
              onStep={(d) => setPage(Math.max(1, Math.min(lastPage, spread + d)))}
              onNextHit={() => {
                const pagesWithHits = hits.filter(placed).map((i) => i.page);
                const next = pagesWithHits.find((p) => p > spread + 1) ?? pagesWithHits[0];
                if (next) setPage(next % 2 === 0 ? next - 1 : next);
              }}
              onOpen={(i) => setPicked(i)}
            />
          )}
        </section>
      </div>

      {moveTarget && moveOptions ? (
        <MoveOverlay
          card={moveTarget}
          options={moveOptions}
          openLineOnMount={openLine}
          lineModel={async (proposal) => {
            const res = await reach(
              () => lineModelAction(moveTarget.copyId, proposal),
              LOST.action,
            );
            if (!res.ok) throw new Error(res.error);
            return res.model;
          }}
          onConfirm={onMoveConfirm}
          onClose={() => setMoveTarget(null)}
        />
      ) : null}

      {picked ? (
        <PocketSheet
          item={picked}
          busy={busy}
          onMove={() => {
            const c = picked.card;
            setPicked(null);
            void openMove(c);
          }}
          onRemove={async () => {
            await onRemove(picked.card);
            setPicked(null);
          }}
          onClose={() => setPicked(null)}
        />
      ) : null}

      {adding ? (
        <AddFoundCard
          spot={adding}
          binderName={input.binder.name}
          bandLabel={bandName(adding.band, bands)}
          shelvedHere={input.shelved}
          onClose={() => setAdding(null)}
          onPlace={async (card) => {
            setAdding(null);
            await openMove(
              card,
              { kind: "shelf", binderId: input.binder.id, half: adding.half, band: adding.band },
              adding.half === "back",
            );
          }}
        />
      ) : null}

      {toast ? (
        <div className="toast on" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}

function CapBar({ s }: { s: BrowseLayout["front"] }) {
  const total = Math.max(s.capacity, s.cards + s.gaps + s.blocks, 1);
  const pc = (n: number) => `${(n * 100) / total}%`;
  return (
    <>
      <div className="bb-cap" aria-hidden="true">
        <i style={{ width: pc(s.cards), background: "var(--ink-3)" }} />
        <i style={{ width: pc(s.blocks), background: "var(--dead)" }} />
        <i style={{ width: pc(s.gaps), background: "var(--note)" }} />
      </div>
      <div className="bb-capk">
        <span>
          <b>{s.cards}</b> cards
        </span>
        {s.blocks ? (
          <span>
            <b>{s.blocks}</b> blocked
          </span>
        ) : null}
        {s.gaps ? (
          <span>
            <b>{s.gaps}</b> gaps
          </span>
        ) : null}
        <span>
          <b>{s.free}</b> free of {s.capacity}
        </span>
      </div>
      {s.over > 0 ? (
        <div className="bb-over" role="note">
          <b>{s.over} more than fit.</b> This half holds {s.capacity} pockets. The extra cards are
          listed past the last page, marked OVER. Move them or add pages in Settings.
        </div>
      ) : null}
    </>
  );
}

function Spine({
  layout,
  lastPage,
  hitPages,
  current,
  onPick,
}: {
  layout: BrowseLayout;
  lastPage: number;
  hitPages: Set<number>;
  current: number[];
  onPick: (page: number) => void;
}) {
  const byPage = new Map<number, BrowseItem[]>();
  for (const i of layout.items) {
    if (!placed(i)) continue;
    byPage.set(i.page, [...(byPage.get(i.page) ?? []), i]);
  }
  const ppp = layout.pocketsPerPage;
  const cells = [];
  for (let p = 1; p <= lastPage; p++) {
    const ps = byPage.get(p) ?? [];
    const stops: string[] = [];
    for (let k = 1; k <= ppp; k++) {
      const c = pocketColor(ps.find((i) => placed(i) && i.pocket === k));
      stops.push(`${c} ${((k - 1) * 100) / ppp}% ${(k * 100) / ppp}%`);
    }
    const over = p > layout.pages;
    cells.push(
      <button
        key={p}
        type="button"
        className={
          "bb-pg" +
          (p === layout.backStartPage && layout.back.capacity > 0 ? " bb-split" : "") +
          (current.includes(p) ? " bb-cur" : "") +
          (hitPages.has(p) ? " bb-hit" : "") +
          (over ? " bb-overp" : "")
        }
        style={{ background: `linear-gradient(to bottom, ${stops.join(", ")})` }}
        title={`Page ${p}${over ? " (past the last page)" : ""}`}
        aria-label={`Page ${p}`}
        onClick={() => onPick(p)}
      />,
    );
  }
  const backStart = layout.backStartPage;
  return (
    <div className="bb-spine">
      <div className="lbl">
        <span>
          Spine · {layout.pages} pages
          {layout.back.capacity > 0
            ? ` · front 1–${backStart - 1} | back ${backStart}–${layout.pages}`
            : ""}
        </span>
        <span>Each cell = 1 page, {layout.pocketsPerPage} pockets top→bottom</span>
      </div>
      <div className="bb-ribbon">{cells}</div>
    </div>
  );
}

function Tags({ item }: { item: BrowseItem }) {
  const tags: { label: string; cls: string }[] = [];
  if (item.kind === "card") {
    const number = formatCollectorNumber(item.card.localId, item.card.setCardCountOfficial);
    const set = item.card.setId ? item.card.setId.toUpperCase() : null;
    if (set || number) tags.push({ label: [set, number].filter(Boolean).join(" "), cls: "" });
    const v = VARIANT_TAG[item.card.variant];
    if (v) tags.push(v);
    if (item.stage && item.stage !== "Basic") tags.push({ label: stageWord(item.stage), cls: "" });
  }
  if (item.kind === "gap") tags.push({ label: "On wishlist", cls: "bb-wish" });
  if (placed(item) && item.over) tags.push({ label: "Over", cls: "bb-overt" });
  return (
    <span className="tags">
      {tags.map((t) => (
        <span key={t.label} className={"bb-tag " + t.cls}>
          {t.label}
        </span>
      ))}
    </span>
  );
}

function ListView({
  layout,
  bands,
  binderBands,
  sort,
  filter,
  query,
  isHit,
  busy,
  onMove,
  onRemove,
  onAdd,
}: {
  layout: BrowseLayout;
  bands: BrowseBand[];
  binderBands: string[];
  sort: BrowseSort;
  filter: Filter;
  query: string;
  isHit: (i: BrowseItem) => boolean;
  busy: boolean;
  onMove: (c: BrowseCard) => void;
  onRemove: (c: BrowseCard) => Promise<void>;
  onAdd: (spot: AddSpot) => void;
}) {
  const show = (i: BrowseItem) =>
    (filter === "all" ||
      (filter === "gaps" && i.kind === "gap") ||
      (filter === "blocks" && (i.kind === "block" || i.kind === "need"))) &&
    (!query || isHit(i));
  const narrowed = filter !== "all" || query !== "";
  const sortWord = BROWSE_SORT_LABEL[sort].toUpperCase();

  const halves = (["front", "back"] as const).filter(
    (h) => layout[h].capacity > 0 || layout.items.some((i) => i.half === h),
  );
  const out = [];
  let shown = 0;
  for (const half of halves) {
    const sections = [];
    for (const band of [...binderBands, null]) {
      const xs = layout.items.filter((i) => i.half === half && i.band === band);
      const vis = xs.filter(show);
      if (band === null && xs.length === 0) continue;
      if (narrowed && vis.length === 0) continue;
      shown += vis.length;
      const placedXs = xs.filter(placed);
      const pp = placedXs.length
        ? `PG ${placedXs[0].page}${placedXs[placedXs.length - 1].page !== placedXs[0].page ? `–${placedXs[placedXs.length - 1].page}` : ""}`
        : "";
      const lineCount = Object.values(layout.lines).filter((l) => l.band === band).length;
      const rows = [];
      let lastLine: string | null = null;
      for (const [k, i] of xs.entries()) {
        if (!show(i)) continue;
        const lineId = i.lineId;
        if (lineId && lineId !== lastLine) {
          lastLine = lineId;
          const l = layout.lines[lineId];
          if (l) {
            rows.push(
              <div key={`L-${lineId}`} className="bb-row bb-line">
                <span className="pos" />
                <span />
                <span className="nm">
                  {l.rootName} line · {l.filled}/{l.total} filled
                </span>
                <span className={"bb-status bb-" + l.status}>{l.status}</span>
              </div>,
            );
          }
        } else if (!lineId) {
          lastLine = null;
        }
        rows.push(
          <Row
            key={rowKey(i, k)}
            item={i}
            hit={isHit(i)}
            busy={busy}
            onMove={onMove}
            onRemove={onRemove}
          />,
        );
      }
      sections.push(
        <div key={`${half}-${band}`} className="bb-bandsec" id={`bb-${half}-${band ?? "none"}`}>
          <div className="bb-bandhead">
            <Swatch band={band} />
            <span className="nm">{bandName(band, bands)}</span>
            <span className="ct">
              {half === "front" ? `${xs.length} cards` : `${lineCount} lines`}
              {pp ? ` · ${pp}` : ""}
            </span>
          </div>
          {xs.length === 0 ? <div className="bb-empty">Nothing in this band yet.</div> : null}
          {rows}
          {!narrowed && band !== null ? (
            <div className="bb-addrow">
              <button type="button" className="bb-addbtn" onClick={() => onAdd({ half, band })}>
                + Add a card found here
              </button>
            </div>
          ) : null}
        </div>,
      );
    }
    out.push(
      <div key={half}>
        <div className="bb-half">
          <span>{half === "front" ? "Front half · singles" : "Back half · evolution lines"}</span>
          <span>
            {half === "front"
              ? `Bands in rainbow order · ${sortWord} inside each band`
              : `Lines by ${sortWord} inside each band · stages in order`}
          </span>
        </div>
        {sections}
      </div>,
    );
  }
  return (
    <div>
      {out}
      {narrowed && shown === 0 ? (
        <div className="bb-empty" style={{ paddingLeft: 12 }}>
          {query
            ? `Nothing in this binder matches “${query}”.`
            : "Nothing to show for this filter."}
        </div>
      ) : null}
    </div>
  );
}

function rowKey(i: BrowseItem, k: number): string {
  if (i.kind === "card") return i.card.copyId;
  return `${i.kind}-${i.half}-${"page" in i ? `${i.page}-${i.pocket}` : `${i.lineId}-${i.stage}-${k}`}`;
}

function Row({
  item,
  hit,
  busy,
  onMove,
  onRemove,
}: {
  item: BrowseItem;
  hit: boolean;
  busy: boolean;
  onMove: (c: BrowseCard) => void;
  onRemove: (c: BrowseCard) => Promise<void>;
}) {
  const inLine = !!item.lineId;
  const cls =
    "bb-row" +
    (inLine ? " bb-slot" : "") +
    (item.kind === "gap" ? " bb-gap" : "") +
    (item.kind === "block" || item.kind === "need" ? " bb-blk" : "") +
    (hit ? " bb-mark" : "");
  const position = placed(item) ? (
    <span className={"pos u" + (item.over ? " bb-over" : "")}>{pos(item)}</span>
  ) : (
    <span className="pos u" title="Holds no pocket yet">
      —
    </span>
  );
  if (item.kind === "card") {
    const c = item.card;
    return (
      <div className={cls}>
        {position}
        <CardFace
          name={c.name}
          tcgdexId={c.tcgdexId}
          imageUrl={c.imageUrl}
          size="s"
          zoomable
          caption={cardCaption(c.setName, formatCollectorNumber(c.localId, c.setCardCountOfficial))}
        />
        <span className="nm">{c.name}</span>
        <Tags item={item} />
        <span className="acts">
          <button type="button" className="btn sm" disabled={busy} onClick={() => onMove(c)}>
            ↔ Move
          </button>
          <RemoveCopyButton onRemove={() => onRemove(c)} busy={busy} what={c.name} />
        </span>
      </div>
    );
  }
  const name =
    item.kind === "gap"
      ? item.wantName
        ? `Empty pocket · waiting for ${item.wantName}`
        : "Empty pocket"
      : item.kind === "block"
        ? `Blocked · ${item.label}`
        : "Blocked stage · nothing fills it yet";
  const sub =
    item.kind === "gap" || item.kind === "need" || item.kind === "block"
      ? stageWord(item.stage)
      : "";
  return (
    <div className={cls}>
      {position}
      <span className="noface" aria-hidden="true">
        {item.kind === "gap" ? "?" : ""}
      </span>
      <span className="nm">
        {name}
        {sub ? <small>{sub}</small> : null}
      </span>
      <Tags item={item} />
      <span />
    </div>
  );
}

function PagesView({
  layout,
  spread,
  lastPage,
  query,
  isHit,
  onStep,
  onNextHit,
  onOpen,
}: {
  layout: BrowseLayout;
  spread: number;
  lastPage: number;
  query: string;
  isHit: (i: BrowseItem) => boolean;
  onStep: (delta: number) => void;
  onNextHit: () => void;
  onOpen: (i: Extract<BrowseItem, { kind: "card" }>) => void;
}) {
  const ppp = layout.pocketsPerPage;
  const page = (p: number) => {
    const xs = layout.items.filter(placed).filter((i) => i.page === p);
    const bandsOn = [...new Set(xs.map((i) => i.band).filter((b): b is string => !!b))];
    const over = p > layout.pages;
    const pockets = [];
    for (let k = 1; k <= ppp; k++) {
      const i = xs.find((x) => x.pocket === k);
      pockets.push(<Pocket key={k} item={i} query={query} isHit={isHit} onOpen={onOpen} />);
    }
    return (
      <div className={"bb-page" + (over ? " bb-overp" : "")} key={p}>
        <div className="ph">
          <span>
            Page {p} · {over ? "past the last page" : p < layout.backStartPage ? "front" : "back"}
          </span>
          <span>{bandsOn.map((b) => bandMeta(b).display).join(" → ")}</span>
        </div>
        <div className="bb-grid9">{pockets}</div>
      </div>
    );
  };
  return (
    <div className="bb-pages">
      <div className="bb-pnav">
        <button type="button" className="btn sm" onClick={() => onStep(-2)} disabled={spread <= 1}>
          ◀ Prev
        </button>
        <button
          type="button"
          className="btn sm"
          onClick={() => onStep(2)}
          disabled={spread + 1 >= lastPage}
        >
          Next ▶
        </button>
        <span className="where">
          Pages {spread}–{Math.min(spread + 1, lastPage)} of {lastPage}
        </span>
        <span style={{ flex: 1 }} />
        {query ? (
          <button type="button" className="btn sm" onClick={onNextHit}>
            Next match ▶
          </button>
        ) : null}
        <span className="sub">What these pages should hold if the binder matches the app</span>
      </div>
      <div className="bb-spread">
        {page(spread)}
        {spread + 1 <= lastPage ? page(spread + 1) : null}
      </div>
      <div className="bb-legend">
        <span>
          <i style={{ background: "var(--panel)" }} />
          Card · tap to move or remove
        </span>
        <span>
          <i style={{ background: "var(--note)" }} />
          Gap held for a line
        </span>
        <span>
          <i className="dither" style={{ background: "var(--dead)" }} />
          Blocked pocket
        </span>
        <span>
          <i style={{ borderStyle: "dashed", background: "transparent" }} />
          Free
        </span>
      </div>
    </div>
  );
}

function Pocket({
  item,
  query,
  isHit,
  onOpen,
}: {
  item: BrowseItem | undefined;
  query: string;
  isHit: (i: BrowseItem) => boolean;
  onOpen: (i: Extract<BrowseItem, { kind: "card" }>) => void;
}) {
  if (!item || !placed(item)) {
    return (
      <div className="bb-pk bb-free">
        <span className="n u">Free</span>
      </div>
    );
  }
  const hit = isHit(item);
  const dim = query !== "" && !hit;
  const m = item.band ? bandMeta(item.band) : null;
  const strip = (
    <span
      className={"bstrip" + (m?.dither ? " dither" : "")}
      style={{ background: m?.color ?? "var(--dead)" }}
    />
  );
  if (item.kind === "card") {
    const c = item.card;
    return (
      <button
        type="button"
        className={"bb-pk" + (hit ? " bb-hit" : "") + (dim ? " bb-dim" : "")}
        title={`${pos(item)} · tap to move or remove`}
        onClick={() => onOpen(item)}
      >
        {strip}
        <span className="n">{c.name}</span>
        <span className="s">
          <span>{[c.setId?.toUpperCase(), c.localId].filter(Boolean).join(" ")}</span>
          <span>#{item.pocket}</span>
        </span>
      </button>
    );
  }
  return (
    <div
      className={"bb-pk " + (item.kind === "gap" ? "bb-gap" : "bb-blk") + (dim ? " bb-dim" : "")}
      title={pos(item)}
    >
      {strip}
      <span className="n">
        {item.kind === "gap"
          ? `Gap: ${item.wantName ?? stageWord(item.stage)}`
          : `Blocked: ${item.label}`}
      </span>
      <span className="s">
        <span className="u">{item.kind === "gap" ? "Wishlist" : "Filler"}</span>
        <span>#{item.pocket}</span>
      </span>
    </div>
  );
}

/** A tapped pocket in PAGES: the card, where it sits, and the same Move and Remove as a LIST row. */
function PocketSheet({
  item,
  busy,
  onMove,
  onRemove,
  onClose,
}: {
  item: Extract<BrowseItem, { kind: "card" }>;
  busy: boolean;
  onMove: () => void;
  onRemove: () => Promise<void>;
  onClose: () => void;
}) {
  const c = item.card;
  const number = formatCollectorNumber(c.localId, c.setCardCountOfficial);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="veil on"
      role="dialog"
      aria-modal="true"
      aria-label={c.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dsheet panel" style={{ maxWidth: 520 }}>
        <div className="cap">
          <span className="t">{pos(item)}</span>
          <button
            type="button"
            className="btn sm"
            style={{ background: "var(--panel-2)", color: "var(--ink)" }}
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className="body">
          <div className="hand" style={{ marginBottom: 14 }}>
            <CardFace
              name={c.name}
              tcgdexId={c.tcgdexId}
              imageUrl={c.imageUrl}
              size="m"
              zoomable
              caption={cardCaption(c.setName, number)}
            />
            <div style={{ minWidth: 0 }}>
              <div className="nm" style={{ fontSize: 15 }}>
                {c.name}
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-2)" }}>
                {[c.setName, number].filter(Boolean).join(" · ")}
              </div>
              <div style={{ marginTop: 6 }}>
                <Tags item={item} />
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={onMove}>
              ↔ Move
            </button>
            <RemoveCopyButton onRemove={onRemove} busy={busy} what={c.name} />
          </div>
        </div>
      </div>
    </div>
  );
}
