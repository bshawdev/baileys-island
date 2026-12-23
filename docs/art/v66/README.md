# Explorer B • Round 30

The [approved sheet](../ref/ship-B-build-sheet.jpg) is on the left of each pair. The right side shows the game mesh against the night sky, lifted clear of the gantry. Read across for front, side, back, underside, powered flight and cockpit.

![Sculpted Explorer B alongside the six views](compare-i.jpg)

## Silhouette review

![Game outlines over the drawing](overlay-i.jpg)

Green traces the actual mesh masks, scaled uniformly to the drawing using the 31-unit height. The front and rear profiles follow the helmet, booster shoulders, flared lower bands and three engine bells. The game stairs extend to the pad and the side view shows the rear support. The drawing shortens the stairs and omits that support in profile. The full 3D ship keeps both. Perspective, joint placement and panel shading still differ slightly from the illustration.

- [E • volume](compare-e.jpg) — Used smooth curves for the torso and asymmetric leaning boosters. The new vent frames hid the old blades and the crown still read as a dome.
- [F • integration](compare-f.jpg) — Opened the louver wells, tapered the struts and used separate metal and paint responses. The overlay revealed an oversized crown and a narrow stance. The close-up exposed a small lip above the tip and overlapping cheek panels.
- [G • contours](compare-g.jpg) — Narrowed the helmet, widened the stance and joined the lower frame into one wraparound shell. The waist still met the airlock too abruptly.
- [H • transitions](compare-h.jpg) — Curved the shield into the hips and added depth to the spine. The larger rear envelope needed more clearance at the gantry. The enlarged front shot also showed two exposed corners above the door.
- [I • final](compare-i.jpg) — Recut the shield around the arch, added a recessed backing and shortened the arm. A conservative check across 33 swing positions found at least 0.14 units between the arm and rear shell in the arm's height range.

[Earlier blockout](compare-a.jpg) · [First lighting pass](compare-b.jpg) · [Panel pass](compare-c.jpg) · [Round 29](compare-d.jpg)

## Night gallery

[Player height](pad.jpg) · [Boarding](board.jpg) · [Launch](launch.jpg) · [Approach](approach.jpg) · [Docked](dock.jpg) · [Touchdown](down.jpg) · [Walking out](landing.jpg)

[Front](front.jpg) · [Side](side.jpg) · [Back](back.jpg) · [Underside](under.jpg) · [Flight](flight.jpg) · [Cockpit](detail.jpg)

## Rendering cost

Visible ship submissions and triangles in one color pass. Counts come from the engine's node traversal and vertex buffers, excluding pad scenery, particles, shadow passes and postprocessing.

| Pose | Round 29 Fancy | Round 30 Fancy | Round 30 Fast |
|---|---:|---:|---:|
| Parked | 6 / 42,798 | 6 / 41,218 | 6 / 14,466 |
| In flight | 6 / 40,610 | 6 / 37,686 | 6 / 12,302 |
| Ignition with gear down | 9 / 43,922 | 9 / 42,342 | 9 / 14,486 |
| Stress test with stairs and thrust | 9 / 44,718 | 9 / 43,138 | 9 / 15,186 |

All geometry in one quality tier, including mutually exclusive stairs and hatch, totals 43,198 triangles on Fancy and 15,246 on Fast. Mesh positions, normals and attributes were checked for non-finite values. The fixed shell batches all finishes by storing roughness and metalness in the unused texture coordinates. Fancy uses the scene environment without the earlier joint-groove shader. Fast uses simpler surfaces and the standard material. No new lights or per-frame geometry generation.

Tested in Chromium using Three.js 0.170.0 and software WebGL. These are geometry counts. Frame times on the owner's i7 and Apple M1 remain unverified.
