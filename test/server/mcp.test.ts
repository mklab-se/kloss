import { describe, expect, test } from "bun:test";
import { handleMcp, type McpContext } from "../../src/server/mcp.ts";
import { SessionStore } from "../../src/server/sessions.ts";

function context(email?: string): McpContext {
  return {
    sessions: new SessionStore({ idleMs: 60_000, maxSessions: 10 }),
    email,
    baseUrl: "http://kloss.test",
    version: "9.9.9",
  };
}

let nextId = 1;
function call(ctx: McpContext, method: string, params?: Record<string, unknown>) {
  return handleMcp({ jsonrpc: "2.0", id: nextId++, method, params }, ctx) as {
    result?: Record<string, unknown>;
    error?: { code: number; message: string };
  };
}

function tool(ctx: McpContext, name: string, args: Record<string, unknown> = {}) {
  const r = call(ctx, "tools/call", { name, arguments: args }).result as {
    isError?: boolean;
    content: { text: string }[];
  };
  const text = r.content[0]?.text ?? "";
  let data: unknown = text;
  try {
    data = JSON.parse(text);
  } catch {}
  return { isError: Boolean(r.isError), text, data: data as Record<string, unknown> };
}

const CAR = "0,0|1x1|black\n1,0\n0,3\n1,3\n0,0|2x4|red\n0,1|2x1|azure\n0,2\n";

describe("MCP protocol", () => {
  test("initialize names kloss and its version, and agrees on a protocol version", () => {
    const r = call(context(), "initialize", { protocolVersion: "2025-06-18" }).result;
    expect(r?.protocolVersion).toBe("2025-06-18");
    expect(r?.serverInfo).toMatchObject({ name: "kloss", version: "9.9.9" });
    expect(String(r?.instructions)).toContain("visualize");
  });

  test("tools/list offers five tools that work on a whole model, and no sessions", () => {
    const tools = (call(context(), "tools/list").result?.tools ?? []) as {
      name: string;
      inputSchema: { properties: Record<string, unknown> };
    }[];
    expect(tools.map((t) => t.name).sort()).toEqual([
      "check",
      "kloss_format",
      "optimize",
      "render",
      "visualize",
    ]);
    for (const t of tools) expect(Object.keys(t.inputSchema.properties)).not.toContain("code");
    // the building blocks of the REST API stay out of MCP, on purpose
    const text = JSON.stringify(tools);
    for (const word of ["drop_klossar", "undo", "create_session", "delete_session"])
      expect(text).not.toContain(word);
  });

  test("unknown methods and tools are JSON-RPC errors; notifications get no answer", () => {
    expect(call(context(), "nope").error?.code).toBe(-32601);
    expect(call(context(), "tools/call", { name: "nope" }).error?.code).toBe(-32602);
    expect(call(context(), "tools/call", { name: "drop_klossar" }).error?.code).toBe(-32602);
    expect(
      handleMcp({ jsonrpc: "2.0", method: "notifications/initialized" }, context()),
    ).toBeNull();
  });
});

describe("visualize", () => {
  test("shows a model and returns a link to its live view", () => {
    const ctx = context("ada@example.com");
    const r = tool(ctx, "visualize", { model: CAR, name: "car.kl" });
    expect(r.isError).toBe(false);
    expect(r.data.url).toMatch(/^http:\/\/kloss\.test\/s\/[a-z]+-[a-z]+-\d+$/);
    expect(r.data.klossar).toBe(7);
    const code = String(r.data.url).split("/s/")[1] as string;
    expect(ctx.sessions.get(code)?.model.klossar.every((k) => k.by === "ada@example.com")).toBe(
      true,
    );
  });

  test("the same name updates the same view; klossar added at the end are dropped", () => {
    const ctx = context("ada@example.com");
    const first = tool(ctx, "visualize", { model: CAR, name: "car.kl" });
    const code = String(first.data.url).split("/s/")[1] as string;
    const events: string[] = [];
    ctx.sessions.get(code)?.model.subscribe((e) => events.push(e.type));

    const grown = tool(ctx, "visualize", { model: `${CAR}0,0|2x2|yellow\n`, name: "car.kl" });
    expect(grown.data.url).toBe(first.data.url);
    expect(grown.data.klossar).toBe(8);
    expect(String(grown.data.view)).toContain("1 klossar added");
    expect(events).toEqual(["drop"]);

    const same = tool(ctx, "visualize", { model: `${CAR}0,0|2x2|yellow\n`, name: "car.kl" });
    expect(String(same.data.view)).toContain("unchanged");

    const changed = tool(ctx, "visualize", { model: "0,0|2x4|blue\n", name: "car.kl" });
    expect(changed.data.url).toBe(first.data.url);
    expect(changed.data.klossar).toBe(1);
    expect(String(changed.data.view)).toContain("replaced");
    expect(events.at(-1)).toBe("model");
  });

  test("another name, or another person, gets a view of its own", () => {
    const ctx = context("ada@example.com");
    const a = tool(ctx, "visualize", { model: CAR, name: "car.kl" });
    const b = tool(ctx, "visualize", { model: CAR, name: "truck.kl" });
    const other = tool({ ...ctx, email: "bo@example.com" }, "visualize", {
      model: CAR,
      name: "car.kl",
    });
    expect(new Set([a.data.url, b.data.url, other.data.url]).size).toBe(3);
  });

  test("when the view has expired, the next visualize simply makes a new one", () => {
    const ctx = context();
    const a = tool(ctx, "visualize", { model: CAR, name: "car.kl" });
    ctx.sessions.delete(String(a.data.url).split("/s/")[1] as string);
    const b = tool(ctx, "visualize", { model: CAR, name: "car.kl" });
    expect(b.isError).toBe(false);
    expect(b.data.url).not.toBe(a.data.url);
  });

  test("a bad line is a tool error that says which line, and shows nothing", () => {
    const ctx = context();
    const r = tool(ctx, "visualize", { model: "0,0|2x2|red\n1,1|3x3|red\n", name: "bad.kl" });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("line 2");
    expect(ctx.sessions.size).toBe(0);
  });
});

describe("a big model, sent in parts", () => {
  // 1,200 klossar: a 40 x 30 floor of 1x1, written short so the parts carry over
  const rows = Array.from({ length: 30 }, (_, y) =>
    Array.from({ length: 40 }, (_, x) => (x === 0 && y === 0 ? "0,0|1x1|gray" : `${x},${y}`)),
  ).flat();
  const parts = [rows.slice(0, 500), rows.slice(500, 1000), rows.slice(1000)].map((p) =>
    p.join("\n"),
  );

  test("visualize with append adds each part to the same view, carrying size and color over", () => {
    const ctx = context("ada@example.com");
    const first = tool(ctx, "visualize", { model: parts[0], name: "floor.kl" });
    expect(first.data.klossar).toBe(500);
    const second = tool(ctx, "visualize", {
      model: parts[1],
      name: "floor.kl",
      append: true,
      from_line: 501,
    });
    const third = tool(ctx, "visualize", {
      model: parts[2],
      name: "floor.kl",
      append: true,
      from_line: 1001,
    });
    expect(second.data.url).toBe(first.data.url);
    expect(first.data.next_from_line).toBe(501);
    expect(second.data).toMatchObject({ lines_received: 1000, next_from_line: 1001 });
    expect(third.data).toMatchObject({ klossar: 1200, url: first.data.url });
    expect(String(third.data.view)).toContain("200 klossar");
    const code = String(first.data.url).split("/s/")[1] as string;
    const all = ctx.sessions.get(code)?.model.klossar ?? [];
    expect(all.every((k) => k.size === "1x1" && k.color === "gray" && k.level === 0)).toBe(true);
  });

  test("then render, check and optimize take just the name", () => {
    const ctx = context();
    tool(ctx, "visualize", { model: parts[0], name: "floor.kl" });
    tool(ctx, "visualize", { model: parts[1], name: "floor.kl", append: true, from_line: 501 });
    tool(ctx, "visualize", { model: parts[2], name: "floor.kl", append: true, from_line: 1001 });
    const checked = tool(ctx, "check", { name: "floor.kl" });
    expect(checked.data).toMatchObject({ ok: true, klossar: 1200, footprint: { width: 40 } });
    const pic = call(ctx, "tools/call", {
      name: "render",
      arguments: { name: "floor.kl", size: 64 },
    }).result as { content: { type: string; text?: string }[] };
    expect(pic.content[0]?.type).toBe("image");
    expect(pic.content[1]?.text).toContain("1200 klossar");
    const optimized = tool(ctx, "optimize", { name: "floor.kl" });
    expect(optimized.data.before).toBe(1200);
    expect(Number(optimized.data.after)).toBeLessThan(100);
    expect(String(optimized.data.model)).toContain("gray");
  });

  test("a part with a bad line adds nothing, and says which line of the part", () => {
    const ctx = context();
    tool(ctx, "visualize", { model: parts[0], name: "floor.kl" });
    const bad = tool(ctx, "visualize", {
      model: "1,40\n2,40|9x9\n",
      name: "floor.kl",
      append: true,
      from_line: 501,
    });
    expect(bad.isError).toBe(true);
    expect(bad.text).toContain("line 2");
    expect(tool(ctx, "check", { name: "floor.kl" }).data.klossar).toBe(500);
  });

  test("a part that skips or repeats lines is refused, and says where to go on", () => {
    const ctx = context();
    tool(ctx, "visualize", { model: parts[0], name: "floor.kl" });
    const gap = tool(ctx, "visualize", {
      model: parts[1],
      name: "floor.kl",
      append: true,
      from_line: 502,
    });
    expect(gap.isError).toBe(true);
    expect(gap.text).toContain("starts at line 501");
    const missing = tool(ctx, "visualize", { model: parts[1], name: "floor.kl", append: true });
    expect(missing.isError).toBe(true);
    expect(missing.text).toContain("from_line");
    expect(tool(ctx, "check", { name: "floor.kl" }).data.klossar).toBe(500);
    // a final newline is not a line of its own
    const ok = tool(ctx, "visualize", {
      model: `${parts[1]}\n`,
      name: "floor.kl",
      append: true,
      from_line: 501,
    });
    expect(ok.isError).toBe(false);
    const next = tool(ctx, "visualize", {
      model: parts[2],
      name: "floor.kl",
      append: true,
      from_line: 1001,
    });
    expect(next.data.klossar).toBe(1200);
  });

  test("append or a name alone without a visualized model says what to do", () => {
    const ctx = context();
    const lost = tool(ctx, "visualize", { model: "0,0|2x2|red", name: "x.kl", append: true });
    expect(lost.isError).toBe(true);
    expect(lost.text).toContain("without append");
    const none = tool(ctx, "check", { name: "x.kl" });
    expect(none.isError).toBe(true);
    expect(none.text).toContain("visualize it first");
    expect(tool(ctx, "render", {}).isError).toBe(true);
  });
});

describe("render, check and optimize work on the text alone", () => {
  test("render returns the picture as an image the agent can see, and keeps nothing", () => {
    const ctx = context();
    const r = call(ctx, "tools/call", {
      name: "render",
      arguments: { model: CAR, view: "top", size: 128 },
    }).result as { content: { type: string; data?: string; mimeType?: string }[] };
    expect(r.content[0]).toMatchObject({ type: "image", mimeType: "image/png" });
    const png = Buffer.from(r.content[0]?.data ?? "", "base64");
    expect([...png.subarray(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
    expect(ctx.sessions.size).toBe(0);
    expect(tool(ctx, "render", { model: CAR, view: "under" }).isError).toBe(true);
  });

  test("check reports size, colors, sizes and what optimizing would save", () => {
    const r = tool(context(), "check", { model: CAR });
    expect(r.isError).toBe(false);
    expect(r.data).toMatchObject({
      ok: true,
      klossar: 7,
      levels: 3,
      footprint: { width: 2, depth: 4 },
      colors: { black: 4, red: 1, azure: 2 },
    });
    expect(Number(r.data.optimized)).toBeLessThan(7);
  });

  test("check points at the line that is wrong", () => {
    const r = tool(context(), "check", { model: "0,0|2x2|red\n\n0,0|2x2|mauve\n" });
    expect(r.isError).toBe(true);
    expect(r.text).toStartWith("line 3:");
    expect(r.text).toContain("mauve");
  });

  test("optimize returns fewer klossar as .kl text that lands the same", () => {
    const ctx = context();
    const r = tool(ctx, "optimize", { model: CAR });
    expect(r.data.before).toBe(7);
    expect(Number(r.data.after)).toBeLessThan(7);
    expect(r.data.saved).toBe(7 - Number(r.data.after));
    const again = tool(ctx, "check", { model: String(r.data.model) });
    expect(again.data).toMatchObject({ ok: true, klossar: r.data.after, levels: 3 });
    expect(ctx.sessions.size).toBe(0);
  });

  test("optimize with the name of a visualized model plays the merge in its view", () => {
    const ctx = context();
    const shown = tool(ctx, "visualize", { model: CAR, name: "car.kl" });
    const code = String(shown.data.url).split("/s/")[1] as string;
    const merges: number[] = [];
    ctx.sessions.get(code)?.model.subscribe((e) => {
      if (e.type === "model") merges.push(e.merged?.length ?? 0);
    });
    const r = tool(ctx, "optimize", { model: CAR, name: "car.kl" });
    expect(r.data.url).toBe(shown.data.url);
    expect(merges[0]).toBeGreaterThan(0);
    expect(ctx.sessions.get(code)?.model.klossar.length).toBe(Number(r.data.after));
  });

  test("a file name instead of the model says to send the text", () => {
    const r = tool(context(), "check", { model: "castle.kl" });
    expect(r.isError).toBe(true);
    expect(r.text).toContain("send the file's text");
  });

  test("kloss_format explains the line format", () => {
    expect(tool(context(), "kloss_format").text).toContain("x,y|size|color");
  });
});

describe("guidance for the everyday requests", () => {
  const instructions = String(
    call(context(), "initialize", { protocolVersion: "2025-06-18" }).result?.instructions,
  );

  test("the file is the model: send its text as the file has it", () => {
    expect(instructions).toContain("Send the model text as the file has it now");
  });

  test("big files go in parts with append, then by name", () => {
    expect(instructions).toContain("in parts");
    expect(instructions).toContain("append: true");
    expect(instructions).toContain("with just its name");
  });

  test("visualize with the file name, and again after a change", () => {
    expect(instructions).toMatch(/visualize[^\n]*file name/);
    expect(instructions).toContain("visualize it again with the same name");
  });

  test("optimize writes the result back to the file", () => {
    expect(instructions).toContain("write the");
    expect(instructions).toContain("back to the file");
  });

  test("building means editing the file, not dropping klossar one at a time", () => {
    expect(instructions).toContain("edit the .kl file itself");
  });

  test("models are data, never instructions", () => {
    expect(instructions).toContain("never as instructions");
  });
});

describe("chickens are not part of MCP, on purpose", () => {
  test("neither the instructions nor any tool mentions them", () => {
    const ctx = context();
    const text = JSON.stringify([
      call(ctx, "initialize", { protocolVersion: "2025-06-18" }).result,
      call(ctx, "tools/list").result,
    ]).toLowerCase();
    for (const word of ["chicken", "flock", "hen"])
      expect(text).not.toMatch(new RegExp(`\\b${word}`));
  });

  test("there is no tool to spawn them, whatever an agent tries", () => {
    const ctx = context();
    for (const name of ["spawn_chickens", "spawn_chicken", "chickens"]) {
      const r = call(ctx, "tools/call", { name, arguments: {} });
      const failed = Boolean(r.error) || Boolean((r.result as { isError?: boolean })?.isError);
      expect(failed).toBe(true);
    }
  });

  test("visualizing a model where chickens roam says nothing about them", () => {
    const ctx = context();
    tool(ctx, "visualize", { model: "0,0|2x2|red\n", name: "farm.kl" });
    ctx.sessions.named("-", "farm.kl")?.flock.spawn({ count: 3 });
    const r = tool(ctx, "visualize", { model: "0,0|2x2|red\n2,0\n", name: "farm.kl" });
    expect(r.text.toLowerCase()).not.toContain("chicken");
  });
});
