<p align="center"><img src="https://raw.githubusercontent.com/mklab-se/kloss/main/media/kloss-horizontal.png" width="600"></p>

<p align="center">
<a href="https://github.com/mklab-se/kloss/actions/workflows/ci.yml"><img src="https://github.com/mklab-se/kloss/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
<a href="https://www.npmjs.com/package/@mklab-se/kloss"><img src="https://img.shields.io/npm/v/@mklab-se/kloss.svg" alt="npm"></a>
<a href="https://github.com/mklab-se/kloss/releases/latest"><img src="https://img.shields.io/github/v/release/mklab-se/kloss" alt="GitHub Release"></a>
<a href="https://github.com/mklab-se/homebrew-tap/blob/main/Formula/kloss.rb"><img src="https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2Fmklab-se%2Fhomebrew-tap%2Fmain%2FFormula%2Fkloss.rb&search=%5Cd%2B%5C.%5Cd%2B%5C.%5Cd%2B&label=homebrew&prefix=v&color=orange" alt="Homebrew"></a>
<a href="https://github.com/mklab-se/kloss/blob/main/LICENSE"><img src="https://img.shields.io/github/license/mklab-se/kloss" alt="License"></a>
</p>

<!-- "What's new" callout: keep it right after the badges and refresh it on every minor/major
     release (version and a one-line summary of the headline changes). Only link CHANGELOG.md. -->
<p align="center">
  <strong>kloss 0.5</strong> is here: an MCP server made for your model files (visualize, render,
  check, optimize, big files in parts, and a skill), a guided workshop on the home page, and
  <code>--save-models</code> with a gallery.<br>
  <a href="CHANGELOG.md"><strong>What's new</strong></a>
</p>

# kloss

**kloss** (Swedish for "building block") lets you build, visualize and optimize models made of
virtual bricks, klossar, on an endless floor. Describe a model one kloss at a time, from a
terminal, a script or your AI agent, and watch it come together live in 3D in your browser:
every kloss falls from the sky and lands exactly where the rules say it must.

- **Build** by hand with simple REST calls, or just ask your agent: "build a small red house".
- **Visualize** the model live in 3D (everyone in the session sees each kloss land), or get a
  picture of it from any side.
- **Optimize** a model into fewer, bigger klossar without changing how it looks or stands.
- **Keep** models as plain `.kl` text files: easy to read, write, share and put in git.

## Getting started

You need the address of a kloss server (your host gives it to you, or
[run your own](#run-your-own-kloss)) and, when login is on, the password. You log in with your
own e-mail address: it is how others in a session see who dropped what. There is no sign-up.

Open the address in a browser: the home page walks you through it, step by step, from the `.kl`
format to your first model. To build together right away, open `/start`, log in, and start a
session. A session is one model, with a short code like `otter-maple-42`; share the code and
others can build in it with you or watch.

### From a terminal

```sh
KLOSS=https://your-kloss.example        # the address you were given

# log in once: any e-mail address and the password you were given
TOKEN=$(curl -s -X POST $KLOSS/api/token -H 'content-type: application/json' \
  -d '{"email":"ada@example.com","password":"..."}' | jq -r .access_token)
AUTH="Authorization: Bearer $TOKEN"

curl -X POST $KLOSS/api/sessions -H "$AUTH"
# {"code":"otter-maple-42","url":"https://your-kloss.example/s/otter-maple-42","klossar":0}
```

Open the `url` in a browser, then drop klossar and watch them land:

```sh
S=$KLOSS/api/sessions/otter-maple-42
curl -X POST $S/klossar -H "$AUTH" -d '0,0|2x2|red'     # a red 2x2
curl -X POST $S/klossar -H "$AUTH" -d '.'               # the same again, on top
curl -X POST $S/klossar -H "$AUTH" -d '2,0|2x4|blue'    # a blue 2x4 beside it
curl -X DELETE $S/klossar/last -H "$AUTH"               # changed your mind: poof, gone
```

The server documents its whole API at **`/docs`**, with a "try it" button for every call, and as
OpenAPI at `/openapi.json` (handy for your own tools and agents).

### With your AI agent

kloss is also an MCP server for the agent you already work with (GitHub Copilot, Claude Code and
others). You keep your models as `.kl` files, next to the rest of your work, and edit them by
hand or with the agent. kloss is the service the agent hands a model to when you want to see,
check or improve it. When the server has MCP turned on, add it:

**GitHub Copilot CLI**, from a terminal:

```sh
copilot mcp add --transport http kloss https://your-kloss.example/mcp
```

**Visual Studio Code** with Copilot:

1. Run **Chat: Open Customizations** from the Command Palette and select **MCP Servers**.
2. Click **+** on the **User** row (so kloss works in every folder).
3. Choose **HTTP** and paste the URL above.
4. **Enter Server ID** asks for the name: replace the suggested `my-mcp-server-…` with `kloss`.

Then look at kloss's row in that list: if it has a **Sign In** button, click it and log in. Until
you do, Copilot cannot see kloss's tools. If you added kloss with Copilot CLI already, it is in the list (under **User**, from
`~/.copilot/mcp-config.json`); don't add it twice.

**The GitHub Copilot app**: add it under **Customize**, MCP servers, with the same URL.

Copilot CLI and VS Code's **Copilot Global** servers share one file,
`~/.copilot/mcp-config.json`, so adding kloss in one makes it show up in the other (the app is
built on Copilot CLI too). You can also write the file yourself:

```json
{
  "mcpServers": {
    "kloss": { "type": "http", "url": "https://your-kloss.example/mcp", "tools": ["*"] }
  }
}
```

**Claude Code**: `claude mcp add --transport http kloss https://your-kloss.example/mcp`.

The first time a tool is used, the agent opens kloss's login page in your browser (in VS Code,
use **Authenticate** on the server if it asks); log in as above and the agent takes it from
there. Then just talk to it about your files:

- "Visualize house.kl": you get a link to the live 3D view. Ask again after a change and the
  same view updates; klossar added at the end of the file fall into place.
- "Render car.kl from the top": a picture, right in the conversation.
- "Check castle.kl": like a linter, with line numbers for anything wrong, the model's size,
  and how many klossar an optimize would save.
- "Optimize castle.kl": fewer, bigger klossar, written back to the file.
- "Add a chimney to house.kl, then show it": the agent edits the file itself and visualizes it.

The tools:

| Tool | What it does |
| --- | --- |
| `visualize` | Shows a model live in 3D and returns the link; the same name updates the same view |
| `render` | A picture of a model from an angle, the top, the front or the side |
| `check` | Validates a model and reports its size, colors, sizes and what optimizing would save |
| `optimize` | Returns the model with fewer, bigger klossar that look and stand exactly the same |
| `kloss_format` | The `.kl` format, for the agent to read before it writes a model |

kloss also offers a **skill** over MCP (the Skills over MCP extension): `kloss`, with how to work
with `.kl` files through these tools, tips for building strong models, and the format. Clients
that support skills can load it when you work on a model; others may show its files as MCP
resources (`skill://kloss/SKILL.md`) that you can add to the chat.

Every tool takes the model as text: your file is sent to the kloss server when you use them.
A big file (more than 500 lines) goes in parts, which the agent sends one after another with
`visualize` and `append`; after that, `render`, `check` and `optimize` use it by its name. Every call is made as you, with your e-mail address. The REST API can do more than the
MCP offers (single drops, undo, shared sessions, and more), for when you want that.

## The .kl format

A model is a plain text file, read from the top down. Each line drops one kloss from infinitely
high, and it stops at the first thing it touches: the floor or another kloss. One plupp (the
plus-shaped bump on top of a kloss) of overlap is enough to hold. You never write a height; it
comes from where the kloss lands.

A line is `x,y|size|color`. Leave out the size or the color and the last one is used again; a
line with just `.` drops the same kloss again, right on top:

```text
# a gray base, a tower on it, and the start of a wall
  1,  1 | 4x2 | gray
  1,  1 | 2x2
  5,  1
.
  1,  3 | 2x4 | red
```

The second line drops a gray 2x2, the third a gray 2x2 at 5,1, and the dot another one on top of
it. A color alone keeps the size (`5,1|blue`). Spaces around `,` and `|` are fine.

- **Size** `<w>x<d>`: `w` pluppar along x, `d` along y: `1x1`, `1x2`, `2x1`, `1x4`, `4x1`,
  `2x2`, `2x4`, `4x2`, and the long ones `1x6`, `6x1`, `2x6`, `6x2`, `1x8`, `8x1`, `2x8`, `8x2`
  (a `4x2` is a `2x4` turned).
- **Color**: white, gray, black, red, orange, yellow, lime, green, blue, azure, purple, pink,
  brown, tan.
- **Position** `x,y`: the corner with the smallest coordinates, whole numbers from -10000 to
  10000.
- `#` starts a comment. A model holds at most 10000 klossar.

Start a session from a file, and download a model to keep it:

```sh
curl -X POST $KLOSS/api/sessions -H "$AUTH" --data-binary @castle.kl
curl $S/model.kl -H "$AUTH" > tower.kl
```

[`examples/castle.kl`](examples/castle.kl) is a castle of over 2,000 klossar to try: corner
towers, walls you can walk on, a gatehouse and a great hall set for a feast.
[`examples/house.kl`](examples/house.kl) and [`examples/car.kl`](examples/car.kl) are small ones
to start from.

## The REST API

All under `/api/sessions/<code>` (see `/docs` for every detail):

| Request | Does |
| --- | --- |
| `POST /api/sessions` | Starts a session, optionally from a `.kl` body. Returns `{ code, url }`. |
| `POST …/klossar` | Drops one kloss: a line (`2,0\|2x4\|blue`, `5,1`, `.`) or JSON (`{"size":"2x4","color":"blue","x":2,"y":0}`). Returns where it landed (`level`). |
| `DELETE …/klossar/last` | Takes back your most recent kloss (it vanishes with a poof for everyone watching). |
| `GET …/render.png` | A picture of the model: `?view=iso` (default), `top`, `front` or `side`, and `size` (64 to 2048 pixels). |
| `POST …/optimize` | Merges klossar of the same color side by side on the same level into bigger ones, where the model looks and stands exactly the same. Everyone watching sees it happen: the extra klossar go up in smoke and the ones that stay grow into their place. `?preview=true` only tells you how many it would save. |
| `GET …/model` | The model as JSON, with where each kloss landed and who dropped it. |
| `GET …/model.kl` | The model as `.kl` text: how you save it. |
| `PUT …/model` | Replaces the model with a `.kl` body; nothing changes if any line is invalid. |
| `POST …/chickens` | Lets chickens loose: 1 to 10 per call (`{"count": 3}`), near `x`,`y` or the middle of the model. |
| `GET …/chickens` | Where every chicken is, and who let it loose. |
| `GET …/events` | Live updates as Server-Sent Events. |
| `DELETE /api/sessions/<code>` | Removes the session for everyone. |
| `GET /healthz` | Public: which kloss version you reach, and whether login is on. |

Errors come back as `{ "error": "..." }` (with `"line"` when a model line is wrong). Sessions
live in the server's memory: one nobody has touched or watched for a couple of hours is removed,
so download what you want to keep.

## Chickens

A model is more fun with someone living in it. Let a few chickens loose:

```sh
curl -X POST $S/chickens -H "$AUTH" -H 'content-type: application/json' -d '{"count": 3}'
```

They flutter down from the sky, each its own way, and from then on they live their own lives:
they walk around, flutter up one kloss, hop down from any height and explore every corner of
your model. Everyone watching sees them, and the viewer counts them. A session holds at most 50.

Mind where you drop your klossar: a kloss that lands on a chicken is the end of that chicken,
in a burst of feathers. Chickens are not part of the model, so they are never saved in `.kl`
files and never change where a kloss lands.

## The 3D view

Built for a Mac trackpad, and fine with a mouse:

| Gesture | Does |
| --- | --- |
| Two-finger swipe | Pans |
| Pinch | Zooms toward the pointer |
| Click and drag | Rotates around the model |
| Shift + two-finger swipe | Rotates (as in Fusion 360) |
| Shift + drag | Pans |
| Double-click | Rotate around that point from now on |
| WASD / arrows | Move along the floor (as in Cities: Skylines II) |
| Q / E | Rotate left / right |
| + / - | Zoom in / out |
| F or F6 | Fit the whole model and turn auto-fit back on |
| Home | Back to the starting view |
| R | Drop the whole model again |
| ? | Show the controls |

The view keeps the whole model in sight (auto-fit) until you move the camera yourself. The
compass on the floor in the corner shows which way X (red) and Y (green) run; click it to go
back to the start view. With a mouse, the wheel zooms and right-drag pans.

A model drops in, kloss by kloss in building order, when you open it. **Drop again** (bottom
right, or R) clears the floor and does it once more, just to watch the model come together.

## Run your own kloss

Install it (Homebrew, npm or a single binary, see [INSTALL.md](INSTALL.md)) and start it:

```sh
brew install mklab-se/tap/kloss
kloss serve --open
```

It serves http://127.0.0.1:4321 with login off, so the examples above work without the token.
Set `KLOSS_PASSWORD=...` to turn login on, `--mcp` to turn the MCP endpoint on, and
`--host 0.0.0.0` to let others on your network in. `kloss serve --help` lists the rest.

`--save-models` keeps a copy of every model visualized through MCP (the latest version of each,
by name), in a folder (`--save-models ./models`, or your cache folder by default) or in an Azure
blob container (`--save-models https://<account>.blob.core.windows.net/<container>`, with the
app's managed identity). `/admin/gallery` shows them all. Without the flag, kloss keeps nothing:
models live in memory and are gone when their session is. Worth knowing about any MCP server you
send your work to: what it keeps is up to whoever runs it.

### As a local MCP server

You can also let your agent start kloss itself, with no server to run first:

```sh
claude mcp add kloss -- kloss mcp
```

`kloss mcp` speaks MCP on stdio and starts its own small web server on a free port, so when you
ask for the live view you get a link like `http://127.0.0.1:52311/s/otter-maple-42`, and the
REST API works at the same address. There is no login: the klossar are dropped as your user
name. The models live as long as the agent's kloss does, so save the ones you want to keep
("Save the model to house.kl").

`kloss mcp --save-models` keeps the models you visualize, as above.

To serve MCP over HTTP instead, run `kloss mcp --http` (http://127.0.0.1:4321/mcp, the same as
`kloss serve --mcp`) and add it with `claude mcp add --transport http kloss
http://127.0.0.1:4321/mcp`.

## More

- [CHANGELOG.md](CHANGELOG.md): what changed in each version.
- [docs/TRAINER.md](docs/TRAINER.md): running a class with kloss.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): building, testing and releasing kloss.

## License

[MIT](LICENSE) © Kristofer Liljeblad
