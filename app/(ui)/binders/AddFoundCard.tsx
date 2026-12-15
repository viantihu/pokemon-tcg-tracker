"use client";

/**
 * "+ Add a card found here" (approved mockup, 2026-11-29): she is holding the binder, finds a card the app does not
 * list, and records it where it sits.
 *
 * NOTHING NEW IS CREATED HERE (UIL-098). Dex is the source of truth for what she owns, so the card she picks is one
 * already WAITING IN HER HAUL — the same picker and the same "not waiting" words as Backfill. Placing it is the
 * shared Move sheet, opened on the band and half she was looking at, so the rules, the line popup for a back-half
 * card, and the full-section refusals are the ones every other screen uses (her rule: moving or adding works the same
 * everywhere). Before that, a rules check says when where she found it is not where the rules would put it.
 */

import { useEffect, useState } from "react";
import { formatCollectorNumber } from "@/lib/catalog/collector-number";
import type { BrowseCard, BrowseShelvedCopy } from "@/lib/surfaces/binder-browse";
import { CardFace } from "../_components/CardFace";
import { CardResultsGrid } from "../_components/CardResultsGrid";
import { bandMeta } from "../_components/plan-meta";
import { LOST, reach } from "../_components/reach";
import { searchWaiting } from "../backfill/actions";
import type { WaitingCard } from "../backfill/backfill-types";
import { NOT_WAITING_EMPTY } from "../backfill/BackfillScreen";
import { lookupAnswer } from "../look/actions";
import { waitingCopyFor } from "./browse-actions";

export interface AddSpot {
  half: "front" | "back";
  band: string;
}

interface Checked {
  naturalBand: string | null;
  formsALine: boolean;
}

export function AddFoundCard({
  spot,
  binderName,
  bandLabel,
  shelvedHere,
  onClose,
  onPlace,
}: {
  spot: AddSpot;
  binderName: string;
  bandLabel: string;
  /** What this binder already holds, for the duplicate check. */
  shelvedHere: readonly BrowseShelvedCopy[];
  onClose: () => void;
  /** Open the shared Move sheet for the waiting copy, on this spot. */
  onPlace: (card: BrowseCard) => Promise<void>;
}) {
  const [picked, setPicked] = useState<WaitingCard | null>(null);
  const [checked, setChecked] = useState<Checked | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function pick(card: WaitingCard) {
    setPicked(card);
    setChecked(null);
    setError(null);
    const res = await reach(() => lookupAnswer(card.tcgdexId), LOST.read);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setChecked({ naturalBand: res.answer?.bandKey ?? null, formsALine: res.formsALine !== false });
  }

  async function place() {
    if (!picked) return;
    setBusy(true);
    setError(null);
    const res = await reach(() => waitingCopyFor(picked.tcgdexId, picked.dexVariantRaw), LOST.read);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (!res.copyId) {
      setError("That card is no longer waiting in your haul. It may have been placed already.");
      return;
    }
    await onPlace({
      copyId: res.copyId,
      tcgdexId: picked.tcgdexId,
      name: picked.name,
      dexId: null,
      setId: picked.setId,
      setName: picked.setName,
      releaseDate: null,
      localId: picked.localId,
      setCardCountOfficial: picked.setCardCountOfficial ?? null,
      variant: "normal",
      imageUrl: picked.imageUrl,
      addedAt: "",
    });
  }

  const where = `${binderName} · ${spot.half === "front" ? "Front" : "Back"} · ${bandLabel}`;
  const dupe = picked ? shelvedHere.find((c) => c.tcgdexId === picked.tcgdexId) : undefined;
  const number = picked ? formatCollectorNumber(picked.localId, picked.setCardCountOfficial) : null;
  const wrongBand =
    checked?.naturalBand && checked.naturalBand !== spot.band
      ? bandMeta(checked.naturalBand).display
      : null;

  return (
    <div
      className="veil on"
      role="dialog"
      aria-modal="true"
      aria-label="Add a card found here"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dsheet panel">
        <div className="cap">
          <span className="t">ADD A CARD FOUND HERE</span>
          <span className="n">From your haul</span>
          <button
            type="button"
            className="btn sm"
            style={{ background: "var(--panel-2)", color: "var(--ink)" }}
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className="body" style={{ display: "grid", gap: 14 }}>
          <div className="bb-dest">Recording it where it sits → {where}</div>

          {!picked ? (
            <CardResultsGrid<WaitingCard>
              search={searchWaiting}
              onPick={(c) => void pick(c)}
              placeholder="Set + number or name…"
              emptyText={NOT_WAITING_EMPTY}
            />
          ) : (
            <>
              <div className="hand">
                <CardFace
                  name={picked.name}
                  tcgdexId={picked.tcgdexId}
                  imageUrl={picked.imageUrl}
                  size="m"
                />
                <div style={{ minWidth: 0 }}>
                  <div className="nm" style={{ fontSize: 15 }}>
                    {picked.name}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--ink-2)" }}>
                    {[picked.setName, number, picked.dexVariantRaw].filter(Boolean).join(" · ")}
                  </div>
                  <button
                    type="button"
                    className="btn sm"
                    style={{ marginTop: 8 }}
                    onClick={() => {
                      setPicked(null);
                      setChecked(null);
                    }}
                  >
                    Change
                  </button>
                </div>
              </div>

              {dupe ? (
                <div className="bb-warn" role="note">
                  <b>Rules check · </b>you already have {picked.name}
                  {number ? ` ${number}` : ""} in this binder. The rules would send a second copy to
                  bulk. Add it here anyway, or move it afterwards.
                </div>
              ) : null}
              {wrongBand && !dupe ? (
                <div className="bb-warn" role="note">
                  <b>Rules check · </b>
                  {picked.name} belongs in {wrongBand}, not {bandLabel}. It will be recorded here
                  because that is where you found it.
                </div>
              ) : null}
              {checked && spot.half === "back" && !checked.formsALine ? (
                <div className="bb-warn" role="note">
                  <b>Rules check · </b>
                  {picked.name} has no evolutions, so it is never in a line. The back half holds
                  lines only; the Move sheet offers the front half instead.
                </div>
              ) : null}

              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !checked}
                onClick={() => void place()}
                style={{ justifyContent: "center" }}
              >
                {busy ? "Finding it in your haul…" : "Place it here ▶"}
              </button>
              <div style={{ fontSize: 10, color: "var(--ink-2)" }} className="u">
                {spot.half === "back"
                  ? "Next: the Move sheet opens on this spot, with its line picker."
                  : "Next: the Move sheet opens on this spot. Confirm there."}
              </div>
            </>
          )}

          {error ? (
            <div className="alertbar" role="alert" style={{ background: "#FFD9DF" }}>
              <span>!</span>
              <b>{error}</b>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
