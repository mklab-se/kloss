/** The official MCP client talks to kloss: over HTTP, with and without login, and over stdio. */
import { afterEach, expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Server } from "bun";
import { Auth } from "../../src/server/auth.ts";
import { startServer } from "../../src/server/http.ts";
import { SessionStore } from "../../src/server/sessions.ts";

const secret = new TextEncoder().encode("mcp-client-test-secret-xxxxxxxxxx");
let server: Server<undefined> | undefined;

afterEach(() => server?.stop(true));

let sessions = new SessionStore({ idleMs: 60_000, maxSessions: 5 });

function serve(password?: string) {
  const auth = new Auth({ password, secret });
  sessions = new SessionStore({ idleMs: 60_000, maxSessions: 5 });
  server = startServer({
    sessions,
    auth,
    mcp: { enabled: true },
    port: 0,
    hostname: "127.0.0.1",
    version: "1.2.3",
  });
  return { url: new URL(`http://127.0.0.1:${server.port}/mcp`), auth };
}

/** Visualizes a small model and returns what visualize said (url, klossar). */
async function visualize(client: Client) {
  const tools = await client.listTools();
  expect(tools.tools.map((t) => t.name)).toContain("visualize");
  const shown = await client.callTool({
    name: "visualize",
    arguments: { model: "0,0|2x2|red\n.\n2,0|2x4|blue\n", name: "tower.kl" },
  });
  expect(shown.isError).toBeFalsy();
  return JSON.parse((shown.content as { text: string }[])[0]?.text ?? "{}") as {
    url: string;
    klossar: number;
  };
}

test("locally (no login), the SDK client visualizes a model", async () => {
  const { url } = serve();
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(url));
  expect((await visualize(client)).klossar).toBe(3);
  await client.close();
});

test("with login, the SDK client visualizes with a bearer token, as the dropper", async () => {
  const { url, auth } = serve("class");
  const client = new Client({ name: "test", version: "1.0.0" });
  const token = auth.accessToken("agent@example.com");
  await client.connect(
    new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { authorization: `Bearer ${token}` } },
    }),
  );
  const shown = await visualize(client);
  const code = shown.url.split("/s/")[1] as string;
  expect(sessions.get(code)?.model.klossar.map((k) => k.by)).toEqual([
    "agent@example.com",
    "agent@example.com",
    "agent@example.com",
  ]);
  await client.close();
});

test("over stdio (kloss mcp), the SDK client visualizes a model it can link to", async () => {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: "bun",
      args: ["src/cli.ts", "mcp"],
      env: { ...(process.env as Record<string, string>), KLOSS_NO_UPDATE_CHECK: "1" },
      stderr: "ignore",
    }),
  );
  const shown = await visualize(client);
  expect(shown.klossar).toBe(3);
  expect((await fetch(shown.url)).status).toBe(200);
  await client.close();
});

test("the SDK client lists the kloss skill's files as resources and reads them", async () => {
  const { url } = serve();
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(url));
  expect(client.getServerCapabilities()?.resources).toBeDefined();
  const { resources } = await client.listResources();
  expect(resources.map((r) => r.uri)).toContain("skill://kloss/SKILL.md");
  const read = await client.readResource({ uri: "skill://kloss/SKILL.md" });
  expect((read.contents[0] as { text: string }).text).toStartWith("---\nname: kloss\n");
  await client.close();
});
