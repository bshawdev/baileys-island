# Jungle studio

Each comparison shows the [approved sheet](../ref/temple-and-animals.jpg) crop, three-quarter view, side view and action pose, from left to right. Open the game with the query below and use the clip buttons to inspect the motion.

| Studio query | Comparison and action | Triangles | Budget |
| --- | --- | ---: | ---: |
| `?studio=f_monkey` | [Swing](monkey.jpg) | 5,396 | 8,000 |
| `?studio=f_jaguar` | [Run](jaguar.jpg) | 6,988 | 8,000 |
| `?studio=f_parrot` | [Fly](parrot.jpg) | 2,762 | 3,000 |
| `?studio=f_toucan` | [Squawk](toucan.jpg) | 2,420 | 3,000 |
| `?studio=f_frog` | [Hop](frog.jpg) | 2,436 | 2,500 |
| `?studio=f_butterfly` | [Fly](butterfly.jpg) | 250 | 260 |
| `?studio=f_fish` | [Leap](fish.jpg) | 778 | 900 |
| `?studio=f_guardian` | [Greet](guardian.jpg) | 8,760 | 9,000 |

Call `FAUNA.create(kind)` with the name after `f_`. The caller owns placement and registration of each root. Create two independent `guardian` instances for the entrance. Each kind shares a rest mesh and skin weights. Each instance has its own pose and submits one skinned mesh. Advance clip time in seconds and call `pose(clip,t,dt,speed)` before rendering.
