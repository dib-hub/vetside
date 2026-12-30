import {
  CanvasTexture,
  DirectionalLight,
  DoubleSide,
  Euler,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
} from "three";
import { ramp, token, type Rect } from "./shared";

export interface Paper {
  title: string;
  lines: string[];
  /** An x-ray: light on dark film, with the picture. The others are paper. */
  film: boolean;
}

const font = (weight: number, width: string, size: number) => `${weight} ${width} ${size}px ${token("--font-mona")}, sans-serif`;

/** One page, drawn once. The words come from the copy file; the grey bars stand for small print. */
function printPage(paper: Paper, seed: number, xray: CanvasImageSource & { width: number; height: number }) {
  const canvas = document.createElement("canvas");
  canvas.width = 620;
  canvas.height = 877;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas");
  const [ink, soft, line, tint, deep, light] = ["--brand-ink", "--brand-ink-2", "--brand-control", "--brand-tint", "--brand-deep", "--brand-highlight"].map(token) as [string, string, string, string, string, string];
  ctx.fillStyle = paper.film ? deep : tint;
  ctx.fillRect(0, 0, 620, 877);
  if (paper.film) {
    // Shoulder to heart, standing on end as films are filed.
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(xray, xray.width * 0.1, 0, xray.height * 0.707, xray.height, 0, 0, 620, 877);
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 620, 877);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = deep;
    ctx.fillRect(0, 700, 620, 177);
  } else {
    ctx.fillStyle = token("--brand-paper");
    ctx.fillRect(14, 14, 592, 849);
  }
  const top = paper.film ? 772 : 130;
  ctx.fillStyle = paper.film ? light : ink;
  ctx.font = font(600, "semi-expanded", 52);
  ctx.fillText(paper.title, 48, top);
  ctx.font = font(500, "semi-condensed", 34);
  if (paper.film) ctx.fillText(paper.lines.slice(0, 2).join(", "), 48, top + 56);
  else {
    paper.lines.forEach((text, i) => {
      ctx.fillStyle = i ? soft : ink;
      ctx.fillText(text, 48, 200 + i * 46);
    });
    ctx.fillStyle = line;
    for (let row = 0; row < 11; row++) {
      ctx.fillRect(48, 372 + row * 41, 524, 1);
      ctx.fillRect(48, 386 + row * 41, 90 + ((row * 67 + seed * 41) % 150), 8);
      ctx.fillRect(440, 386 + row * 41, 40 + ((row * 31 + seed * 23) % 80), 8);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Where each page floats before it lands: across and up in half screens from the middle, depth, then tilt.
const LOOSE = [
  [-0.66, 0.5, -1.4, 0.5, -0.5, 0.35],
  // The X-ray and last night's summary wait outside the window: until then the large film on the wall is the one to look at.
  [2.4, 0.5, 0, -0.35, 0.6, -0.3],
  [-0.22, 0.42, -2.4, 0.3, 0.45, 0.22],
  [0.72, -0.62, -0.4, 0.45, -0.55, 0.4],
  [2.4, 0.3, 0, -0.6, 0.3, 0.15],
] as const;
const PAGE_W = 1 / Math.SQRT2;

export function createPapers(papers: Paper[], xray: ImageBitmap) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.z = 6.4;
  scene.add(new HemisphereLight(token("--brand-paper"), token("--brand-tint"), 2.5));
  const sun = new DirectionalLight(token("--brand-paper"), 1.7);
  sun.position.set(-3, 5, 6);
  scene.add(sun);

  const pages = papers.map((paper, i) => {
    const geometry = new PlaneGeometry(PAGE_W, 1, 10, 14);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ map: printPage(paper, i, xray), roughness: paper.film ? 0.35 : 0.92, side: DoubleSide }));
    scene.add(mesh);
    return {
      mesh,
      flat: Float32Array.from(geometry.getAttribute("position").array),
      loose: LOOSE[i % LOOSE.length] ?? LOOSE[0],
      settled: new Quaternion().setFromEuler(new Euler(0, 0, (((i * 37) % 11) / 11 - 0.5) * 0.09)),
    };
  });
  const tilt = new Euler();
  const turn = new Quaternion();
  const away = new Vector3();
  const home = new Vector3();

  return {
    scene,
    camera,
    /** `places` is where each page lands: the gap the page left for it in the timeline. */
    update(progress: number, arrive: number, time: number, places: Rect[], width: number, height: number) {
      const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      const halfW = halfH * camera.aspect;
      pages.forEach(({ mesh, flat, loose: [x, y, z, rx, ry, rz], settled }, i) => {
        const place = places[i];
        if (!place) return;
        const k = ramp(0.26 + i * 0.1, 0.48 + i * 0.1, progress);
        const size = (place.h / height) * 2 * halfH;
        away.set(x * halfW + Math.sin(time * 0.5 + i) * 0.12, y * halfH + Math.sin(time * 0.7 + i * 2) * 0.12 + (1 - arrive) * 3, z);
        home.set(((place.x + place.w / 2) / width - 0.5) * 2 * halfW, (0.5 - (place.y + place.h / 2) / height) * 2 * halfH, 0);
        mesh.scale.setScalar(size);
        mesh.position.lerpVectors(away, home, k);
        mesh.position.z += Math.sin(k * Math.PI) * 1.1;
        turn.setFromEuler(tilt.set(rx + Math.sin(time * 0.6 + i) * 0.2, ry + Math.cos(time * 0.5 + i) * 0.25 + (1 - k) * k * 5, rz));
        mesh.quaternion.slerpQuaternions(turn, settled, k);
        const bend = (1 - k) * (0.13 + 0.05 * Math.sin(time * 1.4 + i * 1.7)) + 0.008;
        const position = mesh.geometry.getAttribute("position");
        for (let v = 0; v < position.count; v++) {
          const px = flat[v * 3] ?? 0;
          const py = flat[v * 3 + 1] ?? 0;
          position.setZ(v, bend * Math.sin(px * 3 + py * 3.6 + i) + bend * py * py * 1.6);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      });
    },
  };
}
