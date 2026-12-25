# AGENTS.md

Guidance for AI coding agents (Claude Code, Gemini CLI, Codex, etc.) working in
this repo. `CLAUDE.md` and `GEMINI.md` just import this file, so edit this one.

## Project

Gem Maze, a game for ages 7 to 11: collect every gem to unlock the exit, dodge
the beetles and escape fast for three stars. It is served at
`https://mike.pullen.dev/gem-maze/` by the `mtp13/mike.pullen.dev` hub, which
proxies `/gem-maze/…` to this repo's Vercel project.

Real-time 3D game rendered with three.js. Each level is a new random maze
(recursive backtracker plus a few loops). Beetles appear from level 3 (+5 s per
bump) and from level 6 you can only see near you by warm lantern light. Progress
and best times are saved in `localStorage`.

- **There must never be a build step.** The browser loads `game.js` directly as
  a classic `<script>`, and `game.js` imports the ES modules in `scene/`.
  Runtime libraries are fine when they are self-hosted in `vendor/`. `game.js`
  exports `queueDirection` and `stepPlayer` via `module.exports` and returns
  early when `typeof document === "undefined"`, so the movement logic can be
  unit-tested in Node.
- Every asset path is **relative** (`style.css`, `fonts/…`, `favicon.png`) so
  the game works both on its own Vercel domain and under `/gem-maze/` on the
  hub. Never use root-absolute paths like `/style.css`.
- The page loads nothing from third parties. The tests fail on any `http(s)://`
  URL in a `<link>` or `<script>`.

## Commands

```sh
npm test               # node --test tests/*.test.js
npm run format         # prettier --write .
npm run lint           # npm run format:check && npm run lint:html
node --check game.js   # syntax check (CI runs this too)
python3 -m http.server 4321
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `npm run lint`, the syntax check
and `npm test` on Node 22 for pull requests and pushes to `master`. Dependabot
opens monthly grouped PRs for the npm dev dependencies and GitHub Actions.

## Layout

| File                                                 | Purpose                                                                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `index.html`                                         | Markup                                                                                                           |
| `style.css`                                          | Styles, including the `@font-face` rules                                                                         |
| `game.js`                                            | Game rules, input, HUD, Web Audio synth, Node exports                                                            |
| `scene/`                                             | three.js renderer: `scene.js` (entry), `maze.js`, `models.js`, `effects.js`, `post.js`, `passes.js`, `themes.js` |
| `vendor/`                                            | Self-hosted three.js (one minified ES module) and its MIT license                                                |
| `fonts/`                                             | Self-hosted Roboto Mono (woff2) and its `OFL.txt` license                                                        |
| `favicon.svg`, `favicon.png`, `apple-touch-icon.png` | The game's own icon: SVG, a 48×48 PNG fallback, and an opaque 180×180 iOS icon                                   |
| `vercel.json`, `.vercelignore`                       | CSP and cache headers, deploy rule, and deploy exclusion list                                                    |
| `tests/vercel.test.js`                               | Guards the branch-deployment rule (only `master` deploys)                                                        |
| `manifest.webmanifest`                               | Home-screen manifest: opens full screen (`display: standalone`)                                                  |
| `tests/movement.test.js`                             | Tests Pac-Man turn buffering, mid-cell reversal and wall stopping                                                |
| `tests/site.test.js`                                 | Checks assets, relative paths, the CSP, no inline code, the manifest, and that `scene/` loads                    |

## Phones and tablets

Young kids play this on iPhones, so `game.js` and `style.css` guard against what
little hands do by accident. Keep these when you change the game:

- **Zoom:** `html { touch-action: manipulation }` stops double-tap zoom, a
  `touchend` handler blocks a second tap within 350 ms (except on links and
  buttons), and `gesturestart` is cancelled to stop Safari's pinch zoom.
  `overscroll-behavior: none` stops pull-to-refresh.
- **Back swipes:** a `touchstart` within 24 px of the left or right edge is
  cancelled (except on links and buttons), since that is how Safari's
  back/forward swipe starts. Once a game starts, `guardHistory()` pushes a
  history entry and re-pushes it on `popstate`, so a back swipe that gets
  through lands back on the game. The ← link still leaves.
- **Sound:** iOS only lets audio start from a finished tap (`touchend`/`click`),
  not `pointerdown`, so `wakeAudio()` resumes the `AudioContext` on every
  finished tap and key press.
- **Arrow pad:** `#pad` sets `touch-action: none`, captures the pointer on the
  container and uses `elementFromPoint()` so players can slide their thumb
  across buttons without lifting, with safe-area bottom padding.
- **Landscape:** on a touch screen held sideways (a phone, or an opened folding
  phone), `style.css` turns the page into a row: the bar (back link, level,
  gems, clock and buttons) becomes a slim column on the left and the arrow pad
  moves to the right, so the maze gets the full height. `game.js` already sizes
  the maze, and picks its rows, from the space that is left.
- **Home screen:** `manifest.webmanifest` (`display: standalone`) and the
  `apple-mobile-web-app-capable` meta let the game be added to the Home Screen,
  where it opens full screen with no browser back swipe at all.

## How `scene/` works

- The maze sits on the XZ plane (1 cell = 1 world unit), framed by a tilted
  perspective camera (16° from vertical) sized from the maze bounding box so
  every corridor stays readable.
- Textures and models are generated in code: beveled ashlar stone walls and
  flagstone floor (`maze.js`), explorer, refractive faceted gems, shiny beetles
  with 6 animated legs, and the locked/unlocked exit portal (`models.js`), plus
  layered sparks, crystal shards, shockwaves and ambient motes (`effects.js`).
- The scene renders to a half-float target, then `post.js` adds bloom, shockwave
  distortion, ACES tone mapping and grain. Colors above 1 glow.
- `themes.js` gives groups of levels their own look (Sunlit Sandstone Ruins,
  Emerald Jungle Temple, Amethyst Crystal Cavern, Volcanic Obsidian Vault).
- The number of lights is fixed (dim unused lights to 0 instead of removing
  them). In shaders, clamp anything passed to `pow()` and keep `smoothstep()`
  edges ascending so Apple GPUs match desktop.
- `watchSpeed()` lowers resolution (and below 0.7 turns off MSAA and lowers the
  shadow map to 1024) on slow devices and rolls back if that didn't help.
- `webglcontextrestored` rebuilds the generated textures.

To update three.js, run this in an empty folder and copy the result over
`vendor/three.module.min.js` (currently 0.188.0):

```sh
npm pack three@<version> && tar xzf three-*.tgz
npx esbuild package/build/three.module.js --bundle --minify --format=esm \
  --legal-comments=inline --outfile=three.module.min.js
```

## Headers (`vercel.json`)

`/(.*)` gets a strict CSP (`'self'` only, no `'unsafe-inline'`, and
`connect-src 'none'` because the game makes no network requests), `nosniff`,
`Referrer-Policy` and `Permissions-Policy`. Because of the CSP, never add an
inline `<script>`, `<style>` or `style=""` attribute (setting `element.style`
from `game.js` is fine). `/`, `index.html`, `game.js`, `style.css`,
`manifest.webmanifest`, `scene/*` and `vendor/*` are sent with
`Cache-Control: public, max-age=0, must-revalidate` so updates show up straight
away.

Only `master` deploys (`git.deploymentEnabled`: keep `"**": false` and
`"master": true`), because the Vercel Hobby plan caps deployments at 100/day.
Test on localhost instead.

## Git & GitHub

- `master` is the default branch. Work on a feature branch (`feat/…`, `fix/…`,
  `chore/…`), run `npm run format`, `npm run lint` and `npm test`, then open a
  pull request against `master`. Never push to `master` directly.
- Push once per unit of work: every push to `master` is a Vercel deployment.
