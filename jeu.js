// La vie de Badgeville : habitants, journées, amitiés, maire. Aucun affichage ici (testable avec node).
export const FORMES = ['N10_etoile', 'G', 'L', 'N1_galet'];
export const PEAUX = ['chrome', 'noir', 'laiton', 'jaune', 'lilas', 'cristal'];
export const COULEURS = ['#f6c31c', '#48c2f6', '#ff7eb3', '#5ce08a', '#f4f2ea', '#ffd23f', '#ff7a59', '#c77dff', '#8b7bff', '#35c9e0', '#b5d94c', '#ff8fb1'];
export const YEUX = ['capsule', 'arrondi', 'rond', 'carre'];
export const CARACTERES = ['joyeux', 'timide', 'bavard', 'reveur', 'sportif', 'grognon', 'curieux', 'gourmand', 'artiste', 'calme', 'farceur', 'serieux'];
export const PASSIONS = ['football', 'echecs', 'lecture', 'musique', 'danse', 'jardin', 'cuisine', 'course', 'cachecache', 'dessin', 'etoiles', 'promenade'];
export const METIERS = { boulanger:'boulangerie', libraire:'bibliotheque', jardinier:'parc', serveur:'cafe', facteur:'poste', musicien:'kiosque', peintre:'atelier',
  arbitre:'football', marchand:'marche', inventeur:'atelier', photographe:'fontaine', horloger:'boutique', fleuriste:'boutique', conteur:'bibliotheque' };
export const PROGRAMMES = ['fetes', 'parc', 'sport', 'livres', 'marche', 'calme'];
export const EVENEMENTS = ['marche', 'pluie', 'soleil', 'concert', 'tournoi', 'match', 'etoiles', 'tresor', 'crepes', 'photo'];
export const OBJETS = { brioche:['cuisine', 4], fleur:['jardin', 5], livre:['lecture', 6], ballon:['football', 6], disque:['musique', 7],
  crayons:['dessin', 5], graine:['jardin', 3], pion:['echecs', 8], lampion:['danse', 5], carte:['cachecache', 7] };
const LIEU_PASSION = { football:'football', echecs:'echecs', lecture:'bibliotheque', musique:'kiosque', danse:'fontaine', jardin:'parc', cuisine:'cafe',
  course:'piste', cachecache:'parc', dessin:'fontaine', etoiles:'parc', promenade:'fontaine' };
const PRENOMS = ('Milo Lila Noé Zia Lou Nino Billie Kiwi Moka Zoé Rio Pia Tao Nova Léo June Sacha Alba Romy Iris Axel Sol Sami Lune ' +
  'Nils Yuna Ilo Maïa Oscar Pepper Juju Ambre Basile Cléo Dino Élio Fanny Gus Hana Ivy Jazz Kenzo Loulou Mimi Nacho Olga Paco Quincy ' +
  'Rosie Suzie Théo Ulysse Vanille Wendy Yaya Zélie Anis Bambou Cosmo Domino Fifi Gaspard').split(' ');
export const CYCLE = 5;  // jours d'un mandat

// hasard rejouable : la même graine donne la même ville
export function hasard(...graines) {
  let h = 2166136261;
  for (const c of graines.join('·')) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ h >>> 15, h | 1);
    h ^= h + Math.imul(h ^ h >>> 7, h | 61);
    return ((h ^ h >>> 14) >>> 0) / 4294967296;
  };
}
const un = (r, liste) => liste[Math.floor(r() * liste.length)];
const melange = (r, liste) => {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
};
const borne = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const apparence = h => [h.forme, h.peau, h.couleur, h.oeil].join();

function vie(r) {
  return { caractere:un(r, CARACTERES), passion:un(r, PASSIONS), metier:un(r, Object.keys(METIERS)), aime:un(r, Object.keys(OBJETS)),
    humeur:55 + Math.floor(r() * 35), energie:60 + Math.floor(r() * 40), decalage:Math.round((r() - .5) * 4) / 2 };
}

/** Des habitants tous distincts ; trois paires de « cousins » ne diffèrent que par les yeux. */
export function peupler(graine, nombre = 24) {
  const r = hasard(graine, 'habitants'), noms = melange(r, PRENOMS), vus = new Set(), liste = [];
  const formes = melange(r, FORMES), peaux = melange(r, PEAUX), couleurs = melange(r, COULEURS);
  while (liste.length < nombre) {
    const i = liste.length;
    const modele = i >= nombre - 3 ? liste[(i - (nombre - 3)) * 4 + 1] : null;
    const h = modele ? { forme:modele.forme, peau:modele.peau, couleur:modele.couleur, iris:modele.iris, oeil:un(r, YEUX.filter(y => y !== modele.oeil)),
                         larg:modele.larg, haut:modele.haut, ecart:modele.ecart, cousin:modele.id }
      // on tourne dans les formes, coques et couleurs : la variété est garantie, pas seulement probable
      : { forme:formes[i % 4], peau:peaux[(i + Math.floor(i / 6)) % 6], couleur:couleurs[(i * 5 + Math.floor(i / 12)) % 12], iris:'#141522', oeil:un(r, YEUX),
          larg:80 + Math.floor(r() * 9) * 5, haut:80 + Math.floor(r() * 9) * 5, ecart:90 + Math.floor(r() * 5) * 5 };
    if (vus.has(apparence(h))) continue;
    vus.add(apparence(h));
    liste.push({ id:'v' + i, nom:noms[i], ...h, ...vie(r), maison:i });
  }
  return liste;
}

export function creer(graine, date) {
  const etat = { version:2, graine, date, jour:1, serie:1, ecus:20, habitants:peupler(graine), liens:{}, journal:[], maire:null,
    candidats:[], vote:null, faits:{ parle:{}, offert:{}, vus:{} }, missions:[] };
  preparerElection(etat);
  preparerJour(etat);
  return etat;
}

/** Les badges créés dans le configurateur emménagent ; ceux qui ont disparu s'en vont. */
export function accueillir(etat, badges) {
  const ids = new Set(badges.map(b => 'moi' + b.id));
  etat.habitants = etat.habitants.filter(h => !h.moi || ids.has(h.id));
  for (const [i, b] of badges.entries()) {
    const id = 'moi' + b.id, deja = etat.habitants.find(h => h.id === id);
    const look = { forme:b.forme, peau:b.peau, couleur:b.couleur, iris:b.iris, oeil:b.oeil, larg:b.larg, haut:b.haut, ecart:b.ecart, fond:b.fond };
    for (const k of Object.keys(look)) if (look[k] === undefined) delete look[k];
    if (deja) { Object.assign(deja, look); continue; }
    const r = hasard(etat.graine, id), pris = new Set(etat.habitants.map(h => h.nom));
    const nom = b.name || un(r, PRENOMS.filter(n => !pris.has(n))) || 'Badge ' + b.id;
    etat.habitants.push({ id, nom, moi:true, couleur:COULEURS[0], iris:'#141522', oeil:'capsule', ...look, ...vie(r), maison:24 + i });
    noter(etat, 'arrivee', { a:nom });
  }
  return etat;
}

export const trouver = (etat, id) => etat.habitants.find(h => h.id === id);
const qui = (etat, id) => id === 'joueur' ? '@ui.moi' : trouver(etat, id)?.nom ?? '?';
const cleLien = (a, b) => a < b ? a + '|' + b : b + '|' + a;
export function lien(etat, a, b) {
  return etat.liens[cleLien(a, b)] ??= Math.round(20 + hasard(etat.graine, cleLien(a, b))() * 35);
}
export function amis(etat, id) {
  return etat.habitants.filter(h => h.id !== id && lien(etat, id, h.id) >= 60).sort((a, b) => lien(etat, id, b.id) - lien(etat, id, a.id));
}
export function brouilles(etat, id) { return etat.habitants.filter(h => h.id !== id && lien(etat, id, h.id) < 15); }

function noter(etat, k, v = {}) {
  etat.journal.push({ jour:etat.jour, k, v });
  if (etat.journal.length > 120) etat.journal.splice(0, etat.journal.length - 120);
}

/** Deux habitants passent un moment ensemble. */
export function rencontrer(etat, a, b, r = Math.random) {
  if (a.id === b.id) return null;
  const avant = lien(etat, a.id, b.id);
  const accord = (a.passion === b.passion ? 4 : 0) + (a.caractere === b.caractere ? 2 : 0) - (a.caractere === 'grognon' || b.caractere === 'grognon' ? 2 : 0);
  let delta = Math.round(r() * 7 - 1 + accord);
  if (r() < .04) delta = -18;
  const apres = etat.liens[cleLien(a.id, b.id)] = borne(avant + delta);
  a.humeur = borne(a.humeur + Math.sign(delta) * 2); b.humeur = borne(b.humeur + Math.sign(delta) * 2);
  if (delta <= -10) { noter(etat, 'dispute', { a:a.nom, b:b.nom, sujet:'@passion.' + a.passion }); return 'dispute'; }
  if (avant < 60 && apres >= 60) { noter(etat, 'amis', { a:a.nom, b:b.nom }); return 'amis'; }
  if (avant < 25 && apres >= 30) { noter(etat, 'reconcilie', { a:a.nom, b:b.nom }); return 'reconcilie'; }
  return null;
}

export const evenementDuJour = etat => EVENEMENTS[Math.floor(hasard(etat.graine, 'evenement', etat.jour)() * EVENEMENTS.length)];
export const joursAvantVote = etat => CYCLE - 1 - (etat.jour - 1) % CYCLE;

function preparerElection(etat) {
  const r = hasard(etat.graine, 'election', etat.jour);
  const programmes = melange(r, PROGRAMMES);
  etat.candidats = melange(r, etat.habitants).slice(0, 3).map((h, i) => ({ id:h.id, programme:programmes[i] }));
  etat.vote = null;
  for (const c of etat.candidats) noter(etat, 'candidat', { a:trouver(etat, c.id).nom });
}

const GOUTS = { fetes:['danse', 'musique'], parc:['jardin', 'promenade', 'cachecache'], sport:['football', 'course'], livres:['lecture', 'echecs', 'etoiles'],
  marche:['cuisine', 'dessin'], calme:['echecs', 'etoiles', 'lecture'] };

/** Chacun vote pour qui il aime bien et dont le programme lui parle ; le joueur pèse trois voix. */
export function depouiller(etat) {
  const voix = new Map(etat.candidats.map(c => [c.id, 0]));
  if (etat.vote && voix.has(etat.vote)) voix.set(etat.vote, 3);
  for (const h of etat.habitants) {
    let choix, best = -Infinity;
    for (const c of etat.candidats) {
      const connu = c.id === 'joueur' ? Math.min(40, (etat.popularite ?? 0) * 2) : 0;   // on vote plus pour qui on connaît
      const score = c.id === h.id ? 999 : connu + lien(etat, h.id, c.id) + (GOUTS[c.programme].includes(h.passion) ? 25 : 0) + hasard(etat.graine, etat.jour, h.id, c.id)() * 30;
      if (score > best) { best = score; choix = c.id; }
    }
    voix.set(choix, voix.get(choix) + 1);
  }
  const [id, n] = [...voix].sort((a, b) => b[1] - a[1])[0];
  etat.maire = { id, programme:etat.candidats.find(c => c.id === id).programme, voix:n, jour:etat.jour };
  noter(etat, 'elu', { a:qui(etat, id), n });
  return etat.maire;
}

function preparerJour(etat) {
  const r = hasard(etat.graine, 'missions', etat.jour);
  const autres = melange(r, etat.habitants);
  etat.faits = { parle:{}, offert:{}, vus:{} };
  etat.missions = [
    { type:'parler', cible:autres[0].id, prix:5, fait:false },
    { type:'offrir', cible:autres[1].id, prix:10, fait:false },
    joursAvantVote(etat) <= 1 ? { type:'voter', prix:6, fait:false } : { type:'visiter', prix:6, fait:false },
  ];
  noter(etat, 'evenement', { texte:'@evenement.' + evenementDuJour(etat) });
}

/** Fait passer les jours jusqu'à `date` (AAAA-MM-JJ) : la ville a vécu pendant l'absence. */
export function avancer(etat, date) {
  const ecart = Math.round((Date.parse(date) - Date.parse(etat.date)) / 864e5);
  if (ecart <= 0) return 0;
  etat.serie = ecart === 1 ? etat.serie + 1 : 1;
  for (let n = 0; n < Math.min(ecart, 30); n++) {
    const r = hasard(etat.graine, 'jour', etat.jour);
    for (let i = 0; i < 16; i++) rencontrer(etat, un(r, etat.habitants), un(r, etat.habitants), r);
    for (const h of etat.habitants) {
      h.humeur = borne(Math.round(h.humeur + (65 - h.humeur) * .35 + (r() - .5) * 16));
      h.energie = borne(70 + Math.round(r() * 30) + (etat.maire?.programme === 'calme' ? 10 : 0));
    }
    const fin = (etat.jour - 1) % CYCLE === CYCLE - 1;
    if (fin) depouiller(etat);
    etat.jour++;
    if (fin) preparerElection(etat);
    preparerJour(etat);
    etat.ecus += rentrees(etat);
  }
  etat.ecus += 4 + Math.min(etat.serie, 7);
  etat.date = date;
  return ecart;
}

/** Ce que fait un habitant à l'heure de la ville (0 à 24), et où. */
export function activite(etat, h, heure) {
  const x = (heure - h.decalage + 24) % 24;
  const r = hasard(etat.graine, etat.jour, h.id, Math.floor(x / 2));
  const faire = (type, lieu) => ({ type, lieu });
  if (x >= 23 || x < 6.5) return faire('dort', 'maison');
  if (x < 8) return faire('petitdej', 'maison');
  const fete = etat.maire?.programme === 'fetes' && x >= 18;
  if (fete && r() < .7) return faire('fete', 'fontaine');
  if (x < 12) return r() < .65 ? faire('travail', METIERS[h.metier]) : faire('courses', un(r, ['marche', 'boulangerie', 'boutique']));
  if (x < 14) return r() < .6 ? faire('cafe', 'cafe') : faire('banc', 'banc');
  if (x < 16.5) return r() < .55 ? faire('travail', METIERS[h.metier]) : faire('promenade', un(r, ['fontaine', 'parc', 'marche']));
  if (x >= 17 && x < 19 && joursAvantVote(etat) === 0) return faire('reunion', 'mairie');
  const sorte = etat.maire?.programme === 'sport' && r() < .3 ? 'football' : etat.maire?.programme === 'livres' && r() < .3 ? 'lecture' : h.passion;
  if (r() < .75) return faire(sorte, LIEU_PASSION[sorte]);
  return r() < .5 ? faire('cafe', 'cafe') : faire('banc', 'banc');
}

function accomplir(etat, type, id) {
  let gain = 0;
  for (const m of etat.missions) {
    if (m.fait || m.type !== type || (m.cible && m.cible !== id)) continue;
    if (type === 'visiter' && Object.keys(etat.faits.vus).length < 3) continue;
    m.fait = true; gain += m.prix;
  }
  etat.ecus += gain;
  return gain;
}

export function visiter(etat, id) {
  etat.faits.vus[id] = 1;
  return accomplir(etat, 'visiter', id);
}

/** Une conversation : une liste de [clé, variables] à traduire. */
export function parler(etat, id) {
  const h = trouver(etat, id), r = Math.random, lignes = [];
  lignes.push([`parle.salut.${h.caractere}`]);
  lignes.push([`parle.passion.${h.passion}`]);
  const proches = amis(etat, id), fachés = brouilles(etat, id), sujets = [['parle.humeur.' + (h.humeur > 72 ? 'haute' : h.humeur < 40 ? 'basse' : 'moyenne')]];
  if (proches.length) sujets.push(['parle.ami', { ami:un(r, proches).nom }]);
  if (fachés.length) sujets.push(['parle.brouille', { ami:un(r, fachés).nom }]);
  sujets.push(['parle.evenement', { texte:'@evenement.' + evenementDuJour(etat) }]);
  if (etat.maire) {
    const v = { maire:qui(etat, etat.maire.id), programme:'@programme.' + etat.maire.programme };
    sujets.push([etat.maire.id === id ? 'parle.moiMaire' : 'parle.maire', v]);
  }
  const candidat = etat.candidats.find(c => c.id === id);
  if (candidat) sujets.unshift(['parle.candidat', { programme:'@programme.' + candidat.programme }]);
  else if (etat.candidats.length) sujets.push(['parle.election', { candidat:qui(etat, un(r, etat.candidats).id) }]);
  lignes.push(candidat ? sujets.shift() : un(r, sujets), un(r, sujets), ['parle.aurevoir']);
  const premiere = !etat.faits.parle[id];
  if (premiere) { etat.faits.parle[id] = 1; h.humeur = borne(h.humeur + 4); etat.popularite = (etat.popularite ?? 0) + 1; }
  return { lignes, premiere, gain:accomplir(etat, 'parler', id) };
}

export const prix = (etat, objet) => Math.max(1, OBJETS[objet][1] - (etat.maire?.programme === 'marche' ? 2 : 0));

export function offrir(etat, id, objet) {
  const h = trouver(etat, id);
  if (etat.faits.offert[id]) return { erreur:'dejaOffert' };
  if (etat.ecus < prix(etat, objet)) return { erreur:'pasAssez' };
  etat.ecus -= prix(etat, objet);
  etat.faits.offert[id] = 1;
  etat.popularite = (etat.popularite ?? 0) + 2;
  const adore = h.aime === objet || OBJETS[objet][0] === h.passion;
  h.humeur = borne(h.humeur + (adore ? 20 : 8));
  noter(etat, 'cadeau', { a:h.nom, sujet:'@objet.' + objet });
  return { adore, gain:accomplir(etat, 'offrir', id) };
}

export function voter(etat, id) {
  if (!etat.candidats.some(c => c.id === id)) return 0;
  etat.vote = id;
  return accomplir(etat, 'voter', id);
}

// ── investir ────────────────────────────────────────────────────────────────
export const PARTS_MAX = 10, ETAGES_MAX = 3, FRAIS_CAMPAGNE = 30;
export const parts = (etat, id) => etat.parts?.[id]?.n ?? 0;
/** Ce que rapporte une journée : les parts, et l'indemnité si on est maire. */
export const rentrees = etat => Object.values(etat.parts ?? {}).reduce((s, p) => s + p.n * p.r, 0) + (etat.maire?.id === 'joueur' ? 10 : 0);
export function investir(etat, bat) {
  if (parts(etat, bat.id) >= PARTS_MAX) return { erreur:'complet' };
  if (etat.ecus < bat.prix) return { erreur:'pasAssez' };
  etat.ecus -= bat.prix;
  ((etat.parts ??= {})[bat.id] ??= { n:0, r:bat.revenu }).n++;
  etat.popularite = (etat.popularite ?? 0) + 1;
  return {};
}
export const prixEtage = bat => bat.prix * 3;
/** À partir de cinq parts, on peut faire monter le bâtiment d'un étage : il rapporte plus. */
export function agrandir(etat, bat) {
  const n = etat.etages?.[bat.id] ?? 0;
  if (parts(etat, bat.id) < 5) return { erreur:'pasProprietaire' };
  if (n >= ETAGES_MAX) return { erreur:'complet' };
  if (etat.ecus < prixEtage(bat)) return { erreur:'pasAssez' };
  etat.ecus -= prixEtage(bat);
  (etat.etages ??= {})[bat.id] = n + 1;
  etat.parts[bat.id].r += Math.max(1, Math.round(bat.revenu / 2));
  noter(etat, 'etage', { a:'@bat.' + bat.type });
  return {};
}
export function candidater(etat, programme) {
  if (etat.candidats.some(c => c.id === 'joueur')) return { erreur:'dejaCandidat' };
  if (etat.ecus < FRAIS_CAMPAGNE) return { erreur:'pasAssez' };
  etat.ecus -= FRAIS_CAMPAGNE;
  etat.candidats.push({ id:'joueur', programme });
  etat.vote = 'joueur';
  noter(etat, 'candidat', { a:'@ui.moi' });
  return {};
}
export function gouverner(etat, programme) {
  if (etat.maire?.id === 'joueur' && PROGRAMMES.includes(programme)) etat.maire.programme = programme;
}
