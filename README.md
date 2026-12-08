# Aincrad Pixel

A browser-based pixel RPG prototype set in Aincrad. The first playable build is
the Floor 01 training arena: walk up to the practice dummy and land a sword slash.

## Play locally

```sh
npm ci
npm run dev
```

Use WASD or the arrow keys to move, and Space to slash. Touch devices show a
direction pad and a Slash button. Open **Pivot view** (or add `?debug` to the
URL) to see the front/rear boot and ground pivots in the arena and on the
walk and slash frame strips. A short line marks the planted boot.

## Develop

```sh
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

The generated source sheets are `art/hero-walk-sheet.png` and
`art/hero-slash-sheet.png`. Run `npm run assets` after changing the art or sole
guides. The offline script separates character silhouettes by connected
component, then uses a shared scale and ground line to render six walk and
four slash frames on a 64×64 grid. The character is about 48 pixels tall. It
quantizes to a 32-color palette with binary alpha and stores each frame's
front, rear and root pivots. The build validates the pivots and checks the
committed atlas and metadata against the generator.

Walk frames advance with world displacement. The active boot stays on the
same world coordinate until the next stance, without stretching or bending
the generated pose. During a slash, the rear boot stays anchored for all
four frames. Left-facing sprites mirror the art and its pivots together.
The renderer uses integer canvas scaling (and a cropped camera on small
screens) to preserve the original pixels.
