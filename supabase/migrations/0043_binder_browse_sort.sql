-- 0043_binder_browse_sort — the order she keeps each binder in, for the binder browser.
--
-- Build contract: docs/dev-spec.md §4 (migrations are FORWARD-ONLY and ordered; RLS on every table).
-- Additive — 0001–0042 are FROZEN; never edit them (docs/devops-strategy.md §6, dev-spec §4).
--
-- Karvi (2026-10-27, binder browser): cards inside a band sit alphabetically today, but "the user should have the
-- option to choose how to sort since it could be different for each one". Ruled 2026-11-29: the choice applies to
-- BOTH halves (front: cards inside each band; back: lines inside each band, stages always in evolution order).
--
-- One column on `binder`, not a settings table: it is a property of one binder, read with it and written by her alone
-- under `binder`'s existing owner policy (0002/0033), so no new policy. Not an address: positions stay computed
-- (system-design §12). Existing binders read 'alpha', which is how they sit today.

alter table binder add column browse_sort text not null default 'alpha';
alter table binder add constraint binder_browse_sort_known
  check (browse_sort in ('alpha', 'dex', 'set', 'new'));

comment on column binder.browse_sort is
  'The order inside each band for the binder browser: alpha | dex | set | new. Applies to both halves.';
