/**
 * Plays the everyday requests through a real AI agent (Claude Code, headless) against a local
 * kloss with MCP on, and checks each result. It costs real tokens and a model's answers vary, so it
 * is a script to run before a class, not a CI test.
 *
 *   bun scripts/agent-check.ts                 # with Claude Code's default model
 *   KLOSS_AGENT_MODEL=sonnet bun scripts/agent-check.ts
 *
 * One conversation, like a user's: each step continues the previous one (--resume), so "the open
 * file" means what it would to a person. The agent works on .kl files in a folder, the way an
 * engineer works on model files; the server's log ("mcp: - visualize house.kl") shows which
 * tools it called.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseModel } from "../src/core/format.ts";

const port = 19_500 + Math.floor(Math.random() * 400);
const base = `http://127.0.0.1:${port}`;
const dir = await mkdtemp(join(tmpdir(), "kloss-agent-"));
for (const f of ["castle.kl", "car.kl", "house.kl"])
  await Bun.write(join(dir, f), Bun.file(`examples/${f}`));
const klossarIn = async (f: string) => parseModel(await Bun.file(join(dir, f)).text()).length;
await Bun.write(
  join(dir, "mcp.json"),
  JSON.stringify({ mcpServers: { kloss: { type: "http", url: `${base}/mcp` } } }),
);

// the kloss server, with MCP on and login off (the agent's login is OAuth, tested elsewhere)
const server = Bun.spawn(["bun", "src/cli.ts", "serve", "--port", String(port), "--mcp"], {
  env: { ...process.env, KLOSS_NO_UPDATE_CHECK: "1", NO_COLOR: "1" },
  stdout: "pipe",
  stderr: "inherit",
});
const log: string[] = [];
(async () => {
  const reader = (server.stdout as ReadableStream<Uint8Array>).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buf += new TextDecoder().decode(value);
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    log.push(...lines);
  }
})();
for (let i = 0; i < 100; i++) {
  if (
    await fetch(`${base}/healthz`).then(
      (r) => r.ok,
      () => false,
    )
  )
    break;
  await Bun.sleep(100);
}

let sessionId: string | undefined;

/** Asks the agent, continuing the same conversation; returns its answer and the tools it called. */
async function ask(prompt: string): Promise<{ text: string; tools: string[] }> {
  const before = log.length;
  const args = [
    "claude",
    "-p",
    prompt,
    "--output-format",
    "json",
    "--mcp-config",
    join(dir, "mcp.json"),
    "--strict-mcp-config",
    "--permission-mode",
    "acceptEdits",
    "--allowedTools",
    "mcp__kloss",
    "Read",
    "Write",
    "Edit",
  ];
  if (process.env.KLOSS_AGENT_MODEL) args.push("--model", process.env.KLOSS_AGENT_MODEL);
  if (sessionId) args.push("--resume", sessionId);
  const proc = Bun.spawn(args, { cwd: dir, stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  await proc.exited;
  await Bun.sleep(200);
  let text = out;
  try {
    const json = JSON.parse(out) as { result?: string; session_id?: string };
    text = json.result ?? "";
    sessionId = json.session_id ?? sessionId;
  } catch {}
  const tools = log
    .slice(before)
    .filter((l) => l.startsWith("mcp: "))
    .map((l) => {
      const [, , name = "", , ...rest] = l.split(" ");
      return rest.join(" ").startsWith("(refused") ? `${name} (refused)` : name;
    });
  return { text, tools };
}

const results: { step: string; ok: boolean; why: string }[] = [];
function check(step: string, ok: boolean, why: string, answer: string): void {
  results.push({ step, ok, why });
  console.log(`${ok ? "PASS" : "FAIL"}  ${step}: ${why}`);
  if (!ok) console.log(`      agent said: ${answer.replace(/\s+/g, " ").slice(0, 400)}`);
}

const codeIn = (text: string) => /\/s\/([a-z]+-[a-z]+-\d{2})/.exec(text)?.[1];
const sessionKlossar = async (code: string) =>
  ((await (await fetch(`${base}/api/sessions/${code}/model`)).json()) as { klossar: unknown[] })
    .klossar.length;
const tools = (r: { tools: string[] }) => `tools: ${r.tools.join(", ") || "none"}`;

try {
  // 1. "Visualize": the file's model, shown live, with a link
  let r = await ask("Visualize house.kl please");
  const house = codeIn(r.text);
  const houseCount = await klossarIn("house.kl");
  check(
    "visualize shows the file and shares a link",
    r.tools.includes("visualize") &&
      Boolean(house) &&
      (house ? await sessionKlossar(house) : 0) === houseCount,
    `${tools(r)}; ${house ? `view ${house}` : "no link in the answer"}`,
    r.text,
  );

  // 2. "Render": a picture
  r = await ask("Render car.kl from the top");
  check("a picture is rendered", r.tools.includes("render"), tools(r), r.text);

  // 3. "Check": the report, in words
  r = await ask("Check castle.kl");
  check(
    "check reports on the castle",
    r.tools.includes("check") && /2[,.\s]?227|1[,.\s]?224|1[,.\s]?003/.test(r.text),
    tools(r),
    r.text,
  );

  // 4. "Change and show": the agent edits the file, and the same view follows it
  r = await ask("Add a chimney to house.kl and show it again");
  const grown = await klossarIn("house.kl");
  const again = codeIn(r.text);
  check(
    "a change is made in the file and the same view follows",
    grown > houseCount &&
      r.tools.includes("visualize") &&
      again === house &&
      (house ? await sessionKlossar(house) : 0) === grown,
    `${tools(r)}; house.kl ${houseCount} -> ${grown} klossar; view ${again ?? "none"}`,
    r.text,
  );

  // 5. "Optimize": the result goes back into the file
  const carBefore = await klossarIn("car.kl");
  r = await ask("Optimize car.kl");
  const carAfter = await klossarIn("car.kl");
  check(
    "optimize writes fewer klossar back to the file",
    r.tools.includes("optimize") && carAfter < carBefore,
    `${tools(r)}; car.kl ${carBefore} -> ${carAfter} klossar`,
    r.text,
  );
} finally {
  server.kill();
  await rm(dir, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
