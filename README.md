# [brackets]

One page for brackets.name: the word, in front of a handmade puppet theatre.

## Run it

```sh
npm install
npm run dev      # work on it
npm run build    # make the static site in dist/
npm run preview  # look at that build
npm run models   # rebuild public/models/plane.glb from assets/
```

## Where things are

- `src/page`: the word's styles. `index.html` holds the word itself.
- `src/scene`: the stage. `sky.ts` has the colours, shared by the page and the scene.
- `src/props`: one file for each puppet.
- `src/craft`: felt, wool, wood, cork, card, brass and stitching.
- `assets`: the editable source of every model. See `assets/README.md`.

So far there is one scene, daytime, whatever the visitor's clock says.
