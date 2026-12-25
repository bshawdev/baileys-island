# Nature art: Neon Adventure Night (style #21)

Dad approved `neon-nature-sheet.jpg` ("That art is perfect"). The whole island's
natural elements should match it. `style21-target.jpg` is the full scene the
style came from. `game-now-v37.jpg` shows today's grass and water (flat neon
green, spiky blades, blob bushes, plain blue sea), which is what we're replacing.

## Reference crops (one per element)

| File | What to match |
|---|---|
| `grass_tile.jpg` | Tileable ground: deep green with darker patches, small tufts, a few white flowers and pebbles |
| `grass_tufts.jpg` | Rounded, chunky tufts (not thin spiky blades); rims catch warm lamp light |
| `dirt_path.jpg` | Warm reddish-brown dirt, soft blotches, purple-grey pebbles, grass at the edges |
| `sand_beach.jpg` | Peach sand with soft wind ripples and a few small pebbles |
| `water_ocean.jpg` | Deep navy-indigo waves with streaks of magenta and cyan neon reflection |
| `water_shoreline.jpg` | Clear turquoise shallows over sand, a bright white foam line, then deep blue |
| `water_pond.jpg` | Dark glassy pond, lily pads, purple rocks around the rim, lamp reflections |
| `trees.jpg` | Round leafy tree (chunky leaf clusters, cyan glow ring on the trunk), pine, palm with coconuts |
| `bushes.jpg` | Round chunky bushes, one plain with white flowers, one with pink flowers |
| `flowers.jpg` | White daisies, pink blossoms, glowing yellow tulips |
| `rocks.jpg` | Faceted low-poly purple rocks with a bit of moss on top |
| `mountain.jpg` | Purple faceted rock faces with green moss ledges and small bushes |
| `sky.jpg` | Night gradient (deep indigo to violet), stars, puffy purple clouds, a big moon |



## Rules

- Same style as `style21-target.jpg`: rich colors, soft glow, nothing photo-real.
- Target computers with an Intel i7 or Apple M1 (or newer) at 60 fps on Fancy.
  Quality comes first; the Fire tablet is no longer a target. Still instance
  repeated trees, bushes, flowers and tufts, and keep the Low setting working.
- Night is the default (the Time setting starts on "Always night"). "Always day"
  and "Day and night" are still options, so keep daytime looking right too.
- Don't touch the animals, robots or vehicles in this job.
- Check your work by rendering the same spots before and after, next to these
  crops, and push early and often to your own `codex/` branch. Never touch `main`.

## Version 86: how plants are drawn now

Leaves are flat cards whose outline, veins, curve and shine are drawn by the shader (`LEAFGL` in `game.js`). Surface 25 is a round
leaf, 26 a long leaf with ribs, 27 a feathered frond (in the building kit: styles 19, 20, 21, and 22 for mushroom caps).
`leafDome` builds round crowns and bushes, `pineRow` the skirts of a pine, `longLeaf` ferns and palms, `KB.petal` single petals.

## Version 94: sea, ponds, bushes and flowers

- **Sea** (`waterMat` in `game.js`): four sets of waves with sharp, short crests; the side that looks at the camera is dark, the back is
  lit, thin crests let light through. Neon light only lies on the waves in small pieces. The volcano is mirrored in broken glints.
- **Ponds** (where `pond` is above 0): dark glass with slow ripples. The four nearest lanterns (`OLD_T.plamp`) are mirrored as upright
  streaks, each with a pink or blue one beside it (`uPl`). The lake has boulders, lily pads and pink water lilies along its edge (B37).
- **Bushes and flowers**: `leafyBush` (small ones in the meadows, big ones along roads), `flowerClump` (daisies, pink flowers, tulips) and
  `bloom` (one flower with round petals) follow `bushes.jpg` and `flowers.jpg`. Planters, tubs and beds use the same `bloom`.
- **Pictures made from the game**: the world map (`MAPIMG`), the light pools (`GLOI`, `GLOY`) and the teleport postcards (`PCARD`) are photos of the
  finished world. Take them again when places or lamps change.

## Zoo habitats and Titan Ridge (version 96)
- **Zoo** (`old-zoo.jpg`, block `LANDS-B50`): every habitat has its own ground, plants and rocks, four small lanterns and a soft light of its own in the baked light pools. Tall things stand along the stone walls, only low plants grow by the glass. One lion lies on the ledge of the rock, two penguins stand on the ice, two monkeys on the look-outs (`OLD.perch`); the others keep to the middle (`OLD.roam`).
- **New surfaces** in the kit shader: 27 ice, 28 snow, 29 armour plate (measured in metres: belts, seams in line, vents, bolts, desert dust at the foot).
- **Titan Ridge** (`land-titan-ridge.jpg`): metal buildings wear armour plate, rock stands behind and beside the big engine up to its drums, natural arches cross the outer road on both sides.
- **Earth** (paths, clearings) keeps a warm brown under the purple night.

## True colours at night and Emerald Wilds (version 97)
- **Animals and people** keep the colours of their drawings under the purple night: their paint (`zooPlastic`) turns the light on them towards white and adds the
  warm light of the lamps. The same paint is used in every graphics mode. Browns, the hippo's violet and the elephant's grey were taken from the approved drawings.
- **Earth** uses the same trick (surface 23); the zoo's paths are dry sand (`vGlow` .18).
- **Emerald Wilds** (`land-emerald-wilds.jpg`): the big cliff is two rings of round rock masses with deep clefts, ledges, moss, ivy, ferns and bushes
  (`rockwall`, `mass` and `drape` in `LANDS-B5e`, placed in `B5f`; the walls follow the land). `falltop` is the ground above the waterfall. Boulders stand round the pool.
  Half as many trees again, a little bigger, so the crowns nearly touch from the air.
- **Temple** (`temple-and-animals.jpg`): warm grey stone, leafy moss over every edge (`moss` now lays `drape` leaves), stone guardians (`zooStone`).

## The camera at cliffs and the cave behind the waterfall (version 98)
- **Camera:** rock is not drawn from inside, so with a cliff right behind Bolt the camera stays low and looks through it. Pieces with `see:true` open up between
  the camera and Bolt; the hole gets 2.5 times wider while there is rock on the line of sight (`cam.ins`). New rocks need `see:true`. Grass and pebbles that lie
  higher than Bolt inside that hole are hidden (`lit` in the meadow code).
- **Secret cave** (`fallcave` in `LANDS-B5f`): one sheet for the walls, one for the floor, light painted into the corner colours (`GLOWS`). The land is cut out for it
  in `W.h` (block A), wide enough for the 5 m grid; the roof is a set of boxes (`F.roof`).
- **Foam at the foot of the fall** is surface 3 of the light effects: arcs that move outwards, a lace of thin lines and a white middle.

## Mountain and farm (version 99)
- **Mountain** (`mountain.jpg`): surface 9 of the kit is violet slate, warm in the light and blue in the shade, with thin upright cracks (uv: metres along a column's faces and up).
  The bare walls between the columns use the same drawing in the ground shader (`else if(mountain)`). Turf on the ledges is a thick cushion of grass with a fringe of blades
  (`shard` in `LANDS-B37`, surface 30). On steep turf the printed flowers and pebbles of the grass tile are left out, because they were stretched.
- **Farm** (`old-farm-station.jpg`): the farmhouse (`cot_f`) has white siding, a veranda along the whole front, a brick chimney and hanging lanterns. Barn walls are upright boards,
  the back is finished too. Surface 31 is painted boards (lying, or upright where uv.x is 7). Sunflowers have two rows of pointed petals and a round dark heart, pumpkins ten ribs.
- **Cottages** (`old-landmarks-builds.jpg`) keep smooth walls; their window frames and doors are warm wood now.

## Night light, airport, stadium and bridges (version 100)
- **Moonlight** comes in from the side (`MOONL`, 43 degrees high), so walls, roofs and robots have a light and a shaded side. Painted kit surfaces that shine a little by themselves
  follow the same light (`uLd`, `uFm.x`): warm white in the light, lavender in the shade, a bright line along upper edges.
- **Lamps and neon** (glow above .93): a hot heart and a deep edge. Golden light keeps its colour in the last picture step instead of washing out to peach. The glow around lamps
  is tighter (`mkGlow`), so dark things next to them stay dark. Highlights on glossy paint are white and can no longer turn dark in the middle.
- **Airport** (`old-airport-stadium.jpg`, `LANDS-B18`): the open hangar has a real inside (vault, ribs, plates, lamps, tool corner), new luggage cart, fuel trailer and wheels (`wh`).
- **Stadium:** team benches under a round glass roof, scoreboard 28 % bigger with three lamps below, handrails with posts.
- **Flower beds** at buildings carry big blossoms on the bushes (`P.blooms`).
- **Bridges from below** (`below` and the roundabout in `LANDS-B2`): ribs, beams and lamps.
- **Balloons, airship and sailing boats** are smooth (`smo` puts more rings between the given ones).
- **Steep banks:** the edge between turf and sand follows the height of each pixel, so it grows no spikes.
