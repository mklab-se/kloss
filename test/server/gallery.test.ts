import { describe, expect, test } from "bun:test";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { galleryFor } from "../../src/commands/serve.ts";
import {
  BlobStore,
  FolderStore,
  Gallery,
  galleryId,
  galleryStore,
} from "../../src/server/gallery.ts";

const folder = async () => new FolderStore(await mkdtemp(join(tmpdir(), "kloss-gallery-")));

describe("Gallery", () => {
  test("keeps the latest version per person and name, newest first", async () => {
    let t = 0;
    const g = new Gallery(
      await folder(),
      () => {},
      () => new Date(1_000_000 + t++ * 1000),
    );
    await g.save("ann", "house.kl", "0,0|2x2|red\n", 1);
    await g.save("bo", "house.kl", "0,0|2x4|blue\n", 1);
    await g.save("ann", "house.kl", "0,0|2x2|red\n.\n", 2);
    const list = await g.list();
    expect(list.map((m) => `${m.name}:${m.klossar}`)).toEqual(["house.kl:2", "house.kl:1"]);
    expect(list[0]?.text).toBe("0,0|2x2|red\n.\n");
  });

  test("an id never shows who it belongs to, and only well-formed ids are read", async () => {
    const id = galleryId("secret@example.com", "plan.kl");
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(id).toBe(galleryId("secret@example.com", "plan.kl"));
    expect(id).not.toBe(galleryId("other@example.com", "plan.kl"));
    const g = new Gallery(await folder());
    expect(await g.get("../../etc/passwd")).toBeNull();
  });

  test("clear removes everything and says how many", async () => {
    const g = new Gallery(await folder());
    await g.save("a", "x.kl", "0,0|1x1|red\n", 1);
    await g.save("b", "y.kl", "0,0|1x1|red\n", 1);
    expect(await g.clear()).toBe(2);
    expect(await g.list()).toEqual([]);
  });

  test("a failing store is logged, never thrown at the caller", async () => {
    const lines: string[] = [];
    const broken = {
      where: "nowhere",
      put: () => Promise.reject(new Error("disk full")),
      get: async () => null,
      ids: async () => [],
      remove: async () => {},
    };
    await new Gallery(broken, (l) => lines.push(l)).save("a", "x.kl", "", 0);
    expect(lines).toEqual(["gallery: could not save x.kl: disk full"]);
  });
});

describe("BlobStore", () => {
  function fake(responses: Record<string, () => Response>) {
    const calls: { url: string; method: string; headers: Headers; body?: string }[] = [];
    const fetchFn = async (url: string, init: RequestInit = {}) => {
      calls.push({
        url,
        method: init.method ?? "GET",
        headers: new Headers(init.headers),
        body: init.body as string | undefined,
      });
      for (const [match, answer] of Object.entries(responses)) {
        if (url.includes(match)) return answer();
      }
      return new Response("", { status: 201 });
    };
    return { calls, fetchFn };
  }
  const env = {
    IDENTITY_ENDPOINT: "http://identity.local/token",
    IDENTITY_HEADER: "secret-header",
    AZURE_CLIENT_ID: "client-123",
  };
  const identity = () => Response.json({ access_token: "tok", expires_on: "9999999999" });

  test("gets a token from the managed identity once, then puts with it", async () => {
    const { calls, fetchFn } = fake({ "identity.local": identity });
    const store = new BlobStore("https://acct.blob.core.windows.net/gallery/", env, fetchFn);
    await store.put("abc", "{}");
    await store.put("def", "{}");
    const tokenCalls = calls.filter((c) => c.url.includes("identity.local"));
    expect(tokenCalls).toHaveLength(1);
    const url = new URL(tokenCalls[0]?.url ?? "");
    expect(url.searchParams.get("resource")).toBe("https://storage.azure.com/");
    expect(url.searchParams.get("client_id")).toBe("client-123");
    expect(tokenCalls[0]?.headers.get("x-identity-header")).toBe("secret-header");
    const put = calls.find((c) => c.method === "PUT");
    expect(put?.url).toBe("https://acct.blob.core.windows.net/gallery/abc.json");
    expect(put?.headers.get("authorization")).toBe("Bearer tok");
    expect(put?.headers.get("x-ms-blob-type")).toBe("BlockBlob");
  });

  test("lists every page of blobs, and a missing blob is null", async () => {
    let page = 0;
    const { fetchFn } = fake({
      "identity.local": identity,
      "comp=list": () =>
        new Response(
          page++ === 0
            ? "<Blobs><Blob><Name>aaa.json</Name></Blob></Blobs><NextMarker>m2</NextMarker>"
            : "<Blobs><Blob><Name>bbb.json</Name></Blob></Blobs><NextMarker />",
        ),
      "missing.json": () => new Response("", { status: 404 }),
    });
    const store = new BlobStore("https://acct.blob.core.windows.net/gallery", env, fetchFn);
    expect(await store.ids()).toEqual(["aaa", "bbb"]);
    expect(await store.get("missing")).toBeNull();
  });

  test("without a managed identity, saving fails with a clear message", async () => {
    const store = new BlobStore("https://acct.blob.core.windows.net/gallery", {});
    await expect(store.put("a", "{}")).rejects.toThrow("no managed identity");
  });
});

describe("--save-models", () => {
  test("off unless asked, by flag or KLOSS_SAVE_MODELS", () => {
    expect(galleryFor(undefined, {})).toBeUndefined();
    expect(galleryFor(false, { KLOSS_SAVE_MODELS: "/tmp/x" })).toBeUndefined();
    expect(galleryFor(undefined, { KLOSS_SAVE_MODELS: "0" })).toBeUndefined();
    expect(galleryFor("/tmp/models", {})?.store.where).toBe("/tmp/models");
    expect(galleryFor(undefined, { KLOSS_SAVE_MODELS: "/tmp/env" })?.store.where).toBe("/tmp/env");
    expect(galleryFor(true, { XDG_CACHE_HOME: "/tmp/cache" })?.store.where).toContain("gallery");
  });

  test("an https URL is a blob container, anything else a folder", () => {
    expect(galleryStore("https://a.blob.core.windows.net/g", {})).toBeInstanceOf(BlobStore);
    expect(galleryStore("./models", {})).toBeInstanceOf(FolderStore);
  });
});
