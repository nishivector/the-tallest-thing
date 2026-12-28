// THE TALLEST THING: the whole game, without a pixel or a sound in it.
// You are the storm. Lightning takes the tallest thing within reach, whoever it belongs to.
// The page, the bot and the tests all run this same file. x is along the ground, h is height; the cloud's belly is at 11.2.

export const STEP = 1 / 120;
export const BASE = 11.2;
export const FALL = 0.26;                    // from letting go to the strike: the leader has to find its way down
export const REACH = { min: 0.8, max: 4.0, rate: 2.35 };
export const LEVELS = [0, 0.5, 1.2];         // seconds of holding for one rumble, two, three
export const JUMPS = [0, 1, 3];              // how many more it takes with it
export const SPARK = 2.7;                    // how far a bolt can jump
export const BURST = 3.4;                    // nobody holds a storm for longer than this

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pulse = p => 0.5 - 0.5 * Math.cos(p * TAU);
export const KINDS = {
  stilt:  { speed: 0.62, beat: 2.5, h: p => 1.9 + 2.9 * pulse(p) },                                  // stretches and folds
  hopper: { speed: 0.95, beat: 1.5, h: p => p < 0.25 ? 1.15 : 1.35 + 4.3 * 4 * ((p - 0.25) / 0.75) * (1 - (p - 0.25) / 0.75) },
  rod:    { speed: 0.42, beat: 3.2, h: p => 5.1 + 0.5 * pulse(p), need: 2 },                          // drinks anything less than a full charge
};
// Each squall: a rule in one line, and [second, side, kind] for everything that walks in.
export const SQUALLS = [
  { name: 'First drops', line: 'Lightning strikes the tallest thing.', pace: 1, walkers: [[1, 1, 'stilt'], [8, -1, 'stilt'], [14, 1, 'stilt'], [17, -1, 'stilt'], [22, 1, 'stilt'], [23.2, 1, 'stilt']] },
  { name: 'Hail', line: 'Hoppers are only tall for a moment.', pace: 1.1, walkers: [[1, -1, 'hopper'], [6, 1, 'hopper'], [9, 1, 'stilt'], [12, -1, 'hopper'], [13, -1, 'stilt'], [17, 1, 'hopper'], [18, 1, 'hopper'], [21, -1, 'stilt'], [24, 1, 'stilt'], [25, -1, 'hopper'], [27, 1, 'hopper']] },
  { name: 'Kite weather', line: 'The kite is taller. Leave the kite alone.', pace: 1.15, walkers: [[2, 1, 'stilt'], [4, 1, 'kite'], [5.5, 1, 'hopper'], [9, -1, 'stilt'], [10, -1, 'stilt'], [14, 1, 'hopper'], [17, 1, 'stilt'], [19, -1, 'kite'], [20, -1, 'hopper'], [21, 1, 'stilt'], [24, -1, 'stilt'], [26, -1, 'hopper'], [28, 1, 'stilt'], [29, 1, 'hopper']] },
  { name: 'Heavy weather', line: 'Rods drink small bolts. Hold for three rumbles.', pace: 1.2, walkers: [[1, -1, 'rod'], [8, 1, 'stilt'], [9, 1, 'stilt'], [12, 1, 'rod'], [13, 1, 'hopper'], [17, -1, 'stilt'], [18, -1, 'hopper'], [21, -1, 'rod'], [22, -1, 'stilt'], [23, 1, 'kite'], [26, 1, 'hopper'], [27, 1, 'stilt'], [30, 1, 'rod'], [31, 1, 'hopper'], [32, -1, 'stilt']] },
  { name: 'Old Iron', line: 'It holds two houses up. Wait for its head.', pace: 1.1, boss: true, walkers: [[12, -1, 'stilt'], [19, -1, 'hopper'], [27, -1, 'hopper'], [34, -1, 'stilt'], [41, -1, 'hopper'], [48, -1, 'stilt'], [55, -1, 'hopper'], [62, -1, 'stilt'], [69, -1, 'hopper']] },
];
export const TOWN = [['mill', -2.75, 2.75], ['house', -1.35, 1.75], ['chapel', 0, 3.6], ['inn', 1.35, 2.05], ['tower', 2.7, 2.7]];
export const BOSS = { hits: 3, arm: 2.05, beat: 3.6 };
export function bossParts(b, dt = 0) {     // the head goes up and down between two borrowed houses
  const p = ((b.age + dt) / BOSS.beat) % 1, up = clamp(Math.sin((p - 0.42) * TAU) * 1.9, 0, 1), e = up * up * (3 - 2 * up);
  return { head: 5.9 + 3.6 * e, left: 7.7 + 0.45 * Math.sin((b.age + dt) * 1.3), right: 7.7 + 0.45 * Math.sin((b.age + dt) * 1.3 + 2) };
}

export class Sim {
  constructor(seed = 1, field = 7.2) { this.seed = seed >>> 0; this.field = field; this.events = []; this.state = 'title'; this.time = 0; this.reset(0); }
  rnd() { let t = (this.seed = (this.seed + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  emit(type, data) { this.events.push({ type, ...data }); }
  reset(squall, score = 0) {
    this.x = 0; this.aim = 0; this.holding = false; this.charge = 0; this.level = -1; this.rest = 0; this.bolt = null; this.score = score; this.streak = 0; this.bestStreak = 0; this.bestChain = 0; this.strikes = 0; this.wasted = 0;
    this.town = TOWN.map(([kind, x, h], i) => ({ id: 'b' + i, kind, x, h0: h, h, lit: true, own: true })); const far = this.field * 0.72;
    this.trees = [[-far - 0.4, 3.1], [-far + 1.1, 2.5], [far - 0.7, 2.7], [far + 0.6, 3.2]].map(([x, h], i) => ({ id: 't' + i, kind: 'tree', x, h0: h, h, own: true }));
    this.walkers = []; this.kite = null; this.boss = null; this.id = 0; this.squall = squall; this.gap = 0;
  }
  begin(squall = 0, score = 0) { this.reset(squall, score); this.state = 'play'; this.open(); }
  open() { const s = SQUALLS[this.squall]; this.clock = 0; this.gap = 0; this.queue = s.walkers.slice(); if (s.boss) this.boss = { id: 'boss', x: this.field + 4.5, age: 0, left: BOSS.hits, hurt: 0, back: 0 }; this.emit('squall', { n: this.squall }); }
  get lights() { return this.town.reduce((n, b) => n + b.lit, 0); }
  get reach() { return Math.min(REACH.max, REACH.min + this.charge * REACH.rate); }
  get edge() { return this.field + 2.2; }

  // The verb: hold to gather, move while you hold, let go to strike.
  move(x) { this.aim = clamp(x, -this.field, this.field); }
  press(on) { if (on && !this.holding && this.state === 'play') { this.holding = true; } else if (!on && this.holding) { this.holding = false; if (this.charge > 0) this.loose(); } }
  loose() { if (this.bolt || this.state !== 'play') { this.charge = 0; this.level = -1; return; } this.bolt = { x: this.x, r: this.reach, level: Math.max(0, this.level), t: FALL }; this.emit('loose', { ...this.bolt }); this.charge = 0; this.level = -1; }

  height(w, dt = 0) { return KINDS[w.kind].h(((w.age + dt) / KINDS[w.kind].beat * (w.pace || 1)) % 1); }
  // Everything that could be struck, dt from now. Whoever is still at the edge of the picture is out of reach.
  things(dt = 0) {
    const out = []; for (const w of this.walkers) if (!w.dead && Math.abs(w.x) < this.field + 0.4) out.push({ x: w.x + (w.pull ? 0 : w.v * dt), h: this.height(w, dt), foe: w });
    for (const b of this.town) out.push({ x: b.x, h: b.h, own: b }); for (const t of this.trees) out.push({ x: t.x, h: t.h, own: t });
    if (this.kite) out.push({ x: this.kite.kx + this.kite.v * dt, h: this.kite.h, own: this.kite });
    if (this.boss && !this.boss.dead && this.boss.x < this.field - 1) { const p = bossParts(this.boss, dt), b = this.boss; out.push({ x: b.x, h: p.head, foe: b, head: true }, { x: b.x - BOSS.arm, h: p.left, own: b, arm: -1 }, { x: b.x + BOSS.arm, h: p.right, own: b, arm: 1 }); }
    return out;
  }
  tallest(x, r, dt = 0) { let best = null; for (const t of this.things(dt)) if (Math.abs(t.x - x) <= r && (!best || t.h > best.h)) best = t; return best; }

  step() {
    this.time += STEP; if (this.state === 'win') { this.x += (this.aim - this.x) * 0.03; return; } if (this.state !== 'play') return;
    const dt = STEP; this.x += clamp((this.aim - this.x) * 11, -17, 17) * dt; this.rest = Math.max(0, this.rest - dt);
    if (this.holding && this.rest <= 0 && !this.bolt) { this.charge += dt; const l = this.charge >= LEVELS[2] ? 2 : this.charge >= LEVELS[1] ? 1 : 0; if (l !== this.level) { this.level = l; this.emit('rumble', { level: l }); } if (this.charge > BURST) { this.emit('burst'); this.loose(); this.holding = false; } }
    if (this.bolt && (this.bolt.t -= dt) <= 0) { const b = this.bolt; this.bolt = null; this.rest = 0.16; this.strike(b); if (this.state !== 'play') return; }
    this.arrive(dt); this.walk(dt); if (this.kite) this.fly(dt); if (this.boss) this.iron(dt);
    if (this.lights === 0) { this.state = 'lose'; this.emit('lose', { squall: this.squall }); return; }
    if (!this.queue.length && !this.walkers.length && !this.kite && !this.boss) {
      if (!this.gap) { this.gap = 0.001; if (SQUALLS[this.squall].boss) { this.state = 'win'; this.score += this.lights * 1000; this.emit('win', { lights: this.lights }); return; } const b = this.town.find(b => !b.lit); if (b) { b.lit = true; b.h = b.h0; this.emit('relit', { id: b.id, x: b.x }); } for (const t of this.trees) t.h = t.h0; this.emit('clear', { n: this.squall }); }
      this.gap += dt; if (this.gap > 2.6) { this.squall++; this.open(); }
    }
  }
  arrive(dt) {
    this.clock += dt; const pace = SQUALLS[this.squall].pace;
    while (this.queue.length && this.queue[0][0] <= this.clock) {
      const [, side, kind] = this.queue.shift(), x = side * this.edge; if (this.boss?.dead) continue;
      if (kind === 'kite') { this.kite = { id: ++this.id, kind: 'kite', x, side, v: -side * this.field / 9, age: 0, kx: x, h: 6.4 }; this.emit('kite'); continue; }
      const v = -side * KINDS[kind].speed * pace * (this.field / 7.2); this.walkers.push({ id: ++this.id, kind, x, v, side, pace, age: this.rnd() * KINDS[kind].beat, pull: 0, goal: null }); this.emit('arrive', { kind, side });
    }
  }
  walk(dt) {
    for (const w of [...this.walkers]) {
      w.age += dt; if (w.dead) { if ((w.dead -= dt) <= 0) this.walkers.splice(this.walkers.indexOf(w), 1); continue; }
      if (w.kind === 'hopper' && ((w.age / KINDS.hopper.beat * w.pace) % 1) < 0.25) { /* lands, and gathers itself */ } else if (!w.pull) w.x += w.v * dt * (w.kind === 'hopper' ? 1.33 : 1);
      let near = null; for (const b of this.town) if (b.lit && (!near || Math.abs(b.x - w.x) < Math.abs(near.x - w.x))) near = b;
      if (!near) continue; w.goal = near.id; const d = near.x - w.x;
      if (Math.abs(d) < 0.55) { if (!w.pull) this.emit('grab', { x: near.x, id: near.id }); w.pull += dt; if (w.pull > 2.6) { w.pull = 0; this.douse(near, 'pulled'); } } else { w.pull = 0; w.v = Math.sign(d) * Math.abs(w.v); }
    }
  }
  douse(b, how) { b.lit = false; b.h = b.h0 * 0.42; this.streak = 0; this.emit('dark', { x: b.x, id: b.id, how, lights: this.lights }); }
  fly(dt) { const k = this.kite; k.age += dt; k.x += k.v * dt; k.kx = k.x - Math.sign(k.v) * 1.1 + Math.sin(k.age * 1.1) * 0.5; k.h = 6.4 + Math.sin(k.age * 1.7) * 0.6; if (Math.abs(k.x) > this.edge + 1.5) { this.kite = null; this.score += 500; this.emit('kitesafe'); } }
  iron(dt) {
    const b = this.boss; b.age += dt; b.hurt = Math.max(0, b.hurt - dt);
    if (b.dead) { if ((b.dead -= dt) <= 0) this.boss = null; return; }
    if (b.back > 0) { b.back -= dt; b.x += 3 * dt; } else b.x -= b.x > this.field - 1.4 ? 1.5 * dt : (0.2 + (BOSS.hits - b.left) * 0.06) * (this.field / 7.2) * dt;
    const next = this.town.filter(t => t.lit).sort((p, q) => q.x - p.x)[0]; if (next && b.x - BOSS.arm < next.x + 0.3) { this.douse(next, 'trodden'); }
  }

  strike(b) {
    this.strikes++; const t = this.tallest(b.x, b.r); const hit = { x: b.x, level: b.level, chain: [] };
    if (!t) { this.waste(); this.emit('ground', hit); return; }
    hit.x = t.x; hit.h = t.h;
    if (t.arm) { this.waste(); const l = this.town.filter(b => b.lit)[0]; this.emit('arm', { ...hit, side: t.arm }); if (l) this.douse(l, 'struck'); return; }
    if (t.own) {
      this.waste(); if (t.own.kind === 'kite') { this.emit('kitehit', hit); this.kite = null; const l = this.town.filter(b => b.lit).at(-1); if (l) this.douse(l, 'kite'); return; }
      if (t.own.kind === 'tree') { t.own.h = t.own.h0 * 0.4; this.emit('tree', { ...hit, id: t.own.id }); return; }
      this.emit('own', { ...hit, id: t.own.id }); if (t.own.lit) this.douse(t.own, 'struck'); return;
    }
    const w = t.foe;
    if (w === this.boss) {
      if (b.level < 2) { this.waste(); this.emit('shrug', hit); return; }
      w.left--; w.hurt = 1.2; w.back = 0.9; w.age = 0; this.streak++; this.pay(2000, t.x, t.h); this.emit('ironhit', { ...hit, left: w.left }); if (w.left <= 0) { w.dead = 3.4; for (const o of this.walkers) if (!o.dead) o.dead = 0.9; this.queue = []; this.emit('ironfall', hit); } return;
    }
    if (b.level < (KINDS[w.kind].need || 0)) { this.waste(); this.emit('drink', { ...hit, id: w.id }); return; }
    // down it goes, and along to whoever stands closest
    let at = w; const took = [w], peak = t.h > KINDS[w.kind].h(0.5) - 0.35;
    for (let n = JUMPS[b.level]; n > 0; n--) { let best = null; for (const o of this.walkers) if (!o.dead && !took.includes(o) && Math.abs(o.x - at.x) < SPARK && (!KINDS[o.kind].need || b.level >= 2) && (!best || Math.abs(o.x - at.x) < Math.abs(best.x - at.x))) best = o; if (!best) break; took.push(best); at = best; }
    this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); this.bestChain = Math.max(this.bestChain, took.length); hit.chain = took.map(o => ({ id: o.id, kind: o.kind, x: o.x, h: this.height(o) }));
    for (const o of took) o.dead = 0.9; const n = took.length; this.emit('hit', { ...hit, n, peak, streak: this.streak }); this.pay(100 * n * n + (peak ? 100 : 0), t.x, t.h);
  }
  waste() { this.wasted++; this.streak = 0; }
  pay(n, x, h) { const s = n * (1 + Math.min(4, Math.floor(this.streak / 3))); this.score += s; this.emit('score', { n: s, x, h }); }
}
