# Explorer B • ship review

The [build sheet](../ref/ship-B-build-sheet.jpg) is on the left of each pair. The right side shows the game mesh against the night sky, lifted clear of the gantry for unobstructed views. Read across for front, side and back, then underside, powered flight and canopy.

## Comparisons

1. [First assembly](compare-a.jpg) — The night lighting obscured the cockpit and the joints. Straight bands made the boosters look cylindrical. Added curved shoulder bands, forward and rear socket faces, seat padding and clearcoat reflections.
2. [Second assembly](compare-b.jpg) — The socket rims overlapped the light panels from the side. The white spine lacked contrast. Pulled the rims inward, shaded panel returns, tapered the rear plates and added fasteners.
3. [Third assembly](compare-c.jpg) — The rear service bay, nozzle lips and upper leg bearings still read flat. Added a recessed grille, stepped nozzle rings and illuminated end caps. Separated the exhaust pivots by nozzle height so throttling down cannot detach a flame.
4. [Final assembly](compare-d.jpg) — The staircase intentionally continues to the pad. The illustration has finer panel engraving and softer exhaust gradients. The game uses beveled geometry and vertex-colored exhaust with the existing launch particles.

![Final sheet comparison](compare-d.jpg)

## Gameplay cameras

[Player height](pad.jpg) · [Boarding](board.jpg) · [Launch](launch.jpg) · [Approach](approach.jpg) · [Docked](dock.jpg) · [Touchdown](down.jpg) · [Walking out](landing.jpg)

[Front](front.jpg) · [Side](side.jpg) · [Back](back.jpg) · [Underside](under.jpg) · [Flight](flight.jpg) · [Cockpit](detail.jpg)

## Ship rendering cost

Counts use the engine's visible opaque and transparent ship nodes and the sum of their vertex counts divided by three. One submission per visible mesh in the main color pass. These exclude pad scenery, shadow passes, particles and postprocessing.

| Pose | Original calls / triangles | Fancy calls / triangles | Fast calls / triangles |
|---|---:|---:|---:|
| Parked | 1 / 8,440 | 6 / 42,798 | 6 / 18,430 |
| Flight with thrust | 2 / 8,920 | 6 / 40,610 | 6 / 16,738 |
| All batches visible, upper bound | 2 / 8,920 | 9 / 44,718 | 9 / 19,390 |

The cockpit glazing, stair unit, hatch and three legs move or blend independently. The fixed structure shares one mesh, including the lit trim. The pad and collar reference the same buffers. Fast uses fewer surface subdivisions, simpler bevels and the standard material. No new lights or runtime mesh generation. Measurements were taken in Chromium with local Three.js 0.170.0 and software WebGL. Hardware frame times on the owner's i7 and Apple M1 are unverified.
