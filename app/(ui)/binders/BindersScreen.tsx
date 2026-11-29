"use client";

/**
 * Binders: one tab per binder, opening on the first general binder's browser (approved mockup, 2026-11-29), plus the
 * capacity overview every binder had before.
 *
 * Specialty binders get the browser in a later round (Karvi, 2026-11-29); their tab shows the overview, which already
 * lists a specialty binder's cards image-first (UIL-055). Client-driven like the rest of the screen, so nothing reads
 * the database at build time.
 */

import { useCallback, useEffect, useState } from "react";
import { isUnreached, LOST, reach } from "../_components/reach";
import { CapacityScreen } from "./CapacityScreen";
import { BinderBrowser } from "./BinderBrowser";
import { loadBinderBrowse, type BrowseLoad } from "./browse-actions";

const OVERVIEW = "__overview__";

export function BindersScreen() {
  const [selected, setSelected] = useState<string | null>(null);
  const [data, setData] = useState<Extract<BrowseLoad, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  /** Bumped on every read so an older, slower answer never overwrites a newer one. */
  const [token, setToken] = useState(0);

  const read = useCallback(async (binderId: string | null) => {
    const res = await reach(() => loadBinderBrowse(binderId), LOST.load);
    if (isUnreached(res) || !res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    setData(res);
  }, []);

  useEffect(() => {
    let alive = true;
    const id = selected === OVERVIEW ? null : selected;
    void reach(() => loadBinderBrowse(id), LOST.load).then((res) => {
      if (!alive) return;
      if (isUnreached(res) || !res.ok) setError(res.error);
      else {
        setError(null);
        setData(res);
      }
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [selected, token]);

  const tabs = data?.tabs ?? [];
  const current =
    selected === OVERVIEW
      ? OVERVIEW
      : (tabs.find((t) => t.id === selected)?.id ??
        data?.input?.binder.id ??
        (data ? OVERVIEW : null));
  const currentTab = tabs.find((t) => t.id === current);
  const showBrowser = currentTab?.type === "general" && data?.input?.binder.id === current;

  return (
    <div className="bb-wrap">
      {tabs.length > 0 ? (
        <nav className="panel bb-tabs" role="tablist" aria-label="Binders">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={current === t.id}
              className={current === t.id ? "on" : ""}
              onClick={() => {
                setLoading(true);
                setSelected(t.id);
              }}
            >
              {t.name} · {t.type}
            </button>
          ))}
          <button
            type="button"
            role="tab"
            aria-selected={current === OVERVIEW}
            className={current === OVERVIEW ? "on" : ""}
            onClick={() => setSelected(OVERVIEW)}
          >
            All binders · capacity
          </button>
        </nav>
      ) : null}

      {error ? (
        <div className="alertbar" role="alert" style={{ background: "#FFD9DF" }}>
          <span>!</span>
          <b>{error}</b>
          <button
            type="button"
            className="btn sm"
            style={{ marginLeft: "auto" }}
            onClick={() => setToken((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      ) : null}

      {!data && !error ? (
        <div className="stub panel">
          <p>Reading your binders…</p>
        </div>
      ) : null}

      {data && current === OVERVIEW ? <CapacityScreen /> : null}

      {data && currentTab?.type === "specialty" ? (
        <>
          <div className="stub panel">
            <p>
              Specialty binders get this browser in a later round. Until then, open{" "}
              {currentTab.name} below to see its cards.
            </p>
          </div>
          <CapacityScreen />
        </>
      ) : null}

      {data && currentTab?.type === "general" && (loading || !showBrowser) ? (
        <div className="stub panel">
          <p>Reading {currentTab.name}…</p>
        </div>
      ) : null}

      {data?.input && showBrowser && !loading ? (
        <BinderBrowser
          key={data.input.binder.id}
          input={data.input}
          bands={data.bands}
          onChanged={() => read(data.input!.binder.id)}
        />
      ) : null}
    </div>
  );
}
