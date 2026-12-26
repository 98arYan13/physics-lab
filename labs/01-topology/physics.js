// Physics for lab 01. No DOM here, so node can test it (test.mjs).
// Units: hbar = m = q = 1 and one grid cell = 1.
{
const TAU = 2 * Math.PI;
const wrap = a => a - TAU * Math.round(a / TAU);

// ---------- Station 1: loops ----------

// Total turning of the closed polygon `pts` ([x,y]...) as seen from `c`, in full turns.
function winding(pts, c) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    sum += wrap(Math.atan2(b[1] - c[1], b[0] - c[0]) - Math.atan2(a[1] - c[1], a[0] - c[0]));
  }
  return Math.round(sum / TAU);
}

// Same loop, n points evenly spaced along its length.
function resample(pts, n) {
  const m = pts.length, at = [0];
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % m];
    at.push(at[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const L = at[m], out = [];
  if (L < 1e-9) return Array.from({ length: n }, () => [...pts[0]]);
  for (let k = 0, i = 0; k < n; k++) {
    const s = L * k / n;
    while (i < m - 1 && at[i + 1] <= s) i++;
    const a = pts[i], b = pts[(i + 1) % m], f = (s - at[i]) / (at[i + 1] - at[i] || 1);
    out.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
  }
  return out;
}

const loopLength = pts => pts.reduce((s, a, i) => {
  const b = pts[(i + 1) % pts.length];
  return s + Math.hypot(b[0] - a[0], b[1] - a[1]);
}, 0);

// One tightening step of an elastic loop that cannot pass through a round peg.
function tighten(pts, c, R) {
  const n = pts.length;
  const next = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const q = [p[0] * .1 + (a[0] + b[0]) * .45, p[1] * .1 + (a[1] + b[1]) * .45];
    const dx = q[0] - c[0], dy = q[1] - c[1], r = Math.hypot(dx, dy);
    if (r >= R) return q;
    // Push out along the side the point came from, never through the peg.
    const ox = p[0] - c[0], oy = p[1] - c[1], o = Math.hypot(ox, oy) || 1;
    return r > R * .3 ? [c[0] + dx / r * R, c[1] + dy / r * R] : [c[0] + ox / o * R, c[1] + oy / o * R];
  });
  return next;
}

// ---------- Station 2: the cone ----------

// The cone is a flat sheet with a wedge of angle `deficit` removed and the edges glued.
// phi = angle round the axis (0..2pi); on the sheet the same point sits at phi * k.
const coneK = deficit => 1 - deficit / TAU;

// Carry an arrow without turning it along a small step. `a` is its angle measured from the
// outward radial direction. On the sheet the arrow is fixed while "outward" turns by k*dphi.
const carry = (a, dphi, deficit) => a - coneK(deficit) * dphi;

// ---------- Station 3: electron, two slits, a hidden flux ----------

const GRID = { w: 300, h: 260, wall: 100, thick: 5, sep: 30, slit: 7, screen: 255, flux: { between: 0, outside: 62 } };

// H = 1/2 (p - A)^2 on a lattice. The field enters only as phases on the links between cells
// (Peierls substitution). Around the one plaquette holding the flux they add up to `phi`,
// around every other plaquette to zero, so the magnetic field is zero wherever the electron can be.
// gauge: 'smooth' (A circles the flux, falling as 1/r), or an angle: all of A squeezed on one ray.
class TwoSlit {
  constructor({ phi = 0, place = 'between', gauge = 'smooth', open = [true, true], k = 0.9 } = {}) {
    const G = GRID, { w, h } = G, N = w * h;
    Object.assign(this, { w, h, N, phi, place, gauge, k, t: 0, dt: 0.2, step: 0 });
    // Flux sits inside the wall, at a cell corner. The wall is impenetrable: psi = 0 there.
    this.fx = G.wall + G.thick / 2 | 0; this.fx += .5;
    this.fy = h / 2 + G.flux[place] + .5;
    const free = this.free = new Uint8Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const inWall = x >= G.wall && x < G.wall + G.thick;
      const d1 = Math.abs(y - (h / 2 - G.sep / 2)) <= G.slit / 2 && open[0];
      const d2 = Math.abs(y - (h / 2 + G.sep / 2)) <= G.slit / 2 && open[1];
      free[y * w + x] = !inWall || d1 || d2 ? 1 : 0;
    }
    // chi: gauge function taking the reference gauge (all of A on the ray pointing right) to the chosen one.
    const chi = (x, y) => {
      let a = Math.atan2(y - this.fy, x - this.fx); if (a < 0) a += TAU;
      return gauge === 'smooth' ? phi * a / TAU : a < gauge ? phi : 0;
    };
    const cx = this.cx = new Float32Array(N).fill(1), sx = this.sx = new Float32Array(N);
    const cy = this.cy = new Float32Array(N).fill(1), sy = this.sy = new Float32Array(N);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const i = y * w + x, c0 = chi(x, y);
      const tx = chi(x + 1, y) - c0;
      // Upward link crossing the reference ray carries the whole flux.
      const ty = chi(x, y + 1) - c0 + (x > this.fx && y < this.fy && y + 1 > this.fy ? -phi : 0);
      cx[i] = Math.cos(tx); sx[i] = Math.sin(tx); cy[i] = Math.cos(ty); sy[i] = Math.sin(ty);
    }
    // Soft edges swallow outgoing waves.
    const edge = 26, soft = this.soft = new Float32Array(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.min(x, y, w - 1 - x, h - 1 - y);
      soft[y * w + x] = d < edge ? 1 - .035 * (1 - d / edge) ** 2 : 1;
    }
    this.re = new Float32Array(N); this.im = new Float32Array(N);
    this.hr = new Float32Array(N); this.hi = new Float32Array(N);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (!free[i]) continue;
      const g = Math.exp(-(((x - 52) / 13) ** 2) / 2 - (((y - h / 2) / 30) ** 2) / 2);
      if (x >= G.wall || g < 1e-7) continue;
      const p = k * (x - 52) + chi(x, y);
      this.re[i] = g * Math.cos(p); this.im[i] = g * Math.sin(p);
    }
    const n0 = Math.sqrt(this.norm());
    for (let i = 0; i < N; i++) { this.re[i] /= n0; this.im[i] /= n0; }
    // Second time level for leapfrog, from a second-order Taylor step backwards in time.
    this.H(this.re, this.im);
    const a = this.hr.slice(), b = this.hi.slice(); this.H(a, b);
    const { dt } = this;
    this.pr = this.re.map((v, i) => v - dt * b0(b, a, i, 0) - dt * dt / 2 * this.hr[i]);
    this.pi = this.im.map((v, i) => v + dt * b0(b, a, i, 1) - dt * dt / 2 * this.hi[i]);
    this.hits = new Float64Array(h);
  }
  norm() { let s = 0; for (let i = 0; i < this.N; i++) s += this.re[i] ** 2 + this.im[i] ** 2; return s; }
  // (hr, hi) = H psi
  H(re, im) {
    const { w, h, free, cx, sx, cy, sy, hr, hi } = this;
    for (let y = 1; y < h - 1; y++) for (let i = y * w + 1, e = y * w + w - 1; i < e; i++) {
      if (!free[i]) { hr[i] = hi[i] = 0; continue; }
      const l = i - 1, r = i + 1, d = i - w, u = i + w;
      // psi_r e^{-i t} + psi_l e^{+i t}
      const R = re[r] * cx[i] + im[r] * sx[i] + re[l] * cx[l] - im[l] * sx[l]
              + re[u] * cy[i] + im[u] * sy[i] + re[d] * cy[d] - im[d] * sy[d];
      const I = im[r] * cx[i] - re[r] * sx[i] + im[l] * cx[l] + re[l] * sx[l]
              + im[u] * cy[i] - re[u] * sy[i] + im[d] * cy[d] + re[d] * sy[d];
      hr[i] = 2 * re[i] - R / 2; hi[i] = 2 * im[i] - I / 2;
    }
  }
  // Leapfrog: psi(t+dt) = psi(t-dt) - 2i dt H psi(t)
  advance(n = 1) {
    const { w, h, N, dt, soft, hr, hi, hits } = this, X = GRID.screen;
    for (; n--;) {
      this.H(this.re, this.im);
      const { re, im, pr, pi } = this;
      for (let i = 0; i < N; i++) {
        pr[i] = (pr[i] + 2 * dt * hi[i]) * soft[i]; pi[i] = (pi[i] - 2 * dt * hr[i]) * soft[i];
        re[i] *= soft[i]; im[i] *= soft[i];
      }
      this.re = pr; this.im = pi; this.pr = re; this.pi = im;
      for (let y = 0; y < h; y++) { const i = y * w + X; hits[y] += (pr[i] ** 2 + pi[i] ** 2) * dt; }
      this.t += dt; this.step++;
    }
  }
}
// H psi was stored in (a, b) = (real, imaginary); psi(-dt) = psi + i dt H psi - dt^2/2 H^2 psi
function b0(b, a, i, part) { return part ? a[i] : b[i]; }

const STEPS = 1700;
globalThis.Physics = { TAU, wrap, winding, resample, loopLength, tighten, coneK, carry, GRID, TwoSlit, STEPS };
}
