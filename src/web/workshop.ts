/**
 * The workshop site at "/": steps that slide in from the side. Steps 1 to 3 are here; steps 4 to
 * 11 come from the server (/api/workshop), which has them only while the host has turned MCP on
 * and only for someone logged in. Until then step 3 waits, and moves on by itself.
 */
import { FORMAT } from "../server/guide.ts";
import { startWireframe } from "./wireframe.ts";

const TOTAL = 11;
const POLL_MS = 4000;

const deck = document.getElementById("deck") as HTMLElement;
const dots = document.getElementById("dots") as HTMLElement;
const where = document.getElementById("where") as HTMLElement;
const prev = document.getElementById("prev") as HTMLButtonElement;
const next = document.getElementById("next") as HTMLButtonElement;
const gate = document.getElementById("gate") as HTMLElement;
const toast = document.getElementById("toast") as HTMLElement;

let slides: HTMLElement[] = [];
let current = -1;
let unlocked = false;
let polling: ReturnType<typeof setInterval> | undefined;

(document.getElementById("format-text") as HTMLElement).textContent = FORMAT;
startWireframe(document.getElementById("wire") as HTMLCanvasElement);

// --- the deck ---------------------------------------------------------------------------------

function collect(): void {
  slides = [...deck.querySelectorAll<HTMLElement>(".slide")];
  for (const s of slides) {
    s.querySelectorAll<HTMLElement>(".reveal").forEach((el, i) => {
      el.style.setProperty("--i", String(i));
    });
  }
  dots.replaceChildren(
    ...Array.from({ length: TOTAL }, (_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", `Step ${i + 1}`);
      b.onclick = () => {
        if (i < slides.length) go(i);
      };
      return b;
    }),
  );
}

function go(index: number, instant = false): void {
  const target = Math.max(0, Math.min(slides.length - 1, index));
  if (target === current) return;
  slides.forEach((s, i) => {
    s.classList.toggle("instant", instant);
    s.classList.toggle("active", i === target);
    s.classList.toggle("left", i < target);
    if (i === target) s.scrollTop = 0;
  });
  if (instant) {
    requestAnimationFrame(() => {
      for (const s of slides) s.classList.remove("instant");
    });
  }
  current = target;
  const slide = slides[target] as HTMLElement;
  history.replaceState(null, "", `#/${slide.id}`);
  document.body.classList.toggle("away", target > 0);
  where.textContent = `Step ${target + 1} of ${TOTAL} · ${slide.dataset.title ?? ""}`;
  [...dots.children].forEach((d, i) => {
    d.classList.toggle("on", i === target);
    d.classList.toggle("locked", i >= slides.length);
  });
  prev.disabled = target === 0;
  next.disabled = target === TOTAL - 1;
  if (slide.id === "challenge" && unlocked === false && gate.dataset.state !== "ready") check();
  if (slide.id === "done") confetti();
}

function forward(): void {
  const slide = slides[current];
  if (slide?.id === "challenge" && !unlocked) {
    check();
    return;
  }
  go(current + 1);
}

prev.onclick = () => go(current - 1);
next.onclick = forward;
document.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest("[data-next]")) forward();
});
document.addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).closest("input, textarea")) return;
  if (e.key === "ArrowRight" || e.key === "PageDown") forward();
  if (e.key === "ArrowLeft" || e.key === "PageUp") go(current - 1);
});

// swipes on touch screens
let touchX: number | undefined;
deck.addEventListener("touchstart", (e) => (touchX = e.touches[0]?.clientX), { passive: true });
deck.addEventListener(
  "touchend",
  (e) => {
    const end = e.changedTouches[0]?.clientX;
    if (touchX === undefined || end === undefined) return;
    const dx = end - touchX;
    if (Math.abs(dx) > 70) {
      if (dx < 0) forward();
      else go(current - 1);
    }
    touchX = undefined;
  },
  { passive: true },
);

// --- the gate after step 3 --------------------------------------------------------------------

/** Asks the server for steps 4 to 11: there (200), not yet (404), or log in first (401). */
async function check(): Promise<boolean> {
  let res: Response;
  try {
    res = await fetch("/api/workshop", { cache: "no-store" });
  } catch {
    return false;
  }
  if (res.ok) {
    const { html } = (await res.json()) as { html: string };
    unlock(html);
    return true;
  }
  if (res.status === 401) {
    const { login } = (await res.json().catch(() => ({}))) as { login?: string };
    if (login) (document.getElementById("gate-login") as HTMLAnchorElement).href = login;
    gate.dataset.state = "login";
  } else gate.dataset.state = "wait";
  if (!polling) {
    polling = setInterval(async () => {
      if (await check()) {
        if (slides[current]?.id === "challenge") go(current + 1);
      }
    }, POLL_MS);
  }
  return false;
}

(document.getElementById("gate-go") as HTMLButtonElement).onclick = async () => {
  if (await check()) go(current + 1);
};

function unlock(html: string): void {
  if (polling) clearInterval(polling);
  polling = undefined;
  if (unlocked) return;
  unlocked = true;
  gate.dataset.state = "ready";
  (gate.querySelector(".gate-ready p") as HTMLElement).textContent =
    "You are in. On to the next step.";
  const at = current;
  deck.insertAdjacentHTML("beforeend", html);
  collect();
  wire(deck);
  // the new slides start off to the right
  slides.forEach((s, i) => {
    s.classList.toggle("active", i === at);
    s.classList.toggle("left", i < at);
  });
  current = -1;
  go(at, true);
}

// --- steps 4 to 11: choices, tabs, copy -------------------------------------------------------

function setChoice(choice: string): void {
  document.body.dataset.choice = choice;
  localStorage.setItem("kloss-choice", choice);
  document.querySelectorAll<HTMLElement>(".choice").forEach((c) => {
    c.classList.toggle("on", c.dataset.choice === choice);
  });
}

function wire(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(".choice").forEach((c) => {
    c.onclick = () => {
      setChoice(c.dataset.choice ?? "cloud");
      setTimeout(() => go(current + 1), 450);
    };
  });
  const saved = localStorage.getItem("kloss-choice");
  if (saved) setChoice(saved);

  root.querySelectorAll<HTMLElement>("[data-tabs]").forEach((group) => {
    const key = `kloss-tab-${group.dataset.tabs}`;
    const pick = (name: string) => {
      group.querySelectorAll<HTMLElement>(".tabs button").forEach((b) => {
        b.classList.toggle("on", b.dataset.tab === name);
      });
      group.querySelectorAll<HTMLElement>(".panel").forEach((p) => {
        p.classList.toggle("on", p.dataset.panel === name);
      });
      localStorage.setItem(key, name);
    };
    group.querySelectorAll<HTMLElement>(".tabs button").forEach((b) => {
      b.onclick = () => pick(b.dataset.tab ?? "");
    });
    const first = group.querySelector<HTMLElement>(".tabs button")?.dataset.tab ?? "";
    const stored = localStorage.getItem(key);
    pick(stored && group.querySelector(`[data-panel="${stored}"]`) ? stored : first);
  });
}

async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
  toast.textContent = "Copied";
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 1400);
}

document.addEventListener("click", (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>("[data-copy]");
  if (!button) return;
  const target = button.dataset.copy
    ? document.querySelector<HTMLElement>(button.dataset.copy)
    : button.closest(".copybox")?.querySelector("pre");
  if (target) void copy(target.textContent ?? "");
});

// --- the finale -------------------------------------------------------------------------------

function confetti(): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#ff3d8b", "#2de2e6", "#b6ff3b", "#ffb83d", "#a46bff"];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement("div");
    p.className = "confetti";
    p.style.left = `${Math.random() * 100}vw`;
    p.style.background = colors[i % colors.length] as string;
    p.style.setProperty("--dx", `${(Math.random() - 0.5) * 300}px`);
    p.style.setProperty("--r", `${Math.random() * 900 - 450}deg`);
    p.style.animationDelay = `${Math.random() * 0.8}s`;
    document.body.append(p);
    setTimeout(() => p.remove(), 4500);
  }
}

// --- start ------------------------------------------------------------------------------------

window.addEventListener("hashchange", () => {
  const id = location.hash.replace(/^#\/?/, "");
  const i = slides.findIndex((s) => s.id === id);
  if (i >= 0) go(i);
});
// the deck never scrolls sideways (a focused element in a waiting slide could make it)
deck.addEventListener("scroll", () => {
  deck.scrollLeft = 0;
  deck.scrollTop = 0;
});

collect();
/** The step in the address: "#/format" (not "#format", which would scroll the deck). */
const wanted = location.hash.replace(/^#\/?/, "");
const index = slides.findIndex((s) => s.id === wanted);
if (index >= 0) go(index, true);
else if (wanted) {
  // a later step (after logging in, or a reload): it is there if the server says so
  go(
    slides.findIndex((s) => s.id === "challenge"),
    true,
  );
  void check().then((ok) => {
    if (!ok) return;
    const later = slides.findIndex((s) => s.id === wanted);
    go(later >= 0 ? later : current + 1);
  });
} else go(0, true);
