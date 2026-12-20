# City at night

The left image in each pair comes from `art` at `5674842`. The right image uses the v54 procedural city. Both use the same cameras, a fixed night sky and the same random seed. HQ is unlocked for the comparison. Traffic is staged on the road for a consistent view of all three body styles. The flight and swim poses are shown above the runway for visibility.

## Fancy rendering cost

| View | Draw calls before | Draw calls after | Triangles before | Triangles after |
| --- | ---: | ---: | ---: | ---: |
| [HQ street](hq.jpg) | 309 | 314 | 920,257 | 965,325 |
| [Stadium](stadium.jpg) | 383 | 397 | 1,889,014 | 2,026,302 |

Measured in Chromium using SwiftShader, Three.js r170 and an 800 × 500 viewport. The capture harness disabled the automatic renderer counter reset and reset `renderer.info` immediately before each full `render3()` call. Counts include the world and the additional passes submitted by that frame. Frame rates on i7 and M1 hardware remain unmeasured.

| View | Eye (x, y, z) | Look at (x, y, z) | Vertical field of view |
| --- | --- | --- | --- |
| HQ street | −750, 8, 179 | −750, 39, 120 | 1.38 rad |
| Stadium | −263, 57, 73 | −228, 18, −49 | 1.01 rad |

[Shop row](shops.jpg) · [Traffic](traffic.jpg) · [Eagle](eagle.jpg) · [Shark](shark.jpg) · [Armor assembly at 5.44 seconds](merge.jpg)
