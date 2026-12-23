/**
 * deploy.yml's smoke job CALLS a server action (UIL-107), and only once Vercel has published the commit.
 *
 * The scripts run against the deployed app, so what CI can pin here is their reading of its answers and their
 * wiring. Both were run end-to-end before this landed: against a local production build of develop (the action
 * check passes) and of 695b2ce, the E352 build (it fails with HTTP 500), and the wait against GitHub's real
 * deployment records (a built commit is ready; an unknown one times out).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  actionIdIn,
  chunkPaths,
  PROBE_EMAIL,
  PROBES,
  probeFrom,
  REFUSAL,
  verdict,
} from "@/scripts/deploy-smoke-sign-in.mjs";
import { vercelState } from "@/scripts/wait-for-vercel-deploy.mjs";

/** Verbatim from a production build's client chunk (Next 16.3.4, Turbopack). */
const CHUNK =
  "ar r=e.i(13448),t=e.i(92328),n=e.i(31999),a=e.i(56936);let i=(0,a.createServerReference)(" +
  '"602de1cf542ba2337089bae30887487368dc0fddab",a.callServer,void 0,a.findSourceMapURL,"signIn");' +
  'let s=(0,a.createServerReference)("00a05ffa8fc2b17a1ae7af86b0d7cbc3d11ca4cd41",a.callServer,void 0,' +
  'a.findSourceMapURL,"signOut");var o=e.i(35803);let l={status:"idle"};';

describe("the action check finds the action in the page's own scripts", () => {
  it("reads a build's id for signIn, and not signOut's beside it", () => {
    expect(actionIdIn(CHUNK, "signIn")).toBe("602de1cf542ba2337089bae30887487368dc0fddab");
    expect(actionIdIn(CHUNK, "signOut")).toBe("00a05ffa8fc2b17a1ae7af86b0d7cbc3d11ca4cd41");
    expect(actionIdIn(CHUNK, "signUp")).toBeNull();
    expect(actionIdIn("no references here", "signIn")).toBeNull();
  });

  it("collects chunks from script tags AND from escaped flight data, once each, on both path shapes", () => {
    const html =
      '<script src="/_next/static/chunks/aa11.js" async></script>' +
      '<script>self.__next_f.push([1,"2:I[123,[\\"static/chunks/bb22.js\\",\\"static/chunks/aa11.js\\"],\\"LoginForm\\"]"])</script>' +
      '<link rel="preload" as="script" href="/_next/static/chunks/cc33.js?dpl=dpl_x"/>' +
      // Vercel's path (QA, against Testing): `next start` never serves this shape.
      '<script src="/_next/static/immutable/chunks/dd44.js" async></script>' +
      '<script>self.__next_f.push([1,"3:I[9,[\\"static/immutable/chunks/ee55.js\\"],\\"X\\"]"])</script>';
    expect(chunkPaths(html).sort()).toEqual([
      "/_next/static/chunks/aa11.js",
      "/_next/static/chunks/bb22.js",
      "/_next/static/chunks/cc33.js",
      "/_next/static/immutable/chunks/dd44.js",
      "/_next/static/immutable/chunks/ee55.js",
    ]);
  });
});

describe("the action check reads the answer strictly", () => {
  const refused = `0:{"a":"$@1"}\n1:{"status":"error","message":"${REFUSAL}"}`;

  it("passes only on the refusal itself", () => {
    expect(verdict(200, refused).ok).toBe(true);
  });

  it("fails on a 500, naming the E352 failure it exists for", () => {
    const v = verdict(500, "0:E{digest}");
    expect(v.ok).toBe(false);
    expect(v.why).toMatch(/E352/);
  });

  it("fails LOUDLY if the malformed probe was accepted and a sign-in attempted", () => {
    const v = verdict(200, `1:{"status":"sent","email":"${PROBE_EMAIL}"}`);
    expect(v.ok).toBe(false);
    expect(v.why).toMatch(/address check is not running/);
  });

  it("fails on any other refusal, a redirect, or an empty 200", () => {
    // Past the address check (the old allow-list refusal): the malformed probe should never get that far.
    expect(
      verdict(200, '1:{"status":"error","message":"That email is not authorised for this binder."}')
        .ok,
    ).toBe(false);
    expect(verdict(303, "").ok).toBe(false);
    expect(verdict(200, "").ok).toBe(false);
  });

  it("probes with something that is not an address at all", () => {
    // Malformed on purpose: signIn's own check refuses it, so no email is ever sent and no account is made,
    // allow-list or not (the multi-user sign-up work).
    expect(PROBE_EMAIL).not.toContain("@");
  });
});

describe("the smoke waits for THIS commit's build", () => {
  const vercel = (state: string) => [{ context: "Vercel", state }];

  it("follows Vercel's own commit status", () => {
    expect(vercelState(vercel("success"))).toBe("ready");
    expect(vercelState(vercel("failure"))).toBe("failed");
    expect(vercelState(vercel("error"))).toBe("failed");
    expect(vercelState(vercel("pending"))).toBe("pending");
    expect(vercelState([])).toBe("pending");
  });

  it("never takes another tool's status for Vercel's", () => {
    const other = { context: "ci/other", state: "success" };
    expect(vercelState([other])).toBe("pending");
    expect(vercelState([other, ...vercel("failure")])).toBe("failed");
    expect(vercelState([{ context: "ci/other", state: "failure" }, ...vercel("success")])).toBe(
      "ready",
    );
  });
});

describe("deploy.yml runs both, in order, in the smoke job", () => {
  const yml = readFileSync(path.join(process.cwd(), ".github", "workflows", "deploy.yml"), "utf8");
  const smoke = yml.slice(yml.indexOf("\n  smoke:\n"));

  it("waits for Vercel first, then the page checks, then calls the action", () => {
    const at = (s: string) => smoke.indexOf(s);
    expect(at("node scripts/wait-for-vercel-deploy.mjs")).toBeGreaterThan(0);
    expect(at("node scripts/wait-for-vercel-deploy.mjs")).toBeLessThan(at("name: Health check"));
    expect(at("name: Read-path check")).toBeLessThan(at("node scripts/deploy-smoke-sign-in.mjs"));
  });

  it("can read commit statuses and nothing more", () => {
    expect(smoke).toMatch(/permissions:\n\s+contents: read\n\s+statuses: read\n/);
  });
});

describe("the two probes (QA on #405: keep the live closed-sign-up check)", () => {
  it("stranger: the allow-list's refusal passes; the malformed refusal does not count for it", () => {
    const s = PROBES.stranger;
    expect(s.email).toMatch(/@example\.com$/);
    expect(verdict(200, `1:{"status":"error","message":"${s.refusal}"}`, s).ok).toBe(true);
    expect(verdict(200, `1:{"status":"error","message":"${PROBES.malformed.refusal}"}`, s).ok).toBe(
      false,
    );
    const sent = verdict(200, `1:{"status":"sent","email":"${s.email}"}`, s);
    expect(sent.ok).toBe(false);
    expect(sent.why).toMatch(/allow-list is not refusing strangers/);
  });
  it("PROBE picks one; the default is the malformed address; anything else is refused", () => {
    expect(probeFrom({})).toBe(PROBES.malformed);
    expect(probeFrom({ PROBE: "stranger" })).toBe(PROBES.stranger);
    expect(() => probeFrom({ PROBE: "owner" })).toThrow(/unknown PROBE/);
    expect(() => probeFrom({ PROBE: "toString" })).toThrow(/unknown PROBE/);
  });
});
