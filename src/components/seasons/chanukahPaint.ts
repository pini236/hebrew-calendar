/**
 * The chanukiah on היום, drawn from code: a brass chanukiah with glasses of oil on a stone sill, at night. What the
 * flames light (the wall, the sill, the brass) grows and fades with them. The wall and the sill are a small WebGL
 * shader; everything else is one 2D canvas (and without WebGL the chanukiah simply stands on a flat night).
 */
import { VIEW, bowlX, BOWL_Y, HOLD, SILL } from './chanukahScene';

export interface StageState {
  /** cups with oil, from the right */
  placed: number;
  /** they are burning */
  lit: boolean;
  /** how much of the oil has gone, 0..1 */
  burnt: number;
  /** 0 by day .. 1 at night */
  night: number;
}

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;uniform vec2 view;uniform vec3 f[9],bg,ink;uniform float amb,sill;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=vec2(v.x,1.-v.y)*view;float near=0.,far=0.;bool top=q.y>sill;
  // on the sill the light is stretched towards the viewer, as on any polished stone
  for(int i=0;i<9;i++){vec2 d=q-f[i].xy;if(top)d=vec2(d.x*1.25,(q.y-sill)*2.6+34.);float r=dot(d,d);
    near+=f[i].z/(1.+r/170.);far+=f[i].z/(1.+r/5200.);}
  float light=1.-exp(-(far*.24+near*.10));
  vec3 night=mix(bg*.52,bg*.86,amb*(1.-.35*v.y));
  if(top)night=mix(bg*.78,bg,clamp((q.y-sill)/(view.y-sill),0.,1.));
  vec3 warm=mix(vec3(.50,.27,.20),ink,smoothstep(.25,1.,light));
  vec3 c=mix(night,warm,light*(top?.80*(1.-smoothstep(sill,view.y,q.y)):.80));
  if(!top)c*=1.-.35*smoothstep(sill-7.,sill,q.y);
  c+=(hash(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(c,1.);}`;

const rgb = (css: string) => (css.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map((n) => +n / 255);
/** brass between unlit and lit: [shade, body, light] */
const BRASS = [
  [[38, 40, 66], [70, 48, 22]],
  [[92, 88, 104], [176, 118, 38]],
  [[150, 150, 170], [255, 218, 134]],
] as const;
const brass = (i: number, k: number) => `rgb(${BRASS[i][0].map((a, n) => Math.round(a + (BRASS[i][1][n] - a) * k)).join(' ')})`;
const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

function glower(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const pr = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(pr, n);
  return (flames: number[], bg: number[], ink: number[], amb: number) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('view'), VIEW[0], VIEW[1]);
    gl.uniform3fv(u('f'), flames);
    gl.uniform3fv(u('bg'), bg);
    gl.uniform3fv(u('ink'), ink);
    gl.uniform1f(u('amb'), amb);
    gl.uniform1f(u('sill'), SILL);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** the lighting, in seconds: the shamash catches, goes from cup to cup, returns */
const CATCH = 0.9;
const MOVE = 0.55;
const TOUCH = 0.45;
const BACK = 0.8;

export class ChanukiahPainter {
  private s: StageState = { placed: 0, lit: false, burnt: 0, night: 1 };
  private glow: ReturnType<typeof glower> = null;
  private start: number | null = null;
  private done: (() => void) | null = null;
  /** the lighting waits to be played: tonight's cups stay dark until the shamash comes */
  private hold = false;
  private k = 1;
  onReady: () => void = () => {};
  readonly ready = true;

  constructor(
    private light2: HTMLCanvasElement,
    private art: HTMLCanvasElement,
  ) {
    try {
      this.glow = glower(light2);
    } catch {
      /* no WebGL: a flat night */
    }
  }
  get animating() {
    return this.start !== null;
  }
  get burningNow() {
    return this.s.lit;
  }
  set(s: StageState) {
    this.s = s;
  }
  wait() {
    this.hold = true;
  }
  light(clock: number, done: () => void) {
    this.hold = false;
    this.start = clock;
    this.done = done;
  }
  lightNow() {
    this.hold = false;
    this.start = null;
    const d = this.done;
    this.done = null;
    d?.();
  }
  resize(w: number, h: number, dpr: number) {
    this.k = (w * dpr) / VIEW[0];
    for (const c of [this.art, this.light2]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
  }

  frame(clock: number, still: boolean) {
    const { placed, burnt, night } = this.s;
    const first = 8 - placed; // the newest: the leftmost of tonight's
    let lit = this.s.lit && !this.hold ? 1 : 0;
    // the shamash: standing in its holder, or on its way
    let sx = VIEW[0] / 2;
    let sy = HOLD;
    let lean = 0;
    let shamash = lit;
    const cups = Array.from({ length: 8 }, (_, i) => (i >= first ? lit : 0));
    if (this.start !== null) {
      const t = clock - this.start;
      const end = CATCH + placed * (MOVE + TOUCH) + BACK;
      shamash = ease(t / CATCH);
      let px = sx;
      let py = sy;
      for (let j = 0; j < placed; j++) {
        const at = CATCH + j * (MOVE + TOUCH);
        const tx = bowlX(first + j) + 13;
        const ty = BOWL_Y + 25;
        const m = ease((t - at) / MOVE);
        if (t >= at) {
          sx = px + (tx - px) * m;
          sy = py + (ty - py) * m - Math.sin(Math.PI * m) * 26;
          lean = -0.42 * (j ? 1 : m);
        }
        cups[first + j] = ease((t - at - MOVE) / TOUCH);
        px = tx;
        py = ty;
      }
      const back = ease((t - (end - BACK)) / BACK);
      if (back > 0) {
        sx = px + (VIEW[0] / 2 - px) * back;
        sy = py + (HOLD - py) * back - Math.sin(Math.PI * back) * 26;
        lean = -0.42 * (1 - back);
      }
      lit = 1;
      if (t >= end) this.lightNow();
    }

    const css = getComputedStyle(this.art);
    const gold = css.getPropertyValue('--ch-gold').trim();
    const core = css.getPropertyValue('--ch-core').trim();
    const x = this.art.getContext('2d')!;
    x.setTransform(this.k, 0, 0, this.k, 0, 0);
    x.clearRect(0, 0, VIEW[0], VIEW[1]);
    x.lineCap = 'round';

    const cx = VIEW[0] / 2;
    // how much of the brass the flames light
    const glow = Math.min(1, (cups.reduce((a, b) => a + b, 0) * 0.12 + shamash * 0.4) * 1.15);
    const [shade, body, shine] = [0, 1, 2].map((i) => brass(i, 0.12 + 0.88 * glow));
    const armY = BOWL_Y + 17;
    const foot = SILL + 5;

    // its shadow on the sill
    const sh = x.createRadialGradient(cx, foot + 1, 4, cx, foot + 1, 78);
    sh.addColorStop(0, 'rgb(4 10 32 / 0.75)');
    sh.addColorStop(1, 'rgb(4 10 32 / 0)');
    x.save();
    x.translate(0, (foot + 1) * 0.9);
    x.scale(1, 0.1);
    x.fillStyle = sh;
    x.fillRect(cx - 80, foot - 80, 160, 160);
    x.restore();

    // the arms and the stem are round rods: a dark edge, the body, the light on the side of the flames
    const rods = (o: number) => {
      x.beginPath();
      for (let j = 0; j < 4; j++) {
        const r = Math.abs(bowlX(j) - cx) - o;
        x.moveTo(cx - r, BOWL_Y + 11);
        x.lineTo(cx - r, armY);
        x.arc(cx, armY, r, Math.PI, 0, true);
        x.lineTo(cx + r, BOWL_Y + 11);
      }
      x.stroke();
    };
    x.lineCap = 'butt';
    for (const [w, c, o] of [
      [7, shade, 0],
      [5, body, 0.5],
      [1.5, shine, 1.5],
    ] as const) {
      x.lineWidth = w;
      x.strokeStyle = c;
      rods(o);
    }
    /** something turned on a lathe: half widths down the axis, lit from a little left of the middle */
    const turned = (ax: number, pts: readonly (readonly [number, number])[]) => {
      const m = Math.max(...pts.map((p) => p[1]));
      const g = x.createLinearGradient(ax - m, 0, ax + m, 0);
      g.addColorStop(0, shade);
      g.addColorStop(0.2, body);
      g.addColorStop(0.4, shine);
      g.addColorStop(0.58, body);
      g.addColorStop(1, shade);
      x.fillStyle = g;
      x.beginPath();
      pts.forEach(([y, w], i) => {
        if (!i) return x.moveTo(ax - w, y);
        const [py, pw] = pts[i - 1];
        x.bezierCurveTo(ax - pw, (py + y) / 2, ax - w, (py + y) / 2, ax - w, y);
      });
      for (let i = pts.length - 1; i >= 0; i--) {
        const [y, w] = pts[i];
        if (i === pts.length - 1) {
          x.quadraticCurveTo(ax, y + w * 0.12, ax + w, y);
          continue;
        }
        const [py, pw] = pts[i + 1];
        x.bezierCurveTo(ax + pw, (py + y) / 2, ax + w, (py + y) / 2, ax + w, y);
      }
      x.closePath();
      x.fill();
    };
    // the stem, a knob where each pair of arms leaves it, and the stepped foot
    turned(cx, [
      [HOLD + 6, 3.4],
      [armY + 30, 3.4],
      [foot - 22, 3.8],
      [foot - 17, 7],
      [foot - 13, 6],
      [foot - 7, 26],
      [foot - 5, 33],
      [foot - 4, 40],
      [foot, 41],
    ]);
    for (let j = 0; j < 4; j++) {
      const y = armY + Math.abs(bowlX(j) - cx);
      turned(cx, [
        [y - 6.5, 3.6],
        [y - 3, 7],
        [y, 8],
        [y + 3, 7],
        [y + 6.5, 3.6],
      ]);
    }

    // eight brass cups, a glass in each; tonight's hold oil, going down with the evening
    for (let i = 0; i < 8; i++) {
      const bx = bowlX(i);
      const full = i >= first;
      const on = cups[i];
      const top = BOWL_Y - 9;
      const bottom = BOWL_Y + 6;
      x.beginPath();
      x.moveTo(bx - 8.5, top);
      x.quadraticCurveTo(bx - 8, bottom, bx - 4, bottom);
      x.lineTo(bx + 4, bottom);
      x.quadraticCurveTo(bx + 8, bottom, bx + 8.5, top);
      x.closePath();
      x.fillStyle = `rgb(214 226 255 / ${0.12 + 0.08 * on})`;
      x.fill();
      if (full) {
        x.save();
        x.clip();
        const y = top + 3.5 + 8 * burnt;
        const oil = x.createLinearGradient(0, y, 0, bottom);
        oil.addColorStop(0, on > 0.02 ? core : gold);
        oil.addColorStop(0.35, gold);
        oil.addColorStop(1, '#a8640f');
        x.globalAlpha = 0.62 + 0.38 * on;
        x.fillStyle = oil;
        x.fillRect(bx - 9, y, 18, 18);
        x.restore();
      }
      x.strokeStyle = `rgb(255 255 255 / ${0.38 + 0.3 * glow})`;
      x.lineWidth = 0.9;
      x.stroke();
      turned(bx, [
        [BOWL_Y + 1, 9.6],
        [BOWL_Y + 3, 9.4],
        [BOWL_Y + 8, 5.4],
        [BOWL_Y + 11, 3.4],
        [BOWL_Y + 13, 5],
        [BOWL_Y + 15, 3.4],
      ]);
    }
    // the shamash's holder, and the shamash
    turned(cx, [
      [HOLD - 1, 8],
      [HOLD + 1, 8],
      [HOLD + 6, 3.6],
      [HOLD + 9, 5.6],
      [HOLD + 12, 3.4],
    ]);
    x.save();
    x.translate(sx, sy);
    x.rotate(lean);
    const wax = x.createLinearGradient(0, -30, 0, 0);
    wax.addColorStop(0, shamash > 0.02 ? core : css.getPropertyValue('--ch-wax').trim());
    wax.addColorStop(0.3, css.getPropertyValue('--ch-wax').trim());
    wax.addColorStop(1, '#b9b3c4');
    x.fillStyle = wax;
    x.beginPath();
    x.roundRect?.(-2.8, -30, 5.6, 30, 1.2);
    if (!x.roundRect) x.rect(-2.8, -30, 5.6, 30);
    x.fill();
    x.restore();
    const wick: [number, number] = [sx + Math.sin(lean) * 31, sy - Math.cos(lean) * 31];

    const flames: number[] = [];
    const flame = (fx: number, fy: number, size: number, seed: number) => {
      const t = still ? 0 : clock;
      const sway = still ? 0 : Math.sin(t * 2.1 + seed * 1.7) * 0.9 + Math.sin(t * 5.3 + seed * 3.1) * 0.5;
      const beat = still ? 1 : 1 + 0.05 * Math.sin(t * 6.7 + seed * 2.3) + 0.04 * Math.sin(t * 11.3 + seed);
      flames.push(fx, fy - 9 * size, size * beat);
      if (size <= 0.01) return;
      const h = 25 * size * beat;
      const w = 5.2 * size;
      const halo = x.createRadialGradient(fx, fy - h * 0.45, 0, fx, fy - h * 0.45, 34 * size);
      halo.addColorStop(0, 'rgb(255 206 110 / 0.42)');
      halo.addColorStop(0.3, 'rgb(255 190 90 / 0.16)');
      halo.addColorStop(0.62, 'rgb(255 184 80 / 0.045)');
      halo.addColorStop(1, 'rgb(255 180 70 / 0)');
      x.fillStyle = halo;
      x.fillRect(fx - 36, fy - h * 0.45 - 36, 72, 72);
      // the wick, then the flame: amber at its edge, almost white inside, blue at its foot
      x.strokeStyle = '#3b2412';
      x.lineWidth = 1.1;
      x.beginPath();
      x.moveTo(fx, fy + 2);
      x.lineTo(fx, fy - 4 * size);
      x.stroke();
      const drop = (hh: number, ww: number, c: string | CanvasGradient) => {
        x.beginPath();
        x.moveTo(fx + sway, fy - hh);
        x.bezierCurveTo(fx + ww * 0.35 + sway * 0.6, fy - hh * 0.68, fx + ww, fy - hh * 0.42, fx + ww * 0.94, fy - hh * 0.2);
        x.bezierCurveTo(fx + ww * 0.8, fy + 1, fx - ww * 0.8, fy + 1, fx - ww * 0.94, fy - hh * 0.2);
        x.bezierCurveTo(fx - ww, fy - hh * 0.42, fx - ww * 0.35 + sway * 0.6, fy - hh * 0.68, fx + sway, fy - hh);
        x.fillStyle = c;
        x.fill();
      };
      const fire = x.createLinearGradient(0, fy, 0, fy - h);
      fire.addColorStop(0, 'rgb(120 130 220 / 0.55)');
      fire.addColorStop(0.16, '#f59a1c');
      fire.addColorStop(0.55, '#ffc53d');
      fire.addColorStop(1, '#ff9d1f');
      drop(h, w, fire);
      const heart = x.createLinearGradient(0, fy, 0, fy - h * 0.72);
      heart.addColorStop(0, 'rgb(255 246 218 / 0)');
      heart.addColorStop(0.3, core);
      heart.addColorStop(1, 'rgb(255 236 170 / 0.9)');
      drop(h * 0.7, w * 0.58, heart);
    };
    const low = 1 - 0.3 * burnt;
    for (let i = 0; i < 8; i++) flame(bowlX(i), BOWL_Y - 6 + 8 * burnt, cups[i] * low, i);
    flame(wick[0], wick[1], shamash * low, 8);

    // the lit wall goes in under the drawing, so the page shows one opaque picture (two see-through layers can tear)
    const ground = getComputedStyle(this.light2).backgroundColor;
    this.glow?.(flames, rgb(ground), rgb(css.outlineColor), 1 - 0.75 * night);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'destination-over';
    if (this.glow) x.drawImage(this.light2, 0, 0);
    x.fillStyle = ground;
    x.fillRect(0, 0, this.art.width, this.art.height);
    x.globalCompositeOperation = 'source-over';
  }
}
