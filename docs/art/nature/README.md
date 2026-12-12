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
- Build from simple low-poly shapes plus small painted textures. It must still
  run on the Amazon Fire 7: instance repeated trees, bushes, flowers and tufts,
  keep textures small, keep the water shader cheap, and keep the low-graphics
  setting working.
- Night is the main look. Keep the existing day/night cycle working; Dad hasn't
  decided yet whether the island stays night all the time.
- Don't touch the animals, robots or vehicles in this job.
- Check your work by rendering the same spots before and after, next to these
  crops, and push early and often to your own `codex/` branch. Never touch `main`.
