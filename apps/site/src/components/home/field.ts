/**
 * The home page's landscape of dots, drawn with WebGL: hills that flatten into
 * a chart's placeholder as the page scrolls. There a real ChartLoader takes over.
 */
import { calm } from '../live/loads';

const COLUMNS = 160;
const ROWS = 72;
const SAMPLES = 32;

const vertex = `#version 300 es
precision highp float;
uniform float time, progress, aspect, ratio, sink;
uniform vec2 pointer;
uniform vec4 box;
uniform float series[${SAMPLES}];
uniform vec3 mark, glow;
out vec4 colour;

float chart(float u) {
  float x = u * ${SAMPLES - 1}.;
  int i = int(min(floor(x), ${SAMPLES - 2}.));
  return mix(series[i], series[i + 1], x - float(i));
}
void main() {
  int c = gl_VertexID % ${COLUMNS}, r = gl_VertexID / ${COLUMNS};
  float u = float(c) / ${COLUMNS - 1}., v = float(r) / ${ROWS - 1}.;
  // The hills: rows run away from the viewer, and rise with distance.
  float z = 1.1 + pow(v, 1.35) * 11.;
  float x = (u - .5) * (2.2 + z * 3.1) * clamp(aspect / 1.6, .5, 1.25);
  float far = smoothstep(1.2, 6., z);
  float h = far * (.62 * sin(x * .42 + time * .16 + 1.)
    + .44 * sin(x * .9 - z * .55 + time * .22)
    + .3 * sin(x * .31 + z * .9 - time * .13))
    + far * .55 * max(0., x * .16)
    + .05 * sin(x * 3. + z * 4. + time * .8);
  vec2 hill = vec2(x * 1.35 / (z * aspect), (h - 1.75 + z * .1) * 1.35 / z - sink);
  vec2 away = (hill - pointer) * vec2(aspect, 1.);
  float near = exp(-dot(away, away) * 16.);
  hill.y += near * .05;
  // The chart: the same dots in a grid under its line.
  float s = clamp((progress - .02 - u * .14) / .34, 0., 1.);
  s = s < .5 ? 4. * s * s * s : 1. - pow(-2. * s + 2., 3.) / 2.;
  float level = chart(u);
  vec2 grid = vec2(box.x + u * box.z, box.y + v * box.w);
  float on = smoothstep(.035, .0, abs(v - level));
  float under = step(v, level + .012);
  float keep = float((c % 2 == 0) && (r % 2 == 0));
  float crest = clamp(smoothstep(.15, 1.25, h) + near * .9, 0., 1.);
  float asHill = mix(.2, 1., crest)
    * smoothstep(12.2, 8.5, z) * smoothstep(1.1, 1.7, z);
  float asChart = under * keep * mix(.24, .8, on);
  colour = vec4(
    mix(mix(mark, glow, crest), mark, s),
    mix(asHill, asChart, s));
  gl_Position = vec4(mix(hill, grid, s), 0., 1.);
  gl_PointSize = ratio * mix(clamp(9.5 / z + crest * 1.6, 1.5, 8.),
    mix(3.4, 5.2, on), s);
}`;
const fragment = `#version 300 es
precision mediump float;
in vec4 colour;
out vec4 pixel;
void main() {
  float a = smoothstep(.5, .4, length(gl_PointCoord - .5)) * colour.a;
  if (a < .01) discard;
  pixel = vec4(colour.rgb * a, a);
}`;

function compile(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** A CSS colour as three numbers from 0 to 1. */
function channels(colour: string): [number, number, number] {
  const probe = document
    .createElement('canvas')
    .getContext('2d', { willReadFrequently: true });
  if (!probe) return [0.5, 0.5, 0.5];
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

/**
 * Where the ChartLoader's waiting line comes to rest, from 0 at the bottom to
 * 1 at the top, so the dots land on the placeholder and not on the answer.
 */
const resting = (u: number) =>
  // The runtime's still picture (its chart-math.ts, at time zero).
  1 -
  0.92 *
    (0.5 +
      0.2 * Math.sin(2.2 * Math.PI * u) +
      0.07 * Math.sin(5.8 * Math.PI * u));

/** How high the hills reach at most: 0 is the middle of the canvas, 1 its top. */
const CREST = 0.16;

/** How long the hills keep drifting on their own, and how long they ease out. */
const REST = 4000;
const EASE = 2000;

/**
 * Draws the field on `canvas`. `progress` runs from hills (0) to a chart in
 * the box of `chart` (0.5 and later). On an upright screen the hills start
 * under `copy`, which is as wide as the screen there. The hills drift for four seconds after
 * the last scroll or pointer move, then rest and draw nothing. Returns null
 * without WebGL.
 */
export function drawField(
  canvas: HTMLCanvasElement,
  chart: HTMLElement,
  copy: HTMLElement,
  progress: () => number,
): (() => void) | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  const program = gl && compile(gl);
  if (!gl || !program) return null;
  const off = new AbortController();
  const passive = { passive: true, signal: off.signal };
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    time: at('time'),
    progress: at('progress'),
    aspect: at('aspect'),
    ratio: at('ratio'),
    sink: at('sink'),
    pointer: at('pointer'),
    box: at('box'),
    mark: at('mark'),
    glow: at('glow'),
  };
  // biome-ignore lint/correctness/useHookAtTopLevel: a WebGL call, not a hook
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1fv(
    at('series'),
    Array.from({ length: SAMPLES }, (_, i) => resting(i / (SAMPLES - 1))),
  );

  const still = calm();
  let width = 1;
  let height = 1;
  let frame = 0;
  let visible = true;
  let clock = 6;
  let before = performance.now();
  let awake = before;
  const pointer = [9, 9] as [number, number];
  const target = [9, 9] as [number, number];

  function draw(now: number) {
    if (!gl) return;
    const idle = now - awake;
    const pace = still ? 0 : 1 - Math.min(1, Math.max(0, (idle - REST) / EASE));
    clock += (Math.min(64, now - before) / 1000) * pace;
    before = now;
    for (const i of [0, 1] as const)
      pointer[i] += (target[i] - pointer[i]) * 0.12;
    const p = progress();
    const place = chart.getBoundingClientRect();
    const box = canvas.getBoundingClientRect();
    gl.uniform4f(
      uniforms.box,
      ((place.left - box.left) / width) * 2 - 1,
      1 - ((place.bottom - box.top) / height) * 2,
      (place.width / width) * 2,
      (place.height / height) * 2,
    );
    gl.uniform1f(uniforms.time, clock);
    gl.uniform1f(uniforms.progress, p);
    gl.uniform2f(uniforms.pointer, ...pointer);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, COLUMNS * ROWS);
    frame =
      visible && idle < (still ? 400 : REST + EASE)
        ? requestAnimationFrame(draw)
        : 0;
  }
  function wake() {
    awake = performance.now();
    if (frame || !visible) return;
    before = awake;
    frame = requestAnimationFrame(draw);
  }

  function colours() {
    if (!gl) return;
    const css = getComputedStyle(document.documentElement);
    gl.uniform3f(
      uniforms.mark,
      ...channels(css.getPropertyValue('--dq-muted')),
    );
    gl.uniform3f(
      uniforms.glow,
      ...channels(css.getPropertyValue('--dq-accent')),
    );
    wake();
  }
  const size = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniforms.ratio, ratio);
    gl.uniform1f(uniforms.aspect, width / height);
    const under = 1 - ((copy.offsetTop + copy.offsetHeight) / height) * 2;
    gl.uniform1f(
      uniforms.sink,
      width < height ? Math.max(0, CREST - under) : 0,
    );
    wake();
  });
  size.observe(canvas);
  size.observe(copy);
  const view = new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? true;
    wake();
  });
  view.observe(canvas);
  // The header's theme picker sets data-theme on <html>.
  const theme = new MutationObserver(colours);
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  addEventListener('scroll', wake, passive);
  if (!still)
    addEventListener(
      'pointermove',
      (event) => {
        const box = canvas.getBoundingClientRect();
        target[0] = ((event.clientX - box.left) / width) * 2 - 1;
        target[1] = 1 - ((event.clientY - box.top) / height) * 2;
        wake();
      },
      passive,
    );
  colours();
  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    view.disconnect();
    theme.disconnect();
    off.abort();
  };
}
