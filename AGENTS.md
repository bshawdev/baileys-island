# BayHaven: notes for Codex

BayHaven (called Bailey's Island until version 100) is a 3D open-world browser game for a 7-year-old. The player is Bolt, a robot who transforms into a car, a helicopter, a plane, a boat and seven robot-animal forms. The island also has a zoo. It runs in the browser on computers with an Intel i7 or an Apple M1 (or newer) chip. The Amazon Fire tablet is no longer a target (Dec 2026).

## Who does what
- **Codex (you):** the look. That means animal models, textures, world art and the feel of the game, checked by looking at what you built.
- **Claude:** code structure, systems, builds and reviewing your branches before anything reaches `main`.
- **Bailey (the owner):** approves everything that goes into `main`.

## Hard rules
1. **Never push to `main`.** `main` is the live game the kids play (GitHub Pages). Work on a branch made from `art`, and open the pull request into `art`.
2. Keep every animation pivot, ability and transform working. Change how parts look, not the node names or the rig structure. If you must change a rig, say so in the pull request.
3. Build to desktop quality: the target is an Intel i7 or Apple M1 computer at 60 fps on the Fancy setting. You may raise tessellation, use MeshPhysicalMaterial (clearcoat, sheen), better lighting and richer effects when it clearly improves the look. Still reuse shared materials, instance repeated objects, and keep the Low graphics setting working.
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

## Bending bodies (skins): how characters bend instead of swivel
Characters should be **one smooth piece that bends at the joints**, not separate parts that hinge. The engine has skinning:
- `skinBuild(fn, bones, {rest})` builds one mesh and works out, for every vertex, which joints (up to 3) it follows. `skinAttach(owner, data, nodes)` gives each character its own copy. `skinStep()` bends all skins every frame. You normally don't call these directly.
- **Zoo animals:** `zSkinData` and `zQuadSkin` already do this. Every four-legged species (`zQuad`) gets one tube per leg (from inside the body, through hip and knee, to the paw) and one tube for the tail. The old separate leg and tail pieces are hidden (`T.skinCovers`). Opt a species out with `noSkin:1`. Add `#noskin` to the address to compare with the old look.
- **Your tools inside a skin builder `(g,B)`:**
  - `B.at('knee0')`: a joint's position in body space.
  - `B.pt('knee0',[0,-.3,0])`: a point in that joint's own space.
  - `ztube(g, col(hex), points, sizes, {seg,sub,e,cap})`: one smooth tube through points, with `[side,depth]` half-sizes per point and domed ends. It blends along its length.
  - `g.bones=['body','hip0','knee0']`: lets the next parts blend only between those joints.
  - `g.bone='head'`: glues the next parts rigidly to one joint.
  - `g.local('knee0', t=>{...})`: builds parts in a joint's own space, like that joint's own mesh, and glues them to it.
  - Joint names: `body`, `neck0..`, `head`, `jaw`, `hip0..3`, `knee0..3`, `wr0..3` (legs ordered left-front, right-front, left-hind, right-hind), `tail0..`, `trunk0..`, `ear0/1`, `flip0/1`.
  - Add extra skinned parts to a species with `xskin:(g,B,q)=>{...}`, for example a neck tube from inside the body through `neck0` into the head. Then hide the old piece with `T.skinCovers.neck=1` in `post`.
- **Not yet skinned:** the monkey and penguin (`zMonkey` and `zPenguin` are custom rigs) and the robot forms (`rRig`). To skin a custom rig, follow `zSkinData`: build bones from the rig's nodes, then `skinAttach` to the body node.

## Materials
Zoo animals are glossy toy plastic: their templates are built with `GBDEF=ZPL` (tile 22, plain paint, glossy finish). Glowing parts (`col(hex,1)`) stay lit. Robot armor uses `PANEL`.

## Matching the character sheet
- `docs/art/ref/<animal>.jpg`: each animal cut out of the approved sheet (robot forms are `r_<form>.jpg`). The goal is a match: proportions, silhouette, face, markings and colours.
- The studio's **Sheet** view (the default) uses the same angle as the character sheet: mostly side-on, turned about 25 degrees toward you, facing right (robot forms face left, as on the sheet). Side and 3/4 look from the same side. Put your screenshot next to the reference crop and fix the biggest differences first: silhouette, then proportions, then face, then markings.
- Every pull request: before and after screenshots of Side and 3/4 in Idle, plus one in Walk to show the bending, next to the reference crop.

## Art direction
- Chunky, friendly toy-like characters with smooth, continuous shapes.
- Zoo animals: no bead-stacked legs, big heads and eyes, smiles.
- Robot forms: armor first and machinery second, with broad sculpted panels, recessed glowing joints and cyan accents used sparingly.
- Every animal should be recognisable from its silhouette alone.

The current scores and the exact fixes for each animal are in `docs/art/review-v31.md`.

## World and nature art (Neon Adventure Night)
Dad approved `docs/art/nature/neon-nature-sheet.jpg` for all natural elements: grass, dirt, sand, water, trees, bushes, flowers, rocks, the mountain and the night sky. Read `docs/art/nature/README.md` first; it has one reference crop per element and the rules. A nature job may change `textures.js` (the texture atlas) and the terrain, water and sky code. It must not touch the animals, robots or vehicles.
