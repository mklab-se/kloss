/**
 * The sessions kloss serves: many models at once, in memory only. A session that has not
 * changed and has no open viewer for `idleMs` is swept away.
 */
import { Flock } from "./flock.ts";
import { LimitError, Model } from "./model.ts";
import { newSessionCode } from "./session-code.ts";

export interface Session {
  code: string;
  model: Model;
  /** The session's chickens (not part of the model). */
  flock: Flock;
  createdAt: number;
  /** Open viewers (live event streams). */
  viewers: number;
  /** When the last viewer left, or the session was created. */
  lastSeen: number;
  /** For a model sent in parts: how many lines of its file have arrived so far. */
  linesReceived?: number;
}

export interface SessionOptions {
  idleMs: number;
  maxSessions: number;
  now?: () => number;
}

export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  /** A named view's session: "who|name" to its code (see `named`). */
  private readonly names = new Map<string, string>();
  private readonly now: () => number;

  constructor(private readonly opts: SessionOptions) {
    this.now = opts.now ?? Date.now;
  }

  get size(): number {
    return this.sessions.size;
  }

  /** A new session, empty or from .kl text (throws FormatError/LimitError, creating nothing). */
  create(text?: string, by?: string): Session {
    if (this.sessions.size >= this.opts.maxSessions) {
      throw new LimitError(`kloss holds at most ${this.opts.maxSessions} sessions right now`);
    }
    const model = text?.trim() ? Model.from(text, this.now, by) : new Model(this.now);
    let code = newSessionCode();
    while (this.sessions.has(code)) code = newSessionCode();
    const session: Session = {
      code,
      model,
      flock: new Flock(model, { now: this.now }),
      createdAt: this.now(),
      viewers: 0,
      lastSeen: this.now(),
    };
    this.sessions.set(code, session);
    return session;
  }

  /**
   * The session that shows `name` (a file name, say) for `who`, if it is still there: the same
   * person visualizing the same file again gets the same session, and so the same link.
   */
  named(who: string, name: string): Session | undefined {
    const key = `${who}|${name}`;
    const code = this.names.get(key);
    const s = code ? this.sessions.get(code) : undefined;
    if (!s && code) this.names.delete(key);
    return s;
  }

  /** Remembers that `session` shows `name` for `who`. */
  setNamed(who: string, name: string, session: Session): void {
    this.names.set(`${who}|${name}`, session.code);
  }

  get(code: string): Session | undefined {
    return this.sessions.get(code);
  }

  delete(code: string): boolean {
    const s = this.sessions.get(code);
    if (!s) return false;
    this.sessions.delete(code);
    for (const [key, c] of this.names) if (c === code) this.names.delete(key);
    s.model.emit({ type: "deleted" });
    return true;
  }

  /** Counts an open viewer; returns the function to call when it leaves. */
  watch(code: string): (() => void) | undefined {
    const s = this.sessions.get(code);
    if (!s) return undefined;
    s.viewers++;
    let left = false;
    return () => {
      if (left) return;
      left = true;
      s.viewers--;
      s.lastSeen = this.now();
    };
  }

  /** Removes idle sessions and returns their codes. */
  sweep(): string[] {
    const now = this.now();
    const gone: string[] = [];
    for (const [code, s] of this.sessions) {
      const active = Math.max(s.model.lastChange, s.lastSeen);
      if (s.viewers === 0 && now - active >= this.opts.idleMs) {
        this.delete(code);
        gone.push(code);
      }
    }
    return gone;
  }
}
