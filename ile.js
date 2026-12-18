// L'île : une graine donne toujours la même côte, les mêmes bois, les mêmes boutiques aux mêmes places.
import { hasard } from './jeu.js';

export function ile(graine) {
  const r = hasard(graine, 'ile');
  const vagues = [2, 3, 5, 7].map(n => ({ n, a:(1.6 + r() * 3.4) / Math.sqrt(n), p:r() * Math.PI * 2 }));
  // le centre reste une ville bien plate ; la côte, elle, change d'une partie à l'autre
  const rayon = q => vagues.reduce((s, v) => s + v.a * Math.sin(q * v.n + v.p), 0);
  const cote = (q, marge = 0) => {
    const ex = Math.cos(q), ez = Math.sin(q);
    const base = 1 / Math.hypot(ex / 45, ez / 32);  // une ellipse qui contient toute la ville
    return Math.max(base - 1.5, base + rayon(q)) + marge;
  };
  const point = (q, marge = 0) => [Math.cos(q) * cote(q, marge), Math.sin(q) * cote(q, marge) + 1];

  const nature = [];
  const libre = (x, z) => Math.abs(x) > 39 || z < -20 || z > 19.5;
  for (let i = 0; i < 1500 && nature.length < 90; i++) {
    const q = r() * Math.PI * 2, d = Math.sqrt(r()) * cote(q, -2.2);
    const x = Math.cos(q) * d, z = Math.sin(q) * d + 1;
    if (!libre(x, z) || nature.some(n => (n.x - x) ** 2 + (n.z - z) ** 2 < 5.5)) continue;
    const t = r();
    nature.push({ x, z, k:t < .55 ? 'arbre' : t < .75 ? 'fleurs' : t < .9 ? 'rocher' : 'palmier', e:.8 + r() * .5 });
  }
  const ilots = Array.from({ length:3 + Math.floor(r() * 3) }, () => {
    const q = r() * Math.PI * 2, [x, z] = point(q, 9 + r() * 14);
    return { x, z, t:1.4 + r() * 2.6 };
  });
  const melange = liste => liste.map(v => [r(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  return { graine, cote, point, nature, ilots, ponton:Math.PI * (.3 + r() * .4), commerces:melange(['cafe', 'boulangerie', 'bibliotheque', 'poste']) };
}
