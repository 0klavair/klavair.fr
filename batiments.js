// Les bâtiments : où ils sont, ce qu'ils valent, ce qu'on voit dedans ; plus le quartier des tours et l'aéroport.
import * as T from './three.module.js';
import { PORTES } from './ville.js';

const ROSE = 0xff5fc4, BLEU = 0x37b6ff, VERT = 0x8bd64a, JAUNE = 0xffcd3c, ORANGE = 0xff8a3d, VIOLET = 0xa98bff, MENTHE = 0x3fd7b4, BOIS = 0xc99462, BLANC = 0xfbfbfc, GRIS = 0xd9dde7, NUIT = 0x3c4463, VITRE = 0x6fc6f0;

const TOURS = [[-26, -12, 6, VIOLET], [-33, -9, 8, BLEU], [-27, -1, 9, ROSE], [-34, 3, 5, MENTHE], [-26, 9, 7, ORANGE], [-32, 14, 4, VERT]];

/** La liste complète. `etages` donne le genre de chaque niveau, du sol vers le haut. */
export function lister(ile) {
  const b = [];
  const poser = (id, type, x, z, w, h, d, etages, prix, plus = {}) =>
    b.push({ id, type, x, z, h, w, d, etages, prix, revenu:Math.max(1, Math.round(prix / 10)), boite:new T.Box3(new T.Vector3(x - w / 2, 0, z - d / 2), new T.Vector3(x + w / 2, h + 1, z + d / 2)), ...plus });
  poser('mairie', 'mairie', 0, -10.5, 6.6, 5, 4, ['accueil', 'bureau'], 60);
  ile.commerces.forEach((c, i) => poser(c, c, [-7, -13, 7, 13][i], -10, 5, i % 2 ? 3.4 : 4.2, 3.4, i % 2 ? ['boutique'] : ['boutique', 'logement'], 24, { lieu:c }));
  [-16, -8.5, 8.5, 16].forEach((x, k) => poser('immeuble' + k, 'immeuble', x, -15.6, 6, 6 + (k % 2) * 1.4, 3.2, ['logement', 'logement', 'logement', 'logement'], 40, { rang:k }));
  PORTES.slice(0, 12).forEach(([x, z], k) => poser('maison' + k, 'maison', x + Math.sign(x) * 1.9, z, 2.8, 3, 3.2, ['logement'], 12, { rang:k }));
  poser('atelier', 'atelier', -11, 4.6, 3.6, 2.6, 1.8, ['atelier'], 18, { lieu:'atelier' });
  poser('boutique', 'boutique', 13.6, -2.6, 2.2, 2.6, 2.2, ['boutique'], 16, { lieu:'boutique' });
  TOURS.forEach(([x, z, n], k) => poser('tour' + k, 'tour', x, z, 4.4, n * 1.15, 4.4, Array.from({ length:n }, (_, i) => i ? 'bureau' : 'accueil'), 30 + n * 5, { rang:k }));
  poser('aeroport', 'aeroport', 26, -3, 5, 3.4, 12, ['hall', 'embarquement', 'controle'], 120);
  return b;
}

/** Qui se trouve à cet étage, parmi les habitants. */
export function occupants(bat, etage, acteurs) {
  return acteurs.filter(a => {
    const k = a.h.maison, travail = a.act.type === 'travail', chezSoi = a.act.lieu === 'maison';
    if (bat.type === 'maison') return chezSoi && k % PORTES.length === bat.rang;
    if (bat.type === 'immeuble') { const n = k % PORTES.length - 12; return chezSoi && n >= 0 && Math.floor(n / 4) === bat.rang && n % 4 === etage; }
    if (bat.type === 'tour') return travail && k % TOURS.length === bat.rang && k % bat.etages.length === etage;
    if (bat.type === 'aeroport') return k % 8 === etage * 2 + 1 && ['promenade', 'banc', 'courses', 'travail'].includes(a.act.type);
    if (bat.type === 'mairie') return a.act.lieu === 'mairie' && (etage === 0 || k % 2 === 0);
    return etage === 0 && a.act.lieu === bat.lieu;
  }).slice(0, 8);
}

export const PLACES = [[-2.6, 1.2], [0, 2.2], [2.6, 1.2], [-4, -.6], [4, -.6], [-1.3, -.2], [1.3, -.2], [0, -1.6]];

const cube = new T.BoxGeometry(), cyl = new T.CylinderGeometry(1, 1, 1, 24), boule = new T.IcosahedronGeometry(1, 1);
const matieres = new Map();
const matiere = c => matieres.get(c) ?? matieres.set(c, new T.MeshStandardMaterial({ color:c, roughness:.8, envMapIntensity:.28 })).get(c);
function outil(groupe) {
  const poser = g => (c, x, y, z, w, h, d, r = 0) => {
    const m = new T.Mesh(g, matiere(c)); m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.y = r; m.castShadow = m.receiveShadow = true; groupe.add(m); return m;
  };
  return { bloc:poser(cube), rond:poser(cyl), bille:poser(boule) };
}

function ecrit(groupe, texte, x, y, z, w) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = '#111'; g.font = '900 54px Interphases, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texte, 256, 50, 500);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshBasicMaterial({ map, transparent:true })); m.position.set(x, y, z); groupe.add(m);
}

/** La pièce vue en coupe : sol, deux murs, et les meubles du genre. */
export function interieur(genre, teinte, titre) {
  const g = new T.Group(), { bloc, rond, bille } = outil(g);
  const sols = { accueil:0xeef1f7, bureau:0xe9f4ff, logement:0xf6e3c8, boutique:0xfff0f7, atelier:0xe6f7f1, hall:0xeef1f7, embarquement:0xe6f6ff, controle:0x2f3550 };
  bloc(sols[genre], 0, -.15, 0, 12, .3, 9);
  bloc(BLANC, 0, 2, -4.6, 12.4, 4.3, .2); bloc(teinte, -6.1, 2, 0, .2, 4.3, 9); bloc(teinte, 0, 4.2, -4.55, 12.4, .25, .35);
  ecrit(g, titre, 0, 3.55, -4.45, 6);
  const fenetre = x => { bloc(VITRE, x, 2.1, -4.47, 2, 1.5, .05); bloc(BLANC, x, 2.1, -4.43, .08, 1.5, .05); bloc(teinte, x, 1.3, -4.4, 2.2, .1, .25); };
  const table = (x, z, c) => { rond(BLANC, x, .8, z, .7, .1, .7); rond(GRIS, x, .4, z, .09, .8, .09); for (const s of [-1, 1]) rond(c, x + s * .95, .3, z, .28, .6, .28); };
  const comptoir = (x, c) => { bloc(c, x, .55, -2.9, 3.4, 1.1, .9); bloc(BLANC, x, 1.15, -2.9, 3.6, .1, 1.05); };
  const etagere = x => { bloc(BOIS, x, 1.3, -4.3, 2, 2.6, .4); for (let e = 0; e < 3; e++) for (let i = 0; i < 6; i++) bloc([ROSE, VIOLET, BLEU, JAUNE, VERT, ORANGE][(i + e) % 6], x - .75 + i * .3, .65 + e * .8, -4.02, .2, .45, .15); };
  const plante = (x, z) => { rond(BLANC, x, .3, z, .35, .6, .35); bille(VERT, x, 1, z, .55, .65, .55); };
  const siege = (x, z, c) => { bloc(c, x, .4, z, .8, .2, .7); bloc(c, x, .8, z - .35, .8, .8, .15); bloc(NUIT, x, .15, z, .1, .3, .5); };
  if (genre === 'logement') {
    bloc(BOIS, -4.3, .25, -3, 2.4, .4, 2.4); bloc(teinte, -4.3, .55, -2.8, 2.2, .25, 1.9); bloc(BLANC, -4.3, .72, -3.85, 1.6, .2, .5);
    bloc(VIOLET, 3.9, .45, -3.5, 3, .6, 1.1); bloc(VIOLET, 3.9, 1, -3.95, 3, .9, .3);
    table(0, -3, ROSE); fenetre(-1.8); fenetre(1.8); plante(5.3, -3.9); rond(0xffd6ec, 0, .02, .6, 2.6, .04, 2);
  } else if (genre === 'boutique') {
    comptoir(0, teinte); etagere(-4); etagere(4); for (const x of [-4.2, 4.2]) { bloc(BLANC, x, .45, 1.6, 1.8, .9, 1); for (let i = 0; i < 5; i++) bille([JAUNE, ROSE, ORANGE, VERT, BLEU][i], x - .6 + i * .3, 1.08, 1.6, .17, .17, .17); }
  } else if (genre === 'atelier') {
    for (const x of [-3.6, 0, 3.6]) { bloc(BOIS, x, .8, -3, 2.4, .15, 1.2); for (const s of [-1, 1]) bloc(GRIS, x + s, .4, -3, .12, .8, 1); bille([ROSE, JAUNE, BLEU][(x > 0) + (x >= 0)], x, 1.15, -3, .3, .3, .3); } fenetre(-2); fenetre(2);
  } else if (genre === 'bureau') {
    for (const x of [-3.8, 0, 3.8]) { bloc(BLANC, x, .8, -3.2, 2.2, .12, 1); bloc(GRIS, x, .4, -3.2, 2, .8, .1); bloc(NUIT, x, 1.35, -3.45, 1.1, .75, .1); bloc(VITRE, x, 1.35, -3.38, .95, .6, .03); siege(x, -2, teinte); }
    plante(-5.3, 1.8); plante(5.3, 1.8); fenetre(-2); fenetre(2);
  } else if (genre === 'accueil') {
    comptoir(0, teinte); for (const x of [-4.8, 4.8]) { plante(x, -3.6); siege(x, .9, BLEU); siege(x, 2.1, BLEU); } for (const x of [-2.4, 2.4]) rond(JAUNE, x, .6, 2.9, .09, 1.2, .09); fenetre(-4); fenetre(4);
  } else if (genre === 'hall') {
    comptoir(-3, BLEU); comptoir(2.2, ROSE); for (let i = 0; i < 4; i++) bloc([ROSE, JAUNE, VERT, VIOLET][i], 4.6 + i % 2 * .6, .4 + Math.floor(i / 2) * .55, -3.3, .5, .5, .7);
    bloc(NUIT, -.4, 2.3, -4.45, 3, 1.5, .08); for (let i = 0; i < 4; i++) bloc(i % 2 ? JAUNE : VERT, -.4, 2.8 - i * .33, -4.39, 2.6, .12, .02);
  } else if (genre === 'embarquement') {
    bloc(VITRE, 0, 2, -4.47, 11, 2.6, .05); for (let x = -5.5; x <= 5.5; x += 2.2) bloc(BLANC, x, 2, -4.42, .1, 2.6, .05);
    bloc(BLANC, 1.5, 1.9, -4.4, 3.4, .5, .1); bloc(ROSE, 2.9, 2.35, -4.38, .35, .8, .1); bloc(GRIS, 1.3, 1.55, -4.37, 1.4, .25, .1);
    for (const x of [-4.2, -3.2, 3.2, 4.2]) { siege(x, -1.6, ORANGE); siege(x, .4, ORANGE); }
  } else if (genre === 'controle') {
    for (const x of [-3.6, 0, 3.6]) { bloc(NUIT, x, .55, -3.3, 3, 1.1, 1); bloc(MENTHE, x, 1.2, -3.3, 2.2, .1, .6); bille([JAUNE, ROSE, VERT][(x > 0) + (x >= 0)], x + .9, 1.35, -3.1, .12, .12, .12); }
    bloc(VITRE, 0, 2.3, -4.47, 11, 1.8, .05);
  }
  return g;
}

/** Dehors : les tours, l'aéroport et son avion. Renvoie de quoi faire voler l'avion et allumer les fenêtres. */
export function quartiers(scene, nom) {
  const g = new T.Group(); scene.add(g);
  const { bloc, rond, bille } = outil(g);
  const vitres = new T.MeshStandardMaterial({ color:VITRE, roughness:.4, emissive:0xffc35a, emissiveIntensity:0 });
  const carreau = (x, y, z, w, h, d) => { bloc(VITRE, x, y, z, w, h, d).material = vitres; };
  for (const [x, z, n, c] of TOURS) {
    const h = n * 1.15;
    bloc(BLANC, x, h / 2, z, 4.4, h, 4.4); bloc(c, x, h + .2, z, 4.7, .4, 4.7); bloc(c, x, h + .7, z, 1.4, .7, 1.4);
    for (let e = 0; e < n; e++) { bloc(c, x, e * 1.15 + 1.1, z, 4.5, .12, 4.5); carreau(x, e * 1.15 + .6, z + 2.22, 3.6, .65, .04); carreau(x + 2.22, e * 1.15 + .6, z, .04, .65, 3.6); }
  }
  // chaussées : vers les tours et vers l'aéroport
  bloc(0xc9cede, -22, -.015, 1, 2.2, .02, 36); bloc(0xc9cede, 21.5, -.015, 1, 2.2, .02, 36); bloc(0x7e869e, 33, -.012, 2, 6, .02, 34);
  for (let z = -13; z <= 17; z += 2.4) bloc(BLANC, 33, .002, z, .25, .01, 1.2);
  bloc(BLANC, 26, 1.7, -3, 5, 3.4, 12); bloc(BLEU, 26, 3.55, -3, 5.4, .35, 12.4);
  for (let z = -8; z <= 2; z += 2) carreau(23.47, 1.5, z, .05, 2, 1.5);
  ecrit(g, nom('aeroport'), 26, 2.9, 3.1, 4);
  rond(BLANC, 26, 3, 6.5, .7, 6, .7); rond(ROSE, 26, 6.4, 6.5, 1.5, .9, 1.5); carreau(26, 7.1, 6.5, 1.9, .5, 1.9); rond(JAUNE, 26, 7.55, 6.5, 1.2, .25, 1.2);
  const avion = new T.Group(); g.add(avion);
  const a = outil(avion);
  a.rond(BLANC, 0, 0, 0, .55, 4.4, .55).rotation.x = Math.PI / 2; a.bille(BLANC, 0, 0, 2.2, .55, .55, .8); a.bille(BLEU, 0, .18, 2.3, .35, .3, .5);
  a.bloc(ROSE, 0, -.05, .2, 5.6, .14, 1.1); a.bloc(ROSE, 0, .08, -2, 2.2, .1, .55); a.bloc(ROSE, 0, .75, -2.1, .12, 1.3, .7);
  return {
    vivre(temps) {   // roule, décolle vers le sud, revient se poser par le nord
      const k = (temps % 40) / 40, roule = Math.max(0, (k - .3) / .7);
      avion.position.set(33, .9 + Math.max(0, roule - .35) ** 2 * 40, -11 + roule * roule * 80);
      if (k < .3) avion.position.set(33, .9 + (1 - k / .3) ** 2 * 14, -40 + k / .3 * 29);
      avion.rotation.x = k > .3 ? -Math.max(0, roule - .35) * .5 : (1 - k / .3) * .12;
    },
    nuit(k) { vitres.emissiveIntensity = .75 * k; },
  };
}
