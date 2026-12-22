// Les badges sont des objets : l'un passe devant ou derrière l'autre, jamais à travers.
// L'ordre devant/derrière ne change que lorsque deux badges ne se touchent pas. S'il doit changer alors qu'ils se
// chevauchent, ils s'écartent d'abord, échangent leur rang, puis reprennent leur chemin. S'ils n'ont pas la place
// de s'écarter, ils renoncent à échanger : l'un reste derrière.
'use strict';
const Profondeur = (() => {
  let ordre = [];                 // du fond vers l'avant
  const etats = new Map();        // élément -> { x, y (écartement en cours), bloque (depuis quand) }
  const MARGE = 1.04;

  // « a devrait être devant b » : le rang demandé d'abord, puis la taille (le plus gros est le plus près)
  const devant = (a, b) => a.z !== b.z ? a.z > b.z : a.h > b.h * 1.07;
  // distance entre les deux, comptée en « largeurs de badge » : moins de 1, ils se touchent
  const ecartement = (a, b, ea, eb) => Math.hypot((b.cx + eb.x - a.cx - ea.x) / (a.rx + b.rx), (b.cy + eb.y - a.cy - ea.y) / (a.ry + b.ry));

  // liste : [{ el, x, y (centre de la photo, px), h, z }] ; rend [{ el, dx, dy, rang }]
  function regler(liste, dt, ms, W) {
    const vus = new Map(liste.map(i => [i.el, { ...i, cx:i.x, cy:i.y + .05 * i.h, rx:.36 * i.h, ry:.43 * i.h }]));
    for (const el of etats.keys()) if (!vus.has(el)) etats.delete(el);
    ordre = ordre.filter(el => vus.has(el));
    for (const [el, i] of vus) {
      if (ordre.includes(el)) continue;
      const k = ordre.findIndex(o => devant(vus.get(o), i));
      ordre.splice(k < 0 ? ordre.length : k, 0, el);
      etats.set(el, { x:0, y:0, bloque:0 });
    }
    // les échanges permis : seulement deux voisins de rang qui ne se touchent pas
    for (let passe = 0; passe < ordre.length; passe++) {
      for (let k = 0; k + 1 < ordre.length; k++) {
        const a = vus.get(ordre[k]), b = vus.get(ordre[k + 1]), ea = etats.get(ordre[k]), eb = etats.get(ordre[k + 1]);
        if (!devant(a, b)) continue;
        if (ecartement(a, b, ea, eb) >= 1) {
          [ordre[k], ordre[k + 1]] = [ordre[k + 1], ordre[k]];
          ea.bloque = 0;
        }
      }
    }
    // ceux qui attendent d'échanger s'écartent, chacun de son côté
    const voeux = new Map(ordre.map(el => [el, { x:0, y:0, n:0 }]));
    const zero = { x:0, y:0 };
    for (let k = 0; k < ordre.length; k++) {
      for (let j = k + 1; j < ordre.length; j++) {
        const a = vus.get(ordre[k]), b = vus.get(ordre[j]);
        if (!devant(a, b)) continue;
        const d = ecartement(a, b, zero, zero);
        if (d >= MARGE) continue;
        let ux = (b.cx - a.cx) / (a.rx + b.rx), uy = (b.cy - a.cy) / (a.ry + b.ry) * .6;
        const l = Math.hypot(ux, uy);
        if (l < .04) { ux = k % 2 ? -1 : 1; uy = 0; } else { ux /= l; uy /= l; }
        // plus l'attente dure, plus ils s'écartent : on n'échange qu'une fois séparés
        const attente = etats.get(a.el).bloque ? Math.min(1.5, (ms - etats.get(a.el).bloque) / 1200) : 0;
        const manque = (MARGE - d) * (1.12 + attente);
        const va = voeux.get(a.el), vb = voeux.get(b.el);
        const depuis = etats.get(a.el).bloque;
        if (depuis && ms - depuis > 3000) { va.n++; vb.n++; continue; }   // pas la place : ils arrêtent de pousser
        va.x -= ux * manque * (a.rx + b.rx) / 2; va.y -= uy * manque * (a.ry + b.ry) / 2; va.n++;
        vb.x += ux * manque * (a.rx + b.rx) / 2; vb.y += uy * manque * (a.ry + b.ry) / 2; vb.n++;
      }
    }
    return ordre.map((el, rang) => {
      const i = vus.get(el), e = etats.get(el), v = voeux.get(el);
      // on reste à l'écran
      const vx = Math.max(Math.min(0, i.rx - i.cx), Math.min(Math.max(0, W - i.rx - i.cx), v.x));
      const suite = 1 - Math.exp(-dt * (v.n ? 15 : 6));
      e.x += (vx - e.x) * suite;
      e.y += (v.y - e.y) * suite;
      if (v.n) e.bloque ||= ms; else e.bloque = 0;
      return { el, dx:e.x, dy:e.y, rang };
    });
  }

  return { regler };
})();
