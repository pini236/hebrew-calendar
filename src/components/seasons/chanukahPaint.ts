/**
 * The chanukiah on היום, drawn from code in the app's own line: arms cut in three strokes, bowls that are half moons,
 * and a night of engraved lines that thicken where the flames throw their light. The light is a small WebGL shader;
 * everything else is one 2D canvas (and without WebGL the chanukiah simply stands on a flat night).
 */
import { VIEW, bowlX, BOWL_Y, HOLD } from './chanukahScene';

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
const FRAG = `#extension GL_OES_standard_derivatives:enable
precision highp float;varying vec2 v;uniform vec2 view;uniform vec3 f[9],bg,ink;uniform float amb;
void main(){vec2 q=vec2(v.x,1.-v.y)*view;float L=0.;vec2 g=vec2(0.);
  for(int i=0;i<9;i++){vec2 d=q-f[i].xy;float k=f[i].z/(1.+dot(d,d)/900.);L+=k;g+=d*k;}
  float light=1.-exp(-(L*.62+amb));
  float w=(q.y+g.y*.028)/5.2;float s=abs(fract(w)-.5)*2.;float aa=fwidth(w)*1.5;
  float th=1.-light*.86;float k=smoothstep(th-aa*.5,th+aa*.5,s)*smoothstep(.015,.09,light);
  gl_FragColor=vec4(mix(bg,ink,k*(.22+.78*light)),1.);}`;

const rgb = (css: string) => (css.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map((n) => +n / 255);
const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

function glower(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  if (!gl || !gl.getExtension('OES_standard_derivatives')) return null;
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
    const metal = css.color;
    const core = css.getPropertyValue('--ch-core').trim();
    const x = this.art.getContext('2d')!;
    x.setTransform(this.k, 0, 0, this.k, 0, 0);
    x.clearRect(0, 0, VIEW[0], VIEW[1]);
    x.lineCap = 'round';

    // stand and arms: three cut lines each
    x.strokeStyle = metal;
    x.lineWidth = 1.7;
    const cx = VIEW[0] / 2;
    for (const o of [-3.4, 0, 3.4]) {
      x.beginPath();
      for (let j = 0; j < 4; j++) {
        const r = Math.abs(bowlX(j) - cx) + o;
        x.moveTo(cx - r, BOWL_Y + 12);
        x.arc(cx, BOWL_Y + 12, r, Math.PI, 0, true);
      }
      x.moveTo(cx + o, HOLD + 6);
      x.lineTo(cx + o, 250);
      x.stroke();
    }
    x.beginPath();
    for (let j = 0; j < 4; j++) {
      const w = 30 + j * 9;
      x.moveTo(cx - w, 250 + j * 3.6);
      x.lineTo(cx + w, 250 + j * 3.6);
    }
    x.stroke();

    // bowls: half moons, the oil in gold going down with the evening
    for (let i = 0; i < 8; i++) {
      const bx = bowlX(i);
      if (i >= first) {
        x.save();
        x.beginPath();
        x.arc(bx, BOWL_Y, 11, 0, Math.PI);
        x.clip();
        x.fillStyle = gold;
        x.fillRect(bx - 12, BOWL_Y + 9 * burnt, 24, 13);
        x.restore();
      }
      x.beginPath();
      x.arc(bx, BOWL_Y, 11, 0, Math.PI);
      x.closePath();
      x.stroke();
    }
    // the shamash's holder, and the shamash
    x.beginPath();
    x.moveTo(cx - 8, HOLD);
    x.lineTo(cx + 8, HOLD);
    x.lineTo(cx + 4, HOLD + 7);
    x.lineTo(cx - 4, HOLD + 7);
    x.closePath();
    x.stroke();
    x.save();
    x.translate(sx, sy);
    x.rotate(lean);
    x.fillStyle = css.getPropertyValue('--ch-wax').trim();
    x.fillRect(-2.6, -30, 5.2, 30);
    x.restore();
    const wick: [number, number] = [sx + Math.sin(lean) * 31, sy - Math.cos(lean) * 31];

    const flames: number[] = [];
    const flame = (fx: number, fy: number, size: number, seed: number) => {
      const t = still ? 0 : clock;
      const sway = still ? 0 : Math.sin(t * 2.1 + seed * 1.7) * 0.9 + Math.sin(t * 5.3 + seed * 3.1) * 0.5;
      const beat = still ? 1 : 1 + 0.05 * Math.sin(t * 6.7 + seed * 2.3) + 0.04 * Math.sin(t * 11.3 + seed);
      flames.push(fx, fy - 9 * size, size * beat);
      if (size <= 0.01) return;
      const h = 23 * size * beat;
      const w = 5.6 * size;
      const drop = (hh: number, ww: number, c: string) => {
        x.beginPath();
        x.moveTo(fx + sway, fy - hh);
        x.bezierCurveTo(fx + ww * 0.5, fy - hh * 0.62, fx + ww, fy - hh * 0.4, fx + ww * 0.92, fy - ww * 0.7);
        x.bezierCurveTo(fx + ww * 0.7, fy + 1, fx - ww * 0.7, fy + 1, fx - ww * 0.92, fy - ww * 0.7);
        x.bezierCurveTo(fx - ww, fy - hh * 0.4, fx - ww * 0.5, fy - hh * 0.62, fx + sway, fy - hh);
        x.fillStyle = c;
        x.fill();
      };
      drop(h, w, gold);
      drop(h * 0.52, w * 0.52, core);
    };
    const low = 1 - 0.3 * burnt;
    for (let i = 0; i < 8; i++) flame(bowlX(i), BOWL_Y - 1, cups[i] * low, i);
    flame(wick[0], wick[1], shamash * low, 8);

    this.glow?.(flames, rgb(getComputedStyle(this.light2).backgroundColor), rgb(css.outlineColor), 0.1 + 0.16 * (1 - night));
  }
}
