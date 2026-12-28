// THE TALLEST THING: the page. Reads sim.js, draws it, plays it, and hands it two things: where the storm is wanted, and whether it is held.
import * as THREE from 'three';
import { Sim, STEP, BASE, SQUALLS, KINDS, REACH, bossParts } from './sim.js';
import { Audio } from './audio.js';
import * as Art from './art.js';
import { U, makeSky, makeStorm, makeRain } from './sky.js';

const $ = id => document.getElementById(id), { C, flat, put, rect, poly } = Art, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (k, dt) => 1 - Math.exp(-k * dt);
const store = { get() { try { return +localStorage.getItem('the-tallest-thing-best') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('the-tallest-thing-best', v); } catch { /* private window */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, num = n => Math.round(n).toLocaleString('en-US'), rnd = (a, b) => a + Math.random() * (b - a);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement); renderer.sortObjects = true;
const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-8, 8, 16, -2, -100, 100), sky = makeSky(), storm = makeStorm(), rain = makeRain(); scene.add(sky, storm, rain); storm.scale.set(18, 12, 1);

// ---- the ground: ink, with grass that leans in the wind
const ground = rect(scene, C.ink, 0, -10, 90, 20, -3), GN = 260, tuft = new THREE.InstancedMesh(poly(-0.05, -0.05, 0.05, -0.05, 0, 1), flat(C.ink), GN), dummy = new THREE.Object3D(), blades = Array.from({ length: GN }, () => ({ x: rnd(-24, 24), h: rnd(0.12, 0.42), p: Math.random() * 6 })); tuft.frustumCulled = false; tuft.renderOrder = -2; scene.add(tuft); const road = rect(scene, C.dusk, 0, -0.62, 90, 0.16, -2);
// flowers for afterwards
const FN = 220, petals = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7), new THREE.MeshBasicMaterial({ depthTest: false }), FN), stems = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), flat('#2f7a52'), FN), garden = []; for (const m of [petals, stems]) { m.frustumCulled = false; m.renderOrder = 6; m.count = 0; scene.add(m); } const tint = new THREE.Color();

// ---- loose bits: rivets, splinters, embers, petals
const N = 260, bits = { m: new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: false }), N), p: Array.from({ length: N }, () => ({ life: 0 })), i: 0 }; bits.m.frustumCulled = false; bits.m.renderOrder = 18; for (let i = 0; i < N; i++) bits.m.setColorAt(i, tint.set('#fff')); scene.add(bits.m);
const bit = o => { const i = bits.i = (bits.i + 1) % N, p = bits.p[i] = { x: 0, y: 0, vx: 0, vy: 0, g: 14, w: 0.14, h: 0.14, r: Math.random() * 6, s: rnd(-9, 9), life: 1, ...o }; p.max = p.life; bits.m.setColorAt(i, tint.set(o.c || C.ink)); bits.m.instanceColor.needsUpdate = true; };
function moveBits(dt) { for (let i = 0; i < N; i++) { const p = bits.p[i]; if (p.life <= 0) dummy.scale.set(0, 0, 0); else { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.s * dt; if (p.y < 0.04 && p.vy < 0 && p.g > 0) { p.y = 0.04; p.vy *= -0.35; p.vx *= 0.6; p.s *= 0.5; } const k = Math.min(1, p.life / p.max * 3); dummy.position.set(p.x, p.y, 0); dummy.rotation.set(0, 0, p.r); dummy.scale.set(p.w * k, p.h * k, 1); } dummy.updateMatrix(); bits.m.setMatrixAt(i, dummy.matrix); } bits.m.instanceMatrix.needsUpdate = true; dummy.rotation.set(0, 0, 0); }

// ---- lightning: a jagged strip, with branches, redrawn while it lasts
class Bolt {
  constructor(color, z) { this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(700 * 18); this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); this.m = new THREE.Mesh(this.g, new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = z; scene.add(this.m); this.n = 0; }
  clear() { this.n = 0; } quad(a, u, b, v) { if (this.n >= 700) return; const A = [a[0] - u[0], a[1] - u[1], 0], B = [a[0] + u[0], a[1] + u[1], 0], D = [b[0] - v[0], b[1] - v[1], 0], E = [b[0] + v[0], b[1] + v[1], 0]; this.pos.set([...A, ...B, ...D, ...D, ...B, ...E], this.n++ * 18); }
  done(o = 1) { this.g.setDrawRange(0, this.n * 6); this.g.attributes.position.needsUpdate = true; this.m.material.opacity = o; this.m.visible = this.n > 0; }
}
const wide = new Bolt('#ffb52e', 13), glow = new Bolt(C.sun, 14), core = new Bolt('#ffffff', 15); wide.m.material.blending = THREE.AdditiveBlending;
function strip(b, p, w0, w1) { for (let i = 1; i < p.length; i++) { const side = j => { const a = p[Math.max(0, j - 1)], c = p[Math.min(p.length - 1, j + 1)], d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, w = lerp(w0, w1, j / (p.length - 1)); return [-(c[1] - a[1]) / d * w, (c[0] - a[0]) / d * w]; }; b.quad(p[i - 1], side(i - 1), p[i], side(i)); } }
function draw(p, w0, w1) { strip(wide, p, w0 * 5, w1 * 5); strip(glow, p, w0 * 2.4, w1 * 2.4); strip(core, p, w0, w1); }
function jag(x0, y0, x1, y1, w, n, wild, fork, upto = 1) {
  const p = [[x0, y0]]; for (let i = 1; i <= n * upto; i++) { const t = i / n, k = Math.sin(t * Math.PI) * wild; p.push(i === n ? [x1, y1] : [lerp(x0, x1, t) + rnd(-k, k), lerp(y0, y1, t) + rnd(-0.2, 0.2) * wild]); } if (p.length < 2) return; draw(p, w, w);
  if (fork) for (const [fx, fy] of p.slice(1, -1)) if (Math.random() < fork) { const s = Math.random() < 0.5 ? -1 : 1, b = [[fx, fy]]; for (let j = 0; j < 4 + Math.random() * 3; j++) { const [cx, cy] = b.at(-1); b.push([cx + s * rnd(0.1, 0.8), cy - rnd(0.2, 0.8)]); } draw(b, w * 0.5, w * 0.1); }
}

// ---- where a bolt would go: the light under the cloud, and a spark on whatever is tallest in it
const cone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uR: { value: 1 }, uA: { value: 0 }, uT: U.uTime, uC: { value: new THREE.Color(C.sun) }, uTop: { value: 0 } }, vertexShader: `varying vec2 vP; void main(){ vP = vec2(uv.x * 2. - 1., uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform float uR, uA, uT, uTop; uniform vec3 uC; varying vec2 vP; void main(){ float e = 1. - abs(vP.x), px = fwidth(vP.x), side = smoothstep(px * 2.6, px * 1.2, e) * step(.5, fract(vP.y * 13. - uT * .8)); float a = .17 + .10 * vP.y; a = mix(a, .95, side); float y = vP.y * ${BASE.toFixed(1)}, py = fwidth(y); a = max(a, smoothstep(py * 1.6, py * .8, abs(y - uTop)) * step(.45, fract(vP.x * uR * 2.4 + .22)) * .95 * step(.1, uTop)); gl_FragColor = vec4(uC, a * uA); }` })); cone.renderOrder = 9; cone.position.y = BASE / 2; cone.frustumCulled = false; scene.add(cone);
const spark = new THREE.Group(); scene.add(spark); { const star = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 0.2 : i % 4 ? 0.42 : 0.72; star.push(Math.sin(a) * r, Math.cos(a) * r); } spark.star = new THREE.Group(); spark.add(spark.star); const o = put(spark.star, poly(...star), C.ink, 0, 0, 16); o.scale.setScalar(1.3); put(spark.star, poly(...star), '#ffffff', 0, 0, 17); spark.no = new THREE.Group(); spark.add(spark.no); for (const s of [-1, 1]) { const a = rect(spark.no, C.ink, 0, 0, 0.32, 1.12, 16); a.rotation.z = s * Math.PI / 4; const b = rect(spark.no, C.pink, 0, 0, 0.18, 0.96, 17); b.rotation.z = s * Math.PI / 4; } }

// ---- the cast
let town = [], trees = []; const walkers = new Map(), iron = Art.makeIron(), kites = [0, 1, 2].map(() => { const k = Art.makeKite(); scene.add(k); k.visible = false; return k; }); scene.add(iron); iron.visible = false;
function build() { for (const g of [...town, ...trees]) scene.remove(g); town = sim.town.map(b => { const g = Art.makeBuilding(b); scene.add(g); return g; }); trees = sim.trees.map(t => { const g = Art.makeTree(t); scene.add(g); return g; }); }

let W = 1, H = 1, view = { l: -8, r: 8, b: -2, t: 16 }, shake = 0, freeze = 0, flash = 0, struck = null, boltT = 0, dawn = 0, gloom = 0, blink = 0, awake = 0, leanX = 0, stormX = 0, best = store.get(), ready = 0, acc = 0, last = performance.now(), hintT = 0, taught = 0, touching = false, endT = 0, shown = false, titleT = 0;
const field = () => innerWidth / innerHeight > 1.05 ? 11 : 7.2;
let sim = new Sim(1, field()); const audio = new Audio();
function resize() {
  W = innerWidth; H = innerHeight; const a = W / H; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W, H, false);
  let h = 19.4, w = h * a; const need = sim.field * 2 + 1.4; if (w < need) { w = need; h = w / a; } if (sim.field > 10 && w > 38) { w = 38; h = w / a; } const below = h > 24 ? 1.4 + (h - 24) * 0.42 : 1.4; view = { l: -w / 2, r: w / 2, b: -below, t: h - below, w, h };
  sky.scale.set(w * 1.2, h * 1.2, 1); sky.position.y = view.b + h / 2; rain.scale.set(w * 1.2, h * 1.2, 1); rain.position.y = sky.position.y; U.uPx.value = h / H * 0.9;
}
addEventListener('resize', () => { if (sim.state === 'title' && sim.field !== field()) { sim = new Sim(1, field()); build(); } resize(); });

// ---- words
const toScreen = (x, y) => [(x - view.l) / view.w * W, (view.t - y) / view.h * H];
function word(text, x, y, color) { const e = document.createElement('div'); e.className = 'word ink'; e.textContent = text; if (color) e.style.color = color; $('hud').append(e); let [l, t] = toScreen(x, y); const w = e.offsetWidth / 2; l = clamp(l, w + 8, W - w - 8); t = clamp(t, 90, H - 60); const at = (d, s) => `translate(${l}px,${t + d}px) translate(-50%,-50%) scale(${s})`; e.animate([{ transform: at(0, 1.8), opacity: 0 }, { transform: at(-6, 1), opacity: 1, offset: 0.14 }, { transform: at(-24, 1), opacity: 1, offset: 0.75 }, { transform: at(-38, 1), opacity: 0 }], 1250).onfinish = () => e.remove(); }
function banner(a, b) { const e = $('banner'); e.children[0].textContent = a; e.children[1].textContent = b; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
function hint(t, secs = 5) { if (t) $('hint').textContent = t; $('hint').classList.toggle('on', !!t); hintT = t ? secs : 0; }
function card(kind, head, sub, go) { const c = $('card'); c.className = kind ? 'on ' + kind : ''; if (!kind) return; $('head').textContent = head; $('sub').textContent = sub; $('go').textContent = go; }
const coarse = matchMedia('(pointer: coarse)').matches, go = coarse ? 'Tap' : 'Click or press Space', lamps = () => [...$('lights').children].forEach((e, i) => e.classList.toggle('off', i >= sim.lights));
function begin(squall, score = 0) { sim = new Sim((Math.random() * 1e9) | 0, field()); build(); resize(); for (const g of walkers.values()) scene.remove(g); walkers.clear(); iron.visible = false; Art.xray(iron, false); garden.length = 0; petals.count = stems.count = 0; sim.begin(squall, score); card(); $('top').classList.add('on'); lamps(); endT = 0; shown = false; taught = squall ? 9 : 0; struck = null; kites.forEach(k => k.visible = false); start = score; }
let start = 0;

function zap(e, len = 0.36) { struck = { ...e, y: Math.max(0.05, e.h || 0) }; boltT = len; flash = calm ? 0.25 : 0.62 + 0.14 * (e.level || 0); U.uFlashX.value = e.x; shake = 0.25 + 0.2 * (e.level || 0); freeze = 0.05 + 0.03 * (e.level || 0); awake = 1; for (let i = 0; i < 9; i++) bit({ x: e.x, y: struck.y, c: i % 2 ? C.sun : '#ffffff', vx: rnd(-7, 7), vy: rnd(-1, 7), w: 0.09, h: 0.09, life: rnd(0.3, 0.7) }); }
const wreck = (x, h, cols, n = 16) => { for (let i = 0; i < n; i++) bit({ x: x + rnd(-0.4, 0.4), y: rnd(0.4, h), c: cols[i % cols.length], vx: rnd(-5, 5), vy: rnd(1, 9), w: rnd(0.08, 0.34), h: rnd(0.08, 0.2), life: rnd(0.8, 1.7) }); };
const on = {
  squall({ n }) { if (n) start = sim.score; banner(SQUALLS[n].name, SQUALLS[n].line); if (n === 0) { taught = 0; } },
  loose() {}, score({ n, x, h }) { word(`+${num(n)}`, x, h + 1.2, C.sun); },
  hit(e) { zap(e, 0.4); const w = ['', '', 'both', 'three at once', 'four at once'][e.n]; if (w) word(w, e.x, e.h + 2.4); else if (e.peak) word('at full height', e.x, e.h + 2.4); if (taught < 3) { taught = 3; hint('Hold longer to reach wider, and to strike more than one.', 5); } },
  own(e) { zap(e); word('that was ours', e.x, e.h + 1.6, C.pink); if (taught < 9) hint('The chapel was taller. Wait until they stretch.', 5); }, tree(e) { zap(e); word('tree', e.x, e.h + 1.2, C.pink); wreck(e.x, e.h, [C.ink, C.leaf, C.sun], 14); if (taught < 9) hint('The tree was taller. Wait until they stretch.', 5); },
  ground(e) { zap({ ...e, h: 0 }); wreck(e.x, 0.3, [C.ink, C.dusk], 8); }, drink(e) { zap(e); word('the rod drank it', e.x, e.h + 1.2, C.pink); hint('Rods need three rumbles.', 4); }, kitehit(e) { zap(e); word('not the kite', e.x, e.h + 1.2, C.pink); for (let i = 0; i < 14; i++) bit({ x: e.x, y: e.h, c: i % 2 ? C.pink : C.bone, vx: rnd(-3, 3), vy: rnd(0, 4), g: 3, w: 0.2, h: 0.13, life: 1.8 }); },
  dark({ x }) { lamps(); const l = $('lights').children[sim.lights]; l?.animate([{ transform: 'scale(1.9)' }, { transform: 'none' }], 500); shake = Math.max(shake, 0.4); wreck(x, 1.8, [C.dusk2, C.ink, C.sun], 18); }, grab({ x }) { word('they have hold of it', x, 4.6, C.pink); }, relit({ x }) { lamps(); word('a light comes back', x, 3.4, C.sun); }, clear() { hint(''); },
  arm(e) { zap(e); word('that was ours', e.x, e.h + 1.2, C.pink); hint('Wait until its head is the tallest.', 4); }, shrug(e) { zap(e); word('too small', e.x, e.h + 1.2, C.pink); hint('Old Iron needs three rumbles.', 4); }, ironhit(e) { zap(e, 0.6); freeze = 0.16; shake = 1; word(e.left ? `${e.left} more` : 'down it goes', e.x, e.h + 1.6); wreck(e.x, 8, [C.rust, C.ink, C.iron], 26); }, ironfall() { freeze = 0.35; hint(''); },
  burst() { word('it got away from you', sim.x, BASE - 2); }, kitesafe() { word('kite home +500', sim.x, 8, C.sun); }, rumble({ level }) { shake = Math.max(shake, 0.06 + level * 0.07); if (level === 2 && !sim.sawFull) { sim.sawFull = true; word('three rumbles', sim.x, BASE - 1.2, C.sun); } },
  lose() { endT = 0; $('banner').classList.remove('go'); hint(''); }, win() { endT = 0; $('banner').classList.remove('go'); hint(''); lamps(); },
};
function finish() {
  shown = true; ready = performance.now() + 500; $('top').classList.remove('on'); const record = sim.score > best && sim.state === 'win'; if (record) { best = sim.score; store.set(best); }
  if (sim.state === 'win') card('win', 'Clear skies', `${num(sim.score)} points${record ? ', your best yet' : ''}\n${['', 'One light', 'Two lights', 'Three lights', 'Four lights', 'All five lights'][sim.lights]} still on. Longest run ${sim.bestStreak}.\nHold to rain a little.`, `${coarse ? 'Tap here' : 'Press Enter or click here'} to play again`);
  else card('lose', 'All dark', `The town went out in ${SQUALLS[sim.squall].name === 'Old Iron' ? 'the last squall' : 'squall ' + (sim.squall + 1)}.\nThe tallest thing takes the bolt. Make sure it is theirs.`, `${go} to try that squall again`);
}

// ---- the hand
const worldX = e => view.l + e.clientX / W * view.w, keys = {}; $('go').style.pointerEvents = 'auto';
function press() { audio.start(); if (sim.state === 'title') { begin(0); return; } if (shown && sim.state === 'lose' && performance.now() > ready) { begin(sim.squall, start); return; } touching = true; sim.press(true); }
const release = () => { touching = false; sim.press(false); };
addEventListener('pointerdown', e => { if (e.target.closest?.('#sound')) return; if (sim.state === 'win' && shown && e.target.id === 'go') { audio.start(); begin(0); return; } sim.move(worldX(e)); press(); }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || touching) sim.move(worldX(e)); }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, release); addEventListener('contextmenu', e => e.preventDefault());
const sound = () => { audio.start(); audio.mute(!audio.muted); $('sound').classList.toggle('off', audio.muted); }; $('sound').addEventListener('click', e => { sound(); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') return sound(); if (/^Arrow(Left|Right)$|^[ad]$/i.test(e.key)) { keys[/left|^a$/i.test(e.key) ? 'l' : 'r'] = 1; e.preventDefault(); } if (e.key === 'Enter' && sim.state === 'win' && shown) return begin(0); if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(); } }); addEventListener('keyup', e => { if (/^Arrow(Left|Right)$|^[ad]$/i.test(e.key)) keys[/left|^a$/i.test(e.key) ? 'l' : 'r'] = 0; if (e.key === ' ' || e.key === 'Enter') release(); });
document.addEventListener('visibilitychange', () => { audio.pause(document.hidden); release(); last = performance.now(); });

// ---- each frame
function tick(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; const t = now / 1000 % 5000; U.uTime.value = t; if (keys.l || keys.r) sim.move(sim.aim + ((keys.r || 0) - (keys.l || 0)) * 15 * dt);
  if (sim.state === 'title') { titleT += dt; sim.move(Math.sin(titleT * 0.5) * 1.6 + (sim.field > 10 ? 6.5 : 0)); sim.x += (sim.aim - sim.x) * 0.05; if (titleT > 1.2 && Math.floor((titleT - 1.2) / 5) !== tick.k) { tick.k = Math.floor((titleT - 1.2) / 5); flash = calm ? 0.1 : 0.3; U.uFlashX.value = rnd(-12, 12); } }
  if (freeze > 0) freeze -= dt; else { acc += dt; while (acc >= STEP) { acc -= STEP; sim.step(); for (const e of sim.events.splice(0)) { audio.on(e.type, e); on[e.type]?.(e); } if (freeze > 0) { acc = 0; break; } } }
  const s = sim, playing = s.state === 'play', things = playing ? s.things() : [], moving = freeze <= 0;

  // the storm
  const v = (s.x - stormX) / Math.max(dt, 0.004); stormX = s.x; leanX += (clamp(v * 0.045, -0.7, 0.7) - leanX) * damp(8, dt); U.uX.value = s.x; U.uLean.value = -leanX; const ch = clamp(s.charge / 1.35, 0, 1); U.uCharge.value += ((playing ? ch : 0) - U.uCharge.value) * damp(18, dt);
  const look = playing ? s.tallest(s.x, Math.max(s.reach, 3)) : null; U.uLook.value.lerp(new THREE.Vector2(look ? clamp((look.x - s.x) / 3, -1, 1) : Math.sin(t * 0.6) * 0.7, s.state === 'title' ? -0.5 : -1), damp(9, dt)); awake += ((s.state === 'lose' ? 0 : s.state === 'win' ? 0.9 : 1) - awake) * damp(3, dt); U.uAwake.value = awake; if ((blink -= dt) < -rnd(2, 5)) blink = 0.13; U.uBlink.value = blink > 0 ? 1 : 0;
  storm.position.set(s.x, BASE + 2.8, 0); dawn += ((s.state === 'win' ? 1 : 0) - dawn) * damp(s.state === 'win' ? 0.7 : 6, dt); U.uDawn.value = dawn; gloom += ((s.state === 'lose' ? 1 : 0) - gloom) * damp(2, dt); U.uGloom.value = gloom; U.uRain.value = Math.max(0, 1 - dawn * 1.4); flash = Math.max(0, flash - dt * (flash > 0.4 ? 3.4 : 1.6)); U.uFlash.value = flash; U.uWind.value = 0.15 + 0.05 * Math.sin(t * 0.5) + leanX * 0.12;

  // the light under it
  const r = s.reach, top = playing ? s.tallest(s.x, r) : null, show = playing && !s.bolt && boltT <= 0; cone.visible = show; cone.scale.set(r * 2, BASE, 1); cone.position.x = s.x; const cu = cone.material.uniforms; cu.uR.value = r; cu.uA.value += ((s.holding ? 1 : 0.42) - cu.uA.value) * damp(14, dt); cu.uTop.value = top ? top.h : 0; const theirs = !top || top.foe; cu.uC.value.set(theirs ? C.sun : C.pink);
  spark.visible = show && !!top; if (top) { spark.position.set(top.x, top.h + 0.1, 0); spark.star.visible = !!theirs; spark.no.visible = !theirs; spark.star.rotation.z = t * 3; spark.star.scale.setScalar(0.75 + 0.2 * Math.sin(t * 24) + ch * 0.35); spark.no.scale.setScalar(0.72 + 0.06 * Math.sin(t * 9)); }

  // lightning
  wide.clear(); glow.clear(); core.clear(); let shine = 1;
  if (boltT > 0 && struck) { boltT -= dt; const w = 0.06 + 0.035 * struck.level, f = Math.floor(t * 26); if (tick.f !== f || true) { const x0 = s.x + (struck.x - s.x) * 0.2; jag(x0, BASE + 0.4, struck.x, struck.y, w, 15, 0.75 + struck.level * 0.15, 0.2 + struck.level * 0.12); if (struck.y > 0.5) jag(struck.x, struck.y, struck.x + rnd(-0.3, 0.3), 0, w * 0.7, 7, 0.4, 0); let p = struck.chain?.[0]; for (const q of struck.chain?.slice(1) || []) { for (let i = 0; i < 2; i++) jag(p.x, p.h - 0.3, q.x, q.h - 0.3, w * 0.8, 8, 0.7, 0.1); p = q; } } shine = clamp(boltT / 0.14, 0, 1); }
  else if (s.bolt) { const k = 1 - s.bolt.t / 0.26, a = playing ? s.tallest(s.bolt.x, s.bolt.r) : null; jag(s.bolt.x, BASE + 0.3, a ? a.x : s.bolt.x, a ? a.h : 0, 0.035, 12, 0.7, 0.25, k * 0.8); }
  else if (s.level >= 1 && Math.random() < 0.1 + ch * 0.3) { const a = rnd(-r, r) * 0.6; jag(s.x + a, BASE + 0.4, s.x + a + rnd(-1, 1), BASE - rnd(0.8, 2.6), 0.025, 6, 0.4, 0); }
  wide.done(shine * 0.32); glow.done(shine); core.done(shine);

  // the town
  s.town.forEach((b, i) => { const g = town[i], k = b.h / b.h0; g.body.scale.y += (k - g.body.scale.y) * damp(9, dt); g.lit.forEach((m, j) => m.material.color.set(b.lit ? (Math.sin(t * 7 + i * 3 + j) > 0.985 ? C.gold : C.sun) : C.ink)); if (g.sails) g.sails.rotation.z -= dt * (b.lit ? 0.9 : 0.05); const held = s.walkers.some(w => !w.dead && w.pull && w.goal === b.id); g.body.rotation.z = held ? Math.sin(t * 34) * 0.035 : 0; if (!b.lit && playing && Math.random() < 0.12) bit({ x: b.x + rnd(-0.3, 0.3), y: b.h, c: Math.random() < 0.3 ? C.rust : C.dusk2, vx: rnd(0, 0.8), vy: rnd(0.6, 1.5), g: -0.6, w: 0.16, h: 0.16, life: 1.3 }); });
  s.trees.forEach((b, i) => { const g = trees[i]; g.scale.y += (b.h / b.h0 - g.scale.y) * damp(12, dt); g.rotation.z = Math.sin(t * 1.9 + i * 2) * 0.03 * (1 - dawn * 0.6); });

  // the walkers
  const here = new Set(); for (const w of s.walkers) { here.add(w.id); let g = walkers.get(w.id); if (!g) { g = Art.makeWalker(w.kind); g.wid = w.id; walkers.set(w.id, g); scene.add(g); }
    if (w.dead) { const k = 1 - w.dead / 0.9; Art.xray(g, k < 0.4); if (k < 0.4) { g.position.x = w.x + rnd(-0.06, 0.06); g.visible = true; } else if (!g.gone) { g.gone = true; g.visible = false; wreck(w.x, s.height(w), w.kind === 'rod' ? [C.iron, C.ink, C.iron2] : w.kind === 'hopper' ? [C.gold, C.ink, C.sun] : [C.rust, C.ink, C.rust2], 20); } } else if (moving) Art.poseWalker(g, w, s.height(w), dt, k => { const d = clamp(1 - Math.abs(w.x) / 16, 0.2, 1); audio.on(k === 'boing' ? 'boing' : 'step', { g: d }); if (k === 'land') for (let i = 0; i < 4; i++) bit({ x: w.x, y: 0.1, vx: rnd(-3, 3), vy: rnd(0.5, 2), w: 0.1, h: 0.1, life: 0.4 }); }); }
  for (const [id, g] of walkers) if (!here.has(id)) { scene.remove(g); walkers.delete(id); }
  iron.visible = !!s.boss; if (s.boss) { const b = s.boss, p = bossParts(b); if (moving || b.dead) { Art.poseIron(iron, b, p, b.dead ? 0 : dt, () => { audio.on('stomp'); shake = Math.max(shake, b.x < s.field + 2 ? 0.16 : 0.06); }); Art.xray(iron, b.hurt > 0.85 || (b.dead > 0 && b.dead > 3)); const k = b.dead ? clamp(1 - b.dead / 2.9, 0, 1) : 0; iron.position.y = -k * k * 11; iron.rotation.z = b.dead ? Math.sin(t * 30) * 0.02 - k * 0.22 : b.hurt * 0.05 * Math.sin(t * 40); if (b.dead && Math.random() < 0.7) { wreck(b.x + rnd(-2, 2), 5 * (1 - k) + 0.4, [C.rust, C.ink, C.iron, C.sun], 2); shake = Math.max(shake, 0.3); } } }
  kites.forEach((g, i) => { if (s.state === 'win' && dawn > 0.5) { const k = { x: Math.sin(t * 0.32 + i * 2.1) * (s.field - 1.6), v: Math.cos(t * 0.32 + i * 2.1), kx: 0 }; k.kx = k.x - Math.sign(k.v) * 1.1 + Math.sin(t + i) * 0.4; g.visible = true; Art.poseKite(g, k, 6.2 + i * 1.3 + Math.sin(t * 1.3 + i) * 0.5, t + i); } else { g.visible = i === 0 && !!s.kite; if (g.visible) Art.poseKite(g, s.kite, s.kite.h, t); } });

  // afterwards: a little rain, and what it is for
  if (s.state === 'win') { endT += dt; if (touching) { for (let i = 0; i < 2; i++) bit({ x: s.x + rnd(-2.6, 2.6), y: BASE - 0.5, c: '#7fc4d6', vy: -9, g: 5, w: 0.05, h: 0.42, r: 0, s: 0, life: 0.95 }); if (Math.random() < 0.35 && garden.length < FN) { garden.push({ x: s.x + rnd(-2.5, 2.5), y: rnd(-1.6, -0.02), h: rnd(0.3, 0.8), c: [C.pink, C.sun, C.bone, C.rust, '#ff9fb0'][Math.floor(Math.random() * 5)], b: t + 0.7 }); audio.on('sprout'); } } if (!shown && endT > 2.8) finish(); }
  if (garden.length) { garden.forEach((f, i) => { const k = clamp((t - f.b) * 2.4, 0, 1), e = k * (2 - k) * (1 + Math.sin(k * 3.14) * 0.25), sway = Math.sin(t * 2 + f.x) * 0.05; dummy.position.set(f.x, f.y, 0); dummy.scale.set(0.045, f.h * e, 1); dummy.rotation.z = sway; dummy.updateMatrix(); stems.setMatrixAt(i, dummy.matrix); dummy.position.set(f.x - sway * f.h, f.y + f.h * e, 0); dummy.scale.setScalar(0.15 * e); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix); petals.setColorAt(i, tint.set(f.c)); }); dummy.rotation.z = 0; petals.count = stems.count = garden.length; petals.instanceMatrix.needsUpdate = stems.instanceMatrix.needsUpdate = true; petals.instanceColor.needsUpdate = true; }
  if (s.state === 'lose') { endT += dt; if (!shown && endT > 1.5) finish(); }
  flat(C.ink).color.set(C.ink).lerp(tint.set('#1f5148'), dawn * 0.75); flat(C.dusk).color.set(C.dusk).lerp(tint.set('#d9b98a'), dawn * 0.8); flat(C.dusk2).color.set(C.dusk2).lerp(tint.set('#eed9ae'), dawn * 0.8);
  blades.forEach((b, i) => { dummy.position.set(b.x, 0, 0); dummy.rotation.z = -(U.uWind.value * 1.2 + Math.sin(t * 3 + b.x * 0.8 + b.p * 0.2) * 0.14) * (1 - dawn * 0.6); dummy.scale.set(1, b.h, 1); dummy.updateMatrix(); tuft.setMatrixAt(i, dummy.matrix); }); dummy.rotation.z = 0; tuft.instanceMatrix.needsUpdate = true; moveBits(moving ? dt : 0);

  // words that wait for the hand
  if (hintT > 0 && (hintT -= dt) <= 0) hint(''); if (playing && taught < 9 && s.squall === 0) { if (taught === 0 && s.clock > 3.4) { taught = 1; hint(coarse ? 'Press and hold. Slide to move the storm.' : 'Hold the button or Space. The storm follows you.', 60); } if (taught === 1 && s.level >= 0) { taught = 2; hint('Let go when they stand taller than everything else.', 60); } }
  if (playing) { $('score').textContent = num(s.score); const m = 1 + Math.min(4, Math.floor(s.streak / 3)); $('streak').textContent = m > 1 ? `streak ×${m}` : ''; }
  shake = Math.max(0, shake - dt * 2.2); const q = calm ? 0 : shake * shake * 0.35, sx = Math.sin(t * 77) * q, sy = Math.sin(t * 91) * q; camera.left = view.l + sx; camera.right = view.r + sx; camera.top = view.t + sy; camera.bottom = view.b + sy; camera.updateProjectionMatrix();
  audio.tick({ state: s.state, charge: playing ? ch : 0, squall: s.squall }); renderer.render(scene, camera); requestAnimationFrame(tick);
}

// The title is the rule: a row of things, and the lightning takes the tallest.
$('logo').innerHTML = (() => { const F = `font-family="'Six Caps',Anton,Impact,sans-serif"`, T = [['T', 1], ['A', 0.8], ['L', 1.5], ['L', 1.12], ['E', 0.86], ['S', 1.05], ['T', 0.9]], o = [], base = 282; o.push(`<text x="42" y="104" font-size="78" ${F} fill="${C.bone}" stroke="${C.ink}" stroke-width="8" paint-order="stroke" letter-spacing="3">THE</text>`); T.forEach(([c, k], i) => { const x = 82 + i * 72, hot = k > 1.4; o.push(`<g transform="translate(${x} ${base}) scale(1.35 ${k})"><text text-anchor="middle" font-size="190" ${F} fill="${hot ? C.sun : C.bone}" stroke="${C.ink}" stroke-width="9" paint-order="stroke" vector-effect="non-scaling-stroke">${c}</text></g>`); }); o.push(`<path d="M268 -34 L214 34 L238 32 L222 74 L272 14 L247 17 L284 -34 Z" fill="#fff" stroke="${C.ink}" stroke-width="7" paint-order="stroke" stroke-linejoin="round"/>`); o.push(`<text x="560" y="356" text-anchor="end" font-size="84" ${F} fill="${C.bone}" stroke="${C.ink}" stroke-width="8" paint-order="stroke" letter-spacing="3">THING</text>`); return o.join(''); })();
build(); resize(); card('title', '', best ? `Your best: ${num(best)}` : 'You are the storm.\nLightning strikes the tallest thing.', `${go} to start`);
window.__game = () => { const s = sim, c = JSON.parse(JSON.stringify({ state: s.state, squall: s.squall, lights: s.lights, score: s.score, streak: s.streak, chain: s.bestChain, x: s.x, charge: s.charge, level: s.level, time: s.time, clock: s.clock, walkers: s.walkers.length, boss: s.boss && { x: s.boss.x, left: s.boss.left, age: s.boss.age }, wasted: s.wasted, strikes: s.strikes, shown, view, bolt: boltT > 0, kite: !!s.kite })); return c; };
window.__read = f => f(Object.assign(Object.create(Sim.prototype), structuredClone({ ...sim, events: [] })));   // a copy, for the player in play.cjs
requestAnimationFrame(tick);
