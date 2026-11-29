/**
 * Binders route (dev-spec §5 M8; system-design §7E). Thin host: one tab per binder, opening on the binder browser,
 * plus the capacity overview. Client-driven via server actions, so nothing reads the database at build time.
 */

import { BindersScreen } from "./BindersScreen";

export const metadata = { title: "Binders · Binder Ops" };

export default function BindersPage() {
  return <BindersScreen />;
}
