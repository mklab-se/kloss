/**
 * Wakes the kloss on Azure, so a class does not wait for a cold start, and with --keep-warm
 * keeps it awake until Ctrl-C.
 *
 *   bun scripts/warm-up.ts                 once, then exit (just warm-up)
 *   bun scripts/warm-up.ts --keep-warm     then ping it until Ctrl-C (just keep-warm)
 *   bun scripts/warm-up.ts https://kloss.example.com
 *
 * The address is KLOSS_URL from the azd environment unless one is given. The Container App
 * scales to zero after a few idle minutes, and sessions live in memory, so sleeping wipes every
 * open model: keep it warm for as long as the class goes on. Pings only call /healthz.
 */

/** How often --keep-warm pings, well inside the app's idle time. */
export const PING_SECONDS = 120;

export interface Ping {
  ok: boolean;
  seconds: number;
  version?: string;
  problem?: string;
}

/** One call to /healthz: whether it answered, how long it took, and the version it runs. */
export async function ping(
  base: string,
  fetchFn: typeof fetch = fetch,
  now: () => number = () => performance.now(),
): Promise<Ping> {
  const began = now();
  try {
    const res = await fetchFn(`${base.replace(/\/+$/, "")}/healthz`, {
      signal: AbortSignal.timeout(120_000),
    });
    const seconds = (now() - began) / 1000;
    if (!res.ok) return { ok: false, seconds, problem: `HTTP ${res.status}` };
    const body = (await res.json()) as { version?: string };
    return { ok: true, seconds, version: body.version };
  } catch (e) {
    return { ok: false, seconds: (now() - began) / 1000, problem: (e as Error).message };
  }
}

export function line(p: Ping, at = new Date()): string {
  const time = at.toTimeString().slice(0, 8);
  const what = p.ok ? `kloss ${p.version ?? "?"}` : (p.problem ?? "no answer");
  return `${time}  ${p.ok ? "ok  " : "FAIL"}  ${p.seconds.toFixed(1).padStart(5)} s  ${what}`;
}

async function klossUrl(arg: string | undefined): Promise<string> {
  if (arg) return arg;
  const proc = Bun.spawn(["azd", "env", "get-value", "KLOSS_URL"], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const url = (await new Response(proc.stdout).text()).trim();
  if ((await proc.exited) !== 0 || !url.startsWith("http")) {
    throw new Error("no KLOSS_URL in the azd environment: give the address as an argument");
  }
  return url;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const keepWarm = args.includes("--keep-warm");
  const base = await klossUrl(args.find((a) => !a.startsWith("--")));
  console.log(`Waking ${base} (a cold start takes up to a minute)`);
  const first = await ping(base);
  console.log(line(first));
  if (!keepWarm) process.exit(first.ok ? 0 : 1);
  console.log(`Pinging every ${PING_SECONDS} s. Press Ctrl-C when the class is over.`);
  process.on("SIGINT", () => {
    console.log(
      "\nStopped. kloss sleeps again after a few idle minutes, and its sessions go with it.",
    );
    process.exit(0);
  });
  for (;;) {
    await Bun.sleep(PING_SECONDS * 1000);
    console.log(line(await ping(base)));
  }
}
