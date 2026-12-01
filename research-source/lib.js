// Shared set-up for the research card scenes: renderer, camera and light, the glass, glow and shadow helpers, and the
// hooks render.js reads (window.__png, window.__proj, window.__done). See README.md for the rules these follow.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export { THREE };
export const q = new URLSearchParams(location.search);
export const num = (k, d) => (q.has(k) ? +q.get(k) : d);

/* Report errors to the page so render.js can print them instead of waiting for __done. */
window.__errors = [];
addEventListener("error", (e) => window.__errors.push(String(e.message || e)));
addEventListener("unhandledrejection", (e) => window.__errors.push(String(e.reason)));

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* A seeded random generator, so a texture comes out the same on every render. */
export function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/* Glass as illustrators draw it: clear where you look straight through, denser and darker toward the silhouette. */
export function glassy(color, minA, maxA, power, edge) {
  const m = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.06,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.35,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
    { float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), ${power.toFixed(2)});
      gl_FragColor.a = mix(${minA.toFixed(3)}, ${maxA.toFixed(3)}, fr);
      gl_FragColor.rgb *= mix(1.0, ${(1 - edge).toFixed(3)}, fr); }`
    );
  };
  m.userData.glass = true;
  return m;
}

/* A highlight streak on a cylinder of radius r and length len, between angles th0 and th1 of the cylinder's own
   frame (0 faces +z, pi/2 faces +x), fading at both ends. Illustrators draw glass tubes with these. */
export function streak(r, len, th0, th1, a, color = 0xffffff, fade = 0.12) {
  const tex = canvasTex(256, 128, (g, w, h) => {
    const gu = g.createLinearGradient(0, 0, w, 0);
    gu.addColorStop(0, "rgba(255,255,255,0)");
    gu.addColorStop(0.3, "rgba(255,255,255,1)");
    gu.addColorStop(0.7, "rgba(255,255,255,1)");
    gu.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gu;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-in";
    const gv = g.createLinearGradient(0, 0, 0, h);
    gv.addColorStop(0, "rgba(0,0,0,0)");
    gv.addColorStop(fade, "rgba(0,0,0,1)");
    gv.addColorStop(1 - fade, "rgba(0,0,0,1)");
    gv.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gv;
    g.fillRect(0, 0, w, h);
  });
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r, len, 32, 1, true, th0, th1 - th0),
    new THREE.MeshBasicMaterial({ color, map: tex, transparent: true, depthWrite: false, opacity: a, toneMapped: false })
  );
  m.userData.decal = true;
  return m;
}

const shadowTex = () =>
  canvasTex(512, 256, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(40,48,60,0.34)");
    r.addColorStop(0.45, "rgba(40,48,60,0.16)");
    r.addColorStop(1, "rgba(40,48,60,0)");
    g.setTransform(1, 0, 0, h / w, 0, 0);
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

/* Warm light for glows: a radial gradient used on sprites. */
export const glowTex = (inner = "255,150,70", outer = "255,90,30") =>
  canvasTex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, `rgba(${inner},0.85)`);
    r.addColorStop(0.35, `rgba(${outer},0.35)`);
    r.addColorStop(1, `rgba(${outer},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

export function stage(d) {
  const W = num("w", d.w),
    H = num("h", d.h);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = num("exp", d.exp ?? 1.05);
  renderer.setClearColor(0x000000, 0);
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(num("fov", d.fov), W / H, 0.1, 100);
  camera.position.set(num("cx", d.cx), num("cy", d.cy), num("cz", d.cz));
  camera.lookAt(num("lx", d.lx), num("ly", d.ly), 0);
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(-3, 8, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5);
  fill.position.set(5, 2, 4);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd6df, 0.5));
  const rig = new THREE.Group();
  rig.rotation.y = num("ry", d.ry ?? 0);
  rig.rotation.x = num("rx", d.rx ?? 0);
  scene.add(rig);

  const shTex = shadowTex();
  /* soft contact shadow on the floor, centred at (x, z), long along x */
  const shadow = (x, z, y, len, wid, a, rot = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(len, wid),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: a })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.position.set(x, y, z);
    m.userData.decal = true;
    rig.add(m);
    return m;
  };
  const glow = (tex, x, y, z, sx, sy, a) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: a }));
    sp.scale.set(sx, sy, 1);
    sp.position.set(x, y, z);
    rig.add(sp);
    return sp;
  };

  /* Render, or with ?mask=<name> render a white-on-black mask of the meshes tagged userData.mask == name,
     hidden behind whatever opaque meshes stand in front of them. */
  function finish() {
    const mask = q.get("mask");
    if (mask) {
      const white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const black = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
      scene.traverse((o) => {
        if (o.isSprite || o.isLine || o.isPoints) return void (o.visible = false);
        if (!o.isMesh) return;
        const tag = o.userData.mask;
        if (tag === mask) {
          o.material = o.userData.maskBehind ? new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, depthWrite: false }) : white;
          if (o.userData.maskBehind) o.renderOrder = -10;
          o.visible = true;
        } else if (o.userData.maskOnly) o.visible = false;
        else if (o.userData.decal || (o.material && o.material.transparent)) o.visible = false;
        else o.material = black;
      });
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setClearColor(0x000000, 1);
    } else scene.traverse((o) => o.userData.maskOnly && (o.visible = false));
    renderer.render(scene, camera);
    window.__png = renderer.domElement.toDataURL("image/png");
    window.__proj = (x, y, z) => {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(rig.matrixWorld).project(camera);
      return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
    };
    window.__done = true;
  }
  return { W, H, renderer, scene, camera, rig, shadow, glow, finish };
}
