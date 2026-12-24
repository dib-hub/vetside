import {
  CanvasTexture,
  Color,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  Euler,
  HemisphereLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  VideoTexture,
  WebGLRenderer,
} from "three";

export interface Place {
  image: HTMLImageElement;
  video: string | null;
  /** Plays through and holds its last frame. */
  once: boolean;
  /** Where the camera flies toward, 0 to 1 from the left and from the bottom. */
  focus: [number, number];
}
export interface Paper {
  title: string;
  lines: string[];
}
export interface Shot {
  from: number;
  to: number;
  /** 0 to 1: how far the flight between the two places has got. */
  leg: number;
  /** 0 to 1: how far the reader is through each place. */
  holdFrom: number;
  holdTo: number;
  /** Total distance flown, in screens. Drives the cloud. */
  travel: number;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ramp = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
/** The shaders write display values straight to the canvas, so their colours stay in sRGB. */
const raw = (name: string) => new Color(token(name)).convertLinearToSRGB();

const QUAD = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const FOOTAGE = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tA, tB;
uniform vec2 uCoverA, uCoverB, uFocusA, uFocusB, uLean;
uniform float uZoomA, uZoomB, uMix, uRush;
vec3 shot(sampler2D t, vec2 cover, vec2 focus, float zoom) {
  vec2 p = (vUv - focus) / zoom + focus + uLean;
  return texture2D(t, (p - .5) * cover + .5).rgb;
}
void main() {
  vec3 a = vec3(0.), b = vec3(0.);
  if (uMix < 1.) {
    // Zoom blur while the camera accelerates; one sample when it rests.
    if (uRush > .01) { for (int i = 0; i < 7; i++) a += shot(tA, uCoverA, uFocusA, uZoomA * (1. + uRush * .035 * float(i))); a /= 7.; }
    else a = shot(tA, uCoverA, uFocusA, uZoomA);
  }
  if (uMix > 0.) b = shot(tB, uCoverB, uFocusB, uZoomB);
  gl_FragColor = vec4(mix(a, b, uMix), 1.);
}`;

// Four cloud layers at different depths, each growing past the camera and starting again far away.
const CLOUD = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tNoise;
uniform vec2 uFocus;
uniform vec3 uLight, uMid, uShade;
uniform float uAspect, uAmount, uTravel, uDrift;
void main() {
  vec2 p = (vUv - uFocus) * vec2(uAspect, 1.);
  float sum = 0., weight = 0., lit = 0.;
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float depth = fract(uTravel * .55 + k * .25);
    float scale = mix(.62, .1, depth);
    float w = sin(3.14159 * depth);
    vec2 q = p * scale + vec2(k * .37 + uDrift, k * .61);
    float warp = texture2D(tNoise, q * 1.7 + .3).g - .5;
    float n = texture2D(tNoise, q + warp * .09).r;
    float up = texture2D(tNoise, q + warp * .09 + vec2(-.014, .026)).r;
    n += (texture2D(tNoise, q * 4.3 + warp * .2).g - .5) * .28;
    sum += n * w; lit += (n - up) * w; weight += w;
  }
  float d = smoothstep(.24, .76, sum / weight);
  float edge = mix(1., -.55, pow(uAmount, 1.6));
  float alpha = smoothstep(edge, edge + .5, d);
  // Lit from above: the tops of the billows are bright, the hollows fall into shade.
  float light = smoothstep(-.25, 1.1, .66 + lit / weight * 4. + (d - .5) * .22 + (vUv.y - .5) * .3);
  vec3 c = light < .5 ? mix(uShade, uMid, light * 2.) : mix(uMid, uLight, light * 2. - 1.);
  gl_FragColor = vec4(c, alpha);
}`;

/** Tileable cloud noise: two independent sets of five octaves, computed once. */
function cloudNoise(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const fields = [0, 1].map((channel) => {
    const out = new Float32Array(size * size);
    let amp = 0.5;
    for (let octave = 0, cells = 4; octave < 5; octave++, cells *= 2, amp *= 0.52) {
      const grid = Float32Array.from({ length: cells * cells }, (_, i) => {
        const s = Math.sin((i + 1) * 127.1 + (octave * 7 + channel * 131) * 311.7) * 43758.5453;
        return s - Math.floor(s);
      });
      const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)] ?? 0;
      for (let y = 0; y < size; y++) {
        const gy = (y / size) * cells;
        const y0 = Math.floor(gy);
        const v = ramp(0, 1, gy - y0);
        for (let x = 0; x < size; x++) {
          const gx = (x / size) * cells;
          const x0 = Math.floor(gx);
          const u = ramp(0, 1, gx - x0);
          const top = at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u;
          const low = at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u;
          out[y * size + x] = (out[y * size + x] ?? 0) + amp * (top * (1 - v) + low * v);
        }
      }
    }
    return out;
  });
  for (const [channel, field] of fields.entries()) {
    const low = field.reduce((a, b) => Math.min(a, b), Infinity);
    const high = field.reduce((a, b) => Math.max(a, b), -Infinity);
    field.forEach((value, i) => (data[i * 4 + channel] = ((value - low) / (high - low)) * 255));
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** One printed page, drawn once. The words come from the copy file; the grey bars stand for small print. */
function printPage(paper: Paper, seed: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 620;
  canvas.height = 877;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas");
  const [ink, soft, line, primary] = ["--brand-ink", "--brand-ink-2", "--brand-line", "--brand-primary"].map(token) as [string, string, string, string];
  ctx.fillStyle = token(seed % 3 === 1 ? "--brand-ground" : "--brand-paper");
  ctx.fillRect(0, 0, 620, 877);
  ctx.fillStyle = primary;
  ctx.fillRect(56, 60, 44, 44);
  ctx.fillStyle = ink;
  ctx.font = `500 44px ${token("--font-newsreader")}, serif`;
  ctx.fillText(paper.title, 56, 176);
  paper.lines.forEach((text, i) => {
    ctx.fillStyle = i ? soft : ink;
    ctx.font = `${i ? 400 : 600} 26px ${token("--font-figtree")}, sans-serif`;
    ctx.fillText(text, 56, 236 + i * 40);
  });
  ctx.fillStyle = line;
  for (let row = 0; row < 11; row++) {
    ctx.fillRect(56, 380 + row * 38, 508, 1.5);
    ctx.fillRect(56, 394 + row * 38, 90 + ((row * 67 + seed * 41) % 150), 9);
    ctx.fillRect(440, 394 + row * 38, 40 + ((row * 31 + seed * 23) % 80), 9);
  }
  // Two soft folds, as if it came out of a drawer.
  for (const y of [292, 584]) {
    const fold = ctx.createLinearGradient(0, y - 14, 0, y + 14);
    fold.addColorStop(0, "transparent");
    fold.addColorStop(0.5, line);
    fold.addColorStop(1, "transparent");
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = fold;
    ctx.fillRect(0, y - 14, 620, 28);
    ctx.globalAlpha = 1;
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Where each loose page floats: across and up in half screens from the middle, depth, then tilt.
const LOOSE: [number, number, number, number, number, number][] = [
  [0.1, 0.62, -2.6, 0.5, -0.5, 0.35],
  [0.78, 0.5, -1.2, -0.35, 0.6, -0.3],
  [0.42, 0.06, 0.4, 0.3, 0.45, 0.22],
  [0.12, -0.5, -1.6, -0.6, -0.35, -0.5],
  [0.86, -0.42, 0.2, 0.45, -0.55, 0.4],
  [0.52, -0.72, -0.6, -0.7, 0.3, 0.15],
  [0.5, 0.86, -0.4, 0.8, 0.2, -0.2],
  [1.02, 0.08, -2.4, 0.1, -0.8, 0.6],
];
const PAGE_H = 2.1;
/** The page stack settles behind the timeline card, which sits this far right of the middle, in half screens. */
const STACK_X = 0.46;

function createPapers(papers: Paper[]) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 40);
  camera.position.z = 6.4;
  scene.add(new HemisphereLight(token("--brand-paper"), token("--brand-tint"), 2.1));
  const sun = new DirectionalLight(token("--brand-paper"), 2);
  sun.position.set(-3, 5, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0015;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 16 });
  scene.add(sun);

  const pages = LOOSE.map((loose, i) => {
    const geometry = new PlaneGeometry(PAGE_H / Math.SQRT2, PAGE_H, 10, 14);
    const material = new MeshStandardMaterial({ map: printPage(papers[i % papers.length] ?? { title: "", lines: [] }, i), roughness: 0.92, side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return {
      mesh,
      flat: Float32Array.from(geometry.getAttribute("position").array),
      loose,
      settled: new Quaternion().setFromEuler(new Euler(0, 0, ((i * 37) % 11) / 11 / 6 - 0.08)),
    };
  });
  const tilt = new Euler();
  const turn = new Quaternion();
  const away = new Vector3();
  const home = new Vector3();

  return {
    scene,
    camera,
    update(settle: number, arrive: number, drift: number) {
      const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      const halfW = halfH * camera.aspect;
      pages.forEach(({ mesh, flat, loose: [x, y, z, rx, ry, rz], settled }, i) => {
        const k = ramp(0.1 + i * 0.035, 0.42 + i * 0.035, settle);
        away.set(x * halfW + Math.sin(drift * 0.5 + i) * 0.08, y * halfH + Math.sin(drift * 0.7 + i * 2) * 0.1, z - (1 - arrive) * (5 + i * 0.6));
        home.set(STACK_X * halfW, 0.12, -0.35 + i * 0.02);
        mesh.position.lerpVectors(away, home, k);
        mesh.position.z += Math.sin(k * Math.PI) * 0.5;
        turn.setFromEuler(tilt.set(rx + Math.sin(drift * 0.4 + i) * 0.07, ry + Math.cos(drift * 0.35 + i) * 0.09, rz));
        mesh.quaternion.slerpQuaternions(turn, settled, k);
        const bend = (1 - k) * (0.16 + 0.05 * Math.sin(drift + i * 1.7));
        const position = mesh.geometry.getAttribute("position");
        for (let v = 0; v < position.count; v++) {
          const px = flat[v * 3] ?? 0;
          const py = flat[v * 3 + 1] ?? 0;
          position.setZ(v, bend * Math.sin(px * 1.6 + py * 1.9 + i) + bend * py * py * 0.5);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      });
    },
  };
}

export function createStage(host: HTMLElement, places: Place[], papers: Paper[], papersAt: number) {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  host.append(renderer.domElement);

  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blank = new DataTexture(new Uint8Array([...raw("--brand-ground-2").toArray().map((c) => c * 255), 255]), 1, 1);
  blank.needsUpdate = true;
  const footage = new ShaderMaterial({
    vertexShader: QUAD,
    fragmentShader: FOOTAGE,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tA: { value: blank as Texture }, tB: { value: blank as Texture },
      uCoverA: { value: new Vector2(1, 1) }, uCoverB: { value: new Vector2(1, 1) },
      uFocusA: { value: new Vector2() }, uFocusB: { value: new Vector2() },
      uLean: { value: new Vector2() },
      uZoomA: { value: 1 }, uZoomB: { value: 1 }, uMix: { value: 0 }, uRush: { value: 0 },
    },
  });
  const cloud = new ShaderMaterial({
    vertexShader: QUAD,
    fragmentShader: CLOUD,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tNoise: { value: cloudNoise() },
      uFocus: { value: new Vector2(0.5, 0.5) },
      uLight: { value: raw("--brand-paper") }, uMid: { value: raw("--brand-ground") }, uShade: { value: raw("--brand-tint").lerp(raw("--brand-ink-2"), 0.3) },
      uAspect: { value: 1 }, uAmount: { value: 1 }, uTravel: { value: 0 }, uDrift: { value: 0 },
    },
  });
  const quad = (material: ShaderMaterial) => {
    const scene = new Scene();
    const mesh = new Mesh(new PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return scene;
  };
  const footageScene = quad(footage);
  const cloudScene = quad(cloud);
  const sheets = createPapers(papers);
  const warmUp = () => {
    // Compile every shader and upload the pages now, behind the opening cloud, not when the reader gets there.
    sheets.update(0, 1, 0);
    renderer.render(sheets.scene, sheets.camera);
    renderer.render(cloudScene, flat);
    renderer.clear();
  };

  // Each place starts as its still photograph and becomes video once the video can play.
  const views = places.map((place) => {
    const view = { still: null as Texture | null, moving: null as VideoTexture | null, video: null as HTMLVideoElement | null, requested: false };
    const load = () => {
      if (view.requested) return;
      view.requested = true;
      place.image.loading = "eager";
      // From the cached file, not the <img>: this decodes off the main thread, and a responsive <img> reports its
      // layout width instead of its pixel width, which breaks the upload.
      place.image
        .decode()
        .then(() => fetch(place.image.currentSrc))
        .then((response) => response.blob())
        .then((blob) => createImageBitmap(blob, { imageOrientation: "flipY" }))
        .then((bitmap) => {
          const still = new Texture(bitmap);
          still.flipY = false;
          still.minFilter = LinearFilter;
          still.generateMipmaps = false;
          still.needsUpdate = true;
          view.still = still;
        })
        .catch((error: unknown) => console.error(error));
      if (!place.video) return;
      const video = document.createElement("video");
      Object.assign(video, { muted: true, loop: !place.once, playsInline: true, preload: "auto", src: place.video });
      video.addEventListener("playing", () => (view.moving ??= new VideoTexture(video)), { once: true });
      view.video = video;
    };
    return { view, load, focus: place.focus, image: place.image };
  });

  let ratio = Math.min(devicePixelRatio, 1.5);
  let aspect = 1;
  const resize = () => {
    aspect = host.clientWidth / host.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(host.clientWidth, host.clientHeight);
    cloud.uniforms.uAspect!.value = sheets.camera.aspect = aspect;
    sheets.camera.updateProjectionMatrix();
  };
  resize();
  warmUp();
  addEventListener("resize", resize);

  const lean = new Vector2();
  const aim = new Vector2();
  addEventListener("pointermove", (e) => aim.set(e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight));

  const setShot = (side: "A" | "B", index: number, zoom: number) => {
    const place = views[index];
    if (!place) return;
    const { view, focus, image } = place;
    const texture = view.moving ?? view.still ?? blank;
    const shape = view.video?.videoWidth ? view.video.videoWidth / view.video.videoHeight : image.naturalWidth / image.naturalHeight || 1;
    footage.uniforms[`t${side}`]!.value = texture;
    footage.uniforms[`uCover${side}`]!.value.set(Math.min(1, aspect / shape), Math.min(1, shape / aspect));
    footage.uniforms[`uFocus${side}`]!.value.set(...focus);
    footage.uniforms[`uZoom${side}`]!.value = zoom;
  };

  let clock = 0;
  let slow = 0;
  let opening = 0;
  return {
    ready: () => views[0]?.view.still !== null,
    /** Nothing is on show, so nothing should keep decoding. */
    rest: () => views.forEach(({ view }) => view.video?.pause()),
    /** `step` is the time since the last frame in seconds, or 0 while motion is paused. */
    render(shot: Shot, step: number, frame: number) {
      // An integrated GPU that cannot keep up gets fewer pixels, once.
      slow = frame > 0.024 && frame < 0.2 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && ratio > 1) {
        ratio = 1;
        slow = 0;
        resize();
      }
      clock += step;
      opening = Math.min(1, opening + frame / 2.2);

      views.forEach(({ view, load }, i) => {
        if (i >= shot.from && i <= shot.to + 2) load();
        if (!view.video) return;
        const on = step > 0 && (i === shot.to || (i === shot.from && shot.leg < 1));
        // A refused play() (battery saver, for one) leaves the still photograph in place.
        if (on && view.video.paused && !view.video.ended) view.video.play().catch(() => {});
        else if (!on && !view.video.paused) view.video.pause();
        else if (step > 0 && !on && view.video.ended) view.video.currentTime = 0;
      });

      const { leg } = shot;
      if (step > 0) lean.lerp(aim, 0.04);
      footage.uniforms.uLean!.value.copy(lean).multiplyScalar(0.012);
      footage.uniforms.uMix!.value = ramp(0.46, 0.54, leg);
      footage.uniforms.uRush!.value = ramp(0.04, 0.4, leg) * (1 - ramp(0.5, 0.56, leg));
      setShot("A", shot.from, 1.05 + shot.holdFrom * 0.07 + leg * leg * 1.5);
      setShot("B", shot.to, 1.02 + ramp(0.46, 1, leg) * 0.03 + shot.holdTo * 0.07);
      renderer.render(footageScene, flat);

      const inAir = shot.to === papersAt && leg > 0.4;
      if (inAir) {
        renderer.clearDepth();
        sheets.update(shot.holdTo, ramp(0.4, 1, leg), clock);
        sheets.camera.rotation.set(lean.y * 0.03, -lean.x * 0.04, 0);
        renderer.render(sheets.scene, sheets.camera);
      }

      // Thickest for a moment halfway, when the two places change over.
      const bank = clamp(1.12 - Math.abs(leg - 0.5) * 2.3);
      const arrival = 1 - ramp(0.1, 1, opening);
      const wisps = shot.to === papersAt ? 0.28 * ramp(0.5, 1, leg) : 0;
      const amount = Math.max(bank, arrival, wisps);
      if (amount > 0.02) {
        const focus = views[leg < 0.5 ? shot.from : shot.to]?.focus ?? [0.5, 0.5];
        cloud.uniforms.uFocus!.value.lerp(aim.clone().set(...focus), 0.08);
        cloud.uniforms.uAmount!.value = amount;
        cloud.uniforms.uTravel!.value = shot.travel + clock * 0.012 + ramp(0, 1, opening) * 0.6;
        cloud.uniforms.uDrift!.value = clock * 0.004;
        renderer.render(cloudScene, flat);
      }
    },
  };
}
