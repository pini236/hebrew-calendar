/**
 * The moon of a day. MoonPhase is a flat disc (calendar cells, the Omer field); MoonEngraving is the large moon behind
 * the date: the real near side (src/assets/moon, built by scripts/moon/build.py), cut in latitude lines that thicken
 * with the light, lit from the sun's true angle. When the day changes the line of light sweeps to its new place.
 */
import { useEffect, useRef } from 'react';
import relief from '../assets/moon/near-side.webp';
import { litPath } from '../lib/moon';

export function MoonPhase({ angle, flipped, className = '' }: { angle: number; flipped?: boolean; className?: string }) {
  return (
    <svg className={`moon ${className}`} viewBox="-1 -1 2 2" aria-hidden="true">
      <circle r="1" className="moon-dark" />
      <path d={litPath(angle)} className="moon-lit" transform={flipped ? 'scale(-1 1)' : undefined} />
    </svg>
  );
}

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const FRAG = `#extension GL_OES_standard_derivatives:enable
precision highp float;varying vec2 v;uniform sampler2D t;uniform float a,px,lines;uniform vec3 lit,dark;uniform vec2 turn;
void main(){
  vec2 q=v*turn*1.004;float r2=dot(q,q),r=sqrt(r2);float edge=smoothstep(1.,1.-px*1.5,r);
  float z=sqrt(max(0.,1.-r2));vec4 s=texture2D(t,q*.5+.5);vec2 b=(s.rg-.5)*2.;
  vec3 n=normalize(vec3(q,z)+vec3(b*1.1,0.));vec3 L=vec3(sin(a),0.,-cos(a));
  float g=dot(vec3(q,z),L),d=dot(n,L);float light=smoothstep(-.02,.42,d)*smoothstep(-.10,.06,g);
  float lum=light*(.18+s.b*1.02);float earth=.10*s.b;
  float lat=asin(clamp(q.y,-1.,1.));float w=lat*lines+(s.b-.6)*1.2+b.y*.55*light;
  float f=abs(fract(w)-.5)*2.;float aa=fwidth(w)*1.6;
  float tone=clamp(pow(lum,.9)*1.06+earth*1.2,0.,1.);float th=1.-tone;
  float k=smoothstep(th-aa*.5,th+aa*.5,f);k=mix(k,tone,smoothstep(.45,1.1,aa));
  gl_FragColor=vec4(mix(dark,lit,k)*edge,edge);
}`;

const rgb = (css: string) => (css.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map((n) => +n / 255);

function engraver(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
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
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  const u = (n: string) => gl.getUniformLocation(pr, n);
  return (angle: number, flipped: boolean) => {
    const css = getComputedStyle(canvas);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(u('a'), (angle * Math.PI) / 180);
    gl.uniform1f(u('px'), 2 / canvas.width);
    // as many cut lines as stay clean at this size
    gl.uniform1f(u('lines'), Math.max(18, Math.min(44, canvas.width / 15)));
    gl.uniform2f(u('turn'), flipped ? -1 : 1, flipped ? -1 : 1);
    gl.uniform3fv(u('lit'), rgb(css.color));
    gl.uniform3fv(u('dark'), rgb(css.outlineColor));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

/** `tone`: anything that changes the colours around the moon (it is drawn again in the new ones) */
export function MoonEngraving({ angle, flipped = false, tone, className = '' }: { angle: number; flipped?: boolean; tone?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useRef<((a: number, f: boolean) => void) | null>(null);
  const shown = useRef(angle);
  const want = useRef({ angle, flipped });
  want.current = { angle, flipped };

  useEffect(() => {
    const canvas = ref.current!;
    const image = new Image();
    let live = true;
    const size = () => {
      const w = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (w && canvas.width !== w) canvas.width = canvas.height = w;
      draw.current?.(shown.current, want.current.flipped);
    };
    const ro = new ResizeObserver(size);
    image.onload = () => {
      if (!live) return;
      try {
        draw.current = engraver(canvas, image);
      } catch {
        /* no WebGL: the flat moon underneath stays */
      }
      if (!draw.current) return;
      ro.observe(canvas);
      size();
      canvas.dataset.ready = '1';
    };
    image.src = relief;
    const lost = () => {
      draw.current = null;
      delete canvas.dataset.ready;
    };
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      live = false;
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
    };
  }, []);

  useEffect(() => {
    const from = shown.current;
    // the short way round, so tomorrow is one step and not a whole month back
    const by = ((((angle - from) % 360) + 540) % 360) - 180;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still || Math.abs(by) < 0.01) {
      shown.current = angle;
      draw.current?.(angle, flipped);
      return;
    }
    const ms = 500 + Math.min(700, Math.abs(by) * 8);
    let raf = 0;
    let t0 = 0;
    const step = (t: number) => {
      t0 ||= t;
      const k = Math.min(1, (t - t0) / ms);
      shown.current = from + by * (1 - (1 - k) ** 3);
      draw.current?.(shown.current, flipped);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [angle, flipped]);

  // the colours are read from the page: draw again once they have changed
  useEffect(() => {
    const id = requestAnimationFrame(() => draw.current?.(shown.current, want.current.flipped));
    return () => cancelAnimationFrame(id);
  }, [tone]);

  return (
    <span className={`moon-cut ${className}`} aria-hidden="true">
      <MoonPhase angle={angle} flipped={flipped} />
      <canvas ref={ref} />
    </span>
  );
}
