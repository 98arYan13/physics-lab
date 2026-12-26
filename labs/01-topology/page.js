{
const P = Physics, { TAU } = P, $ = id => document.getElementById(id);
const fa = (n, d = 0) => (Math.abs(n) < .5 * 10 ** -d ? 0 : n).toLocaleString('fa-IR', { maximumFractionDigits: d }).replace(/^(\u200e)?[-−]/, '−');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// ---------- colours and canvases ----------
const probe = document.createElement('span'); probe.hidden = true; document.body.append(probe);
let C = {};
const readColours = () => { for (const n of ['bg', 'ink', 'soft', 'field', 'rope', 'arrow', 'hole', 'paper', 'line']) { probe.style.color = `var(--${n})`; C[n] = getComputedStyle(probe).color; } };
readColours();
const painters = [];
const repaint = () => { readColours(); painters.forEach(f => f()); };
new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', repaint);
// Returns a context in CSS pixels, cleared.
function stage(cv) {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.lineJoin = g.lineCap = 'round';
  return { g, w, h };
}
const watch = (cv, f) => { painters.push(f); new ResizeObserver(f).observe(cv); };
const pos = (cv, e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function arrow(g, x, y, dx, dy, colour, width = 4) {
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, h = width * 3;
  g.strokeStyle = g.fillStyle = colour; g.lineWidth = width;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx - ux * h * .8, y + dy - uy * h * .8); g.stroke();
  g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx - ux * h - uy * h * .6, y + dy - uy * h + ux * h * .6); g.lineTo(x + dx - ux * h + uy * h * .6, y + dy - uy * h - ux * h * .6); g.fill();
}

// ---------- station 1 ----------
{
  const cv = $('rope'), PEG = 24, N = 200, O = [0, 0];
  const make = f => P.resample(Array.from({ length: 400 }, (_, i) => f(TAU * i / 400)), N);
  // Busy but free: goes once round the peg one way, then back the other way.
  const presets = [
    ['یک دور', a => { const r = 125 + 38 * Math.sin(3 * a + 1) + 14 * Math.sin(7 * a); return [r * 1.35 * Math.cos(a), r * Math.sin(a)]; }],
    ['دو دور', a => { const r = 105 + 48 * Math.sin(a) + 10 * Math.sin(5 * a); return [r * 1.4 * Math.cos(2 * a), r * Math.sin(2 * a)]; }],
    ['کنار میخ', a => [150 + 85 * Math.cos(a), 25 + 100 * Math.sin(a) + 20 * Math.sin(3 * a)]],
    ['شلوغ ولی آزاد', a => { const t = 1.25 * TAU * Math.sin(a), r = 112 + 46 * Math.cos(a) + 8 * Math.sin(4 * a); return [r * 1.35 * Math.cos(t), r * Math.sin(t)]; }],
  ];
  let pts = make(presets[0][1]), state = 'loose', drawing = null, frame = 0;
  const outside = p => { const r = Math.hypot(...p); return r >= PEG ? p : r < 1e-6 ? [PEG, 0] : [p[0] / r * PEG, p[1] / r * PEG]; };
  const scale = () => Math.min(cv.clientWidth / 480, cv.clientHeight / 360);
  function draw() {
    const { g, w, h } = stage(cv), s = scale();
    g.translate(w / 2, h / 2); g.scale(s, s);
    g.fillStyle = C.hole; g.beginPath(); g.arc(0, 0, PEG - 4, 0, TAU); g.fill();
    const path = drawing || pts, turns = drawing ? 0 : Math.abs(P.winding(pts, O));
    g.strokeStyle = C.rope; g.lineWidth = 6; g.beginPath();
    const line = path.map((p, i) => {
      // Several turns lying on the peg are fanned out so each can be seen.
      const r = Math.hypot(...p) || 1, f = turns > 1 ? 1 + 9 * turns * i / path.length * Math.exp(-(r - PEG) / 12) / r : 1;
      return [p[0] * f, p[1] * f];
    });
    if (drawing) line.forEach(p => g.lineTo(...p));
    else for (let i = 0, n = line.length; i <= n; i++) { // smooth curve through the midpoints
      const p = line[i % n], q = line[(i + 1) % n], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (i) g.quadraticCurveTo(...p, ...m); else g.moveTo(...m);
    }
    g.stroke();
    if (state === 'free') { g.fillStyle = C.rope; g.beginPath(); g.arc(...pts[0], 7, 0, TAU); g.fill(); }
  }
  function say() {
    const w = P.winding(pts, O), n = Math.abs(w), num = `عدد پیچش: <b>${fa(n)}</b>`;
    $('ropeRead').innerHTML = state === 'free' ? `${num} نخ به یک نقطه جمع شد. حفره در این حلقه سهمی نداشت.`
      : state === 'stuck' ? `${num} نخ گیر کرد. بدون پاره‌کردن، کوتاه‌تر نمی‌شود.`
      : `${num} ${n ? 'فکر می‌کنید با سفت‌کردن چه می‌شود؟' : 'با سفت‌کردن، رها می‌شود یا گیر می‌کند؟'}`;
  }
  const set = p => { cancelAnimationFrame(frame); pts = P.resample(p.map(outside), N).map(outside); state = 'loose'; $('pull').disabled = false; draw(); say(); };
  $('ropeSet').innerHTML = presets.map((p, i) => `<button data-i="${i}">${p[0]}</button>`).join('');
  $('ropeSet').onclick = e => { const b = e.target.closest('button'); if (b) set(make(presets[b.dataset.i][1])); };
  $('pull').onclick = () => {
    $('pull').disabled = true; let last = P.loopLength(pts);
    const go = () => {
      let end = false;
      do {
        for (let i = 0; i < 40; i++) { pts = P.tighten(pts, O, PEG); if (i % 5 === 4) pts = P.resample(pts, N); }
        const L = P.loopLength(pts);
        if (L < 8) { state = 'free'; end = true; } else if (last - L < .004) { state = 'stuck'; end = true; }
        last = L;
      } while (still && !end);
      draw(); if (end) say(); else frame = requestAnimationFrame(go);
    };
    go();
  };
  const at = e => { const [x, y] = pos(cv, e), s = scale(); return outside([(x - cv.clientWidth / 2) / s, (y - cv.clientHeight / 2) / s]); };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); cancelAnimationFrame(frame); drawing = [at(e)]; draw(); };
  cv.onpointermove = e => { if (!drawing) return; const p = at(e), q = drawing.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2) { drawing.push(p); draw(); } };
  cv.onpointerup = cv.onpointercancel = () => { if (!drawing) return; const d = drawing; drawing = null; if (d.length > 6 && P.loopLength(d) > 60) set(d); else draw(); };
  watch(cv, draw); say();
}

// ---------- station 2 ----------
{
  const cone = $('cone'), sheet = $('sheet'), ELEV = Math.PI / 3, START = { s: .68, phi: 0 }, A0 = Math.PI;
  let deg = 90, D, k, me, a, trail, frame = 0, held = false;
  const setD = () => { D = deg * Math.PI / 180; k = P.coneK(D); $('defOut').textContent = fa(deg) + ' درجه'; };
  const reset = () => { cancelAnimationFrame(frame); me = { ...START }; a = A0; trail = [{ ...me }]; };
  function move(s, phi) {           // phi is not wrapped, so it remembers full turns
    const n = Math.max(1, Math.ceil(Math.abs(phi - me.phi) / .05)), from = { ...me };
    for (let i = 1; i <= n; i++) trail.push({ s: from.s + (s - from.s) * i / n, phi: from.phi + (phi - from.phi) * i / n });
    a = P.carry(a, phi - me.phi, D); me = { s, phi };
  }
  const home = () => trail.length > 8 && Math.abs(me.s - START.s) < 1e-9 && Math.abs(P.wrap(me.phi)) < 1e-6;
  // Cone seen from ELEV above the horizon; at that height the whole side is visible, so screen <-> cone is one-to-one.
  const geo = () => { const w = cone.clientWidth, h = cone.clientHeight, c = Math.cos(ELEV), e = Math.sin(ELEV), H = Math.sqrt(Math.max(0, 1 - k * k)) * c, R = Math.min(w * .46, h / (1.04 + e)); return { w, h, e, H, R, cx: w / 2, cy: (h - R * (H + k * e) + R * Math.max(0, k * e - H)) / 2 }; };
  const YAW = Math.PI / 2;
  const onCone = (G, s, phi) => [G.cx + G.R * s * k * Math.cos(phi + YAW), G.cy + G.R * s * (G.H + k * G.e * Math.sin(phi + YAW))];
  function drawCone() {
    const { g } = stage(cone), G = geo(), at = (s, p) => onCone(G, s, p), M = 90;
    const base = C.paper.match(/[\d.]+/g).map(Number);
    g.fillStyle = C.paper; g.beginPath(); for (let i = 0; i <= M; i++) g.lineTo(...at(.99, TAU * i / M)); g.fill(); // no gaps between wedges
    for (let i = 0; i < M; i++) {
      const p = TAU * i / M, q = TAU * (i + 1.15) / M, t = p + YAW, lit = 1 - .30 * (.5 - .5 * Math.cos(t - 3.9)) * (.25 + 2 * G.H);
      g.fillStyle = `rgb(${base.slice(0, 3).map(v => v * lit | 0)})`;
      g.beginPath(); g.moveTo(...at(0, 0)); g.lineTo(...at(1, p)); g.lineTo(...at(1, q)); g.fill();
    }
    g.strokeStyle = C.line; g.lineWidth = 1.2;
    for (const s of [.25, .5, .75, 1]) { g.beginPath(); for (let i = 0; i <= 80; i++) g[i ? 'lineTo' : 'moveTo'](...at(s, TAU * i / 80)); g.stroke(); }
    g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(...at(0, 0)); g.lineTo(...at(1, 0)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = C.rope; g.lineWidth = 4; g.beginPath(); trail.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p.s, p.phi))); g.stroke();
    if (D) { g.fillStyle = C.hole; g.beginPath(); g.arc(...at(0, 0), 7, 0, TAU); g.fill(); }
    const L = .27, vec = (p, ang) => { // tangent vector -> screen
      const t = p.phi + YAW, c = Math.cos(ang) * L * G.R, n = Math.sin(ang) * L * G.R;
      return [c * k * Math.cos(t) - n * Math.sin(t), c * (G.H + k * G.e * Math.sin(t)) + n * G.e * Math.cos(t)]; };
    g.globalAlpha = .38; arrow(g, ...at(START.s, 0), ...vec(START, A0), C.arrow, 5); g.globalAlpha = 1;
    arrow(g, ...at(me.s, me.phi), ...vec(me, a), C.arrow, 5);
    g.fillStyle = C.arrow; g.beginPath(); g.arc(...at(me.s, me.phi), 9, 0, TAU); g.fill();
  }
  function drawSheet() {
    const { g, w, h } = stage(sheet), R = Math.min(w, h) * .47, cx = w / 2, cy = h / 2, all = TAU * k;
    const at = (s, th) => [cx + R * s * Math.cos(th + YAW), cy + R * s * Math.sin(th + YAW)];
    g.fillStyle = C.paper; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, YAW, YAW + all); g.fill();
    g.strokeStyle = C.line; g.lineWidth = 1.2; for (const s of [.25, .5, .75, 1]) { g.beginPath(); g.arc(cx, cy, R * s, YAW, YAW + all); g.stroke(); }
    g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 6]);
    for (const e of [0, all]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(...at(1, e)); g.stroke(); } g.setLineDash([]);
    g.strokeStyle = C.rope; g.lineWidth = 4; g.beginPath(); trail.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p.s, p.phi * k))); g.stroke();
    if (D) {
      g.fillStyle = C.ink; g.font = '600 14px Vazirmatn,Tahoma'; g.textAlign = 'center'; g.direction = 'rtl';
      if (deg >= 45) g.fillText('قاچ بریده', ...at(.6, all + D / 2));
      g.fillStyle = C.hole; g.beginPath(); g.arc(cx, cy, 7, 0, TAU); g.fill();
    }
    const vec = th => [Math.cos(th + YAW) * R * .27, Math.sin(th + YAW) * R * .27];
    g.globalAlpha = .38; for (const e of D ? [0, all] : [0]) arrow(g, ...at(START.s, e), ...vec(e + A0), C.arrow, 5); g.globalAlpha = 1;
    const th = me.phi * k; arrow(g, ...at(me.s, th), ...vec(th + a), C.arrow, 5);
    g.fillStyle = C.arrow; g.beginPath(); g.arc(...at(me.s, th), 9, 0, TAU); g.fill();
  }
  function say() {
    const n = Math.round(me.phi / TAU), r = $('coneRead');
    if (!home()) r.textContent = trail.length < 3 ? 'مسافر سر جای شروع است.' : 'در راه… حلقه را ببندید تا پیکان با پیکان شروع مقایسه شود.';
    else r.innerHTML = `دور رأس: <b>${fa(Math.abs(n))}</b> چرخش پیکان: <b>${fa(Math.abs(n) * deg)}</b> درجه. ${!n ? 'رأس داخل حلقه نبود؛ پیکان همان است که بود.' : deg ? 'شکل مسیر مهم نبود.' : 'قاچی نبریده‌ایم؛ این فقط یک صفحهٔ تخت است.'}`;
  }
  const show = () => { drawCone(); drawSheet(); };
  const bump = s => Math.sin(Math.PI * s);
  const trips = [
    ['یک دور ساده', s => [START.s, TAU * s]],
    ['یک دور پرپیچ', s => [START.s + .22 * Math.sin(3 * TAU * s) * bump(s) - .15 * bump(s), TAU * s + .55 * Math.sin(2 * TAU * s)]],
    ['دو دور', s => [START.s - .34 * bump(s), 2 * TAU * s]],
    ['حلقه‌ای کنار رأس', s => [START.s - .22 * Math.sin(TAU * s), 1.9 * bump(s) ** 2]],
  ];
  function play(f, t0) {
    reset(); say();
    const T = 3600, step = now => {
      const s = still ? 1 : Math.min(1, (now - t0) / T);
      if (still) for (let i = 1; i < 300; i++) move(...f(i / 300));
      if (s < 1) move(...f(s)); else move(START.s, TAU * Math.round(f(1)[1] / TAU));
      show(); if (s < 1) frame = requestAnimationFrame(step); else say();
    };
    frame = requestAnimationFrame(t => { t0 = t; step(t); });
  }
  $('coneSet').innerHTML = trips.map((t, i) => `<button data-i="${i}">${t[0]}</button>`).join('');
  $('coneSet').onclick = e => { const b = e.target.closest('button'); if (b) play(trips[b.dataset.i][1]); };
  $('deficit').oninput = e => { deg = +e.target.value; setD(); reset(); trip(trips[1][1]); show(); say(); };
  const trip = f => { for (let i = 1; i < 300; i++) move(...f(i / 300)); move(START.s, TAU * Math.round(f(1)[1] / TAU)); };
  const invert = e => { // screen -> (s, phi)
    const G = geo(), [x, y] = pos(cone, e), X = (x - G.cx) / G.R / k, q = k * G.e, Y = (y - G.cy) / G.R, h = G.H;
    // X^2 + ((Y - s h)/q)^2 = s^2
    const A = 1 - (h / q) ** 2, B = Y * h / (q * q), E = X * X + (Y / q) ** 2;
    const s = (-B + Math.sqrt(Math.max(0, B * B + A * E))) / A;
    return [Math.min(1, Math.max(.06, s)), Math.atan2((Y - s * h) / q, X) - YAW];
  };
  cone.onpointerdown = e => {
    const G = geo(), [x, y] = pos(cone, e), [mx, my] = onCone(G, me.s, me.phi);
    if (Math.hypot(x - mx, y - my) > 60) return;
    if (home()) reset(); else cancelAnimationFrame(frame);
    held = true; cone.setPointerCapture(e.pointerId);
  };
  cone.onpointermove = e => { if (!held) return; const [s, p] = invert(e); move(s, me.phi + P.wrap(p - me.phi)); show(); say(); };
  cone.onpointerup = cone.onpointercancel = () => {
    if (!held) return; held = false;
    const G = geo(), p = onCone(G, me.s, me.phi), q = onCone(G, START.s, 0);
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 34) move(START.s, TAU * Math.round(me.phi / TAU));
    show(); say();
  };
  setD(); reset(); trip(trips[1][1]);
  watch(cone, drawCone); watch(sheet, drawSheet); say();
}

// ---------- station 3 ----------
{
  const cv = $('wave'), G = P.GRID, W = G.w + 80, img = new ImageData(G.w, G.h), tile = document.createElement('canvas');
  tile.width = G.w; tile.height = G.h;
  const hue = Array.from({ length: 256 }, (_, i) => { // phase wheel of roughly even weight
    const a = TAU * i / 256; return [0, 1, 2].map(c => 118 + 112 * Math.cos(a - c * TAU / 3)); });
  const PEAK = 2.9e-3, rays = { smooth: 'smooth', right: 0, slit: Math.PI / 2 };
  const frac = ['صفر', '⅛ کوانتوم', '¼ کوانتوم', '⅜ کوانتوم', 'نیم کوانتوم', '⅝ کوانتوم', '¾ کوانتوم', '⅞ کوانتوم', 'یک کوانتوم'];
  const pick = n => document.querySelector(`input[name=${n}]:checked`).value;
  const setup = () => ({ flux: +$('flux').value, place: pick('place'), open: pick('open'), gauge: pick('gauge') });
  const build = o => new P.TwoSlit({ phi: TAU * o.flux / 8, place: o.place, gauge: rays[o.gauge], open: [true, o.open === 'two'] });
  let conf = setup(), sim = build(conf), running = false, frame = 0, shown = null;
  const strips = [{ name: 'مرجع: شار صفر', hits: REFERENCE.two, ref: true }];

  function draw() {
    const { g, w } = stage(cv), z = w / W, bg = C.bg.match(/[\d.]+/g).map(Number), ink = C.ink.match(/[\d.]+/g).map(Number), d = img.data, { re, im, free } = sim;
    const wallEnd = G.wall + G.thick;
    for (let i = 0, j = 0; i < re.length; i++, j += 4) {
      const x = i % G.w;
      d[j + 3] = 255;
      if (!free[i] && x >= G.wall && x < wallEnd) { d[j] = ink[0]; d[j + 1] = ink[1]; d[j + 2] = ink[2]; continue; }
      const A = Math.min(1, Math.hypot(re[i], im[i]) * (x < G.wall ? 34 : 170)) ** .8;
      const c = hue[(Math.atan2(im[i], re[i]) / TAU * 256 + 256) & 255];
      d[j] = bg[0] + (c[0] - bg[0]) * A; d[j + 1] = bg[1] + (c[1] - bg[1]) * A; d[j + 2] = bg[2] + (c[2] - bg[2]) * A;
    }
    tile.getContext('2d').putImageData(img, 0, 0);
    g.scale(z, z); g.imageSmoothingQuality = 'high'; g.drawImage(tile, 0, 0);
    g.fillStyle = C.bg; g.fillRect(G.w, 0, 80, G.h);
    // Map of A
    const fx = sim.fx + .5, fy = sim.fy + .5;
    if (conf.flux) {
      g.strokeStyle = C.ink; g.globalAlpha = .55; g.lineWidth = 1; g.setLineDash([3, 3]);
      if (conf.gauge === 'smooth') for (const r of [16, 28, 42]) { g.beginPath(); g.arc(fx, fy, r, 0, TAU); g.stroke(); }
      else { g.lineWidth = 2; g.beginPath(); g.moveTo(fx, fy); g.lineTo(conf.gauge === 'right' ? G.w : fx, conf.gauge === 'right' ? fy : G.h); g.stroke(); }
      g.setLineDash([]); g.globalAlpha = 1;
    }
    g.fillStyle = C.bg; g.beginPath(); g.arc(fx, fy, 6.4, 0, TAU); g.fill();
    g.fillStyle = conf.flux ? C.rope : C.soft; g.beginPath(); g.arc(fx, fy, 4.8, 0, TAU); g.fill();
    // Screen
    g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(G.screen, 0); g.lineTo(G.screen, G.h); g.moveTo(G.w + 6, 0); g.lineTo(G.w + 6, G.h); g.stroke();
    const curve = hits => { g.beginPath(); g.moveTo(G.w + 6, 0); hits.forEach((v, y) => g.lineTo(G.w + 6 + 68 * v / PEAK, y + .5)); g.lineTo(G.w + 6, G.h); };
    curve(sim.t || !shown ? sim.hits : shown); g.fillStyle = C.rope; g.fill();
    curve(REFERENCE[conf.open]); g.strokeStyle = C.ink; g.lineWidth = 1.1; g.stroke();
  }
  function drawStrips() {
    const box = $('strips');
    box.innerHTML = strips.map(s => `<div class="strip"><span>${s.name}</span><canvas></canvas><b>${s.ref ? '' : fa(s.moved * 100) + '٪'}</b></div>`).join('');
    const top = C.rope.match(/[\d.]+/g).map(Number);
    box.querySelectorAll('canvas').forEach((c, i) => {
      const { g, w, h } = stage(c), max = Math.max(...strips[i].hits);
      g.fillStyle = '#17140b'; g.fillRect(0, 0, w, h);
      strips[i].hits.forEach((v, y) => { g.fillStyle = `rgb(255 ${212} ${61} / ${v / max})`; g.fillRect(y * w / G.h, 0, w / G.h + .6, h); });
    });
  }
  const name = o => [o.flux ? `شار ${frac[o.flux]}` : 'شار صفر', o.flux && o.place === 'outside' && 'بیرون', o.open === 'one' && 'یک شکاف', o.flux && { smooth: '', right: 'A روی خط راست', slit: 'A داخل شکاف' }[o.gauge]].filter(Boolean).join('، ');
  function reset() { cancelAnimationFrame(frame); running = false; conf = setup(); sim = build(conf); $('fluxOut').textContent = frac[conf.flux]; $('run').textContent = 'الکترون را بفرست'; draw(); }
  function run() {
    reset(); running = true; $('run').textContent = 'از نو بفرست';
    const go = () => {
      const t = performance.now();
      while (sim.step < P.STEPS && performance.now() - t < 13) sim.advance(4);
      if (!still || sim.step >= P.STEPS) draw();
      if (sim.step < P.STEPS) { frame = requestAnimationFrame(go); return; }
      running = false;
      const ref = REFERENCE[conf.open], hits = [...sim.hits]; let s = 0, m = 0;
      hits.forEach((v, i) => { s += Math.abs(v - ref[i]); m += v + ref[i]; });
      const row = { name: name(conf), hits, moved: s / m }, old = strips.findIndex(r => !r.ref && r.name === row.name);
      if (old > 0) strips.splice(old, 1);
      strips.splice(1, 0, row); strips.length = Math.min(strips.length, 7); drawStrips();
    };
    frame = requestAnimationFrame(go);
  }
  const tests = [
    ['نیم کوانتوم شار، بین دو شکاف', 4, 'between', 'two', 'smooth'],
    ['همان شار، بیرون از دو شکاف', 4, 'outside', 'two', 'smooth'],
    ['همان شار، ولی یک شکاف بسته', 4, 'between', 'one', 'smooth'],
    ['همان آزمایش اول، با نقشهٔ دیگری از A', 4, 'between', 'two', 'slit'],
    ['یک کوانتوم کامل', 8, 'between', 'two', 'smooth'],
  ];
  $('slitSet').innerHTML = tests.map((t, i) => `<button data-i="${i}">${fa(i + 1)}. ${t[0]}</button>`).join('');
  $('slitSet').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const [, f, ...rest] = tests[b.dataset.i]; $('flux').value = f;
    ['place', 'open', 'gauge'].forEach((n, i) => { document.querySelector(`input[name=${n}][value=${rest[i]}]`).checked = true; }); run();
    if (innerWidth <= 820) cv.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  };
  $('run').onclick = run; $('flux').oninput = reset;
  document.querySelectorAll('input[name=place],input[name=open],input[name=gauge]').forEach(i => i.onchange = reset);
  $('fluxOut').textContent = frac[conf.flux];
  watch(cv, draw); watch($('strips'), drawStrips);
}

// ---------- text parts ----------
const guesses = {
  cone: { q: 'مسیر را دو برابر گشادتر کنیم ولی باز یک بار دور رأس بزنیم، چرخش پیکان چه می‌شود؟', o: ['دو برابر', 'بدون تغییر', 'نصف'], a: 1,
    y: 'درست. تمام خمیدگی در رأس است؛ گشادتر کردن حلقه، خمیدگی تازه‌ای داخلش نمی‌آورد.', n: 'شهود روی کره درست بود، چون آنجا خمیدگی پخش است. اینجا تمام خمیدگی در رأس است و حلقهٔ گشادتر چیز تازه‌ای دربرنمی‌گیرد. با «یک دور پرپیچ» امتحان کنید.' },
  slit: { q: 'پیش از آزمایش: میدان را روشن می‌کنیم، ولی الکترون هیچ‌جا به آن نمی‌رسد. طرح روی پرده…', o: ['عوض نمی‌شود', 'جابه‌جا می‌شود', 'محو می‌شود'], a: 1,
    y: 'درست. حالا سؤال سخت: چه چیزی به الکترون خبر داد؟ آزمایش‌های زیر را به ترتیب اجرا کنید.', n: 'شهود کلاسیک همین را می‌گوید: جایی که نیرو نیست، اثری نیست. آزمایش شمارهٔ ۱ را اجرا کنید و وسط پرده را نگاه کنید.' },
};
document.querySelectorAll('[data-guess]').forEach(box => {
  const q = guesses[box.dataset.guess];
  box.innerHTML = `<p><b>اول حدس بزنید.</b> ${q.q}</p><div class="row" style="margin-bottom:0">${q.o.map((o, i) => `<button data-i="${i}">${o}</button>`).join('')}</div><p class="ans" role="status" hidden></p>`;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; box.querySelectorAll('button').forEach(x => x.classList.toggle('main', x === b)); const p = box.querySelector('.ans'); p.hidden = false; p.textContent = +b.dataset.i === q.a ? q.y : q.n; };
});
const heads = ['نخ و میخ', 'مخروط', 'دو شکاف'];
$('tbl').innerHTML = [
  ['حفره', 'میخ', 'رأس مخروط', 'شار داخل دیوار'],
  ['عقربه', 'جهت نگاه از میخ', 'پیکان مماس بر فضا', 'فاز موج الکترون'],
  ['قاعدهٔ بردن', 'تغییر زاویه', 'هموستار (گرانش)', 'پتانسیل A (الکترومغناطیس)'],
  ['آنچه در مسیر صفر است', 'هیچ نشانه‌ای در تکه‌ها نیست', 'خمیدگی', 'میدان مغناطیسی'],
  ['آنچه آخر می‌ماند', 'عدد پیچش', 'چرخش پیکان', 'جابه‌جایی نوارها'],
].map(r => `<tr><th>${r[0]}</th>${r.slice(1).map((c, i) => `<td data-l="${heads[i]}">${c}</td>`).join('')}</tr>`).join('');
$('views').innerHTML = [
  ['فقط میدان واقعی است', 'A ابزار محاسبه است و شار از دور بر الکترون اثر می‌گذارد.', 'کنش از راه دور، همان چیزی که میدان‌ها برای حذفش اختراع شدند.', ''],
  ['خود A واقعی است', 'چیزی فیزیکی در مسیر الکترون هست، حتی جایی که میدان صفر است.', 'نقشه‌های بی‌شمار A یک پیش‌بینی می‌دهند. اگر فقط یکی واقعی است، هیچ آزمایشی نمی‌گوید کدام.', ''],
  ['حلقه‌ها واقعی‌اند', 'آنچه هست ویژگی کل حلقه است (هولونومی)، نه ویژگی نقطه‌ها.', 'جهان دیگر از «وضعیت نقطه‌به‌نقطه» ساخته نشده است.', '<a href="https://ndpr.nd.edu/news/gauging-what-s-real-the-conceptual-foundations-of-gauge-theories/">ریچارد هیلی، Gauging What’s Real</a>'],
  ['منبع هم کوانتومی است', 'میدان خود الکترون روی سیم‌پیچ اثر می‌گذارد؛ اگر کل سیستم را کوانتومی ببینیم، A لازم نیست.', 'باید درهم‌تنیدگی الکترون و سیم‌پیچ را جدی گرفت. آهارونوف و همکارانش به این استدلال <a href="https://arxiv.org/pdf/1604.05748">پاسخ داده‌اند</a>.', '<a href="https://arxiv.org/abs/1110.6169">لو وایدمن، ۲۰۱۲</a>'],
].map(v => `<div><h3>${v[0]}</h3><p>${v[1]}</p><p class="cost"><b>بها:</b> ${v[2]}</p>${v[3]}</div>`).join('');
$('terms').innerHTML = [
  ['عدد پیچش', 'winding number', 'چند دور کامل دور حفره. همیشه عدد صحیح.'],
  ['هوموتوپی', 'homotopy', 'تبدیل یک حلقه به حلقهٔ دیگر با کشیدن، بدون پاره‌کردن. عدد پیچش برابر یعنی تبدیل‌پذیر.'],
  ['ترابری موازی', 'parallel transport', 'بردن پیکان بدون چرخاندنش. تصویر: پیکان روی کاغذ باز.'],
  ['هموستار', 'connection', 'قاعدهٔ بردن عقربه به نقطهٔ کناری. در نسبیت عام از هندسه می‌آید، در الکترومغناطیس A است.'],
  ['خمیدگی', 'curvature', 'چرخش عقربه پس از یک حلقهٔ بسیار کوچک. معادلش در الکترومغناطیس: میدان.'],
  ['هولونومی', 'holonomy', 'کل چرخش عقربه پس از یک حلقهٔ بسته، کوچک یا بزرگ.'],
  ['زاویهٔ کمبود', 'deficit angle, δ', 'قاچی که از کاغذ بریدیم.'],
  ['فاز', 'phase', 'زاویهٔ عقربهٔ موج کوانتومی. فقط اختلافش دیده می‌شود.'],
  ['پتانسیل برداری', 'vector potential, A', 'می‌گوید عقربهٔ فاز در هر قدم چقدر بچرخد.'],
  ['پیمانه', 'gauge', 'آزادی انتخاب صفر عقربه در هر نقطه. نقشهٔ A عوض می‌شود، نتیجه نه.'],
  ['شار', 'magnetic flux, Φ', 'مقدار کل میدان گذرنده از داخل حلقه. یک کوانتوم آن h/e است.'],
  ['فضای هیلبرت', 'Hilbert space', 'فضایی که هر محورش یک نتیجهٔ ممکن است و حالت سیستم پیکانی در آن.'],
  ['کلاف تاری', 'fibre bundle', 'نام ریاضی «در هر نقطه یک عقربه».'],
].map(t => `<h3>${t[0]}<span>${t[1]}</span></h3><p>${t[2]}</p>`).join('');

// ---------- notebook ----------
const book = on => { $('book').hidden = !on; document.body.classList.toggle('noted', on); $('open').setAttribute('aria-expanded', on); $('open').hidden = on; (on ? $('close') : $('open')).focus({ preventScroll: true }); };
$('open').onclick = () => book(true); $('close').onclick = () => book(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('book').hidden) book(false); });
for (const id of ['notes', 'i1', 'i2', 'i3']) { $(id).value = store.get('lab01-' + id) || ''; $(id).oninput = () => store.set('lab01-' + id, $(id).value); }
$('copy').onclick = async () => {
  const text = ['i1', 'i2', 'i3'].map(i => document.querySelector(`label[for=${i}]`).textContent + '\n' + $(i).value.trim()).join('\n\n');
  try { await navigator.clipboard.writeText(text); $('copied').textContent = 'کپی شد.'; } catch { $('copied').textContent = 'مرورگر اجازه نداد؛ متن را دستی انتخاب کنید.'; }
};
document.fonts?.ready.then(repaint);
}
