import { expect, test } from "bun:test";
import { line, PING_SECONDS, ping } from "../scripts/warm-up.ts";

const fake = (res: Response | Error) =>
  (async () => {
    if (res instanceof Error) throw res;
    return res;
  }) as unknown as typeof fetch;

test("a ping calls /healthz and reports the version and how long it took", async () => {
  let asked = "";
  const fetchFn = (async (url: string) => {
    asked = url;
    return Response.json({ status: "ok", version: "1.2.3" });
  }) as unknown as typeof fetch;
  let t = 0;
  const p = await ping("https://kloss.example/", fetchFn, () => (t += 1500));
  expect(asked).toBe("https://kloss.example/healthz");
  expect(p).toEqual({ ok: true, seconds: 1.5, version: "1.2.3" });
  expect(line(p, new Date(2026, 0, 1, 9, 5, 7))).toBe("09:05:07  ok      1.5 s  kloss 1.2.3");
});

test("a failed ping says why, and never throws", async () => {
  expect(await ping("https://k", fake(new Response("", { status: 503 })))).toMatchObject({
    ok: false,
    problem: "HTTP 503",
  });
  const down = await ping("https://k", fake(new Error("connection refused")));
  expect(down).toMatchObject({ ok: false, problem: "connection refused" });
  expect(line(down)).toContain("FAIL");
});

test("keep-warm pings well inside the app's five idle minutes", () => {
  expect(PING_SECONDS).toBeLessThanOrEqual(150);
});
