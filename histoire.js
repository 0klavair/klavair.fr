// Le scénario (SCENARIO.md) : trouvailles, services, cœurs, clés du grand trousseau. Aucun affichage ici.

export const TROUVAILLES = [   // sorte, couleur, forme, prix, poids (chance de sortir)
  ['coquillage', '#ffb3c7', 'cone', 3, 14], ['trefle', '#5ce08a', 'trois', 3, 14], ['bille', '#48c2f6', 'boule', 3, 13],
  ['plume', '#f4f2ea', 'aiguille', 4, 11], ['bouton', '#ff7a59', 'disque', 4, 11], ['galet', '#8b7bff', 'caillou', 4, 10],
  ['ticket', '#ffd23f', 'plaque', 5, 9], ['ruban', '#ff2bd6', 'anneau', 6, 8], ['piece', '#f6c31c', 'disque', 10, 5], ['cristal', '#9ff3ff', 'gemme', 18, 3],
].map(([k, couleur, forme, prix, poids]) => ({ k, couleur, forme, prix, poids }));
export const trouvaille = k => TROUVAILLES.find(x => x.k === k);

export const CLES = [
  { but:'connus', n:3, prix:40, couleur:'#c98a4b' }, { but:'trouves', n:8, prix:50, couleur:'#5ce08a' },
  { but:'services', n:3, prix:60, couleur:'#48c2f6' }, { but:'surprises', n:3, prix:60, couleur:'#8b7bff' },
  { but:'coeurs', n:3, prix:80, couleur:'#ff5c8a' }, { but:'parts', n:3, prix:100, couleur:'#ff7a1a' },
  { but:'sortes', n:8, prix:200, couleur:'#f6c31c' },
];

// le rendez-vous du jour, d'après le vrai calendrier (0 = dimanche)
export const SPECIAUX = ['marche', 'menage', 'tresor', 'ballons', 'coeurs', 'etoiles', 'concert'];
export const special = (date = new Date()) => SPECIAUX[date.getDay()];

export function init(etat) {
  return etat.av ??= { cle:0, connus:{}, trouves:0, services:0, surprises:0, coeurs:{}, album:{}, sac:{}, sol:[], demandes:[], cadeau:'' };
}

const tirer = (r, liste) => liste[Math.floor(r() * liste.length)];
function sorte(r, jour) {
  const poids = x => x.poids * (jour === 'tresor' && x.prix >= 10 ? 4 : 1);
  let k = r() * TROUVAILLES.reduce((s, x) => s + poids(x), 0);
  for (const x of TROUVAILLES) if ((k -= poids(x)) < 0) return x.k;
  return TROUVAILLES[0].k;
}
// un endroit libre : les allées et la place, pas dans les bâtiments ni dans l'eau
const endroit = r => ({ x:Math.round((r() * 30 - 15) * 10) / 10, z:Math.round((r() * 17 - 3) * 10) / 10 });

export const MAXI_SOL = 9;
export function pousser(etat, r = Math.random, jour = special()) {
  const av = init(etat);
  if (av.sol.filter(o => !o.pour).length >= MAXI_SOL + (jour === 'menage' ? 4 : 0)) return null;
  const o = { k:sorte(r, jour), ...endroit(r) };
  av.sol.push(o);
  return o;
}

export function ramasser(etat, o, jour = special()) {
  const av = init(etat), i = av.sol.indexOf(o);
  if (i < 0) return null;
  av.sol.splice(i, 1);
  if (o.pour) { av.sac['perdu:' + o.pour] = 1; return { k:o.k, perdu:o.pour, gain:0 }; }
  const x = trouvaille(o.k), nouveau = !av.album[o.k], gain = x.prix * (jour === 'marche' ? 2 : 1);
  av.album[o.k] = (av.album[o.k] ?? 0) + 1;
  av.sac[o.k] = (av.sac[o.k] ?? 0) + 1;
  av.trouves++; etat.ecus += gain;
  return { k:o.k, gain, nouveau };
}

export const niveau = (etat, id) => Math.min(5, Math.floor((init(etat).coeurs[id] ?? 0) / 4));
export function aimer(etat, id, points, jour = special()) {
  const av = init(etat), avant = niveau(etat, id);
  av.coeurs[id] = (av.coeurs[id] ?? 0) + points * (jour === 'coeurs' ? 2 : 1);
  return niveau(etat, id) > avant;
}
export function connaitre(etat, id) {
  const av = init(etat);
  if (av.connus[id] === etat.jour) return false;
  av.connus[id] = etat.jour;
  return aimer(etat, id, 2);
}

/** Un habitant de plus a besoin de quelque chose (trois au maximum). */
export function demander(etat, r = Math.random) {
  const av = init(etat);
  if (av.demandes.length >= 3) return null;
  const libres = etat.habitants.filter(h => !av.demandes.some(d => d.id === h.id || d.vers === h.id));
  if (libres.length < 2) return null;
  const h = tirer(r, libres), type = tirer(r, ['trouver', 'message', 'perdu']);
  const d = { id:h.id, type, prix:12 + Math.floor(r() * 4) * 4 };
  if (type === 'trouver') d.obj = sorte(r, 'aucun');
  if (type === 'message') d.vers = tirer(r, libres.filter(x => x !== h)).id;
  if (type === 'perdu') { d.obj = sorte(r, 'aucun'); av.sol.push({ k:d.obj, pour:h.id, ...endroit(r) }); }
  av.demandes.push(d);
  return d;
}

/** La demande qu'on peut terminer en touchant cet habitant, s'il y en a une. */
export function faisable(etat, id) {
  const av = init(etat);
  return av.demandes.find(d => d.type === 'message' ? d.vers === id : d.id === id && (d.type === 'trouver' ? av.sac[d.obj] > 0 : av.sac['perdu:' + id])) ?? null;
}
export function rendre(etat, d) {
  const av = init(etat), i = av.demandes.indexOf(d);
  if (i < 0) return 0;
  if (d.type === 'trouver') { if (!av.sac[d.obj]) return 0; av.sac[d.obj]--; }
  if (d.type === 'perdu') { if (!av.sac['perdu:' + d.id]) return 0; delete av.sac['perdu:' + d.id]; }
  av.demandes.splice(i, 1);
  av.services++; etat.ecus += d.prix; etat.popularite = (etat.popularite ?? 0) + 2;
  aimer(etat, d.id, 5);
  return d.prix;
}

export function progres(etat) {
  const av = init(etat);
  if (av.cle >= CLES.length) return null;
  const c = CLES[av.cle];
  const v = { connus:() => Object.keys(av.connus).length, trouves:() => av.trouves, services:() => av.services, surprises:() => av.surprises,
    coeurs:() => Math.max(0, ...etat.habitants.map(h => niveau(etat, h.id))), parts:() => Object.values(etat.parts ?? {}).reduce((s, p) => s + p.n, 0),
    sortes:() => Object.keys(av.album).length }[c.but]();
  return { ...c, rang:av.cle + 1, fait:Math.min(v, c.n) };
}
/** Rend la clé retrouvée (et paie), ou null. */
export function verifier(etat) {
  const p = progres(etat);
  if (!p || p.fait < p.n) return null;
  etat.av.cle++; etat.ecus += p.prix;
  return p;
}

export function colis(etat, r = Math.random) {
  const av = init(etat), gain = 8 + Math.floor(r() * 5) * 4;
  av.surprises++; etat.ecus += gain;
  return gain;
}
