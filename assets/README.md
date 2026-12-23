# Assets

| Prop | Made with | Editable source | Used by the site |
|---|---|---|---|
| Propeller plane | 3D Builds, one part per piece | `models/plane/source` (Partdown), exported to `models/plane/stl` | `public/models/plane.glb` |
| Cloud | code | `src/props/cloud.ts` | the same file |

`models/plane/placements.json` says where each part sits, and matches `source/main.asm`.
`scripts/stl-to-glb.mjs` turns the exports into the GLB. The strings, stitches, fibres and movement are code.

## Textures

All of them (felt, wool, wood, cork) are drawn by `src/craft/textures.ts` when the page opens. None came from elsewhere.

## Font

Caprasimo, copyright 2023 The Caprasimo Project Authors, SIL Open Font License 1.1.
The licence is in `public/fonts/caprasimo-OFL.txt`.
