/**
 * Small server-rendered pages: the login form (also used by OAuth's authorize step) and the
 * admin page. Plain HTML forms, so they work without any JavaScript.
 */

export function escapeHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const STYLE = `
:root { color-scheme: dark; --ink: #f5f5fa; --muted: #9a9ab3; --line: rgba(255,255,255,.12);
  --pink: #ff3d8b; --amber: #ffb83d; --cyan: #2de2e6; --lime: #b6ff3b; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 16px;
  font-family: "Inter", ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: var(--ink); background: radial-gradient(900px 500px at 10% -10%, #3a0f2c 0%, transparent 60%),
  radial-gradient(800px 500px at 110% 110%, #06343a 0%, transparent 55%), #06060b; }
main { width: min(400px, 100%); background: rgba(18,18,30,.8); border: 1px solid var(--line);
  border-radius: 22px; padding: 30px 28px; box-shadow: 0 24px 80px rgba(0,0,0,.5); backdrop-filter: blur(14px); }
h1 { margin: 0 0 6px; font-size: 30px; letter-spacing: -.03em;
  background: linear-gradient(90deg, var(--pink), var(--amber) 45%, var(--lime) 75%, var(--cyan));
  -webkit-background-clip: text; background-clip: text; color: transparent; }
p { margin: 0 0 18px; color: var(--muted); line-height: 1.5; }
label { display: block; font-size: 13px; font-weight: 600; margin: 14px 0 6px; }
input[type=email], input[type=password], input[type=text] { width: 100%; padding: 12px 14px;
  border: 1px solid var(--line); border-radius: 12px; font: inherit; color: var(--ink);
  background: rgba(0,0,0,.35); outline: none; transition: border-color .2s, box-shadow .2s; }
input:focus { border-color: var(--cyan); box-shadow: 0 0 0 3px rgba(45,226,230,.2); }
button { margin-top: 20px; width: 100%; padding: 13px; border: 0; border-radius: 999px;
  background: linear-gradient(90deg, var(--pink), var(--amber)); color: #0b0b12; font: inherit;
  font-weight: 700; cursor: pointer; box-shadow: 0 10px 30px rgba(255,61,139,.3); }
button.secondary { background: rgba(255,255,255,.07); color: var(--ink); box-shadow: none; border: 1px solid var(--line); }
.error { color: #ffd0dc; background: rgba(255,61,139,.15); border: 1px solid rgba(255,61,139,.4);
  border-radius: 12px; padding: 9px 12px; margin: 0 0 12px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 16px 0 0; margin-top: 16px; border-top: 1px solid var(--line); }
.state { font-weight: 700; } .on { color: var(--lime); } .off { color: var(--muted); }
small { color: var(--muted); }
code { color: var(--cyan); }
`;

function page(title: string, body: string): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title>
<style>${STYLE}</style></head><body><main>${body}</main></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

export function withStatus(res: Response, status: number, headers: Record<string, string> = {}) {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(headers)) h.set(k, v);
  return new Response(res.body, { status, headers: h });
}

export interface LoginFormOptions {
  action: string;
  heading?: string;
  intro?: string;
  error?: string;
  email?: string;
  /** Extra hidden fields to post back (OAuth parameters, where to go next). */
  hidden?: Record<string, string>;
  button?: string;
}

export function loginPage(o: LoginFormOptions): Response {
  const hidden = Object.entries(o.hidden ?? {})
    .map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}">`)
    .join("");
  return page(
    "Log in · kloss",
    `<h1>${escapeHtml(o.heading ?? "kloss")}</h1>
<p>${escapeHtml(o.intro ?? "Log in with your e-mail address and the password you were given.")}</p>
${o.error ? `<div class="error">${escapeHtml(o.error)}</div>` : ""}
<form method="post" action="${escapeHtml(o.action)}">${hidden}
<label for="email">E-mail address</label>
<input id="email" name="email" type="email" autocomplete="email" required value="${escapeHtml(o.email ?? "")}">
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">${escapeHtml(o.button ?? "Log in")}</button>
</form>`,
  );
}

export function adminPage(o: {
  mcp: boolean;
  email?: string;
  loginOn: boolean;
  /** Where models are saved (--save-models), if they are. */
  gallery?: string;
}): Response {
  const state = o.mcp ? `<span class="state on">On</span>` : `<span class="state off">Off</span>`;
  const saving = o.gallery
    ? `<span class="state on">Saving</span>`
    : `<span class="state off">Off</span>`;
  return page(
    "Admin · kloss",
    `<h1>kloss admin</h1>
<p>${o.email ? `Logged in as ${escapeHtml(o.email)}.` : "Login is off on this kloss."}</p>
<div class="row"><div><strong>MCP endpoint</strong><br><small>At <code>/mcp</code>. While off, nothing reveals it.</small></div>${state}</div>
<form method="post" action="/admin/mcp"><input type="hidden" name="enabled" value="${o.mcp ? "false" : "true"}">
<button type="submit">${o.mcp ? "Turn MCP off" : "Turn MCP on"}</button></form>
<div class="row" style="margin-top:18px"><div><strong>Gallery</strong><br><small>${
      o.gallery
        ? `Every model visualized through MCP is kept (--save-models).`
        : "Models are not saved (start kloss with --save-models)."
    }</small></div>${saving}</div>
<form method="get" action="/admin/gallery"><button type="submit">Show gallery</button></form>
${
  o.gallery
    ? `<form method="post" action="/admin/gallery/clear" onsubmit="return confirm('Remove every saved model? This cannot be undone.')"><button class="secondary" type="submit">Clear gallery</button></form>`
    : ""
}
${o.loginOn ? `<form method="post" action="/admin/logout"><button class="secondary" type="submit">Log out of admin</button></form>` : ""}`,
  );
}

/** The gallery: every saved model as a card, refreshed while it is open. */
export function galleryPage(o: { saving: boolean }): Response {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Gallery · kloss</title>
<style>
:root { color-scheme: dark; --bg: #07070c; --ink: #f4f4f8; --muted: #8c8ca3; --pink: #ff3d8b;
  --cyan: #2de2e6; --lime: #b6ff3b; --card: #12121c; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; background: radial-gradient(1200px 600px at 15% -10%, #2a0f3d 0%, transparent 60%),
  radial-gradient(900px 500px at 100% 0%, #062f3a 0%, transparent 55%), var(--bg); color: var(--ink);
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
header { padding: 40px 48px 12px; display: flex; align-items: end; justify-content: space-between; gap: 24px; flex-wrap: wrap; }
h1 { margin: 0; font-size: clamp(36px, 6vw, 72px); letter-spacing: -.03em; line-height: 1;
  background: linear-gradient(90deg, var(--pink), var(--cyan) 60%, var(--lime)); -webkit-background-clip: text; background-clip: text; color: transparent; }
.sub { color: var(--muted); margin-top: 10px; font-size: 18px; }
.count { font-size: clamp(48px, 8vw, 110px); font-weight: 800; letter-spacing: -.04em; color: var(--ink); line-height: .9; text-align: right; }
.count small { display: block; font-size: 16px; font-weight: 500; color: var(--muted); letter-spacing: 0; }
a.back { color: var(--muted); text-decoration: none; font-size: 14px; }
main { padding: 24px 48px 64px; display: grid; gap: 22px; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); }
.card { position: relative; background: var(--card); border-radius: 18px; overflow: hidden; cursor: pointer;
  border: 1px solid rgba(255,255,255,.07); transition: transform .25s cubic-bezier(.2,.8,.2,1), box-shadow .25s, border-color .25s;
  animation: pop .5s cubic-bezier(.2,.9,.3,1.3) both; }
.card:hover { transform: translateY(-6px) scale(1.02); border-color: var(--cyan); box-shadow: 0 18px 50px rgba(45,226,230,.18); }
.card img { display: block; width: 100%; aspect-ratio: 1; object-fit: contain; background: rgb(238,243,247); }
.card .meta { padding: 12px 16px 14px; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.card .name { font-weight: 700; font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.card .n { color: var(--lime); font-variant-numeric: tabular-nums; font-size: 13px; white-space: nowrap; }
.card .when { position: absolute; top: 10px; left: 12px; font-size: 12px; color: var(--muted); background: rgba(0,0,0,.45); padding: 3px 8px; border-radius: 99px; }
.card .open { position: absolute; top: 10px; right: 12px; font-size: 12px; color: #000; background: var(--cyan); padding: 3px 9px; border-radius: 99px; opacity: 0; transition: opacity .2s; }
.card:hover .open { opacity: 1; }
.empty { grid-column: 1/-1; text-align: center; color: var(--muted); padding: 80px 0; font-size: 20px; }
@keyframes pop { from { opacity: 0; transform: translateY(24px) scale(.94); } }
form { display: none; }
</style></head><body>
<header><div><a class="back" href="/admin">&larr; admin</a><h1>The gallery</h1>
<div class="sub">Every model you visualized through kloss. Click one to explore it in 3D.</div></div>
<div class="count"><span id="count">0</span><small>models</small></div></header>
<main id="grid"><div class="empty">${o.saving ? "No models yet." : "Models are not saved on this kloss (start it with --save-models)."}</div></main>
<form id="open" method="post" target="_blank"></form>
<script>
const grid = document.getElementById("grid");
const count = document.getElementById("count");
const shown = new Map();
const ago = (t) => { const s = Math.max(0, (Date.now() - Date.parse(t)) / 1000);
  return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : Math.floor(s / 3600) + " h ago"; };
function card(m) {
  const el = document.createElement("div");
  el.className = "card";
  el.innerHTML = '<img alt=""><span class="when"></span><span class="open">Open in 3D</span><div class="meta"><span class="name"></span><span class="n"></span></div>';
  el.onclick = () => { const f = document.getElementById("open"); f.action = "/admin/gallery/" + m.id + "/open"; f.submit(); };
  return el;
}
function fill(el, m) {
  el.querySelector(".name").textContent = m.name;
  el.querySelector(".n").textContent = m.klossar + " klossar";
  el.querySelector(".when").textContent = ago(m.savedAt);
  const src = "/admin/gallery/" + m.id + "/picture.png?v=" + encodeURIComponent(m.savedAt);
  const img = el.querySelector("img");
  if (img.getAttribute("src") !== src) img.src = src;
}
async function refresh() {
  try {
    const r = await fetch("/api/admin/gallery", { cache: "no-store" });
    if (!r.ok) return;
    const { models } = await r.json();
    count.textContent = models.length;
    if (!models.length) return;
    grid.querySelector(".empty")?.remove();
    const keep = new Set(models.map((m) => m.id));
    for (const [id, el] of shown) if (!keep.has(id)) { el.remove(); shown.delete(id); }
    models.forEach((m, i) => {
      let el = shown.get(m.id);
      if (!el) { el = card(m); el.style.animationDelay = Math.min(i, 20) * 40 + "ms"; shown.set(m.id, el); }
      fill(el, m);
      if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] ?? null);
    });
  } catch {}
}
refresh();
setInterval(refresh, 5000);
</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}
