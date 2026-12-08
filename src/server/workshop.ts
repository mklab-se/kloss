/**
 * Steps 4 to 11 of the workshop site (src/web/workshop.html has steps 1 to 3). They are sent
 * only while MCP is on and only to someone logged in, so the site says nothing about MCP before
 * the host turns it on. HTML fragments: one <section class="slide"> per step.
 */
import { escapeHtml } from "./pages.ts";

const REPO = "https://github.com/mklab-se/kloss";

/** A block of text to copy, with its button. */
function copyBlock(text: string, label?: string): string {
  const pre = `<pre>${escapeHtml(text)}</pre>`;
  return label
    ? `<div class="copybox"><div class="copyhead"><span>${escapeHtml(label)}</span><button type="button" class="btn small" data-copy>Copy</button></div>${pre}</div>`
    : `<div class="copybox bare"><button type="button" class="btn small" data-copy>Copy</button>${pre}</div>`;
}

interface Agent {
  id: string;
  name: string;
  cloud: string;
  local: string;
}

function agents(mcpUrl: string): Agent[] {
  const configCloud = JSON.stringify(
    { mcpServers: { kloss: { type: "http", url: mcpUrl, tools: ["*"] } } },
    null,
    2,
  );
  const configLocal = JSON.stringify(
    { mcpServers: { kloss: { type: "local", command: "kloss", args: ["mcp"], tools: ["*"] } } },
    null,
    2,
  );
  return [
    {
      id: "copilot-cli",
      name: "Copilot CLI",
      cloud: `<ol class="steps">
<li>Add kloss, in a terminal:${copyBlock(`copilot mcp add --transport http kloss ${mcpUrl}`)}</li>
<li>Start Copilot in the folder with your model. Let it read what kloss has to say about itself:${copyBlock("copilot --allow-all-mcp-server-instructions")}</li>
<li>The first time it uses kloss, your browser opens a login page. Log in with your e-mail address and the class password.</li>
</ol>`,
      local: `<ol class="steps">
<li>Add kloss, in a terminal. Copilot starts it for you when it needs it:${copyBlock("copilot mcp add kloss -- kloss mcp")}</li>
<li>Start Copilot in the folder with your model:${copyBlock("copilot --allow-all-mcp-server-instructions")}</li>
</ol>`,
    },
    {
      id: "vscode",
      name: "VS Code",
      cloud: `<ol class="steps">
<li>Open the Command Palette (<code>⇧⌘P</code> on a Mac, <code>Ctrl+Shift+P</code> elsewhere) and run <strong>Chat: Open Customizations</strong>. Select <strong>MCP Servers</strong> on the left.</li>
<li>Click <strong>+</strong> on the <strong>User</strong> row (so kloss works in every folder, not just this one).</li>
<li>Choose <strong>HTTP</strong>. When VS Code asks for the <strong>Server URL</strong>, paste this address:${copyBlock(mcpUrl)}</li>
<li>When it asks <strong>Enter Server ID</strong>, it means the name: replace the suggested <code>my-mcp-server-…</code> with <code>kloss</code> and press Enter.${copyBlock("kloss")}</li>
<li><strong>Log in.</strong> kloss now shows up in the list. Look at its row: if there is a <strong>Sign In</strong> button next to it, click it. Your browser opens; log in with your e-mail address and the class password. Until you do, Copilot cannot see kloss's tools, and will tell you it has none. (Come back to this list whenever kloss seems missing.)</li>
<li>Open Copilot Chat in <strong>Agent</strong> mode, with the folder of your model open, and check under tools that kloss is on.</li>
</ol>
<div class="note">Already added kloss with Copilot CLI or the Copilot app? Then it is in the list already (under <strong>User</strong>, from <code>~/.copilot/mcp-config.json</code>): skip to the last two steps. Adding it twice gives your agent every tool twice.</div>
<div class="note">VS Code says <em>Failed to read configuration from ~/.copilot/mcp-config.json: mcpServers: Required</em>? That file is empty or has no servers section, often after an earlier try. Open it, make it contain the line below, save, and add kloss again.${copyBlock('{ "mcpServers": {} }')}</div>`,
      local: `<ol class="steps">
<li>Open the Command Palette (<code>⇧⌘P</code> on a Mac, <code>Ctrl+Shift+P</code> elsewhere) and run <strong>Chat: Open Customizations</strong>. Select <strong>MCP Servers</strong> on the left.</li>
<li>Click <strong>+</strong> on the <strong>User</strong> row (so kloss works in every folder, not just this one).</li>
<li>Choose <strong>Command (stdio)</strong>. When VS Code asks for the <strong>command</strong>, enter:${copyBlock("kloss mcp")}</li>
<li>When it asks <strong>Enter Server ID</strong>, it means the name: replace the suggested <code>my-mcp-server-…</code> with <code>kloss</code> and press Enter.${copyBlock("kloss")}</li>
<li>Open Copilot Chat in <strong>Agent</strong> mode, with the folder of your model open, and check under tools that kloss is on.</li>
</ol>
<div class="note">Already added kloss with Copilot CLI or the Copilot app? Then it is in the list already (under <strong>User</strong>, from <code>~/.copilot/mcp-config.json</code>): skip to the last step. Adding it twice gives your agent every tool twice.</div>
<div class="note">VS Code says <em>Failed to read configuration from ~/.copilot/mcp-config.json: mcpServers: Required</em>? That file is empty or has no servers section, often after an earlier try. Open it, make it contain the line below, save, and add kloss again.${copyBlock('{ "mcpServers": {} }')}</div>`,
    },
    {
      id: "copilot-app",
      name: "Copilot app",
      cloud: `<ol class="steps">
<li>In the GitHub Copilot app, open <strong>Customize</strong> in the sidebar and add an MCP server of type HTTP, named <code>kloss</code>, with this address:${copyBlock(mcpUrl)}</li>
<li>Or write it into <code>~/.copilot/mcp-config.json</code>, which the app shares with Copilot CLI and VS Code:${copyBlock(configCloud, "~/.copilot/mcp-config.json")}</li>
<li>Log in with your e-mail address and the class password when it asks.</li>
</ol>`,
      local: `<ol class="steps">
<li>In the GitHub Copilot app, open <strong>Customize</strong> in the sidebar and add a local MCP server named <code>kloss</code> that runs <code>kloss mcp</code>.</li>
<li>Or write it into <code>~/.copilot/mcp-config.json</code>, which the app shares with Copilot CLI and VS Code:${copyBlock(configLocal, "~/.copilot/mcp-config.json")}</li>
</ol>`,
    },
    {
      id: "claude",
      name: "Claude Code",
      cloud: `<ol class="steps">
<li>Add kloss, in a terminal:${copyBlock(`claude mcp add --transport http kloss ${mcpUrl}`)}</li>
<li>Start <code>claude</code> in the folder with your model, run <code>/mcp</code>, pick <strong>kloss</strong> and log in with your e-mail address and the class password.</li>
</ol>`,
      local: `<ol class="steps">
<li>Add kloss, in a terminal:${copyBlock("claude mcp add kloss -- kloss mcp")}</li>
<li>Start <code>claude</code> in the folder with your model.</li>
</ol>`,
    },
    {
      id: "codex",
      name: "Codex CLI",
      cloud: `<ol class="steps">
<li>Add kloss and log in, in a terminal (your browser opens; use your e-mail address and the class password):${copyBlock(`codex mcp add kloss --url ${mcpUrl}\ncodex mcp login kloss`)}</li>
<li>Start <code>codex</code> in the folder with your model.</li>
</ol>`,
      local: `<ol class="steps">
<li>Add kloss, in a terminal:${copyBlock("codex mcp add kloss -- kloss mcp")}</li>
<li>Start <code>codex</code> in the folder with your model.</li>
</ol>`,
    },
    {
      id: "chatgpt",
      name: "ChatGPT app",
      cloud: `<ol class="steps">
<li>The ChatGPT app has Codex built in. Open the folder with your model there, so it works in Codex mode and can read and write your files.</li>
<li>Add kloss as an MCP server, of type HTTP, with this address. The quickest way is the Codex CLI, whose settings the app shares:${copyBlock(`codex mcp add kloss --url ${mcpUrl}\ncodex mcp login kloss`)}</li>
<li>Log in with your e-mail address and the class password when your browser opens.</li>
</ol>
<div class="note">No Codex CLI? Add the server in the app's settings, under MCP servers (or connectors, with developer mode on). The menus move around between versions.</div>`,
      local: `<ol class="steps">
<li>The ChatGPT app has Codex built in. Open the folder with your model there, so it works in Codex mode and can read and write your files.</li>
<li>Add kloss as a local MCP server that runs <code>kloss mcp</code>. The quickest way is the Codex CLI, whose settings the app shares:${copyBlock("codex mcp add kloss -- kloss mcp")}</li>
</ol>
<div class="note">No Codex CLI? Add the server in the app's settings, under MCP servers, with the command <code>kloss mcp</code>. The menus move around between versions.</div>`,
    },
  ];
}

function agentTabs(mcpUrl: string, mode: "cloud" | "local"): string {
  const list = agents(mcpUrl);
  return `<div data-tabs="agent-${mode}">
<div class="tabs">${list.map((a) => `<button type="button" data-tab="${a.id}">${escapeHtml(a.name)}</button>`).join("")}</div>
${list.map((a) => `<div class="panel" data-panel="${a.id}">${a[mode]}</div>`).join("")}
</div>`;
}

const FLOW = `<svg class="flow" viewBox="0 0 900 360" role="img" aria-label="You talk to your AI agent; the agent calls tools on an MCP server, on your computer or in the cloud">
  <defs>
    <linearGradient id="gw" x1="0" x2="1"><stop offset="0" stop-color="#ff3d8b"/><stop offset="1" stop-color="#2de2e6"/></linearGradient>
    <linearGradient id="gl" x1="0" x2="1"><stop offset="0" stop-color="#2de2e6"/><stop offset="1" stop-color="#b6ff3b"/></linearGradient>
  </defs>
  <rect class="zone" x="12" y="20" width="560" height="320" rx="22" stroke="#b6ff3b"/>
  <text class="zone-label" x="32" y="46" fill="#b6ff3b">YOUR COMPUTER</text>
  <rect class="zone" x="600" y="20" width="288" height="320" rx="22" stroke="#2de2e6"/>
  <text class="zone-label" x="620" y="46" fill="#2de2e6">THE CLOUD</text>

  <g class="node"><rect x="36" y="150" width="120" height="64" rx="16" stroke="#ff3d8b"/>
    <text x="96" y="180">You</text><text class="sub" x="96" y="199">ask in words</text></g>
  <g class="node"><rect x="206" y="138" width="170" height="88" rx="18" stroke="#ffb83d"/>
    <text x="291" y="172">AI agent</text><text class="sub" x="291" y="192">Copilot, Claude,</text><text class="sub" x="291" y="208">Codex, ChatGPT</text></g>
  <g class="node"><rect x="420" y="232" width="132" height="84" rx="16" stroke="#b6ff3b"/>
    <text x="486" y="264">MCP server</text><text class="sub" x="486" y="284">kloss mcp</text><text class="sub" x="486" y="300">(local)</text></g>
  <g class="node"><rect x="420" y="66" width="132" height="70" rx="16" stroke="#9a9ab3"/>
    <text x="486" y="96">Your files</text><text class="sub" x="486" y="116">house.kl</text></g>
  <g class="node"><rect x="660" y="138" width="170" height="88" rx="18" stroke="#2de2e6"/>
    <text x="745" y="172">MCP server</text><text class="sub" x="745" y="192">kloss, hosted</text><text class="sub" x="745" y="208">/mcp</text></g>

  <path class="wire" stroke="#ff3d8b" d="M156 182 H206"/>
  <path class="wire" stroke="#9a9ab3" d="M330 138 C340 100 380 100 420 100"/>
  <path class="wire" stroke="url(#gl)" d="M330 226 C350 270 380 274 420 274"/>
  <path class="wire" stroke="#2de2e6" d="M376 182 C520 182 560 182 660 182"/>
  <path class="wire back" stroke="#ff3d8b" d="M376 196 C520 196 560 196 660 196" opacity=".45"/>

  <text class="tool" x="672" y="258">visualize · render</text>
  <text class="tool" x="672" y="278">check · optimize</text>
  <text class="tool" x="672" y="298">kloss_format</text>
</svg>`;

/** Steps 4 to 11 as slides, for the kloss at `base`. */
export function workshopPart2(base: string, login: boolean): string {
  const b = escapeHtml(base);
  const mcpUrl = `${base}/mcp`;
  const token = login
    ? `TOKEN=$(curl -s -X POST ${base}/api/token -H 'content-type: application/json' \\\n  -d '{"email":"you@example.com","password":"THE CLASS PASSWORD"}' | jq -r .access_token)\n`
    : "";
  const auth = login ? ` -H "Authorization: Bearer $TOKEN"` : "";
  return `
<section class="slide" id="mcp" data-title="MCP">
  <div class="inner">
    <p class="kicker reveal">meet MCP</p>
    <h2 class="reveal">Give your agent <span class="grad">tools.</span></h2>
    <p class="lead reveal">
      <strong>MCP</strong>, the Model Context Protocol, is how an AI agent gets tools it did not
      come with. You connect your agent to an MCP server once. From then on the agent knows what
      the server offers, and calls those tools by itself, whenever it thinks they help.
    </p>
    <div class="card reveal">${FLOW}</div>
    <div class="legend">
      <div class="card reveal"><h3><span class="dot" style="--c:#b6ff3b"></span>On your computer</h3><p>The agent starts the server as a program next to it. Your files stay on your machine; the server only sees what the agent hands it.</p></div>
      <div class="card reveal"><h3><span class="dot" style="--c:#2de2e6"></span>In the cloud</h3><p>The server runs somewhere else, behind a login. Nothing to install, but everything the agent sends it leaves your computer.</p></div>
      <div class="card reveal"><h3><span class="dot" style="--c:#ffb83d"></span>The agent decides</h3><p>You never call a tool yourself. You ask in words; the agent picks the tool, fills in what it needs, and reads the answer.</p></div>
    </div>
  </div>
</section>

<section class="slide" id="choose" data-title="Choose">
  <div class="inner">
    <p class="kicker reveal">your pick</p>
    <h2 class="reveal">Cloud, or <span class="grad">your own machine?</span></h2>
    <p class="lead reveal">Both give your agent exactly the same tools. Pick one; you can come back and switch at any time.</p>
    <div class="choices">
      <button type="button" class="choice cloud reveal" data-choice="cloud"><span class="tick">✓</span><span class="icon">☁️</span>
        <h3>Connect to the cloud</h3><p>Use the kloss server your instructor runs, at <code>${b}/mcp</code>. Nothing to install: add the address to your agent and log in.</p></button>
      <button type="button" class="choice local reveal" data-choice="local"><span class="tick">✓</span><span class="icon">💻</span>
        <h3>Run it on my computer</h3><p>Install kloss and let your agent start it as a local MCP server. Nothing leaves your machine unless you send it.</p></button>
    </div>
  </div>
</section>

<section class="slide" id="connect" data-title="Connect">
  <div class="inner">
    <p class="kicker reveal">connect your agent</p>
    <div data-mode="none"><h2 class="reveal">Pick a way first.</h2><p class="lead reveal">Go back one step and choose the cloud or your own computer.</p></div>
    <div data-mode="cloud">
      <h2 class="reveal">Plug into <span class="grad">the cloud.</span></h2>
      <p class="lead reveal">The kloss MCP server lives at <code>${b}/mcp</code>. Pick your agent:</p>
      <div class="reveal">${agentTabs(mcpUrl, "cloud")}</div>
    </div>
    <div data-mode="local">
      <h2 class="reveal">Run it <span class="grad">yourself.</span></h2>
      <p class="lead reveal">First install kloss. Everything (source code, binaries for macOS, Linux and Windows, and how to build it yourself) is at <a href="${REPO}" target="_blank" rel="noopener">github.com/mklab-se/kloss</a>.</p>
      <div class="grid3 reveal">
        <div class="card"><h3>Homebrew</h3>${copyBlock("brew install mklab-se/tap/kloss")}</div>
        <div class="card"><h3>Bun</h3>${copyBlock("bun add -g @mklab-se/kloss")}</div>
        <div class="card"><h3>A single binary</h3><p>Download it from <a href="${REPO}/releases/latest" target="_blank" rel="noopener">the latest release</a> and put <code>kloss</code> on your PATH.</p></div>
      </div>
      <p class="lead reveal">Check it with <code>kloss --version</code>, then pick your agent:</p>
      <div class="reveal">${agentTabs(mcpUrl, "local")}</div>
    </div>
  </div>
</section>

<section class="slide" id="visualize" data-title="Visualize">
  <div class="inner">
    <p class="kicker reveal">exercise</p>
    <h2 class="reveal">Now <span class="grad">look at it.</span></h2>
    <p class="lead reveal">Remember the model you built blind? Ask your agent to show it to you. Use your own file name:</p>
    <div class="reveal">${copyBlock("Visualize house.kl")}</div>
    <div class="grid3" style="margin-top:18px">
      <div class="card reveal"><h3>Open the link</h3><p>The agent answers with a link. Open it.</p></div>
      <div class="card reveal"><h3>Change something</h3><p>Edit the file, or ask the agent to, then say "show it again". Keep the tab open.</p></div>
      <div class="card reveal"><h3>Ask for more</h3><p>"Render it from the top", "Is it ok?", "Optimize it". See which tools it picks.</p></div>
    </div>
  </div>
</section>

<section class="slide" id="castle" data-title="Challenge 2">
  <div class="inner">
    <p class="kicker reveal">challenge 2</p>
    <h2 class="reveal">Build something <span class="grad">impressive.</span></h2>
    <p class="lead reveal">Now that you can see what you build, go big. Work with your agent: describe it, look at it, fix it, look again. Keep it in a file of your own.</p>
    <div class="ideas reveal">
      <span class="idea" style="--i:0">🏰 A castle</span><span class="idea" style="--i:1">🚀 A rocket on its pad</span>
      <span class="idea" style="--i:2">🌉 A bridge</span><span class="idea" style="--i:3">🏟️ A stadium</span>
      <span class="idea" style="--i:4">🚢 A ship</span><span class="idea" style="--i:5">🗼 A tower</span>
      <span class="idea" style="--i:6">🏡 Your own house</span><span class="idea" style="--i:7">🤖 A robot</span>
    </div>
    <div class="grid3">
      <div class="card reveal"><h3>Tip</h3><p>Plan it level by level from the floor up, and let walls overlap their joints like real brick.</p></div>
      <div class="card reveal"><h3>Tip</h3><p>Long klossar (1x8, 2x8) make walls and floors with far fewer lines. "Optimize" merges the rest.</p></div>
      <div class="card reveal"><h3>Tip</h3><p>Big files go to kloss in parts. If the agent struggles, build in pieces and show each one.</p></div>
    </div>
  </div>
</section>

<section class="slide" id="api" data-title="MCP or API">
  <div class="inner">
    <p class="kicker reveal">MCP or API?</p>
    <h2 class="reveal">The tools are <span class="grad">not the whole story.</span></h2>
    <p class="lead reveal">
      An MCP server is a product decision: a small set of tools, shaped for what an agent should
      do. Behind it there is usually an API that can do much more. kloss is the same, hosted or
      on your machine: its REST API has calls the MCP never offers.
    </p>
    <div class="versus">
      <div class="card reveal"><h3>What MCP gives the agent</h3>
        <p>Whole models in, answers out. Five tools:</p>
        <div style="margin-top:12px"><span class="tool-chip">visualize</span><span class="tool-chip">render</span><span class="tool-chip">check</span><span class="tool-chip">optimize</span><span class="tool-chip">kloss_format</span></div>
        <p>Described for the agent, with instructions on when to use them.</p>
      </div>
      <div class="card reveal"><h3>What the REST API can do</h3>
        <div class="endpoint"><span class="verb post">POST</span><code>/api/token</code><span class="used">log in</span></div>
        <div class="endpoint"><span class="verb post">POST</span><code>/api/sessions</code><span class="used">new session</span></div>
        <div class="endpoint"><span class="verb post">POST</span><code>/api/sessions/{code}/klossar</code><span class="used">drop one kloss</span></div>
        <div class="endpoint"><span class="verb del">DELETE</span><code>/api/sessions/{code}/klossar/last</code><span class="used">undo</span></div>
        <div class="endpoint"><span class="verb get">GET</span><code>/api/sessions/{code}/model.kl</code><span class="used">download</span></div>
        <div class="endpoint"><span class="verb get">GET</span><code>/api/sessions/{code}/render.png</code><span class="used yes">like render</span></div>
        <div class="endpoint"><span class="verb post">POST</span><code>/api/sessions/{code}/optimize</code><span class="used yes">like optimize</span></div>
        <div class="endpoint"><span class="verb post">POST</span><code>/api/sessions/{code}/chickens</code><span class="used">🐔 not in MCP</span></div>
        <div class="endpoint"><span class="verb get">GET</span><code>/api/sessions/{code}/events</code><span class="used">live stream</span></div>
      </div>
    </div>
    <p class="lead reveal">The whole API, with a "try it" button for every call: <a href="${b}/docs" target="_blank" rel="noopener">${b}/docs</a>. On your own machine, the same API answers at the address in your visualize link. The source of all of it: <a href="${REPO}" target="_blank" rel="noopener">github.com/mklab-se/kloss</a>.</p>
  </div>
</section>

<section class="slide" id="chickens" data-title="Challenge 3">
  <div class="inner">
    <p class="kicker reveal">challenge 3</p>
    <h2 class="reveal"><span class="chicken">🐔</span><br />Release the <span class="grad">chickens.</span></h2>
    <p class="lead reveal">
      There is an API call that sets chickens loose on a model. It is not one of the MCP tools,
      so your agent cannot just "use kloss" for it. Get it done anyway: ask your agent to find the
      call in the API docs and make it, or make it yourself. Keep the 3D view of your model open
      while you do.
    </p>
    <div class="reveal">${copyBlock(`Use the kloss REST API (docs at ${base}/docs) to release 3 chickens onto the model you visualized. The session code is the last part of the visualize link.${login ? " Log in first with POST /api/token, with my e-mail address and the class password." : ""}`, "Ask your agent")}</div>
    <p class="lead reveal" style="margin-top:18px">Or by hand, with <code>curl</code>${login ? " (on your own machine, leave out the login and use your local address)" : ""}:</p>
    <div class="reveal">${copyBlock(`${token}curl -X POST ${base}/api/sessions/<code>/chickens${auth} -d '{"count": 3}'`, "curl")}</div>
  </div>
</section>

<section class="slide" id="done" data-title="Done">
  <div class="inner finale">
    <p class="kicker reveal">done</p>
    <h1 class="reveal"><span class="grad">You did it.</span></h1>
    <p class="lead reveal">
      Wait for the others to finish. Then get ready to show what you built: hold up your screen,
      or invite people over to look. Proud of a castle? Of a chicken stuck on a roof? Show it.
    </p>
    <div class="chips reveal" style="justify-content:center"><span class="chip c1">Built blind</span><span class="chip c2">Gave the agent tools</span><span class="chip c3">Went past the MCP</span><span class="chip c4">Chickens</span></div>
  </div>
</section>`;
}
