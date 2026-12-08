# Aincrad Pixel

A browser-based pixel RPG prototype set in Aincrad. The first playable build is
the Floor 01 training arena: walk up to the practice dummy and land a sword slash.

## Play locally

```sh
npm ci
npm run dev
```

Use WASD or the arrow keys to move, and Space to slash. Touch devices show a
direction pad and a Slash button. Open **Rig view** (or add `?debug` to the
URL) to see planted feet, hip/knee/ankle pivots, and the six-pose walk strip.

## Develop

```sh
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

The original standing reference is in `art/hero-side.png`. Run
`npm run assets` after changing the art or mask coordinates. The offline
script samples the image onto a 1× grid, cuts articulated parts with authored
masks and pivots, quantizes to a 32-color palette, and writes a transparent
atlas with 128×128 cells. Builds verify that both the atlas pixels and rig
metadata match the generator. The 128×128 cells in Rig view are samples of
the live paperdoll, not a separate animation.

The walk phase advances with world displacement. On landing, each foot
gets a fixed world coordinate; a two-bone solve connects its ankle to the
moving hip. Six poses control body sway while the legs solve continuously
between them. The renderer uses integer canvas scaling (and a cropped
camera on small screens) to preserve the original pixels.
