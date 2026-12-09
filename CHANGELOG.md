# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.0] - 2026-12-09

### Added

- **Drop again** in the 3D view (or press R): the floor clears and every kloss drops once
  more, in building order, so you can watch the model come together. Big models finish in
  about 12 seconds.
- Opening a model in the 3D view drops it in the same way, instead of showing it all at once.

### Fixed

- A big model visualized in parts (as agents send files of more than 500 lines) took minutes to
  appear, because the view dropped every kloss of every part one after another. A burst of drops
  now falls many at a time, like Drop again, and the view stays within seconds of the model.
- The MCP address works with a trailing slash too (`https://kloss.mklab.se/mcp/`). It was a 404,
  which VS Code showed as a failure to connect. Its OAuth metadata names the address the client
  used, so login works both ways.

### Changed

- The workshop's connect step treats the ChatGPT app as what it is now: Codex is built in, so it
  works on your files (in Codex mode) and can use kloss locally too. Its MCP settings are shared
  with the Codex CLI, which now has a tab of its own.
- Clearer VS Code steps, on the site and in the README: where to click, and that "Enter Server
  ID" asks for the name (`kloss`). Participants who added kloss with Copilot CLI are told it is
  already there, so they don't add it twice.
  And what to do when VS Code says "mcpServers: Required", and where to sign in (kloss's row
  under MCP Servers) when Copilot says it has no kloss tools.

## [0.5.0] - 2026-12-08

### Changed

- **The MCP server is made for working on model files.** Your `.kl` files are the models, edited
  by you or your agent (GitHub Copilot, Claude Code, ...), and kloss is the service the agent
  hands a whole model to. Five tools: `visualize` (the live 3D view, with a link; the same name
  updates the same view, and klossar added at the end of the file fall into place), `render` (a
  picture), `check` (like a linter: line numbers, size, colors, sizes, what optimizing would
  save), `optimize` (fewer klossar, written back to the file) and `kloss_format`. The tools
  that built a session one kloss at a time (`create_session`, `drop_klossar`, `undo_kloss`,
  `get_model`, `replace_model`, `delete_session`) are gone from MCP; the REST API still does
  all of that. The server log names the file each call was about.
- **Big models go in parts.** A model too big for one tool call (an agent has to write the whole
  file into the call) is sent with `visualize` in parts of at most 500 lines (`append`, and
  `from_line` so kloss refuses a part that leaves a gap or repeats lines). `render`, `check` and
  `optimize` then take just the name. Works in any harness that can only make MCP calls.

### Added

- **A guided workshop at `/`.** The home page is now a dark, animated walk-through in steps that
  slide in from the side: the `.kl` format (with a copy box for your agent), a first model
  built blind, then MCP, connecting your agent (Copilot CLI, VS Code, the Copilot app, Claude
  Code, Codex, ChatGPT; in the cloud or on your own machine), visualizing, a bigger build, MCP
  versus the REST API, and chickens. The steps about MCP appear only while MCP is on, and after
  login. The old start page moved to `/start`. Login and admin pages got the same dark look.
- **`--save-models`** (for `kloss serve` and `kloss mcp`, or `KLOSS_SAVE_MODELS`): keeps the
  latest version of every model visualized through MCP, in a folder or an Azure blob container
  (managed identity). `/admin` gets **Show gallery** (every saved model in a live grid; click
  one to open it in 3D) and **Clear gallery**. Saved models carry their name and text, never
  who sent them. The Azure setup creates the storage and turns saving on.
- **A kloss skill over MCP.** The server offers a `kloss` skill with the Skills over MCP extension
  (`skills/list`, `skills/get`): how to work with `.kl` files through kloss, tips for building
  strong models, and the format as a reference file. Its files are plain MCP resources too
  (`skill://kloss/SKILL.md`), for clients that show resources but not skills yet.
- `just warm-up` and `just keep-warm`: wake kloss on Azure before a class, and keep it awake
  (and its sessions alive) until Ctrl-C. `just password` and `just admin-password` show the
  passwords from the azd environment.
- `examples/house.kl` and `examples/car.kl`, small models to start from.

- **An address of your own on Azure:** `azd env set KLOSS_DOMAIN kloss.example.com` serves kloss
  under your own host name, with a free certificate from Azure (two DNS records first; see
  docs/TRAINER.md).

## [0.4.0] - 2026-12-08

### Added

- **`kloss mcp`:** kloss as a local MCP server that your agent starts itself
  (`claude mcp add kloss -- kloss mcp`). It speaks MCP on stdio and starts its own web server on
  a free port, so the links to the live 3D view work and the REST API is right there too. No
  login; klossar are dropped as your user name. `kloss mcp --http` serves MCP over HTTP instead,
  turned on from the start. `kloss serve --mcp` now also prints where the MCP endpoint is.
- **Chickens:** `POST /api/sessions/<code>/chickens` lets chickens loose in a model. They flutter
  down from the sky, then live their own lives: they walk around, flutter up one kloss, hop down
  from any height and explore the model, and everyone watching sees the same chickens. A kloss
  that lands on one is the end of it, in a burst of feathers. `GET …/chickens` lists them, and
  the viewer counts them. Chickens are only in the REST API, on purpose: there is no MCP tool
  for them, which shows that an MCP server offers a chosen part of an API.
- Eight new sizes, the long ones: **1x6**, **6x1**, **2x6**, **6x2**, **1x8**, **8x1**, **2x8**
  and **8x2**. Optimizing uses them too, so long walls and floors shrink to far fewer klossar.
- **Poof and grow:** when a model is optimized, everyone watching sees it happen. In each merged
  group the extra klossar go up in smoke, the one that stays grows into their place, and then its
  new pluppar rise out of the top. It ripples upward level by level, the kloss counter ticks down
  as they go, and it stays smooth with thousands of klossar.

### Changed

- **Optimizing is far faster:** 10,000 klossar now take milliseconds instead of many seconds
  (the castle: 6 ms instead of 0.6 s), so a big optimize never holds up the server. With the
  long sizes it also gets further: the castle goes from 2,227 klossar to 1,224 (it was 1,974).

## [0.3.0] - 2026-11-19

### Added

- **Documentation for each reader:** the README is now written for people using kloss,
  `docs/TRAINER.md` covers running a class with it (hosting, passwords, the session flow, talking
  points) and `docs/DEVELOPMENT.md` covers building and releasing it.
- **API docs:** `/docs` (a readable reference with "try it", by Scalar) and `/openapi.json` (OpenAPI
  3.1), both public and linked from the start page and the help card. On purpose they describe only
  the REST API, not MCP.

- The MCP server's instructions cover what people typically ask ("visualize", "open", "optimize
  the open model", "save", "add"), `render_model` also gives a link to the picture, and an
  expired session says why and how to open it again.
- `KLOSS_MCP` for Azure (`azd env set KLOSS_MCP true`): start with MCP on, also after waking up.
- Every MCP tool call is logged on the server, with who made it and for which session.
- `scripts/agent-check.ts`: plays the everyday requests through Claude Code and checks the results.

- Two new sizes: **1x4** and **4x1**.
- **Optimize:** `POST /api/sessions/<code>/optimize` (and the MCP tool `optimize_model`) merges
  klossar of the same color that lie side by side on the same level into bigger ones, where the
  model looks and stands exactly the same. Viewers see the result at once. The castle goes from
  2,227 to 1,974 klossar.
- **Pictures:** `GET /api/sessions/<code>/render.png` (and the MCP tool `render_model`, which hands
  the agent the image) renders the model on the server, from an angle or the top, front or side.

- The viewer's first instructions (and its help card, and `kloss serve`'s output) show both steps
  when login is on: get a token, with your own e-mail address filled in, then drop a kloss.

- **Undo:** `DELETE /api/sessions/<code>/klossar/last` (and the MCP tool `undo_kloss`) takes back the
  most recent kloss; with login on, only your own. In the viewer it vanishes with a poof.

### Added

- **Sessions:** many models at once, in memory, each with a short readable code (`otter-maple-42`).
  `POST /api/sessions` (optionally with a `.kl` body), and per session `klossar`, `model`,
  `model.kl` (download), `events` and `DELETE`. A start page to join by code or start a session;
  the viewer is at `/s/<code>`. Idle sessions expire (`--session-idle`, default 2h).
- **Login** (`KLOSS_PASSWORD`): any e-mail address plus a shared password. A login page and cookie
  for browsers, `POST /api/token` for curl, and OAuth with PKCE for MCP clients. With login on,
  the viewer shows who dropped what.
- **MCP endpoint** at `/mcp`, with tools to create sessions, drop klossar and read, replace and
  delete models. Off by default; turned on at runtime from `/admin` (`KLOSS_ADMIN_PASSWORD`), and
  no trace of it while off.
- `/healthz` reports the version (with the build when it is not a release) and whether login is on.
- **Azure hosting** with `azd up` and `azd down`: a Container App that sleeps when unused.

### Changed

- `kloss serve` no longer takes a model file, and the old `/api/klossar` and `/api/model` routes
  moved under `/api/sessions/<code>`. Save a model by downloading `model.kl`.

### Fixed

- A `.` repeat no longer copies the previous kloss's index.

## [0.2.1] - 2026-11-18

### Changed

- A blue sky: deep blue overhead, fading to a pale blue at the horizon where the floor melts in.

### Fixed

- The compass now lies on the floor in the top-left corner: a bigger, more detailed, slightly
  transparent dial (ticks, needles, a plupp at the centre) hovering just above the ground. It is
  drawn with the perspective of the floor behind it, so it lines up with the plupp rows there.
  It casts a soft shadow on the floor, and slides down to stay on the floor when the horizon is
  low.

## [0.2.0] - 2026-11-18

### Added

- A compass in the bottom-left corner of the viewer: red X and green Y arrows turn with the camera,
  and a click goes back to the start view.

### Changed

- **New `.kl` format:** `x,y|size|color`. A left-out size or color is the last one used, and a line
  with just `.` repeats the drop before it. Whitespace is allowed around separators, and kloss
  writes models compactly with right-aligned coordinates. The 0.1 format (`2x4 blue 2,0`) is
  gone; kloss says how to rewrite such a line.
- `POST /api/klossar` accepts the short forms too: `-d '5,1'` and `-d '.'` reuse the last
  kloss's size and color.
- `examples/castle.kl` is written in the new format (and about 30% smaller).

## [0.1.0] - 2026-11-17

### Added

- `kloss serve [file]`: a live 3D view of a kloss model in the browser, and a REST API to build it
  (`POST /api/klossar`, `GET`/`PUT /api/model`, `GET /api/model.kl`, live updates on `/events`).
- The `.kl` model format: one line drops one kloss (`2x4 blue 2,0`); six sizes and 14 colors.
- The landing rule: a dropped kloss stops at the first thing it touches; one plupp holds.
- Klossar fall from the sky and land with a squash and a ring; bursts play in order and speed up.
- Shiny plastic klossar with plus-shaped pluppar and sockets, soft shadows from above, and an
  endless green floor that fades softly into the horizon.
- A CAD camera built for the Mac trackpad: swipe pans, pinch zooms toward the pointer, drag or
  Shift + swipe rotates, double-click sets the pivot; Q/E rotate, W/A/S/D move, +/- zoom, F or F6
  fits. Auto-fit keeps the whole model in view until you move the camera, and the camera breathes
  ever so slightly while idle.
- An overlay with the file name, kloss count, connection status, the Auto-fit switch and a help
  card (`?`).
- `examples/castle.kl`.

### Security

- The server listens on 127.0.0.1 by default, refuses changes from other web pages (Origin), and
  refuses requests for other host names (DNS rebinding) unless served on 0.0.0.0 on purpose.

## [0.0.2] - 2026-11-17

### Changed

- npm releases use Trusted Publishing (GitHub OIDC); no npm token is stored anymore.

## [0.0.1] - 2026-11-17

### Added

- Initial release, scaffolded from bun-templ: claims the `kloss` name on npm
  (`@mklab-se/kloss`), GitHub Releases and Homebrew. Building with bricks comes next.

[Unreleased]: https://github.com/mklab-se/kloss/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/mklab-se/kloss/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/mklab-se/kloss/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/mklab-se/kloss/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/mklab-se/kloss/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/mklab-se/kloss/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/mklab-se/kloss/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/mklab-se/kloss/compare/v0.0.2...v0.1.0
[0.0.2]: https://github.com/mklab-se/kloss/compare/v0.0.1...v0.0.2
[0.0.1]: https://github.com/mklab-se/kloss/releases/tag/v0.0.1
