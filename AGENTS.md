# Bailey's Island: notes for Codex

Bailey's Island is a 3D open-world browser game for a 7-year-old. The player is Bolt, a robot who transforms into a car, a helicopter, a plane, a boat and seven robot-animal forms. The island also has a zoo. It runs in the browser on an iPhone, a Mac and an Amazon Fire 7 tablet.

## Who does what
- **Codex (you):** the look. That means animal models, textures, world art and the feel of the game, checked by looking at what you built.
- **Claude:** code structure, systems, builds and reviewing your branches before anything reaches `main`.
- **Bailey (the owner):** approves everything that goes into `main`.

## Hard rules
1. **Never push to `main`.** `main` is the live game the kids play (GitHub Pages and the Fire tablet app). Work on a branch made from `art`, and open the pull request into `art`.
2. Keep every animation pivot, ability and transform working. Change how parts look, not the node names or the rig structure. If you must change a rig, say so in the pull request.
3. Performance matters on the Fire 7: keep polygon counts close to what is there now, reuse shared materials, and don't add bloom, clearcoat or new texture files per animal.
4. Use no outside 3D or asset services, add no credits or "sponsored" lines, and add no new libraries without asking in the pull request.
5. Leave `models.js`, `textures.js`, `sw.js`, `manifest.json` and `android/` alone unless the task says otherwise.
6. Before you finish, run `node -e "new Function(require('fs').readFileSync('game.js','utf8'))"`. It must print nothing.

## Files
- `index.html`: the page and loader. three.js r170 comes from cdn.jsdelivr.net through an import map, and the page falls back to a simpler built-in renderer if that fails.
- `game.js`: all game code in one scope, `(function(){ ... })();`. Search for these anchors:
  - **Shape helpers:** `col(hex,glow)` (colour; glow 1 = lit). `GB.add(prim,col,pos,scale,rot,opts)` adds a primitive. Primitives: `RB` (rounded box), `SPH`, `CYL20`, `CONE7`, `TBX`, `zseg`, `zloft`.
  - **Sculpted shapes:**
    - `zarm(W,H,L,o)`: tapered, curved armor or body loft. Options: `tf/tb` front/back width, `hf/hb` front/back height, `yf/yb`, `e` squareness, `p`.
    - `zplate(outline,depth,bevel)`: a beveled cut-out.
    - Outlines for `zplate`: `OSHIELD`, `OFEATHER` (points down -Y), `OFIN`, `OROUND`, `OPOLY`.
    - `zcap` capsule; `zjoint` recessed glowing joint (robots only).
  - **Zoo animals:** `zQuad` (four-legged builder), species table `ZSP`, `zPenguin`, `zMonkey`, rig `zRig`. Animation clips are in `ZCL`, evaluated by `zEval` and applied by `zApply`. Behaviour is in `zooStep`.
  - **Bolt's robot-animal forms:** scale `RS`, part specs `RSP` (the later "pass 2" block overrides the first), clips `RCL`, rig `rRig`, pose `rApply`.
- `docs/art/`: the approved character sheet, the latest review with exact fix numbers, and studio photos of the current version.

## Coordinates and units
- Animal space: +Z forward, +Y up, +X is the animal's left; units are meters. Zoo animals are scaled by `ZSC` (1.5 game units per meter); robot forms by `RS[id]`.
- Rotations are `[rx,ry,rz]` in radians, and `ZD` converts degrees. A positive `rx` tilts local +Y toward +Z.
- `RSP` leg `r` > 0 swings the thigh forward; knee `kr` > 0 bends the shin back. Feet are kept flat automatically.
- Palette:
  - Robot armor: red `#F12632`, blue `#1655C9`, white `#F2F2F7`, navy `#19283F`, cyan energy `#00DFFF` (centre `#B6FAFF`).
  - Zoo animals: their own colours, listed in `docs/art/review-v31.md`.

## Seeing your work: the animal studio
Open the game with `?studio` in the address to get one animal in a plain gray room, with buttons for all 16 animals and the Side, 3/4, Front and Spin views. You can also open one animal directly with `?studio=z_giraffe` (zoo) or `?studio=r_eagle` (robot forms).
- The studio never writes to the save game.
- For scripts: wait for `window.STUDIO.ready`, then call `STUDIO.show('z_lion')` and `STUDIO.view('side'|'q34'|'front'|'spin')`.

Headless check:
```
python3 -m http.server 8000 &
# three.js: if the sandbox browser can't load cdn.jsdelivr.net (certificate errors), install it locally
# OUTSIDE the repo (mkdir /tmp/t && cd /tmp/t && npm i three@0.170.0) and, in Playwright, serve every
# request to https://cdn.jsdelivr.net/npm/three@0.170.0/<path> from /tmp/t/node_modules/three/<path>
# with page.route(...).fulfill(path=...). Don't turn off certificate checks, and don't commit node_modules.
# Playwright/Chromium with --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist
# open http://localhost:8000/?studio=z_giraffe, wait for STUDIO.ready plus ~5 s, screenshot.
```
Compare your screenshots with `docs/art/character-sheet.jpg`, and attach before and after shots (3/4 and side) to every pull request.

## Art direction
- Chunky, friendly toy-like characters with smooth, continuous shapes.
- Zoo animals: no bead-stacked legs, big heads and eyes, smiles.
- Robot forms: armor first and machinery second, with broad sculpted panels, recessed glowing joints and cyan accents used sparingly.
- Every animal should be recognisable from its silhouette alone.

The current scores and the exact fixes for each animal are in `docs/art/review-v31.md`.
