# Assets

| Prop | Made with | Editable source | Used by the site |
|---|---|---|---|
| Propeller plane | 3D Builds | `models/plane/source` | `public/models/plane.glb` |
| Rocket | 3D Builds | `models/rocket/source` | `public/models/rocket.glb` |
| Satellite | 3D Builds | `models/satellite/source` | `public/models/satellite.glb` |
| Balloon | basket in 3D Builds, envelope in code | `models/balloon/source`, `src/props/balloon.ts` | `public/models/balloon.glb` |
| Button stars | 3D Builds: the rocket's window | `models/rocket/source/button.part` | `public/models/rocket.glb` |
| Cloud, birds, kite, sun, moon, planet, foil stars, comet | code | `src/props` | the same files |
| Hills and trees | code | `src/scene/land.ts` | the same file |

Soft and flat things are made in code, because 3D Builds is made for hard, solid parts.

For each 3D Builds model, `source` holds the parts, `stl` their exports, and `placements.json` says where each part sits, matching `source/main.asm`.
`scripts/stl-to-glb.mjs` turns the exports into a GLB. Strings, stitches, fibres and movement are all code.

## Textures

All of them (felt, wool, wood, cork) are drawn by `src/craft/textures.ts` when the page opens. None came from elsewhere.

## Font

Caprasimo, copyright 2023 The Caprasimo Project Authors, SIL Open Font License 1.1.
The licence is in `public/fonts/caprasimo-OFL.txt`.

## Time zones

`src/time/zones.ts` comes from the IANA time zone database, which is in the public domain. `scripts/zones.mjs` rebuilds it.
