// Moteur de mise en page : au lieu de déduire la page de la forme de la fenêtre (« plus large que haute = ordinateur »),
// il essaie chaque composition possible, calcule la place qu'elle laisse au badge et la taille du texte, et garde la meilleure.
// Idées reprises de deux moteurs ouverts ou documentés, sans leur code :
//   ViewThatFits (SwiftUI) : proposer plusieurs mises en page et retenir celle qui tient ;
//   Cassowary (kiwi.js)    : des contraintes plus fortes que d'autres (rien ne se touche > gros badge > gros texte).
// mise.js applique le choix, cadrage.js place ensuite les badges dans la place réellement libre.
'use strict';
const Moteur = (() => {
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  // la plus grande taille d'un badge (hauteur de sa photo) dans une place de L × H pixels
  const badge = (L, H) => Math.max(0, Math.min(H, L / .82));

  // chaque composition : son échelle, la place qu'elle laisse au badge à côté du plus gros menu, la taille de son texte
  const COMPOSITIONS = {
    // deux colonnes : le texte et son menu d'un côté, le badge de l'autre
    grand(w, h) {
      const k = borne(Math.min(w / (1440 - 220 * borne((1.5 - w / h) / .4, 0, 1)), h / 810), .72, 3);
      const S = Math.min(w / k, 1700), C = borne(S * .4, 500, 640);
      return { k, place:badge((S - C - 196) * k, h - 116 * k), texte:17 * k, tient:h >= 500 };
    },
    // une colonne : le titre, le badge, le menu en bas
    debout(w, h) {
      const k = borne(Math.min(w / 390, h / 800), 1, 2.1);
      return { k, place:badge(w - 12, h - (100 + Math.min(340, h / k * .45) + 86) * k), texte:12.5 * k, tient:w >= 300 };
    },
    // peu de hauteur : le titre en haut, le badge et un menu serré côte à côte
    couche(w, h) {
      return { k:1, place:badge(w - Math.min(400, w * .46) - 138, h - 104), texte:12, tient:w >= 460 && h <= 720 };
    },
  };

  // la note d'une composition : la taille du badge, corrigée si le texte devient petit pour l'écran
  function noter(c, w, h) {
    const lisible = borne(c.texte / (Math.sqrt(w * h) * .0145), .55, 1);
    return c.place * lisible ** .5 * (c.tient ? 1 : .2);
  }

  function choisir(w, h) {
    const naturel = w > h ? (h >= 520 ? 'grand' : 'couche') : 'debout';
    let mode = naturel, meilleure = -1;
    for (const nom of Object.keys(COMPOSITIONS)) {
      // la composition habituelle de cette forme d'écran garde l'avantage : on n'en change que si l'autre est nettement mieux
      const note = noter(COMPOSITIONS[nom](w, h), w, h) * (nom === naturel ? 1.15 : 1);
      if (note > meilleure) { meilleure = note; mode = nom; }
    }
    return { mode, k:COMPOSITIONS[mode](w, h).k };
  }

  // Les feuilles de style parlent de la forme de l'écran (« plus haut que large », « moins de 520 px de haut »).
  // On remplace ces conditions par le choix du moteur : toute la page suit la même composition, sans exception.
  const origines = new WeakMap(), OUI = '(min-width: 0px)', NON = '(max-width: 0px)';
  function appliquer(mode) {
    const parcourir = regles => {
      for (const r of regles) {
        if (r.media && r.cssRules) {
          if (!origines.has(r)) origines.set(r, r.media.mediaText);
          const avant = origines.get(r);
          if (/aspect-ratio|5(20|21)px/.test(avant)) {
            const voulu = avant
              .replace(/\(max-aspect-ratio:\s*1(\s*\/\s*1)?\)/g, mode === 'debout' ? OUI : NON)
              .replace(/\(min-aspect-ratio:\s*1(\s*\/\s*1)?\)/g, mode === 'debout' ? NON : OUI)
              .replace(/\(max-height:\s*520px\)/g, mode === 'couche' ? OUI : NON)
              .replace(/\(min-height:\s*521px\)/g, mode === 'couche' ? NON : OUI);
            if (r.media.mediaText !== voulu) r.media.mediaText = voulu;
          }
          parcourir(r.cssRules);
        }
      }
    };
    for (const f of document.styleSheets) try { parcourir(f.cssRules); } catch { /* feuille d'un autre site : rien à y changer */ }
  }

  return { COMPOSITIONS, choisir, appliquer, noter };
})();
