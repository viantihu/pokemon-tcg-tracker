"use client";

/**
 * #504: a holo swapped in for her normal in a front half sends the normal to bulk. The plan names her default box with
 * room; with more than one box she can pick which one instead, here in the spotlight, before Done. A full box is shown
 * but cannot be picked (a full box takes no more cards). Presentational: the screen holds her pick and sends it with
 * Done.
 */

import { boxLoad, hasRoom, initialBox, type BulkUnitView } from "@/lib/plan/bulk-units";

export function SwapBoxPicker({
  boxes,
  pickedId,
  onPick,
  busy = false,
}: {
  boxes: readonly BulkUnitView[];
  /** Her pick, or undefined while she has made none (the box the plan names is shown as picked). */
  pickedId: string | undefined;
  onPick(unitId: string): void;
  busy?: boolean;
}) {
  const shown = pickedId ?? initialBox(boxes);
  return (
    <div className="orow swapbox">
      <div className="ol">WHICH BOX FOR THE CARD IT SWAPS OUT</div>
      <div
        className="ochips boxchips"
        role="group"
        aria-label="Which box for the card it swaps out"
      >
        {boxes.map((u) => {
          const full = !hasRoom(u);
          return (
            <button
              key={u.id}
              type="button"
              className={"ochip" + (shown === u.id ? " on" : "")}
              aria-pressed={shown === u.id}
              disabled={busy || full}
              title={full ? `${u.name} is full. Pick another box.` : undefined}
              onClick={() => onPick(u.id)}
            >
              {u.name} · {boxLoad(u)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
