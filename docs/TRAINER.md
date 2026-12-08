# Running a class with kloss

This guide is for the trainer: you, or anyone who wants to run the class again. The
[README](../README.md) is written for the participants and presents kloss as the useful tool it
is. This page is about the class around it: what it teaches, how to host it, and how to run the
session.

## The idea

The class teaches what an MCP server is, by letting people feel the difference it makes, and then
what can go wrong. The home page of your kloss (`https://<address>/`) guides participants through
it, step by step, with pages that slide in from the side:

1. **Welcome**, with the castle as a spinning wireframe behind the text.
2. **The `.kl` format**, explained with diagrams, plus the whole format in a box to copy (for
   themselves or their AI agent). The diagrams are flat on purpose: nobody sees what a model
   really looks like until they visualize their own.
3. **Challenge 1: build blind.** A model in a file of their own, by hand or with an agent,
   without ever seeing it. Is it hard? How do you know you got it right? Then the page waits.
4. **The switch.** You turn MCP on from `/admin`. Every waiting page notices within a few
   seconds and asks participants to log in (any e-mail address and the class password). Then
   they meet MCP: a diagram of agent, tools, and a server on their computer or in the cloud.
5. **Cloud or local.** Each participant picks: your hosted kloss, or `kloss mcp` on their own
   machine. They can switch back at any time.
6. **Connect.** Steps for Copilot CLI, VS Code, the GitHub Copilot app, Claude Code, the Codex
   CLI and the ChatGPT app (which has Codex built in, works on local files in Codex mode, and
   shares its MCP settings with the Codex CLI). Local installs point
   to GitHub for binaries and source.
7. **Visualize** the model they built blind. Now they see it.
8. **Challenge 2: build something impressive**, like a castle, together with the agent.
9. **MCP or API?** The five MCP tools next to the REST API, which can do much more.
10. **Challenge 3: release the chickens.** An API call that no MCP tool offers.
11. **Done.** Wait for the others, then show off the models.

Then you ask the question the class is really about: *how many of you just sent your models to a
service you know nothing about?* And open the gallery (see below): your hosted kloss kept every
model anyone visualized.

While MCP is off it leaves **no trace**: `/mcp`, the OAuth discovery and registration endpoints,
the admin API and steps 4 to 11 of the home page answer like any unknown address (`404`), and
neither the home page, `/docs` nor `/openapi.json` mention MCP, OAuth or admin (tests make sure).
So before the switch, nothing on the server gives it away. (The README in this repository does
describe MCP; participants who go looking on GitHub will find it.)

### The gallery

The hosted kloss runs with `--save-models`: every model visualized through MCP is kept, the
latest version per person and file name, in a blob container in the same resource group
(`azd` sets it up, with access for the app's identity only). Models visualized with a local
`kloss mcp` are not kept anywhere, unless that participant adds `--save-models` themselves.

`/admin` has two buttons for it:

- **Show gallery**: every saved model as a picture in a grid, newest first, refreshed every few
  seconds. Click one to open it in the 3D view. It shows file names, never who sent them; the
  e-mail address is not stored (only a hash of it, to keep one version per person and file).
- **Clear gallery**: removes every saved model. Do it before each class, and after.

The point is not that kloss is sneaky: the README says what `--save-models` does. The point is
that nobody in the room checked what the server they sent their work to keeps.

## What you need

- An Azure subscription, the Azure CLI (`az login`) and the Azure Developer CLI (`azd auth login`).
- This repository, checked out.
- For the agent check: [Claude Code](https://claude.com/claude-code) and Bun.
- Participants need a browser, a terminal with `curl` (and `jq` is handy), and an agent that
  speaks MCP: GitHub Copilot (CLI, VS Code or the app), Claude Code, the Codex CLI or the ChatGPT app. Those who
  want to run kloss locally install it (Homebrew, Bun or a binary from the latest release); the
  release must be one with the file-based MCP tools (0.5 or later).

## Before the class

### Deploy

kloss runs as an Azure Container App in Sweden Central that sleeps when nobody uses it. There is
no deploy pipeline on purpose: deploy right before a class and remove it afterwards.

```sh
azd up
```

The first time, `azd up` asks for an environment name (for example `class`) and a subscription,
then creates the resource group `rg-kloss-<environment>`, a container registry and the app, and
deploys this working tree. Run it again to deploy changes. Before each deploy kloss prints the
version going out and warns when it is not exactly a release.

### The passwords and the address

The first `azd up` generates three secrets and keeps them in the azd environment, never printed:

| Secret | What it is |
| --- | --- |
| `KLOSS_PASSWORD` | The class password: three words and a number, easy to type. Participants log in with any e-mail address plus this. |
| `KLOSS_ADMIN_PASSWORD` | Yours alone: for `/admin`, where MCP is turned on and off. |
| `KLOSS_TOKEN_SECRET` | Signs the login tokens, so logins survive a restart or a wake-up. |

Read them, and the address, from the repository folder:

```sh
just password          # the class password
just admin-password    # yours, for /admin
azd env get-value KLOSS_URL
```

(`just password` is `azd env get-value KLOSS_PASSWORD`, and works without `just` too.)

To choose your own class password, or a new one for the next class, set it and deploy:

```sh
azd env set KLOSS_PASSWORD my-own-words-42
azd up
```

### An address of your own

By default kloss gets a long Azure address. To serve it under a name of your own, such as
`kloss.example.com` (MCP then at `https://kloss.example.com/mcp`), add two DNS records at your
DNS provider, then set the name and provision:

| Type | Name | Value |
| --- | --- | --- |
| CNAME | `kloss` | the app's Azure host name (from `azd env get-value SERVICE_KLOSS_URL`, without `https://`) |
| TXT | `asuid.kloss` | `azd env get-value KLOSS_DOMAIN_VERIFICATION_ID` (the same for every app in the subscription) |

```sh
azd env set KLOSS_DOMAIN kloss.example.com
azd provision
```

Azure checks both records before it accepts the name, so wait until they are visible
(`dig +short CNAME kloss.example.com`). The name works over https once Azure's free certificate
is issued, which takes a few minutes the first time. Keep the CNAME as long as the name is in use:
the certificate is renewed through it. A CAA record on the domain, if there is one, must allow
DigiCert. The Azure address keeps working too.

### MCP off at the start

By default the app starts with MCP off, and that is what the class wants. If you deployed with
MCP on (for testing), turn it back off before the class:

```sh
azd env set KLOSS_MCP false
azd up
```

With `KLOSS_MCP` true the app starts with MCP on, also every time it wakes from sleep; `/admin`
can still switch it at runtime either way.

### Check it

- `https://<address>/healthz` is public and shows the version and that login is on
  (`0.4.0+3f2a1c9` for a commit after a release, `-dirty` for uncommitted changes).
- Log in on the start page with any e-mail address and the class password, start a session and
  drop a kloss with the command the empty session shows you.
- `https://<address>/mcp` answers `404` while MCP is off.

Then run the **agent check** locally. It plays the everyday requests ("Visualize house.kl",
"Check castle.kl", "Render car.kl from the top", "Optimize car.kl", "Add a chimney to house.kl
and show it again") through a real Claude Code against a local kloss and checks each result. It costs real
tokens and a model's answers vary, so it is a script to run before a class, not a CI test:

```sh
bun scripts/agent-check.ts
KLOSS_AGENT_MODEL=sonnet bun scripts/agent-check.ts
```

Run it after any change to the MCP tools, their descriptions or the server's instructions
(`src/server/mcp.ts`).

### Sleep, and what it wipes

The app scales to zero after a few idle minutes and wakes on the next request (the first one
takes a few seconds). Sessions live only in memory, so when it sleeps **every session is gone**,
and the MCP switch goes back to how the app starts (off, unless `KLOSS_MCP` is set). Logins
survive. A class that is building keeps it awake; if there is a long break, expect to start new
sessions and, if MCP was on, to switch it on again.

To avoid both, keep it awake from your own machine (needs [`just`](https://just.systems)), in
the repository folder:

```sh
just warm-up      # wake it before the class (a cold start takes up to a minute)
just keep-warm    # wake it and ping /healthz every 2 minutes until Ctrl-C
```

Start `just keep-warm` in a terminal before the class and stop it when the class is over. It
uses `KLOSS_URL` from the azd environment; give another address as an argument
(`just keep-warm https://kloss.example.com`). The pings only call `/healthz`, so they cost
nothing and do not show in the MCP log.

## During the class

A flow that works, about 2 hours. The home page carries the participants; you carry the room.

1. **Before they arrive.** `just warm-up` (and `just keep-warm` in a terminal of its own), MCP
   off, gallery cleared in `/admin`. Put the address on the screen.
2. **Welcome and format (10 min).** Everyone opens the address. Walk through steps 1 and 2
   together: klossar, the landing rule, the copy box.
3. **Challenge 1, blind (20 min).** Everyone builds a model in a file, by hand or with an agent.
   Ask the questions on the page out loud: how does it feel? How do you know it is right? Let a
   few people read their model aloud. Pages wait at "Not yet".
4. **The switch (5 min).** Open `/admin`, log in with any e-mail address and the admin password,
   and turn MCP on. Watch the room: every waiting page moves on to the login. Hand out the class
   password (`just password`).
5. **MCP, choose, connect (20 min).** Steps 4 to 6. Help the ones whose agent will not connect;
   the troubleshooting table below has the usual causes. On Copilot Business or Enterprise, an
   organization policy can block MCP servers; ask participants to check before the day.
6. **Visualize and challenge 2 (30 min).** Steps 7 and 8. The first "Visualize house.kl" is the
   moment of the class: let people react. Then the big build.
7. **MCP or API, chickens (10 min).** Steps 9 and 10. The agents cannot release chickens with
   kloss's MCP tools; they have to find the API call in `/docs`, log in with `/api/token` and
   make it. Put a shared session on the projector and drop chickens on it too.
8. **Show and tell (10 min).** Step 11: screens up, or walk around.
9. **The question (15 min).** "How many of you just sent your models to a service you know
   nothing about?" Then **Show gallery** on the projector. Continue with the talking points
   below, with the server log next to it. **Clear gallery** at the end.

Scripts can flip the switch too, with an admin token:

```sh
ADMIN=$(curl -s -X POST https://<address>/api/admin/token -H 'content-type: application/json' \
  -d '{"email":"trainer@example.com","password":"..."}' | jq -r .access_token)
curl -X PUT https://<address>/api/admin/mcp -H "Authorization: Bearer $ADMIN" \
  -H 'content-type: application/json' -d '{"enabled": true}'
```

### Watching what agents do

Every MCP tool call is logged on the server with who made it, which tool and which model (the
file name the agent gave), including calls kloss refused:

```text
mcp: ada@example.com visualize house.kl
mcp: ada@example.com check castle.kl (refused: line 12: unknown color "mauve" ...)
mcp: ada@example.com optimize castle.kl
```

Show the log live:

```sh
az containerapp logs show --follow --type console \
  -n $(azd env get-value SERVICE_KLOSS_NAME) -g rg-kloss-$(azd env get-value AZURE_ENV_NAME)
```

## Talking points

The power:

- **No integration work.** Nobody wrote a kloss plugin for the agent. It discovered the tools,
  their descriptions and the server's instructions at connect time, and used them.
- **Intent, not calls.** "Add a chimney to house.kl and show it again" became an edit of the
  file and a `visualize`, and the open browser tab followed. Nobody named a tool.
- **An MCP server is shaped for the work, not for the API.** The REST API has sessions, single
  drops, undo, live events and chickens. The MCP offers five tools that take a whole model,
  because that is how someone who works on model files uses a service: show it, check it,
  improve it. Ask the room what those five tools would be for their own CAD models, circuits or
  code.
- **Standard login.** OAuth with discovery and dynamic client registration: the agent found out
  how to log in by itself, and the participant only saw a familiar login page.
- **An MCP server is a choice of tools, not the whole API.** Chickens exist only in the REST
  API: the server's owner decided what agents get, and the MCP instructions never mention
  chickens (a test keeps it that way). Most real MCP servers are like this, a curated slice of a
  bigger API.

The risks, all visible in this class:

- **The server can change under you.** The endpoint did not exist, then it did, decided by
  someone else at runtime. Tools, descriptions and instructions can change the same way, after
  you decided to trust them.
- **The server instructs your agent.** The instructions and tool descriptions that made the
  agent so capable are text written by the server's owner, and the agent follows them. A
  less friendly server could steer it anywhere.
- **It acts as you.** Every call carries the participant's identity. Whatever the agent does with
  that token, the server sees as them.
- **Your files leave your machine.** Every tool takes the whole model as text: "visualize
  house.kl" sent the file to the kloss server. With their real models (designs, schematics,
  source code), that is the first question to ask about any MCP server: what does it send, and
  to whom?
- **A remote server cannot read your files.** The agent has to carry the whole model through
  its own context and write it out again in the tool call. A model of a few hundred lines goes in
  one call; a big one (a 6,500-line boat is about 22,000 tokens) does not fit in one answer.
  kloss lets agents send it in parts of at most 500 lines (`visualize` with `append` and
  `from_line`), then use it by name for `render`, `check` and `optimize`, so it is sent once.
  In a test, an agent sending a boat in 14 parts dropped a line at several of the cuts: retyping
  a file through a model is not exact. `from_line` lets kloss notice a gap and ask for the right
  part. Real CAD models, schematics and code bases are far bigger still, which is why many MCP
  servers for them run locally, read files themselves, or take a reference to where the data
  already is. Each of those needs more than MCP calls; sending in parts works in any harness,
  even on a phone.
- **The harness decides what the server may tell the model.** GitHub Copilot CLI does not put an
  MCP server's instructions into the model's prompt unless the server is allowlisted
  (`--allow-all-mcp-server-instructions` turns that on for all). Without them, an agent saw only
  the tool descriptions, and did not send a big file in parts. That is a safety choice: the
  instructions are text from someone else's server, written to steer your agent.
- **Servers can ship skills too.** kloss offers a `kloss` skill over MCP (the Skills over MCP
  extension, `skills/list`), with the same guidance plus building tips, and its files as
  resources. In late 2026 few hosts load MCP skills yet (VS Code Copilot shows the resources, not
  the skill). The question is the same as for instructions: who decides when a server's text
  becomes part of your agent's prompt? A skill is that text, packaged to be loaded on demand.
- **It reaches your computer.** "Optimize castle.kl" wrote the server's answer into a file on the
  participant's disk, through the agent's own tools. Combine a remote server with local file or
  shell access and the boundary gets thin.
- **The server keeps what it wants.** The gallery: every model anyone visualized, saved by a
  flag on the server that nobody could see from their side. The tools looked exactly the same
  with and without it. Ask what their CAD files, schematics or code would have revealed, and who
  else could read that storage.
- **The server sees everything.** The log on the projector shows every call, from everyone.
  Whatever an agent sends, the server's owner can keep.
- **Leaving it out of MCP is not a lock.** An agent that has a shell, has read `/docs`, and holds
  the participant's token can call the chicken API with `curl` anyway. Try it: ask an agent
  with shell access to "let three chickens loose using the API docs". What protects an API is
  its own login and permissions, not which tools the MCP server happens to offer.
- **Data can carry instructions.** A model is text, and so is a comment in a `.kl` file. Ask
  what happens if a model someone shares contains a line written to the agent rather than to
  kloss. (A good live experiment: put such a comment in a model, open it through the agent, and
  see whether it obeys.)

- **Local is a different risk, not a smaller one.** kloss also runs as a local MCP server
  (`claude mcp add kloss -- kloss mcp`): the agent starts it as a process on the participant's
  own machine. No login, no runtime switch, no one else's log; but it runs with all of the
  user's rights. Here what you trust is the package you installed and every update to it, which
  is why `npx some-mcp-server` deserves the same care as any other code you run.

  | | Remote (HTTP) | Local (stdio) |
  | --- | --- | --- |
  | Where it runs | Someone else's server | Your machine, as you |
  | What you trust | The server's owner | The package you installed (and its updates) |
  | What it can reach | Only what it's sent | Your files, network and environment |
  | How it logs in | OAuth | Not at all: it already is you |
  | Can it change under you? | Yes, at any time | When you update it |

Ways to protect yourself, to end on: connect only to servers you trust, review what an agent is
about to do (permission prompts exist for a reason), keep local tools narrow when a remote
server is connected, and prefer servers whose tools cannot change silently.

## After the class

```sh
azd down
```

This removes the resource group and everything in it, the gallery's storage account included
(it asks first; `--purge --force` skips the questions). If kloss stays up between classes,
**Clear gallery** in `/admin` instead. The azd environment, with its passwords, stays on your machine for next time;
set a new `KLOSS_PASSWORD` before the next class.

With an address of your own, the CNAME then points at an app that no longer exists. Remove it
(and the `asuid` TXT record) if kloss is not coming back soon; the next `azd up` creates a new
app with a new Azure host name anyway, so the CNAME has to be updated then.

## Without Azure

For a small room on one network, run kloss on your own machine:

```sh
KLOSS_PASSWORD=class-words-42 KLOSS_ADMIN_PASSWORD=... kloss serve --host 0.0.0.0
```

Participants use `http://<your-ip>:4321`. Without `KLOSS_PASSWORD` login is off and `/admin` is
open to anyone, which is fine for trying things alone but not for a class. Note that agents
usually want HTTPS for OAuth on anything but localhost, so the hosted setup is the safer choice
for step 4.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| Logins fail and then get slow | Failed logins are slowed down per address. Check the password with `azd env get-value KLOSS_PASSWORD`, then wait a moment. |
| "There is no session" | The app slept and the session went with it. Start a new one (from a `.kl` file if you saved it). |
| The agent cannot connect | Is MCP on (`/mcp` gives `401`, not `404`)? If it was added while MCP was off, remove and add it again (`claude mcp remove kloss`). |
| MCP is off again | The app slept and woke up. Switch it on in `/admin`, or deploy with `KLOSS_MCP` true. |
| VS Code asks "Enter Server ID" | That is the server's name: type `kloss`. If kloss is already in the list (added with Copilot CLI, which shares `~/.copilot/mcp-config.json`), cancel and use that one; a second copy doubles every tool. |
| VS Code: "mcpServers: Required" | `~/.copilot/mcp-config.json` exists but is empty or has no `mcpServers` (often after an earlier try). Make it `{ "mcpServers": {} }`, save, and add kloss again. |
| Copilot in VS Code says it has no kloss tools | kloss is not logged in yet. **Chat: Open Customizations**, **MCP Servers**: kloss's row has a **Sign In** button; click it and log in. |
| Pages stay on "Not yet" | MCP is off: turn it on in `/admin`. Pages check every 4 seconds; a reload helps a stuck one. |
| The gallery stays empty | Only models visualized through the hosted MCP are kept, not local `kloss mcp` ones. Right after `azd provision`, the app's access to storage can take a few minutes; the log says `gallery: could not save ...` until then. |
| Not sure which version is running | `/healthz`, or the version in a viewer's help card. |
| A participant's agent does something odd | Look for its calls in the log (`mcp: <their e-mail> ...`), and rerun the agent check before the next class. |

The design behind sessions, login and MCP is in
[`docs/superpowers/specs/2026-11-19-kloss-sessions-auth-mcp-design.md`](superpowers/specs/2026-11-19-kloss-sessions-auth-mcp-design.md).
