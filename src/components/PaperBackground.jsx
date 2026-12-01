import { useEffect, useRef } from 'react';

/* ------------------------------------------------------------------ */
/*  Ajustes: colores (hex) e intensidades (0–1) por tema               */
/* ------------------------------------------------------------------ */
export const PAPER_THEMES = {
  light: {
    base: '#ece8e1', //    papel: gris cálido muy claro
    ink: '#3b342c', //     detalles oscuros suaves
    accent: '#e9a23b', //  toque naranja/amarillo
    vignette: '#5a4f43',
    dots: 0.1, //          opacidad máx. de los puntos semitono
    stains: 0.06, //       manchas fbm
    accentAmount: 0.08,
    grain: 0.035,
    foldLine: 0.08, //     línea del pliegue
    foldShade: 0.025, //   sombreado lateral del pliegue
    vignetteAmount: 0.12,
  },
  dark: {
    base: '#23201c', //    carbón cálido
    ink: '#e9e1d3', //     detalles claros muy tenues
    accent: '#d9a441', //  toque ámbar
    vignette: '#000000',
    dots: 0.05,
    stains: 0.04,
    accentAmount: 0.06,
    grain: 0.03,
    foldLine: 0.05,
    foldShade: 0.02,
    vignetteAmount: 0.25,
  },
};

const DOT_SIZE = 5; // px CSS (4–6)
const SEED = 3.7; //   cambia el patrón de manchas/pliegues
const MAX_DPR = 2;

/* ------------------------------------------------------------------ */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;

uniform vec2 uRes;
uniform float uDpr;
uniform float uDot;
uniform float uSeed;
uniform vec3 uBase, uInk, uAccent, uVigColor;
uniform float uDots, uStains, uAccentAmt, uGrain, uFoldLine, uFoldShade, uVignette;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 px = gl_FragCoord.xy / uDpr;          // píxeles CSS
  vec2 res = uRes / uDpr;
  vec2 uv = gl_FragCoord.xy / uRes;
  float k = 1.0 / max(res.x, res.y);
  vec2 q = px * k;                           // 0..1 en el lado largo
  vec2 c = (px - 0.5 * res) * k;             // centrado

  vec3 col = uBase;

  // Manchas suaves
  float stain = smoothstep(0.45, 0.85, fbm(q * 1.6 + vec2(uSeed * 1.7, 3.1)));
  col = mix(col, uInk, stain * uStains);
  float warm = smoothstep(0.55, 0.9, fbm(q * 2.2 + vec2(9.2, uSeed)));
  col = mix(col, uAccent, warm * uAccentAmt);

  // Semitono a 45°, tamaño variable por zonas
  float zone = smoothstep(0.38, 0.78, fbm(q * 3.0 + uSeed));
  const float R = 0.70710678;
  vec2 r = mat2(R, -R, R, R) * px;
  vec2 g = fract(r / uDot) - 0.5;
  float d = length(g) * uDot;
  float radius = zone * uDot * 0.45;
  float aa = 0.6;
  float dotMask = (1.0 - smoothstep(radius - aa, radius + aa, d)) * smoothstep(0.0, 0.25, zone);
  col = mix(col, uInk, dotMask * uDots);

  // Pliegues ondulados
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float ang = hash(vec2(fi, uSeed)) * 3.14159;
    vec2 n = vec2(cos(ang), sin(ang));
    vec2 t = vec2(-n.y, n.x);
    float off = (hash(vec2(uSeed, fi + 7.0)) - 0.5) * 0.7;
    float s = dot(c, n) - off + 0.004 * sin(dot(c, t) * 9.0 + fi * 2.3);
    float w = 0.0012;
    float strength = i == 3 ? 0.5 : 1.0;
    float line = exp(-(s * s) / (w * w));
    float side = sign(s) * exp(-abs(s) / 0.035);
    col = mix(col, uInk, line * uFoldLine * strength);
    col += side * uFoldShade * strength;
  }

  // Grano fino
  col += (hash(gl_FragCoord.xy + uSeed) - 0.5) * uGrain;

  // Viñeta ligera
  float vig = smoothstep(0.35, 0.95, length(uv - 0.5) * 1.35);
  col = mix(col, uVigColor, vig * uVignette);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const currentTheme = () =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    console.warn('PaperBackground shader:', gl.getShaderInfoLog(sh));
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function setup(gl) {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('PaperBackground link:', gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);

  // Triángulo que cubre toda la pantalla
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (name) => gl.getUniformLocation(prog, name);
  return { prog, vs, fs, buf, u };
}

export default function PaperBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    let gl = null;
    let res = null;
    let frame = 0;

    const applyFallback = () => {
      canvas.style.backgroundColor = PAPER_THEMES[currentTheme()].base;
    };

    const draw = () => {
      frame = 0;
      applyFallback();
      if (!gl || !res || gl.isContextLost()) return;

      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);

      const t = PAPER_THEMES[currentTheme()];
      const { u } = res;
      gl.uniform2f(u('uRes'), w, h);
      gl.uniform1f(u('uDpr'), dpr);
      gl.uniform1f(u('uDot'), DOT_SIZE);
      gl.uniform1f(u('uSeed'), SEED);
      gl.uniform3fv(u('uBase'), hexToRgb(t.base));
      gl.uniform3fv(u('uInk'), hexToRgb(t.ink));
      gl.uniform3fv(u('uAccent'), hexToRgb(t.accent));
      gl.uniform3fv(u('uVigColor'), hexToRgb(t.vignette));
      gl.uniform1f(u('uDots'), t.dots);
      gl.uniform1f(u('uStains'), t.stains);
      gl.uniform1f(u('uAccentAmt'), t.accentAmount);
      gl.uniform1f(u('uGrain'), t.grain);
      gl.uniform1f(u('uFoldLine'), t.foldLine);
      gl.uniform1f(u('uFoldShade'), t.foldShade);
      gl.uniform1f(u('uVignette'), t.vignetteAmount);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const init = () => {
      try {
        gl = canvas.getContext('webgl', {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          powerPreference: 'low-power',
        });
      } catch {
        gl = null;
      }
      res = gl ? setup(gl) : null;
      draw();
    };

    const onLost = (e) => {
      e.preventDefault();
      res = null;
    };

    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', init);
    init();

    const ro = new ResizeObserver(schedule);
    ro.observe(canvas);
    const mo = new MutationObserver(schedule);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', init);
      if (gl && res) {
        gl.deleteBuffer(res.buf);
        gl.deleteProgram(res.prog);
        gl.deleteShader(res.vs);
        gl.deleteShader(res.fs);
      }
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      gl = null;
      res = null;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
