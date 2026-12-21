# Orbital imagery

The source files are the planet maps distributed in [Three.js r170](https://github.com/mrdoob/three.js/tree/r170/examples/textures/planets). These are the Blue Marble and night-lights style maps selected for the game. The distribution does not identify a NASA product date for each file.

| Source | In-game use |
| --- | --- |
| [earth_atmos_2048.jpg](https://github.com/mrdoob/three.js/blob/r170/examples/textures/planets/earth_atmos_2048.jpg) | Day surface |
| [earth_lights_2048.png](https://github.com/mrdoob/three.js/blob/r170/examples/textures/planets/earth_lights_2048.png) | City lights, converted to JPEG |
| [earth_clouds_1024.png](https://github.com/mrdoob/three.js/blob/r170/examples/textures/planets/earth_clouds_1024.png) | Cloud opacity, alpha channel saved as grayscale JPEG |
| [earth_specular_2048.jpg](https://github.com/mrdoob/three.js/blob/r170/examples/textures/planets/earth_specular_2048.jpg) | Ocean mask |
| [moon_1024.jpg](https://github.com/mrdoob/three.js/blob/r170/examples/textures/planets/moon_1024.jpg) | Lunar surface |

## Single-file packaging

Embed the five JPEGs from `assets/textures/` in `window.TEX_B64` before game startup. Keys can be file stems such as `earth_atmos_2048`, filenames, or paths relative to the game root. Values can be base64 strings or full JPEG data URLs. Missing entries use the same relative paths as the service-worker cache.
