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
URL) to see both foot pivots, both hand pivots, the sword grip and the root
in the arena and in the frame study. A short line marks the planted foot.

## Develop

```sh
npm test
npm run build
npm run preview -- --host 0.0.0.0 --port 4173
```

The approved V1 source sheets are in `art/hero-*-sheet.png`. To regenerate
the atlas after changing the art or landmark guides, install Python 3 and
Pillow 12, then run `npm run assets`. The offline script separates the
silhouettes by connected component and samples the estimated native pixel
grid, without averaging colors across edges. It packs three six-frame walks
and a four-frame slash into 80×80 cells using the same scale, 22-color
palette and binary alpha. `npm run assets -- --check` validates the committed
atlas, source hashes and six pivots per frame without needing Python; the
production build runs the same check.

The dominant input axis sets the facing. The hero keeps that direction when
idle, and left mirrors the right-facing art and pivots. Walk frames advance
with distance traveled, and the planted foot stays at the same world
coordinate until the stance or directional sheet changes. Slash uses the last
horizontal facing, anchors the left foot across all four frames, and starts
the hit check at the current frame's sword grip.
The renderer uses integer canvas scaling (and a cropped camera on small
screens) to preserve the original pixels.
