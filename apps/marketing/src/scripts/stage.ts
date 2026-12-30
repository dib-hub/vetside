import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  LinearFilter,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RawShaderMaterial,
  GLSL3,
  Scene,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  VideoTexture,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { createPapers, type Paper } from "./papers";
import { clamp, mix, ramp, raw, token, unrolled, type Rect } from "./shared";

/** What fills the stage in one act: a filmed scene with depth, the map, or one sheet of paper. */
export interface ShotSource {
  kind: "film" | "map" | "sheet" | "wall";
  /** File name without extension in public/media. */
  file?: string;
  /** Scroll plays it, instead of time. */
  scrub?: boolean;
  /** Point of the picture that stays in view when the window crops it, and where the camera heads: from the left, from the bottom. */
  focus: [number, number];
  /** How deep the scene is. */
  relief: number;
  /** Moves the picture down and lets its top sink into the dark. */
  drop?: number;
}

export interface Frame {
  from: number;
  to: number;
  /** 0 to 1: how far the change from one act to the next has got. */
  leg: number;
  /** 0 to 1: how far through each act the reader is. */
  hold: number[];
  /** Minutes on the clock, counted from midnight before the story starts. */
  clock: number;
}

/** Columns and rows of the point grid. One point per cell carries its piece of the picture into the next scene. */
const COLS = 480;
const ROWS = 288;
const ASPECT = 1280 / 672;
const FOV = 34;
const DISTANCE = 1 / Math.tan((FOV * Math.PI) / 360);

/** The map's tilt, and the states the story stops at. Numbers are FIPS codes, as stored in states.png. */
const MAP_TILT = 0.86;
const ALLOWED = [4, 6, 11, 12, 16, 34, 39, 50, 51];
export const STOPS = [
  { fips: 4, at: [0.213, 0.627] },
  { fips: 12, at: [0.787, 0.846] },
  { fips: 49, at: [0.245, 0.45] },
] as const;
/** Where the check looks on the filmed dog: from the left, from the bottom, how wide the light is. */
const EXAM = [
  [0.34, 0.46, 0.3],
  [0.62, 0.6, 0.26],
  [0.66, 0.2, 0.42],
] as const;
/** The clock is drawn on this canvas; the hour goes in the middle, AM or PM beside it. */
const CLOCK = { w: 2560, h: 720 };

// A film holds three pictures: the scene on top, then its depth and the cut-out of its subject side by side, half as large.
const FILM = /* glsl */ `
vec4 film(sampler2D t, vec2 uv) { return texture(t, vec2(clamp(uv.x, .002, .998), clamp(uv.y, .003, .997) * .66667 + .33333)); }
float depthOf(sampler2D t, vec2 uv) { return texture(t, vec2(clamp(uv.x, .004, .996) * .5, clamp(uv.y, .006, .994) * .33333)).r; }
float cutOf(sampler2D t, vec2 uv) { return texture(t, vec2(clamp(uv.x, .004, .996) * .5 + .5, clamp(uv.y, .006, .994) * .33333)).r; }
`;
const HEAD = /* glsl */ `precision highp float; precision highp sampler2D;`;
const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const RELIEF_VERT = /* glsl */ `${HEAD}
in vec3 position; in vec2 uv;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform sampler2D tFilm;
uniform vec2 uSize, uShift;
uniform float uRelief;
out vec2 vUv; out float vDepth;
${FILM}
void main() {
  vUv = uv;
  // The nearest depth around each point, so her outline moves with her and only the dark room beside it stretches.
  vDepth = max(depthOf(tFilm, uv), max(max(depthOf(tFilm, uv + vec2(.012, 0.)), depthOf(tFilm, uv - vec2(.012, 0.))), max(depthOf(tFilm, uv + vec2(0., .022)), depthOf(tFilm, uv - vec2(0., .022)))));
  vec3 p = vec3((uv - .5) * uSize + uShift, (vDepth - .5) * uRelief);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;

const RELIEF_FRAG = /* glsl */ `${HEAD}
in vec2 vUv; in float vDepth; out vec4 color;
uniform sampler2D tFilm;
uniform vec3 uDeep, uGlow, uAlert;
uniform vec4 uLamp;
uniform float uCutOnly, uShow, uDim, uAlarm, uTime, uTop;
${FILM}${NOISE}
void main() {
  float cut = cutOf(tFilm, vUv);
  // The cut-out lies a little inside her coat, so nothing of the room shows against the numerals.
  if (uCutOnly > .5 && cut < .2) discard;
  vec3 c = film(tFilm, vUv).rgb;
  // The scene breaks up cell by cell while its points take over.
  float cell = hash(floor(vUv * vec2(${COLS}., ${ROWS}.)));
  if (cell > uShow) discard;
  float d = depthOf(tFilm, vUv);
  // An exam lamp: a soft pool of light on the part of the dog the question is about, falling off faster on what lies further back.
  if (uLamp.w > 0.) {
    vec2 q = (vUv - uLamp.xy) * vec2(${ASPECT.toFixed(4)}, 1.) / uLamp.z;
    float pool = exp(-dot(q, q) * mix(1.7, 1., cut));
    vec3 lit = c * (.2 + pool * vec3(1.16, 1.12, 1.08) * mix(.55, 1., cut)) + uGlow * pool * pool * cut * .035;
    c = mix(c, lit, uLamp.w);
  }
  // A yes: the lamp goes out and a red light comes in from the side, as from a car at the door.
  float grey = dot(c, vec3(.3, .59, .11));
  float side = smoothstep(.3, 1.02, vUv.x + (d - .5) * .22);
  c = mix(c, grey * mix(vec3(.3), uDeep * 3., .5) * .55 + uAlert * pow(grey, .75) * side * 1.7, uAlarm);
  c = mix(uDeep * .45, c, uDim);
  // The top of the frame sinks into the night, so a tall window never shows an edge.
  c = mix(c, uDeep * .62, smoothstep(1. - uTop, 1., vUv.y) * step(.001, uTop) * (1. - cut));
  c += (hash(floor(gl_FragCoord.xy) * .37 + fract(uTime) * 7.) - .5) * .016;
  color = vec4(c, uCutOnly > .5 ? smoothstep(.2, .8, cut) : 1.);
}`;

const POINT_VERT = /* glsl */ `${HEAD}
in vec2 aCell; in vec4 aRand; in vec3 aMap;
uniform mat4 projectionMatrix, modelViewMatrix;
uniform sampler2D tA, tB;
uniform vec4 uSizeA, uSizeB;
uniform vec3 uFit;
uniform vec2 uHere;
uniform float uReliefA, uReliefB, uTravel, uTime, uPixel, uTilt, uReveal, uGrow, uMap;
uniform float uStop[3];
uniform float uStopOn[3];
uniform vec3 uMint, uLine, uGlow;
out vec4 vColor;
${FILM}
vec3 tip(vec3 p, float a) { float s = sin(a), c = cos(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 spot(sampler2D t, vec4 size, float relief) { return vec3((aCell - .5) * size.xy + size.zw, (depthOf(t, aCell) - .5) * relief); }
void main() {
  vec3 p; float size, bright = 1.;
  if (uMap > .5) {
    float on = 0., open = step(1., aMap.z / 100.);
    float code = mod(aMap.z, 100.);
    for (int i = 0; i < 3; i++) on += uStopOn[i] * step(abs(code - uStop[i]), .5);
    // The country rises as a ripple that starts where the dog is.
    float far = distance(aMap.xy, uHere) * .32 + aRand.z * .05;
    float up = smoothstep(far, far + .28, uGrow * 1.3);
    float crest = up * (1. - up) * 4.;
    float wave = sin(aMap.x * 9. + uTime * .9) * sin(aMap.y * 7. - uTime * .6) * .012;
    p = tip(vec3(aMap.xy * uFit.z + uFit.xy, wave + aRand.x * .02 + on * (.1 + aRand.y * .16) - (1. - up) * .4 + crest * .22), -uTilt);
    vColor = vec4(mix(mix(uLine, uMint, open * .75 + aRand.w * .12), uGlow, max(on, crest * .7)), up);
    vColor.rgb *= mix(.55 + aRand.z * .5, 1.05, on);
    size = mix(.72, 1.05, on);
  } else {
    // The lights of the town whirl together and close on one dog.
    vec3 a = spot(tA, uSizeA, uReliefA), b = spot(tB, uSizeB, uReliefB);
    float late = aRand.x * .3 + length(aCell - .5) * .3;
    float k = smoothstep(late, late + .5, uTravel);
    float arc = sin(3.14159 * k);
    float w = arc * (1.9 + aRand.z * 1.6);
    p = mix(a, b, k);
    p.xy = mat2(cos(w), sin(w), -sin(w), cos(w)) * p.xy * (1. + arc * (.25 + aRand.w * .8));
    p.z += arc * (aRand.z - .3) * 1.9;
    vColor = vec4(mix(film(tA, aCell).rgb, film(tB, aCell).rgb, smoothstep(.25, .8, k)) * (1. + arc * .35), 1.);
    size = 1. + arc * (aRand.w * 1.5 - .35);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  vColor.a *= clamp(-mv.z * 1.6, 0., 1.) * uReveal;
  gl_PointSize = min(uPixel * size / max(-mv.z, .2), 20.);
}`;
const POINT_FRAG = /* glsl */ `${HEAD}
in vec4 vColor; out vec4 color;
uniform float uRound;
void main() {
  vec2 q = gl_PointCoord - .5;
  float r = max(length(q), max(abs(q.x), abs(q.y)) * (1. - uRound));
  if (r > .5 || vColor.a < .01) discard;
  color = vec4(vColor.rgb, vColor.a);
}`;

const FLAT_VERT = /* glsl */ `${HEAD}
in vec3 position; in vec2 uv; out vec2 vUv; uniform vec4 uRect;
void main() { vUv = uv; gl_Position = vec4(uRect.xy + (uv - .5) * uRect.zw, 0., 1.); }`;
/** The filmed dog shrinks from the whole screen into the owner's side of the call. */
const WINDOW_FRAG = /* glsl */ `${HEAD}
in vec2 vUv; out vec4 color;
uniform sampler2D tFilm; uniform vec2 uPixels, uCrop, uFocus; uniform float uRadius, uShow;
${FILM}
void main() {
  vec2 q = abs((vUv - .5) * uPixels) - uPixels * .5 + uRadius;
  float edge = length(max(q, 0.)) - uRadius;
  vec2 uv = uFocus + (vUv - uFocus) * uCrop;
  color = vec4(film(tFilm, uv).rgb * 1.08, (1. - smoothstep(-1., 0., edge)) * uShow);
}`;
/** The clock. Going into the town its numerals are cut out: `tNext` shows through them, with the light left on their rim. */
const TEXT_FRAG = /* glsl */ `${HEAD}
in vec2 vUv; out vec4 color; uniform sampler2D tText, tNext; uniform vec3 uInk; uniform vec2 uPixels; uniform float uShow, uShade, uOpen;
void main() {
  float a = texture(tText, vUv).a;
  // A sign lit from inside, a little weaker at its foot.
  vec3 c = uInk * mix(uShade, 1., smoothstep(.12, .85, vUv.y));
  if (uOpen > 0.) {
    float w = max(fwidth(a), .004);
    c = mix(c, texture(tNext, gl_FragCoord.xy / uPixels).rgb + uInk * (1. - smoothstep(.5, 1., a)), uOpen);
    a = smoothstep(.5 - w, .5 + w, a);
  }
  if (a < .01) discard;
  color = vec4(c, a * uShow);
}`;
const TEXT_VERT = /* glsl */ `${HEAD}
in vec3 position; in vec2 uv; out vec2 vUv; uniform mat4 projectionMatrix, modelViewMatrix;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
/** A sheet that lies rolled up at the top of its place and unrolls down onto the desk. */
const SCROLL_VERT = /* glsl */ `${HEAD}
in vec2 uv; uniform mat4 projectionMatrix, modelViewMatrix; uniform vec4 uSheet; uniform float uOpen;
out vec3 vNormal; out float vLie;
void main() {
  float down = (1. - uv.y) * uSheet.w, laid = uOpen * uSheet.w, r = mix(.085, .03, uOpen);
  float turn = max(0., down - laid) / r, rr = r * (1. - min(turn * .012, .5));
  vec3 p = vec3(uSheet.x + (uv.x - .5) * uSheet.z, uSheet.y + uSheet.w * .5 - min(down, laid) - rr * sin(turn), r - rr * cos(turn));
  vNormal = vec3(0., sin(turn), cos(turn));
  vLie = turn > 0. ? 9. : (laid - down) / r;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const SCROLL_FRAG = /* glsl */ `${HEAD}
in vec3 vNormal; in float vLie; out vec4 color; uniform vec3 uPaper, uDeep; uniform float uShow, uTall;
void main() {
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  float light = .51 + .6 * max(0., dot(n, normalize(vec3(0., .55, .83))));
  light *= 1. - .45 * uTall * exp(-vLie * .9);
  color = vec4(mix(uDeep, uPaper, min(1., light)), uShow);
}`;
/** The wall behind the desk: a viewer whose panels move with the timeline, two entries to a panel (`uHang`: the first entry's edge, and a panel's width). Unlit glass at night; in the morning the tubes strike one panel after another, and the film on it can be read. */
const BACK_FRAG = /* glsl */ `${HEAD}
in vec2 vUv; out vec4 color;
uniform sampler2D tXray;
uniform vec3 uDeep, uPaper, uGlow, uGround; uniform vec4 uFilm; uniform vec2 uHang; uniform float uDay, uLamp, uSigned, uRise, uTime, uAspect;
${NOISE}
float box(vec2 p, vec2 half_, float r) { vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
/** A tube striking: two short pulses, then steady. */
float strike(float t) { return max(smoothstep(.55, .8, t), .55 * smoothstep(.05, .1, t) * (1. - smoothstep(.16, .24, t)) + .75 * smoothstep(.32, .37, t) * (1. - smoothstep(.42, .5, t))); }
void main() {
  vec2 p = vec2((vUv.x - .5) * uAspect, vUv.y - .5);
  vec3 desk = uDeep * mix(1., .55, vUv.y);
  float d2 = dot(p - vec2(0., .02), p - vec2(0., .02));
  desk += uDeep * (uLamp * .5 * exp(-d2 * 3.2) + uSigned * 1.1 * exp(-d2 * 2.1));
  // The wall slides down into view as the letter leaves upwards.
  vec2 w = vec2((vUv.x - uHang.x) / uHang.y, (vUv.y - (1. - uRise) * 1.25) * 2.);
  vec2 cell = floor(w), f = fract(w) - .5;
  vec2 size = vec2(uAspect * uHang.y, .5);
  float edge = box(f * size, size * .5 - .006, .012);
  float inside = 1. - smoothstep(-.0015, .0015, edge);
  float turn = hash(cell + 3.7) * .5 + cell.x * .06;
  float on = strike(clamp((uDay - turn * .55) / .42, 0., 1.));
  // The panel behind the heading comes on in one go, just as the page turns its words dark (data-day in story.ts).
  if (cell.x == -1. && cell.y == 0.) on = smoothstep(.77, .81, uDay);
  // Two tubes behind each sheet of milk glass.
  float tubes = exp(-pow((abs(f.y) - .24) * 5.5, 2.));
  float fall = smoothstep(.0, .16, -edge);
  vec3 lit = mix(uGround * .95, uPaper, clamp(tubes * .7 + .35, 0., 1.) * mix(.55, 1., fall));
  vec3 glass = uDeep * (1.5 + .8 * vUv.y) + uGlow * .035 * smoothstep(.3, -.4, f.x + f.y);
  vec3 wall = mix(mix(uDeep * .5, uGround * .82, smoothstep(.3, .9, uDay)), mix(glass, lit, on), inside);
  // The film: bones let the light through.
  vec2 q = (vUv - uFilm.xy) / uFilm.zw;
  float film = 1. - smoothstep(-.001, .001, box((q) * uFilm.zw * vec2(uAspect, 1.), uFilm.zw * vec2(uAspect, 1.) * .5, .012));
  if (film > 0. && uFilm.z > 0.) {
    float x = texture(tXray, clamp(q + .5, .002, .998)).r;
    float light = max(on, .06);
    vec3 bone = mix(uDeep * .8, mix(vec3(.2, .46, .38), uPaper, smoothstep(.35, .95, x)), smoothstep(.02, .75, x));
    wall = mix(wall, bone * mix(.3, 1.06, light), film);
    float clip = (1. - smoothstep(-.001, .001, box((vUv - uFilm.xy - vec2(0., uFilm.w * .5)) * vec2(uAspect, 1.), vec2(uFilm.z * uAspect * .5 + .008, .008), .003)));
    wall = mix(wall, mix(uDeep * 2.6, uGround * .62, uDay), clip);
  }
  float above = smoothstep(-.004, .004, w.y);
  vec3 c = mix(desk, wall, above * step(.001, uRise));
  c += (hash(vUv * 900. + fract(uTime)) - .5) * .014;
  color = vec4(c, 1.);
}`;

const uniforms = <T extends Record<string, unknown>>(values: T) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }])) as { [K in keyof T]: { value: T[K] } };

/** The clock is type standing inside the scene. Redrawn only when its minute changes. */
function createClock() {
  const canvas = document.createElement("canvas");
  canvas.width = CLOCK.w;
  canvas.height = CLOCK.h;
  const ctx = canvas.getContext("2d");
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  let shown = "";
  const stem = new Vector2();
  return {
    texture,
    /** The middle of the "1" in 9:12, from the middle of the canvas: the way into the town. */
    stem,
    draw(minutes: number) {
      const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
      const text = `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")}`;
      if (!ctx || text === shown) return;
      shown = text;
      ctx.clearRect(0, 0, CLOCK.w, CLOCK.h);
      ctx.fillStyle = token("--brand-paper");
      ctx.font = `600 expanded 720px ${token("--font-mona")}, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.letterSpacing = "-22px";
      const wide = (part: string) => ctx.measureText(part).width;
      const left = (CLOCK.w - wide(text)) / 2;
      ctx.fillText(text, left, 600);
      // Read the stem off the drawn numeral, half-way up: the "1" has a flag, so its box is no guide.
      const from = Math.round(left + wide(text.slice(0, text.indexOf("1"))));
      const strip = ctx.getImageData(from, 350, Math.ceil(wide("1")), 1).data;
      const inked = [...strip.keys()].filter((i) => i % 4 === 3 && (strip[i] ?? 0) > 128).map((i) => (i - 3) / 4);
      stem.set((from + ((inked[0] ?? 0) + (inked.at(-1) ?? 0)) / 2) / CLOCK.w - 0.5, (0.5 - 350 / CLOCK.h) * (CLOCK.h / CLOCK.w));
      const end = left + wide(text) + 44;
      ctx.font = `600 expanded 132px ${token("--font-mona")}, sans-serif`;
      ctx.letterSpacing = "0px";
      ctx.fillText(m < 720 ? "AM" : "PM", end, 600);
      texture.needsUpdate = true;
    },
  };
}

async function loadBitmap(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  // Decoded off the main thread, already the right way up for WebGL.
  const texture = new Texture(await createImageBitmap(await response.blob(), { imageOrientation: "flipY", colorSpaceConversion: "none" }));
  texture.flipY = false;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** Every point gets a home in one of the states, so any scene can settle into the map. */
async function scatterOnMap(count: number, random: () => number) {
  const texture = await loadBitmap("/media/states.png");
  const image = texture.image as ImageBitmap;
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No 2D canvas");
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const land: number[] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i]) land.push(i / 4);
  const out = new Float32Array(count * 3);
  const step = land.length / count;
  for (let i = 0; i < count; i++) {
    const cell = land[Math.floor((i + random()) * step) % land.length] ?? 0;
    const code = Math.round((data[cell * 4] ?? 0) / 4);
    const [x, y] = mapPoint(((cell % canvas.width) + random()) / canvas.width, 1 - (Math.floor(cell / canvas.width) + random()) / canvas.height);
    out.set([x, y, code + (ALLOWED.includes(code) ? 100 : 0)], i * 3);
  }
  return out;
}
/** From the map picture, measured from the left and the top, to the stage. */
const mapPoint = (x: number, y: number): [number, number] => [(x - 0.47) * 3.5, (0.5 - y) * 3.5 * (640 / 1024)];

export async function createStage(host: HTMLElement, sources: ShotSource[], papers: Paper[]) {
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.autoClear = false;
  // The shade the hero picture sinks into at its top edge.
  renderer.setClearColor(raw("--brand-deep").multiplyScalar(0.62).convertSRGBToLinear(), 1);
  host.append(renderer.domElement);
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 30);

  const colors = {
    uDeep: raw("--brand-deep"), uPaper: raw("--brand-paper"), uGlow: raw("--brand-highlight"), uGround: raw("--brand-ground"),
    uMint: raw("--brand-highlight").lerp(raw("--brand-paper"), 0.35), uLine: raw("--brand-primary").lerp(raw("--brand-paper"), 0.12), uAlert: raw("--brand-danger"),
    // The letter before it is signed: film with no light behind it (--unlit in global.css).
    uUnlit: raw("--brand-highlight").lerp(raw("--brand-deep"), 0.45),
  };
  const pick = <K extends keyof typeof colors>(...names: K[]) => Object.fromEntries(names.map((n) => [n, colors[n]])) as Pick<typeof colors, K>;
  const blank = new CanvasTexture(document.createElement("canvas"));

  // The films start as their first frame and become video once it can play.
  const films = sources.map((source) => ({ source, still: null as Texture | null, moving: null as VideoTexture | null, video: null as HTMLVideoElement | null, asked: null as Promise<void> | null }));
  const loadStill = (film: (typeof films)[number]) =>
    (film.asked ??= (async () => {
      if (!film.source.file) return;
      film.still = await loadBitmap(`/media/${film.source.file}.jpg`);
      renderer.initTexture(film.still);
    })());
  const load = async (film: (typeof films)[number]) => {
    const { file, scrub } = film.source;
    await loadStill(film);
    if (film.video || !file) return;
    const video = document.createElement("video");
    Object.assign(video, { muted: true, loop: true, playsInline: true, preload: "auto", src: `/media/${file}.mp4` });
    video.addEventListener(scrub ? "loadeddata" : "playing", () => {
      film.moving ??= new VideoTexture(video);
      film.moving.minFilter = LinearFilter;
      film.moving.generateMipmaps = false;
    }, { once: true });
    film.video = video;
    video.load();
  };
  const textureOf = (i: number) => films[i]?.moving ?? films[i]?.still ?? blank;

  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const count = COLS * ROWS;
  const cells = new Float32Array(count * 2);
  const rand = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    cells.set([((i % COLS) + 0.5) / COLS, (Math.floor(i / COLS) + 0.5) / ROWS], i * 2);
    rand.set([random(), random(), random(), random()], i * 4);
  }
  const [mapHomes, xray] = await Promise.all([scatterOnMap(count, random), loadBitmap("/media/xray.jpg"), load(films[0]!)]);

  const relief = (cutOnly: boolean) =>
    new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: RELIEF_VERT, fragmentShader: RELIEF_FRAG, transparent: true,
      uniforms: uniforms({
        tFilm: blank as Texture, uSize: new Vector2(), uShift: new Vector2(), uRelief: 0, uCutOnly: cutOnly ? 1 : 0, uShow: 1, uDim: 1, uLamp: new Vector4(0, 0, 0, 0), uAlarm: 0, uTime: 0, uTop: 0,
        ...pick("uDeep", "uGlow", "uAlert"),
      }),
    });
  const sceneMaterial = relief(false);
  const cutMaterial = relief(true);
  const sheetGeometry = new PlaneGeometry(1, 1, 320, 168);
  const pointMaterial = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, transparent: true,
    uniforms: uniforms({
      tA: blank as Texture, tB: blank as Texture, uSizeA: new Vector4(), uSizeB: new Vector4(), uFit: new Vector3(0, 0, 1), uHere: new Vector2(...mapPoint(...STOPS[0].at)), uReliefA: 0, uReliefB: 0,
      uTravel: 0, uTime: 0, uPixel: 1, uTilt: MAP_TILT, uReveal: 1, uGrow: 1, uMap: 0, uRound: 0,
      uStop: STOPS.map((s) => s.fips), uStopOn: [0, 0, 0],
      ...pick("uMint", "uLine", "uGlow"),
    }),
  });
  const cloudOfPoints = new BufferGeometry();
  cloudOfPoints.setAttribute("position", new BufferAttribute(mapHomes, 3));
  cloudOfPoints.setAttribute("aCell", new BufferAttribute(cells, 2));
  cloudOfPoints.setAttribute("aRand", new BufferAttribute(rand, 4));
  cloudOfPoints.setAttribute("aMap", new BufferAttribute(mapHomes, 3));

  const clock = createClock();
  // The town is drawn here first while it is only seen through the numerals.
  const next = new WebGLRenderTarget(1, 1);
  const clockMaterial = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: TEXT_VERT, fragmentShader: TEXT_FRAG, transparent: true, depthTest: false, depthWrite: false,
    uniforms: uniforms({ tText: clock.texture, tNext: next.texture, uPixels: new Vector2(1, 1), uInk: colors.uGlow, uShow: 1, uShade: 0.84, uOpen: 0 }),
  });
  const windowMaterial = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: FLAT_VERT, fragmentShader: WINDOW_FRAG, transparent: true, depthTest: false, depthWrite: false,
    uniforms: uniforms({ tFilm: blank as Texture, uRect: new Vector4(0, 0, 2, 2), uPixels: new Vector2(1, 1), uCrop: new Vector2(1, 1), uFocus: new Vector2(0.5, 0.5), uRadius: 0, uShow: 1 }),
  });
  const backMaterial = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: FLAT_VERT, fragmentShader: BACK_FRAG, transparent: true, depthTest: false, depthWrite: false,
    uniforms: uniforms({ uRect: new Vector4(0, 0, 2, 2), uDay: 0, uLamp: 0, uSigned: 0, uRise: 0, uTime: 0, uAspect: 1, uHang: new Vector2(0, 1), tXray: xray, uFilm: new Vector4(0, 0, 0, 0), ...pick("uDeep", "uPaper", "uGlow", "uGround") }),
  });

  const scrollMaterial = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: SCROLL_VERT, fragmentShader: SCROLL_FRAG, transparent: true, side: DoubleSide,
    uniforms: uniforms({ uSheet: new Vector4(0, 0, 1, 1), uOpen: 0, uShow: 1, uTall: 1, uPaper: colors.uUnlit, ...pick("uDeep") }),
  });

  const only = (mesh: Mesh | Points) => {
    mesh.frustumCulled = false;
    const scene = new Scene();
    scene.add(mesh);
    return scene;
  };
  const sceneMesh = new Mesh(sheetGeometry, sceneMaterial);
  const cutMesh = new Mesh(sheetGeometry, cutMaterial);
  const sceneScene = only(sceneMesh);
  const cutScene = only(cutMesh);
  const pointScene = only(new Points(cloudOfPoints, pointMaterial));
  const clockMesh = new Mesh(new PlaneGeometry(1, CLOCK.h / CLOCK.w), clockMaterial);
  const clockScene = only(clockMesh);
  const windowScene = only(new Mesh(new PlaneGeometry(1, 1), windowMaterial));
  const backScene = only(new Mesh(new PlaneGeometry(1, 1), backMaterial));
  const scrollScene = only(new Mesh(new PlaneGeometry(1, 1, 1, 260), scrollMaterial));
  // Looks straight on, so the sheet lands exactly on the page's own letter.
  const desk = new PerspectiveCamera(FOV, 1, 0.05, 30);
  desk.position.z = DISTANCE;
  const sheets = createPapers(papers, xray.image as ImageBitmap);

  let ratio = Math.min(devicePixelRatio, 1.5);
  let width = 1;
  let height = 1;
  const resize = () => {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height);
    camera.aspect = desk.aspect = sheets.camera.aspect = backMaterial.uniforms.uAspect!.value = width / height;
    // The map keeps to the right and below its heading, whatever the shape of the window.
    pointMaterial.uniforms.uFit!.value.set(0.13 * camera.aspect, -0.26, 0.47 * camera.aspect);
    renderer.getDrawingBufferSize(clockMaterial.uniforms.uPixels!.value);
    next.setSize(clockMaterial.uniforms.uPixels!.value.x, clockMaterial.uniforms.uPixels!.value.y);
    camera.updateProjectionMatrix();
    desk.updateProjectionMatrix();
    sheets.camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);
  // Draw everything once now, so no shader compiles and no paper uploads while the reader is scrolling.
  for (const scene of [backScene, sceneScene, clockScene, cutScene, pointScene, windowScene, scrollScene]) renderer.render(scene, camera);
  renderer.render(sheets.scene, sheets.camera);
  renderer.initRenderTarget(next);
  renderer.clear();
  // A menu link can fly past every act at once, so the other first frames are fetched as soon as the browser is idle.
  requestIdleCallback(() => films.forEach((film) => loadStill(film).catch((error: unknown) => console.error(error))));

  /** Covers the window with a little to spare, keeping the focus in view. */
  const cover = (source: ShotSource) => {
    const aspect = width / height;
    const h = 2 * Math.max(1, aspect / ASPECT) * 1.14;
    const w = h * ASPECT;
    const room = { x: (w - 2 * aspect) / 2 - 0.05, y: (h - 2) / 2 - 0.05 };
    const x = Math.max(-room.x, Math.min(room.x, (0.5 - source.focus[0]) * w));
    const y = Math.max(-room.y, Math.min(room.y, (0.5 - source.focus[1]) * h));
    return new Vector4(w, h, x, y - (source.drop ?? 0));
  };

  /** The clock strikes like a tube when the page opens: two short pulses, then steady. The room is lit by it. */
  const struck = () => {
    const pulse = (a: number, b: number) => ramp(a, a + 0.02, intro) * (1 - ramp(b, b + 0.05, intro));
    return Math.max(ramp(0.4, 0.6, intro), 0.7 * pulse(0.08, 0.13), 0.85 * pulse(0.24, 0.28));
  };

  const lean = new Vector2();
  const aim = new Vector2();
  addEventListener("pointermove", (e) => aim.set(e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight));
  /** Where the call window, the sheet and the timeline papers sit on screen. The page owns the layout. */
  const slots = { call: { x: 0, y: 0, w: 1, h: 1 } as Rect, sheet: { x: 0, y: 0, w: 1, h: 1 } as Rect, papers: [] as Rect[] };
  const probe = new Vector3();
  let time = 0;
  let slow = 0;
  let intro = 0;

  interface FilmLook {
    show?: number; dim?: number; alarm?: number; top?: number;
    /** The exam lamp: where it points in the picture, how wide, how strong. */
    lamp?: Vector4;
    /** Moves the whole picture: across, up, size, and how far it tips back. */
    at?: { x: number; y: number; scale: number; tip: number };
    /** 1 is the depth the scene was given; 0 is a flat photograph. */
    depth?: number;
    /** Drawn behind the subject and in front of the rest. */
    behind?: () => void;
  }
  const noLamp = new Vector4(0, 0, 0, 0);
  const drawFilm = (i: number, { show = 1, dim = 1, lamp = noLamp, alarm = 0, top = 0, at = { x: 0, y: 0, scale: 1, tip: 0 }, depth = 1, behind }: FilmLook) => {
    const film = films[i];
    if (!film) return;
    const size = cover(film.source);
    for (const m of [sceneMaterial, cutMaterial]) {
      m.uniforms.tFilm!.value = textureOf(i);
      m.uniforms.uSize!.value.set(size.x, size.y);
      m.uniforms.uShift!.value.set(size.z, size.w);
      m.uniforms.uRelief!.value = film.source.relief * depth;
      m.uniforms.uShow!.value = show;
      m.uniforms.uDim!.value = dim;
      m.uniforms.uLamp!.value = lamp;
      m.uniforms.uAlarm!.value = alarm;
      m.uniforms.uTop!.value = top;
      m.uniforms.uTime!.value = time;
    }
    for (const mesh of [sceneMesh, cutMesh]) {
      mesh.position.set(at.x, at.y, 0);
      mesh.scale.setScalar(at.scale);
      mesh.rotation.x = at.tip;
    }
    renderer.render(sceneScene, camera);
    if (behind) {
      behind();
      // Its own depth: where the relief folds over itself at an ear, only the front layer counts.
      renderer.clearDepth();
      renderer.render(cutScene, camera);
    }
  };

  /** The first check: the lamp and the camera go to her belly, her muzzle, her legs, and then step back. */
  const lamp = new Vector4();
  const examine = (near: number) => {
    const [first, second] = [ramp(0.17, 0.25, near), ramp(0.36, 0.44, near)];
    const [belly, muzzle, legs] = EXAM;
    const point = (k: 0 | 1 | 2) => mix(mix(belly[k], muzzle[k], first), legs[k], second);
    return lamp.set(point(0), point(1), point(2), ramp(0.01, 0.07, near) * (1 - ramp(0.53, 0.6, near)));
  };

  /** Where the camera stands in an act: across, up, back, how high it looks, and how far the whole view is moved across and up. */
  type Pose = [number, number, number, number, number, number];
  const pose = (act: number, near: number): Pose => {
    if (act === 0) return [0, 0, DISTANCE + 0.22 * (1 - ramp(0, 1, intro)) - near * 0.75, 0, 0, 0];
    if (act === 1) return [0, near * 0.16, DISTANCE * 0.92 - near * 0.35, -near * 0.06, 0, 0];
    if (act === 2) {
      const { x, y, w: close } = examine(near);
      const zoom = mix(1, 0.72, close);
      const size = cover(sources[2]!);
      const aspect = width / height;
      // The lit spot goes to the open side of the screen, right of the check-in, as far as the picture reaches.
      const reach = (at: number, wide: number, shift: number, half: number) => Math.max(shift - wide / 2 + half, Math.min(shift + wide / 2 - half, at));
      const across = reach((x - 0.5) * size.x + size.z - 0.34 * aspect * zoom, size.x * 0.97, size.z, aspect * zoom);
      const up = reach((y - 0.5) * size.y + size.w, size.y * 0.97, size.w, zoom);
      return [0.05 * near, 0, DISTANCE * zoom, 0, across * close, up * close];
    }
    if (act === 3) return [0, 0, DISTANCE - 0.05 - near * 0.22, 0, 0, 0];
    if (act === 4) return [mix(-0.22, 0.22, near), 0.1, DISTANCE * 0.98, 0, 0, 0];
    return [0, 0, DISTANCE, 0, 0, 0];
  };
  const stand = ([px, py, pz, look, panX, panY]: Pose) => {
    const x = px + lean.x * 0.16;
    const y = py + lean.y * 0.1;
    camera.position.set(x + panX, y + panY, pz);
    camera.lookAt(x * 0.25 + panX, y * 0.25 + look + panY, 0);
  };
  /** A state's middle on the tilted map. */
  const onMap = ([x, y]: readonly [number, number], lift: number) => {
    const fit = pointMaterial.uniforms.uFit!.value;
    const [mx, my] = mapPoint(x, y);
    const up = my * fit.z + fit.y;
    return probe.set(mx * fit.z + fit.x, up * Math.cos(MAP_TILT) + lift * Math.sin(MAP_TILT), -up * Math.sin(MAP_TILT) + lift * Math.cos(MAP_TILT));
  };
  const drawMap = (look: { grow: number; stops: number[]; reveal: number; tilt: number; sink: number }) => {
    const u = pointMaterial.uniforms;
    u.uMap!.value = u.uRound!.value = 1;
    u.uGrow!.value = look.grow;
    u.uStopOn!.value = look.stops;
    u.uReveal!.value = look.reveal;
    u.uTilt!.value = look.tilt;
    pointScene.position.y = look.sink;
    renderer.render(pointScene, camera);
    pointScene.position.y = 0;
  };
  const toRect = (from: Rect, to: Rect, k: number): Rect => ({ x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), w: mix(from.w, to.w, k), h: mix(from.h, to.h, k) });
  /** The dog's side of the call. `k` is 0 when it fills the screen and 1 when it sits in its place. */
  const drawCall = (rect: Rect, k: number, show: number) => {
    const w = windowMaterial.uniforms;
    w.tFilm!.value = textureOf(2);
    w.uRect!.value.set(((rect.x + rect.w / 2) / width) * 2 - 1, 1 - ((rect.y + rect.h / 2) / height) * 2, (rect.w / width) * 2, (rect.h / height) * 2);
    w.uPixels!.value.set(rect.w, rect.h);
    const aspect = rect.w / rect.h;
    const zoom = mix(0.6, 0.66, k);
    w.uCrop!.value.set(Math.min(1, aspect / ASPECT) * zoom, Math.min(1, ASPECT / aspect) * zoom);
    w.uFocus!.value.set(0.6, 0.76);
    w.uRadius!.value = Math.min(k * 6, rect.h / 4);
    w.uShow!.value = show;
    renderer.render(windowScene, camera);
  };

  return {
    slots,
    ready: () => films[0]?.still !== null,
    rest: () => films.forEach(({ video }) => video?.pause()),
    /** Where a spot in a scene is on screen, so the page can pin words to it. Depth is 0 far to 1 near. */
    spot(i: number, x: number, y: number, depth: number): [number, number] {
      const source = sources[i]!;
      if (source.kind === "map") {
        onMap([x, y], 0.2);
      } else {
        const size = cover(source);
        probe.set((x - 0.5) * size.x + size.z, (y - 0.5) * size.y + size.w, (depth - 0.5) * source.relief);
      }
      probe.project(camera);
      return [(probe.x * 0.5 + 0.5) * width, (0.5 - probe.y * 0.5) * height];
    },
    render({ from, to, leg, hold, clock: minutes }: Frame, step: number, frame: number) {
      slow = frame > 0.026 && frame < 0.2 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && ratio > 0.8) {
        // An integrated GPU that cannot keep up gets fewer pixels.
        ratio = ratio > 1 ? 1 : 0.8;
        slow = 0;
        resize();
      }
      time += step;
      intro = Math.min(1, intro + frame / 2.6);
      const h = (i: number) => hold[i] ?? 0;
      const here = sources[to]!;

      films.forEach((film, i) => {
        if ((i >= from && i <= to + 1) || (i === 2 && (to === 3 || to === 4))) load(film).catch((error: unknown) => console.error(error));
        const { video, source } = film;
        if (!video) return;
        const on = i === to || (i === from && leg < (i ? 1 : 0.15)) || (i === 2 && (to === 3 || from === 3));
        if (source.scrub) {
          const wanted = clamp(i === to ? 0.12 + h(i) * 0.86 - (1 - leg) * 0.12 : 0.98) * (video.duration || 0);
          if (on && !video.seeking && Math.abs(video.currentTime - wanted) > 0.03) video.currentTime = wanted;
        } else if (on && step > 0 && video.paused) video.play().catch(() => {});
        else if ((!on || step === 0) && !video.paused) video.pause();
      });

      if (step > 0) lean.lerp(aim, 0.05);
      const near = h(to);
      const moving = from !== to && leg < 1;
      const portal = moving && to === 1;
      const glide = ramp(0, 1, leg);
      const [start, end] = [pose(from, h(from)), pose(to, near)];
      stand(moving && !portal ? (start.map((v, i) => mix(v, end[i] ?? v, glide)) as Pose) : end);

      renderer.clear();
      clockMaterial.uniforms.uOpen!.value = 0;
      if (to === 0 || portal) {
        // Into the town: the camera rises to the clock and goes through the "1", which already shows the lit streets.
        const go = portal ? leg : 0;
        clock.draw(minutes);
        if (portal) {
          stand([end[0], end[1], end[2] * mix(0.68, 1, ramp(0.2, 1, leg)), end[3], 0, 0]);
          renderer.setRenderTarget(next);
          renderer.clear();
          drawFilm(1, {});
          renderer.setRenderTarget(null);
        }
        const size = Math.min(3.1, 1.86 * camera.aspect) * (CLOCK.w / 2048);
        const grown = size * 44 ** (ramp(0.08, 0.8, go) * 0.9 + go * 0.1);
        const centre = ramp(0.05, 0.6, go);
        clockMesh.scale.setScalar(grown);
        clockMesh.position.set(mix(clock.stem.x * size + 0.05, 0, centre) - clock.stem.x * grown, mix(0.42 + clock.stem.y * size, 0, centre) - clock.stem.y * grown, -0.1);
        const light = struck();
        clockMaterial.uniforms.uShow!.value = mix(0.07, 1, light);
        clockMaterial.uniforms.uOpen!.value = ramp(0.06, 0.34, go);
        stand(portal ? start : end);
        drawFilm(0, { top: 0.34, dim: mix(0.34, 1.16, light), at: { x: 0, y: -2.3 * ramp(0.04, 0.75, go), scale: 1, tip: 0 }, behind: () => renderer.render(clockScene, camera) });
        return;
      }

      // Behind the map, the letter and the films: the desk, then the wall of light.
      if (to >= 4) {
        const u = backMaterial.uniforms;
        u.uTime!.value = time;
        u.uDay!.value = to === 6 ? clamp((near - 0.04) / 0.24) : 0;
        u.uSigned!.value = to === 5 ? ramp(0.605, 0.64, near) : to === 6 ? 1 - ramp(0.05, 0.5, leg) : 0;
        const [first, second] = slots.papers;
        if (first && second) {
          const pitch = second.x - first.x;
          u.uHang!.value.set((first.x - (pitch - first.w) / 2) / width, (2 * pitch) / width);
        }
        // Luna's chest film hangs right of the words, and is drawn up out of its clip before the pages land there.
        const tall = Math.min(0.46, (0.5 * camera.aspect) / 1.526);
        u.uFilm!.value.set(0.965 - (tall * 1.526) / camera.aspect / 2, 0.87 - tall / 2 + (1 - (to === 6 ? leg : 0)) * 1.25 + ramp(0.28, 0.44, near) * 0.7, (tall * 1.526) / camera.aspect, tall);
        u.uLamp!.value = to === 4 ? 0.35 * glide : to === 5 ? mix(0.35, 1, glide) : 1 - ramp(0.1, 0.6, leg);
        u.uRise!.value = to === 6 ? leg : 0;
        renderer.render(backScene, camera);
      }

      const u = pointMaterial.uniforms;
      u.uTime!.value = time;
      u.uPixel!.value = ((height * ratio * cover(here).x) / COLS / (2 / DISTANCE)) * 1.12;

      if (to === 2) {
        if (moving) {
          // The lights of the town come loose, whirl, and settle as one dog.
          const dissolve = 1 - ramp(0.03, 0.24, leg);
          const resolve = ramp(0.74, 0.97, leg);
          if (dissolve > 0) drawFilm(1, { show: dissolve });
          if (resolve > 0) drawFilm(2, { show: resolve });
          u.tA!.value = textureOf(1);
          u.tB!.value = textureOf(2);
          u.uSizeA!.value.copy(cover(sources[1]!));
          u.uSizeB!.value.copy(cover(here));
          u.uReliefA!.value = sources[1]!.relief;
          u.uReliefB!.value = here.relief;
          u.uTravel!.value = leg < 0.08 ? 0 : leg;
          u.uMap!.value = 0;
          u.uRound!.value = 0.4;
          u.uReveal!.value = ramp(0.02, 0.1, leg) * (1 - ramp(0.93, 1, leg));
          renderer.render(pointScene, camera);
        } else drawFilm(2, { lamp: examine(near), alarm: ramp(0.63, 0.68, near) * (1 - ramp(0.83, 0.88, near)) });
      } else if (to === 3) {
        // The dog shrinks from the whole screen into her side of the call; behind her is the person on the other end.
        drawFilm(3, { dim: mix(1, 0.62, ramp(0.5, 1, leg)) });
        const k = ramp(0.12, 0.9, leg);
        drawCall(toRect({ x: 0, y: 0, w: width, h: height }, slots.call, k), k, moving ? ramp(0, 0.05, leg) : 1);
      } else if (to === 4) {
        const stop = near * 3.3;
        const stops = STOPS.map((_, i) => (i ? ramp(i + 0.05, i + 0.3, stop) : ramp(0.55, 0.95, leg)) * (i < 2 ? 1 - ramp(i + 0.95, i + 1.15, stop) : 1));
        drawMap({ grow: moving ? ramp(0.18, 1, leg) : 1, stops, reveal: 1, tilt: MAP_TILT, sink: 0 });
        if (moving && leg < 0.6) {
          // Pull back until both sides of the call are one point on the map: the state they are in.
          renderer.clearDepth();
          const k = ramp(0.02, 0.62, leg);
          const small = 0.012 ** k;
          const place = onMap(STOPS[0].at, 0.05);
          const [x, y] = [place.x, place.y];
          drawFilm(3, { dim: 0.62, depth: 1 - ramp(0, 0.12, leg), at: { x: x * (1 - small), y: y * (1 - small), scale: small, tip: -MAP_TILT * k } });
          place.project(camera);
          const point = { x: (place.x * 0.5 + 0.5) * width, y: (0.5 - place.y * 0.5) * height, w: 1, h: 0.625 };
          drawCall(toRect(point, slots.call, small), 1, 1);
        }
      } else if (to === 5 && moving) {
        // The map drops flat and sinks into the dark while the letter unrolls over it.
        if (leg < 0.8) drawMap({ grow: 1, stops: [0, 0, 1], reveal: 1 - ramp(0.1, 0.6, leg), tilt: mix(MAP_TILT, 1.42, ramp(0, 0.75, leg)), sink: -0.55 * ramp(0, 0.8, leg) });
        renderer.clearDepth();
        const { sheet } = slots;
        const open = unrolled(leg);
        const w = scrollMaterial.uniforms;
        w.uSheet!.value.set(((sheet.x + sheet.w / 2) / width - 0.5) * 2 * camera.aspect, (0.5 - (sheet.y + sheet.h / 2) / height) * 2, (sheet.w / height) * 2, (sheet.h / height) * 2);
        w.uOpen!.value = open;
        w.uTall!.value = 1 - ramp(0.8, 1, open);
        w.uShow!.value = ramp(0.12, 0.2, leg);
        renderer.render(scrollScene, desk);
      } else if (to === 6) {
        // The page lifts its signed letter off the desk; the wall comes down behind it, and its lights strike.
        const arrive = ramp(0.35, 0.95, leg);
        renderer.clearDepth();
        sheets.update(near, arrive, time, slots.papers, width, height);
        sheets.camera.rotation.set(lean.y * 0.03, -lean.x * 0.05, 0);
        renderer.render(sheets.scene, sheets.camera);
      } else if (to === 1) drawFilm(1, {});
    },
  };
}
