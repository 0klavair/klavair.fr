// Les deux voisins du badge créé : tous les trois différents, mais faits pour aller ensemble.
//
// Voisins.tirer(choix, alea, recette) -> { recette, voisins:[{ forme, peau, perso }, { … }] }
//  - différents : trois formes différentes (parmi étoile, fleur, papillon, galet), trois coques, trois formes d'yeux,
//    trois teintes éloignées sur le cercle des couleurs ;
//  - ensemble : les couleurs ont la même clarté et la même intensité (calculées en OKLCH, qui suit l'œil),
//    les coques sont prises dans des trios qui s'accordent, et l'écran garde la même taille.
'use strict';
const Voisins = (() => {
  const FAMILLES = {
    piquantes:['N10_etoile'],
    fleurs:['G'],
    papillons:['L'],
    galets:['N1_galet'],
  };
  const familleDe = forme => Object.keys(FAMILLES).find(f => FAMILLES[f].includes(forme));
  // pour chaque coque du milieu : les paires qui font un trio avec elle
  const TRIOS = {
    chrome:[['jaune', 'lilas'], ['lilas', 'noir'], ['noir', 'jaune'], ['laiton', 'noir']],
    noir:[['chrome', 'jaune'], ['lilas', 'chrome'], ['jaune', 'lilas'], ['laiton', 'chrome']],
    laiton:[['noir', 'chrome'], ['lilas', 'noir'], ['chrome', 'lilas']],
    jaune:[['lilas', 'chrome'], ['noir', 'lilas'], ['chrome', 'noir']],
    lilas:[['jaune', 'chrome'], ['chrome', 'noir'], ['noir', 'jaune']],
    cristal:[['chrome', 'lilas'], ['lilas', 'jaune'], ['noir', 'chrome']],
  };
  const YEUX = ['origine', 'arrondi', 'carre', 'haut', 'rond'];
  // [teinte gauche, teinte droite] ajoutées à la tienne ; clarté et intensité communes aux deux voisins
  const RECETTES = {
    'triade':    { teintes:[120, 240] },
    'contraste': { teintes:[140, 220] },
    'quadrille': { teintes:[90, 180] },
    'sorbet':    { teintes:[110, 250], clarte:.86, force:.085 },
    'vitaminé':  { teintes:[135, 260], clarte:.74, force:.19 },
    'velours':   { teintes:[100, 230], clarte:.66, force:.14 },
  };
  const COURANTES = Object.keys(RECETTES);

  // ---- couleurs : OKLCH (clarté, intensité, teinte) <-> #rrggbb ----
  const lineaire = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const gamma = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  function versOklch(hex) {
    const [r, g, b] = [1, 3, 5].map(k => lineaire(parseInt(hex.slice(k, k + 2), 16) / 255));
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b),
      s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  }
  function versHex(L, C, H) {
    for (;; C *= .94) {  // hors de l'écran : on baisse l'intensité, la teinte et la clarté restent
      const A = C * Math.cos(H * Math.PI / 180), B = C * Math.sin(H * Math.PI / 180);
      const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
      const rvb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
      if (C < .004 || rvb.every(v => v >= -.001 && v <= 1.001)) return '#' + rvb.map(v => Math.round(255 * gamma(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('');
    }
  }

  function tirer(choix, alea = Math.random, recette) {
    const au = liste => liste[Math.floor(alea() * liste.length)];
    const melanger = liste => liste.map(v => [alea(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
    recette ??= au(COURANTES);
    const r = RECETTES[recette];
    let [L, C, H] = versOklch(choix.couleur);
    if (C < .045) {  // visage blanc, noir ou gris : la teinte vient des yeux, sinon d'un tirage
      const [, Ci, Hi] = versOklch(choix.iris);
      H = Ci > .08 ? Hi : alea() * 360;
      L = L > .5 ? .8 : .68; C = .12;
    }
    // le ton commun : celui de ta couleur, gardé dans la zone agréable, sauf si la recette impose le sien
    const clarte = r.clarte ?? Math.max(.66, Math.min(.82, L)), force = r.force ?? Math.max(.11, Math.min(.165, C));
    const familles = melanger(Object.keys(FAMILLES).filter(f => f !== familleDe(choix.forme)));
    const peaux = melanger([...au(TRIOS[choix.peau])]);
    const yeux = melanger(YEUX.filter(o => o !== choix.oeil && !(choix.oeil === 'capsule' && o === 'origine')));
    const teintes = melanger([...r.teintes]);
    const voisins = teintes.map((ecart, k) => {
      const teinte = (H + ecart + (alea() - .5) * 20 + 720) % 360;
      // un jaune assombri devient olive : entre 60 et 125 degrés on l'éclaircit
      const li = Math.min(.89, clarte + (teinte > 60 && teinte < 125 ? Math.max(0, .85 - clarte) : 0) + (alea() - .5) * .03);
      const couleur = versHex(li, force * (.92 + alea() * .16), teinte);
      const iris = Math.abs(versOklch(choix.iris)[0] - li) > .3 ? choix.iris : li > .6 ? '#1b1b1d' : '#f4f2ea';
      return { forme:au(FAMILLES[familles[k]]), peau:peaux[k], perso:{ couleur, iris, oeil:yeux[k], larg:choix.larg, haut:choix.haut, ecart:choix.ecart } };
    });
    return { recette, voisins };
  }

  return { tirer, FAMILLES, familleDe, TRIOS, RECETTES, COURANTES, versOklch };
})();
