# Research card renders

The reactor pictures in `assets/research/*.webp` are stills rendered from a three.js scene, not drawings.
This folder holds that scene so they can be rendered again; Jekyll does not publish it.

- `scene.html`: the scene. Query parameters set the state (`mw` or `furnace`), the image size, the camera
  and the reactor proportions.
- `mw-pdh.q`: the parameters for the microwave PDH card. They put the inlet, the outlet and the bed over the
  same positions as the temperature plot below the picture (tube from x = 30 to 385, bed at 0 cm).
- `render.js`: renders both states and writes the WebP files into `assets/research/`.

```bash
cd research-source
npm install --no-save three@0.170.0 sharp@0.33.5   # and Playwright with Chromium
python3 -m http.server 8771 --bind 127.0.0.1 &
node render.js mw-pdh
```

The card places the image at 400 x 105 in its SVG and adds its own labels, so a change of camera or
proportions also needs the label positions in the card's script checked.
