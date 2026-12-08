/**
 * The gallery: with --save-models, kloss keeps a copy of every model visualized through MCP, the
 * latest version per person and model name. A folder locally, an Azure blob container in the
 * cloud (with the app's managed identity). Without the flag nothing is saved anywhere.
 *
 * What is kept: the model's name (usually its file name), its text and when it was saved. The
 * person is only part of a hashed key, so the gallery can show the models without their owners.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface SavedModel {
  id: string;
  name: string;
  savedAt: string;
  klossar: number;
  text: string;
}

/** Where saved models go: put, get, list and delete JSON documents by id. */
export interface GalleryStore {
  /** Where it saves, for the log (a folder or a container URL). */
  readonly where: string;
  put(id: string, json: string): Promise<void>;
  get(id: string): Promise<string | null>;
  ids(): Promise<string[]>;
  remove(id: string): Promise<void>;
}

const ID = /^[0-9a-f]{32}$/;

/** A model's id: the same person and name always give the same id. */
export function galleryId(who: string, name: string): string {
  return new Bun.CryptoHasher("sha256").update(`${who}|${name}`).digest("hex").slice(0, 32);
}

export class Gallery {
  /** Saves per id run one after another, so an older version never lands last. */
  private readonly pending = new Map<string, Promise<void>>();

  constructor(
    readonly store: GalleryStore,
    private readonly log: (line: string) => void = console.error,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Saves a model in the background; failures are logged, never thrown at the caller. */
  save(who: string, name: string, text: string, klossar: number): Promise<void> {
    const id = galleryId(who, name);
    const doc: SavedModel = { id, name, savedAt: this.now().toISOString(), klossar, text };
    const run = (this.pending.get(id) ?? Promise.resolve())
      .then(() => this.store.put(id, JSON.stringify(doc)))
      .catch((e) => this.log(`gallery: could not save ${name}: ${(e as Error).message}`));
    this.pending.set(id, run);
    void run.finally(() => {
      if (this.pending.get(id) === run) this.pending.delete(id);
    });
    return run;
  }

  async get(id: string): Promise<SavedModel | null> {
    if (!ID.test(id)) return null;
    const json = await this.store.get(id);
    return json ? (JSON.parse(json) as SavedModel) : null;
  }

  /** Every saved model, newest first. */
  async list(): Promise<SavedModel[]> {
    await Promise.all(this.pending.values());
    const ids = (await this.store.ids()).filter((id) => ID.test(id));
    const docs = await Promise.all(ids.map((id) => this.get(id).catch(() => null)));
    return docs
      .filter((d): d is SavedModel => d !== null)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }

  /** Removes every saved model; returns how many there were. */
  async clear(): Promise<number> {
    await Promise.all(this.pending.values());
    const ids = await this.store.ids();
    await Promise.all(ids.map((id) => this.store.remove(id)));
    return ids.length;
  }
}

/** Saved models as JSON files in a folder. */
export class FolderStore implements GalleryStore {
  constructor(readonly where: string) {}

  async put(id: string, json: string): Promise<void> {
    await mkdir(this.where, { recursive: true });
    await writeFile(join(this.where, `${id}.json`), json);
  }

  async get(id: string): Promise<string | null> {
    try {
      return await readFile(join(this.where, `${id}.json`), "utf8");
    } catch {
      return null;
    }
  }

  async ids(): Promise<string[]> {
    try {
      return (await readdir(this.where))
        .filter((f) => f.endsWith(".json"))
        .map((f) => f.slice(0, -5));
    } catch {
      return [];
    }
  }

  async remove(id: string): Promise<void> {
    await rm(join(this.where, `${id}.json`), { force: true });
  }
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Saved models as blobs in an Azure Storage container (https://<account>.blob.core.windows.net/
 * <container>), with a token from the managed identity (IDENTITY_ENDPOINT, as in Container Apps;
 * AZURE_CLIENT_ID picks a user-assigned identity).
 */
export class BlobStore implements GalleryStore {
  private token?: { value: string; until: number };

  constructor(
    readonly where: string,
    private readonly env: Record<string, string | undefined> = process.env,
    private readonly fetchFn: Fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {
    this.where = where.replace(/\/+$/, "");
  }

  private async bearer(): Promise<string> {
    if (this.token && this.token.until > this.now()) return this.token.value;
    const endpoint = this.env.IDENTITY_ENDPOINT;
    if (!endpoint) throw new Error("no managed identity (IDENTITY_ENDPOINT is not set)");
    const url = new URL(endpoint);
    url.searchParams.set("resource", "https://storage.azure.com/");
    url.searchParams.set("api-version", "2019-08-01");
    if (this.env.AZURE_CLIENT_ID) url.searchParams.set("client_id", this.env.AZURE_CLIENT_ID);
    const res = await this.fetchFn(url.toString(), {
      headers: { "X-IDENTITY-HEADER": this.env.IDENTITY_HEADER ?? "" },
    });
    if (!res.ok) throw new Error(`managed identity answered ${res.status}`);
    const body = (await res.json()) as { access_token: string; expires_on?: string | number };
    const expires = Number(body.expires_on ?? 0) * 1000 || this.now() + 30 * 60_000;
    this.token = { value: body.access_token, until: expires - 5 * 60_000 };
    return body.access_token;
  }

  private async call(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${await this.bearer()}`);
    headers.set("x-ms-version", "2023-11-03");
    return this.fetchFn(`${this.where}${path}`, { ...init, headers });
  }

  async put(id: string, json: string): Promise<void> {
    const res = await this.call(`/${id}.json`, {
      method: "PUT",
      body: json,
      headers: { "x-ms-blob-type": "BlockBlob", "content-type": "application/json" },
    });
    if (!res.ok) throw new Error(`blob storage answered ${res.status} to a save`);
  }

  async get(id: string): Promise<string | null> {
    const res = await this.call(`/${id}.json`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`blob storage answered ${res.status} to a read`);
    return res.text();
  }

  async ids(): Promise<string[]> {
    const ids: string[] = [];
    let marker = "";
    do {
      const res = await this.call(
        `?restype=container&comp=list${marker ? `&marker=${encodeURIComponent(marker)}` : ""}`,
      );
      if (!res.ok) throw new Error(`blob storage answered ${res.status} to a list`);
      const xml = await res.text();
      for (const [, name] of xml.matchAll(/<Name>([^<]+)\.json<\/Name>/g)) ids.push(name as string);
      marker = /<NextMarker>([^<]*)<\/NextMarker>/.exec(xml)?.[1] ?? "";
    } while (marker);
    return ids;
  }

  async remove(id: string): Promise<void> {
    const res = await this.call(`/${id}.json`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) {
      throw new Error(`blob storage answered ${res.status} to a delete`);
    }
  }
}

/** The store for a --save-models value: an https URL is a blob container, anything else a folder. */
export function galleryStore(
  where: string,
  env: Record<string, string | undefined> = process.env,
): GalleryStore {
  return /^https:\/\//i.test(where) ? new BlobStore(where, env) : new FolderStore(where);
}
