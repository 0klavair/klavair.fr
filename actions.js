// Ce que fait un habitant une fois arrivé : une liste à lui, qui change chaque jour, et une pose pour chaque action.
import { hasard } from './jeu.js';

const P = Math.PI, s = Math.sin, a = Math.abs, cloche = u => s(P * u);
// u : avancement de 0 à 1 ; t : secondes depuis le début. Une pose : décalage (x, y, z), cap, roulis (rot), étirement (sx, sy).
export const ACTIONS = {
  saute:     { d:1.4, pose:u => ({ y:a(s(u * 2 * P)) * .7, sy:1 + a(s(u * 2 * P)) * .08 }) },
  toupie:    { d:2.2, pose:u => ({ cap:u * 4 * P, y:cloche(u) * .15 }) },
  salto:     { d:1.1, pose:u => ({ y:cloche(u) * 1.2, rot:-u * 2 * P }) },
  danse:     { d:4.2, pose:(u, t) => ({ x:s(t * 5) * .28, y:a(s(t * 10)) * .18, rot:s(t * 5) * .22, cap:s(t * 2.5) * .7 }) },
  moonwalk:  { d:3.4, pose:(u, t) => ({ x:s(u * 2 * P) * 1.1, cap:(u < .5 ? -1 : 1) * 1.4, rot:s(t * 8) * .06 }) },
  salue:     { d:1.8, pose:(u, t) => ({ rot:s(t * 9) * .26 * cloche(u), y:cloche(u) * .12 }) },
  assis:     { d:5.0, pose:u => ({ sy:1 - .2 * Math.min(1, cloche(u) * 3), sx:1 + .08 * Math.min(1, cloche(u) * 3) }) },
  sieste:    { d:6.0, pose:(u, t) => ({ rot:Math.min(1, cloche(u) * 4) * 1.25, sy:1 + s(t * 2.4) * .05 }) },
  tourne:    { d:4.0, pose:u => ({ x:(Math.cos(u * 2 * P) - 1) * .9, z:s(u * 2 * P) * .9, cap:-u * 2 * P, y:a(s(u * 16 * P)) * .12 }) },
  zigzag:    { d:3.6, pose:(u, t) => ({ x:s(u * 6 * P) * .8 * cloche(u), z:cloche(u) * 1.1, y:a(s(t * 11)) * .12 }) },
  cherche:   { d:3.2, pose:u => ({ cap:s(u * 4 * P) * 2.1, sy:1 - .07 * a(s(u * 4 * P)) }) },
  eternue:   { d:1.2, pose:u => u < .65 ? { rot:-u * .5, sy:1 + u * .2 } : { rot:.45 * (1 - u) * 3, sy:.82, y:(1 - u) * .5 } },
  etire:     { d:2.4, pose:u => ({ sy:1 + .32 * cloche(u), sx:1 - .16 * cloche(u) }) },
  chante:    { d:3.6, pose:(u, t) => ({ y:a(s(t * 4)) * .14, sx:1 + s(t * 8) * .07, sy:1 - s(t * 8) * .07 }) },
  applaudit: { d:1.9, pose:(u, t) => ({ sx:1 + a(s(t * 14)) * .14, y:a(s(t * 7)) * .1 }) },
  tremble:   { d:1.6, pose:(u, t) => ({ x:s(t * 46) * .08, rot:s(t * 39) * .09 }) },
  cache:     { d:3.0, pose:u => ({ sy:1 - .6 * Math.min(1, cloche(u) * 2.2), sx:1 + .2 * cloche(u) }) },
  fier:      { d:2.0, pose:u => ({ sx:1 + .22 * cloche(u), sy:1 + .14 * cloche(u), y:cloche(u) * .1 }) },
  pendule:   { d:3.0, pose:(u, t) => ({ rot:s(t * 4.2) * .55 * cloche(u), x:s(t * 4.2) * -.2 * cloche(u) }) },
  chasses:   { d:2.8, pose:(u, t) => ({ x:s(u * 4 * P) * .7, y:a(s(t * 8)) * .2 }) },
  roule:     { d:2.6, pose:u => ({ x:s(u * P) * 1.5, rot:(u < .5 ? -1 : 1) * s(u * P) * 4 * P, y:cloche(u) * .15 }) },
  bondit:    { d:2.0, pose:u => ({ z:cloche(u) * 1.3, y:a(s(u * 4 * P)) * .55 }) },
  reve:      { d:4.5, pose:(u, t) => ({ y:cloche(u) * .9 + s(t * 2) * .08 * cloche(u), rot:s(t * 1.6) * .1 }) },
  reflechit: { d:2.8, pose:u => ({ rot:.2 * cloche(u), cap:cloche(u) * 1.1 }) },
};
const NOMS = Object.keys(ACTIONS), NEUTRE = { x:0, y:0, z:0, cap:0, rot:0, sx:1, sy:1 };

/** Sa liste du jour : huit actions différentes. */
export function liste(graine, jour, id) {
  const r = hasard(graine, 'liste', jour, id), reste = [...NOMS], l = [];
  while (l.length < 8) l.push(reste.splice(Math.floor(r() * reste.length), 1)[0]);
  return l;
}

/** Fait avancer la liste d'un habitant et rend sa pose du moment. `libre` faux : il ne fait rien. */
export function pose(a_, etat, temps, libre) {
  const m = a_.agenda ??= { rang:0, debut:0, pause:temps + (a_.phase % 6) * .5, jour:0, l:[] };
  if (m.jour !== etat.jour) { m.jour = etat.jour; m.l = liste(etat.graine, etat.jour, a_.h.id); m.rang = 0; m.debut = 0; }
  if (!libre) { m.debut = 0; return NEUTRE; }
  if (!m.debut) { if (temps < m.pause) return NEUTRE; m.debut = temps; }
  const act = ACTIONS[m.l[m.rang % m.l.length]], u = (temps - m.debut) / act.d;
  if (u >= 1) { m.debut = 0; m.rang++; m.pause = temps + 1.2 + (a_.phase % 3) * .5; return NEUTRE; }
  return { ...NEUTRE, ...act.pose(u, temps - m.debut) };
}
