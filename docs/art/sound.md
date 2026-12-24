# Sound (version 85)

All sound is made live in the browser from simple waves and filtered noise. There are no sound files. The code is the `SND` block in `game.js`.

## Direction (from ChatGPT, Dec 24 2026)
Every place has its own tempo, key and voices. Bolt's five-note motif (steps 0 1 4 2 1 of the scale) comes back everywhere.

| Place | Tempo | Key | Tune / chords |
|---|---|---|---|
| Town | 96 | C major | pluck / warm |
| Farm | 88 | G major | marimba / warm |
| Zoo | 104 | F major | marimba |
| Robot HQ | 108 | D major | soft saw / glass |
| Nova City | 112 | A major | bell / glass |
| Coral Harbor | 92 | F major | steel drum / warm |
| Titan Ridge | 100 | E minor | soft saw / warm |
| Emerald Wilds and the temple | 90 | D minor | flute / choir |
| Volcano | 84 | A minor | bell / choir |
| Out at sea | 76 | C major | flute / warm |
| Dance party | 118 | C major | soft saw / glass |
| Big fight (added by Claude) | 138 | E minor | soft saw / choir |

Songs are eight bars long. The tune plays every other round, so it does not wear out. A new place starts its song after Bolt has been there for two seconds, and the old one fades out.

## Little noises
Each place has a list with the average number of seconds between them (`AM`), varied by 35 %. For example: a cow, hens, grass and a breeze at the farm; the engine, steam, clanks and a train on Titan Ridge. The volcano and the waterfall get louder when Bolt is near.

## Bolt
- Footsteps are tied to the moments the feet touch the ground in the walk and the run, and fit the ground: street, wood, grass, sand, rock, metal, water. Big robot animals stamp.
- Every vehicle has its own engine: gears in the car, blades on the helicopter, a jet or a propeller, a deep boat.
- Under water everything is muffled.
- Effects have a body, a surface and a bit of echo. Explosions and horns come from the side where they happen and are softer far away (`SND.at(x,z)` just before the effect).

## Voices
The five crew robots say their lines out loud, and the big announcements (missions, new places, levels, facts) are read out loud too, so a child who can't read yet can follow. The browser does the talking with the voices already on the computer. Voices that would send the text to the internet are skipped. Each crew robot has its own voice, height and speed (`VP`), and starts with a bit of robot chatter. The music gets softer while someone speaks. The pause menu has a "Voices" button.

## Loudness
Measured by rendering each sound off line (BS.1770, 0.4 s windows), with the master at 0.75: music about -33 LUFS in every place, dance and fight -29, footsteps -39, engines -31 to -37, nature -37 to -47, small effects -38 to -44, rewards -22 to -32, big blasts -20. There is a limiter at the end.
