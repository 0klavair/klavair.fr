// Ce que le scénario pose dans la ville, en volumes simples comme le reste du décor : trouvailles, grand trousseau,
// losanges des services, ballon à colis, étoile filante.
import * as T from './three.module.js';
import { CLES, trouvaille } from './histoire.js';

export function monde(scene) {
  const mats = new Map(), geos = new Map();
  const mat = (c, lueur = 0) => mats.get(c + lueur) ?? mats.set(c + lueur, new T.MeshStandardMaterial({ color:c, roughness:.4, emissive:c, emissiveIntensity:lueur })).get(c + lueur);
  const geo = (nom, faire) => geos.get(nom) ?? geos.set(nom, faire()).get(nom);
  const m = (parent, g, c, x = 0, y = 0, z = 0, lueur = 0) => { const o = new T.Mesh(g, mat(c, lueur)); o.position.set(x, y, z); parent.add(o); return o; };
  const FORMES = {
    cone:() => new T.ConeGeometry(.3, .38, 7), boule:() => new T.SphereGeometry(.24, 16, 12), aiguille:() => new T.ConeGeometry(.12, .7, 6),
    disque:() => new T.CylinderGeometry(.27, .27, .1, 20), caillou:() => new T.IcosahedronGeometry(.26, 0), plaque:() => new T.BoxGeometry(.46, .28, .06),
    anneau:() => new T.TorusGeometry(.22, .08, 10, 20), gemme:() => new T.OctahedronGeometry(.3, 0), trois:() => new T.TorusKnotGeometry(.15, .07, 48, 8, 2, 3),
  };
  const groupe = () => { const g = new T.Group(); scene.add(g); return g; };
  const sol = groupe(), marques = groupe(), anneau = groupe(), ballon = groupe(), etoile = groupe();
  const objets = new Map();

  // le grand trousseau, au-dessus de la fontaine
  anneau.position.set(0, 4.6, 5.6);
  m(anneau, new T.TorusGeometry(1, .09, 10, 40), '#f6c31c', 0, 0, 0, .15);
  const cles = CLES.map((c, i) => {
    const g = new T.Group(), a = (i - 3) * .42;
    g.position.set(Math.sin(a), -Math.cos(a), 0); g.rotation.z = a * .6; anneau.add(g);
    m(g, new T.TorusGeometry(.17, .06, 8, 18), c.couleur, 0, -.2, 0, .2);
    m(g, new T.BoxGeometry(.09, .55, .07), c.couleur, 0, -.62, 0, .2);
    m(g, new T.BoxGeometry(.17, .08, .07), c.couleur, .1, -.82, 0, .2);
    g.visible = false;
    return g;
  });
  // le ballon et son colis
  m(ballon, new T.SphereGeometry(.7, 20, 16), '#ff5c8a', 0, 1.3, 0, .1).scale.y = 1.18;
  m(ballon, new T.CylinderGeometry(.015, .015, .9, 5), '#777777', 0, .1, 0);
  m(ballon, new T.BoxGeometry(.55, .45, .55), '#ffd23f', 0, -.55, 0);
  m(ballon, new T.BoxGeometry(.58, .09, .58), '#0d0d0d', 0, -.55, 0);
  ballon.visible = false;
  m(etoile, new T.OctahedronGeometry(.42, 0), '#fff2a8', 0, 0, 0, 1);
  for (let i = 1; i < 6; i++) m(etoile, new T.OctahedronGeometry(.34 - i * .05, 0), '#ffd23f', i * .55, i * .7, 0, .9);
  etoile.visible = false;
  let vol = null;

  return {
    poser(liste) {
      for (const [o, mesh] of objets) if (!liste.includes(o)) { sol.remove(mesh); objets.delete(o); }
      for (const o of liste) {
        if (objets.has(o)) continue;
        const x = trouvaille(o.k), g = new T.Group();
        m(g, geo(x.forme, FORMES[x.forme]), x.couleur, 0, 0, 0, o.pour ? .6 : .18);
        const rond = new T.Mesh(geo('rond', () => new T.RingGeometry(.36, .46, 24)), mat(o.pour ? '#ffd23f' : '#ffffff', .7));
        rond.rotation.x = -Math.PI / 2; rond.position.y = -.38; g.add(rond);
        g.scale.setScalar(1.6); g.position.set(o.x, .62, o.z); sol.add(g); objets.set(o, g);
      }
    },
    cles(n) { cles.forEach((c, i) => c.visible = i < n); },
    // un losange au-dessus de ceux qui attendent quelque chose
    marquer(places) {
      while (marques.children.length < places.length) m(marques, geo('losange', () => new T.OctahedronGeometry(.22, 0)), '#ffd23f', 0, 0, 0, .7);
      marques.children.forEach((c, i) => { c.visible = i < places.length; if (c.visible) c.position.copy(places[i]).y += 1.25; });
    },
    lancer(type, temps) {
      if (vol) return false;
      const sens = Math.random() < .5 ? 1 : -1;
      vol = type === 'ballon' ? { type, t0:temps, duree:24, sens, z:Math.random() * 9 - 1, o:ballon }
        : { type, t0:temps, duree:11, x:Math.random() * 14 - 7, z:Math.random() * 8 + 1, o:etoile };
      vol.o.visible = true;
      return true;
    },
    get vol() { return vol; },
    finir() { if (vol) vol.o.visible = false; vol = null; },
    vivre(temps) {
      for (const g of objets.values()) { g.children[0].rotation.y = temps * 1.6 + g.position.x; g.children[0].position.y = Math.sin(temps * 3 + g.position.z) * .08; }
      for (const c of marques.children) { c.rotation.y = temps * 2.4; c.scale.setScalar(1 + .12 * Math.sin(temps * 5)); }
      anneau.rotation.y = Math.sin(temps * .5) * .35;
      if (!vol) return;
      const k = (temps - vol.t0) / vol.duree;
      if (k >= 1) return this.finir();
      if (vol.type === 'ballon') vol.o.position.set(vol.sens * (k * 30 - 15), 3 + Math.sin(temps * 1.7) * .3, vol.z);
      else { const t = Math.min(1, k * 4); vol.o.position.set(vol.x + (1 - t) * 9, 1.4 + (1 - t) * 14, vol.z); vol.o.rotation.y = temps * 4; }
    },
    // le doigt : ce qui est sous lui, à 40 px près
    toucher(x, y, camera) {
      const v = new T.Vector3();
      const loin = p => { v.copy(p).project(camera); return v.z < 1 ? Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y) : Infinity; };
      if (vol && loin(vol.o.position) < 56) return { vol:vol.type };
      let mieux = null, d = 40;
      for (const [o, g] of objets) { const e = loin(g.position); if (e < d) { d = e; mieux = o; } }
      return mieux ? { objet:mieux } : null;
    },
    position:o => objets.get(o)?.position,
  };
}
