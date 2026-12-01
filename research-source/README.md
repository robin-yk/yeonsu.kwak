# Research card renders

The apparatus pictures on the research cards (`assets/research/*.webp`) are stills rendered from three.js scenes, not
drawings. This folder holds those scenes so they can be rendered again; Jekyll does not publish it.

## Rules

These came out of the microwave PDH card, where a reactor drawn in "2.5D" SVG was rejected and a rendered one kept.
Follow them for every card.

### What changes and what does not

- Only the apparatus is rendered. The card's frame stays as it is: the 400 x 290 viewBox, the plots, the caption,
  the chapters and the seek bar.
- Where the apparatus and a plot share an axis, put the apparatus on the plot's axis (the MW bed sits over 0 cm of the
  plot below it).
- Labels, numbers and anything that moves stay in the card's SVG, on top of the image, so text stays sharp and in the
  card's font. Place them at the scene's projected coordinates (`window.__proj`).
- junhoyoon.com, whose sizes the cards follow, draws flat vectors. Rendering the apparatus in 3D is a deliberate
  departure, chosen for this site.

### Rendering

- Real 3D in three.js with physically based materials, an environment map and tone mapping, not shading faked in
  SVG or CSS.
- Glass the way illustrators draw it: a Fresnel term in the fragment shader (`glassy()` in `scene.html`), clear where
  you look straight through, denser and darker toward the silhouette. Plain transmission reads as a white tube.
- Light: RoomEnvironment through PMREM for reflections, a key and a fill directional light, a hemisphere light, and
  ACES filmic tone mapping.
- Granular or fibrous parts (catalyst beds, carbon paper) get a canvas texture, not a flat colour.
- Heat is an emissive map plus an additive sprite glow. Keep the emissive intensity low enough that the part does not
  blow out to white under the tone mapping.
- Ground each object with a soft contact shadow (a canvas radial gradient on a plane), not a shadow map.
- A long lens (field of view about 10 degrees) keeps the projection nearly orthographic, so the picture lines up with
  the plot; a small turn about the vertical axis gives it depth.
- Leave a margin. No arrow, tube end or glow may touch the edge of the image.
- Render on a transparent background at three times the size the image takes in SVG units (400 x 105 units is
  1200 x 315 px), and judge it on the card's own background (`#f3f5f8`), not on white or black.
- Write WebP through sharp (quality 88, alpha quality 90). The MW card's two renders weigh about 70 KB together.
- When a part changes state (furnace or microwaves, cold or hot), render each state and crossfade the images in the
  card instead of recolouring one image.

### Headless pitfalls

- Chromium needs `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` for WebGL2 in a
  container without a GPU.
- `position`, `rotation`, `scale` and `quaternion` on a three.js object are read-only properties.
  `Object.assign(mesh, { position })` throws, the page never sets `__done`, and the render hangs. Use `.set()` or
  assign components.
- Wait for `window.__done` with a timeout, and print the page's errors and console errors when it times out.

## Files

- `scene.html`: the scene. Query parameters set the state (`mw` or `furnace`), the image size, the camera and the
  reactor proportions.
- `mw-pdh.q`: the parameters for the microwave PDH card. They put the inlet, the outlet and the bed over the same
  positions as the temperature plot below the picture (tube from x = 30 to 385, bed at 0 cm).
- `render.js`: renders both states and writes the WebP files into `assets/research/`.

```bash
cd research-source
npm install --no-save three@0.170.0 sharp@0.33.5   # and Playwright with Chromium
python3 -m http.server 8771 --bind 127.0.0.1 &
node render.js mw-pdh
```

The card places the image at 400 x 105 in its SVG and adds its own labels, so a change of camera or proportions also
needs the label positions in the card's script checked.
