// A storm that thinks a quarter of a second ahead. It can only do what a hand can: be somewhere, hold, let go.
import { FALL, KINDS, BOSS } from './sim.js';
export function think(s, slack = 0.05) {   // returns { x, hold }
  const foes = s.walkers.filter(w => !w.dead && Math.abs(w.x) < s.field + 0.4); let goal = null;
  const boss = s.boss && !s.boss.dead && s.boss.x < s.field - 1 ? s.boss : null, urgent = w => (w.pull ? -9 : Math.abs(w.x) - Math.abs(w.v) * 3);
  if (foes.length) goal = foes.reduce((a, b) => urgent(b) < urgent(a) ? b : a); if (boss && (!goal || (Math.abs(goal.x) > 4 && !goal.pull))) goal = boss;
  if (!goal) return { x: s.x, hold: false };
  const need = goal === boss ? 2 : KINDS[goal.kind].need || 0, x = goal.x + (goal === boss ? 0 : goal.v * FALL), good = d => { const t = s.tallest(s.x, s.reach, FALL + d); return t && t.foe && !(t.foe.kind === 'rod' && s.level < 2) && !(t.foe === boss && s.level < 2); };
  if (!s.holding) return { x, hold: Math.abs(s.x - x) < 1.2 && !s.bolt && s.rest <= 0 };
  if (s.charge <= 0) return { x, hold: true };
  return { x, hold: !(s.level >= need && good(0) && good(slack) && Math.abs(s.x - x) < s.reach) };
}
