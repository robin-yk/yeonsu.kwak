# Research card renders

The apparatus pictures on the research cards (`assets/research/*.webp`) are stills rendered from three.js scenes, not
drawings. This folder holds those scenes so they can be rendered again; Jekyll does not publish it.

## Rules

These came out of the microwave PDH card, where a reactor drawn in "2.5D" SVG was rejected and a rendered one kept,
and were extended on the pulsed Joule and PCM cards. Follow them for every card.

### What changes and what does not

- Only the apparatus is rendered. The card's frame stays as it is: the 400 x 290 viewBox, the plots, the caption,
  the chapters and the seek bar.
- Where the apparatus and a plot share an axis, put the apparatus on the plot's axis (the MW bed sits over 0 cm of the
  plot below it).
- Labels, numbers and anything that moves stay in the card's SVG, on top of the image, so text stays sharp and in the
  card's font. Place them at the scene's projected coordinates (`window.__proj`).
- Where the card colours a part by a measured value (the PCM card's temperatures), render that part pale and neutral,
  render a white-on-black mask of it from the same scene (`mask=`), and let the card tint it through an SVG `<mask>`
  with `mix-blend-mode: multiply`. The 3D shading stays and the colour still follows the data.
- Draw the apparatus as large as the frame allows. The figure is about 333 px wide, so anything thinner than about
  2 px (a lead, a screw, a fibre) disappears; thicken it rather than lose it.
- junhoyoon.com, whose sizes the cards follow, draws flat vectors. Rendering the apparatus in 3D is a deliberate
  departure, chosen for this site.

### Rendering

- Real 3D in three.js with physically based materials, an environment map and tone mapping, not shading faked in
  SVG or CSS.
- Glass the way illustrators draw it: a Fresnel term in the fragment shader (`glassy()` in `lib.js`), clear where you
  look straight through, denser and darker toward the silhouette, plus a long highlight streak or two (`streak()`).
  Plain transmission reads as a white tube.
- Light: RoomEnvironment through PMREM for reflections, a key and a fill directional light, a hemisphere light, and
  ACES filmic tone mapping.
- Granular or fibrous parts (catalyst beds, carbon paper) get a canvas texture, not a flat colour.
- Heat is an emissive map plus a sprite glow. Keep the emissive intensity low enough that the part does not blow out
  to white under the tone mapping.
- Something that glows changes colour as well as brightness: dull red at about 700 C, orange-white near 1000 C. One
  hot picture faded over a cold one turns muddy brown halfway, so render a dull-red layer and a hot layer and fade
  them in one after the other. Glow layers hold only what changes (no glass), so the glass does not double up.
- Ground each object with a soft contact shadow (a canvas radial gradient on a plane), not a shadow map.
- A long lens (field of view about 10 degrees) keeps the projection nearly orthographic, so the picture lines up with
  the plot; a small turn about the vertical axis gives it depth.
- Leave a margin. No arrow, tube end or glow may touch the edge of the image; `render.js` warns when one does.
- Render on a transparent background at three times the size the image takes in SVG units (400 x 105 units is
  1200 x 315 px), and judge it on the card's own background (`#f3f5f8`), not on white or black.
- Write WebP through sharp (quality 88, alpha quality 90; masks greyscale at 80). The MW card's two renders weigh
  about 70 KB together, the PCM card's six about 75 KB.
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

- `lib.js`: what the scenes share: renderer, camera and light, `glassy()`, `streak()`, glow and contact shadow, the
  mask pass, and the hooks `render.js` reads (`__png`, `__proj`, `__marks`, `__done`).
- `<card>.html`: one scene per card. `pulsed-joule.html` and `pcm-h2.html` use `lib.js`; `mw-pdh.html` was written
  before it and carries its own copy of the same set-up, which keeps its pictures exactly as published.
- `<card>.q`: one line per picture, `<name> <query>`, written to `assets/research/<card>-<name>.webp`. A line `@ x y`
  gives where the card puts the pictures that follow in its SVG; `render.js` then prints the scene's marks (tube ends,
  leads, bed edges and so on) in SVG units, which is where the card's labels and moving parts go.
- `render.js`: renders every line of a `.q` file.
- `package.json`: three and sharp, pinned. Install them here, not at the repository root: the scenes load three from
  this folder's `node_modules`.

```bash
cd research-source
npm install --no-package-lock
python3 -m http.server 8771 --bind 127.0.0.1 &
node render.js pulsed-joule    # or mw-pdh, pcm-h2; needs Playwright with Chromium (NODE_PATH=$(npm root -g) for a global one)
```

Rendering again reproduces the committed pictures byte for byte. A difference means the scene, its parameters or a
dependency changed. A change of camera or proportions moves the marks, so check the label positions in the card's
script against what `render.js` prints.
