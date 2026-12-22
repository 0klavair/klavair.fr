// Le solveur de place : combien de pixels prend chaque bloc, et quelles tailles remplissent la page.
//
// Un bloc agrandi d'un facteur z dans une largeur c occupe exactement  H(c / z) × z  pixels de haut, où H(l) est sa hauteur
// à l'échelle 1 dans une largeur l. On mesure donc H une seule fois par largeur (sur le vrai élément), et tout le reste est
// du calcul : le solveur essaie des centaines de combinaisons (largeur de colonne, taille du titre, taille du texte, nombre
// de colonnes de cartes), écarte celles qui débordent, et garde la mieux notée.
//
// Une seule feuille de style par bloc, écrite à l'échelle 1 : il n'y a plus de tailles différentes par genre d'écran.
'use strict';
const Solveur = (() => {
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  // les blocs : la taille de leur texte à l'échelle 1 (px), les largeurs où ils restent beaux, les variantes permises
  const GENRES = {
    cartes:{ corps:15, min:205, max:560, etiquettes:['dessous', 'cote'] },
    fiche:{ corps:14.5, min:215, max:560, colonnes:[1, 2] },
    boutique:{ corps:12, min:300, max:640, complet:9 },   // mesuré avec le rayon le plus rempli : changer de rayon ne déplace rien
    perso:{ corps:14.5, min:300, max:640, souple:[352, 620] },   // ce menu s'étire en hauteur, entre ces deux bornes
  };
  const genreDe = bloc => bloc.id && GENRES[bloc.id] ? bloc.id : 'cartes';

  // tailles visées : la lecture (15 px sur un téléphone, 19 sur un ordinateur, 24 en 2560) et les titres
  const lecture = (w, h) => 11.5 + .0065 * Math.sqrt(w * h);
  const affiche = (w, h) => 6 + .064 * Math.sqrt(w * h);

  // ---- mesures : sur le vrai élément, sans qu'on le voie, une seule fois par largeur ----
  let mesures = new Map();
  const garder = (cle, faire) => { if (!mesures.has(cle)) mesures.set(cle, faire()); return mesures.get(cle); };
  function sonder(el, style, lire) {
    const avant = el.style.cssText, cache = el.hidden;
    Object.assign(el.style, { visibility:'hidden', left:'0px', right:'auto', top:'0px', bottom:'auto', transform:'none', translate:'none', height:'auto', maxHeight:'none', zoom:1 }, style);
    if (cache) el.hidden = false;
    const r = lire();
    if (cache) el.hidden = true;
    el.style.cssText = avant;
    return r;
  }
  const PAS = 14;   // les largeurs sont arrondies à 14 px (vers le bas : la hauteur trouvée est toujours suffisante)
  function hauteurBloc(i, bloc, largeur, colonnes, etiquette, court) {
    const genre = genreDe(bloc), g = GENRES[genre], l = Math.floor((largeur - 3) / PAS) * PAS;   // 3 px de sûreté : agrandi, un texte peut couper ses lignes un rien plus tôt
    if (g.souple) return g.souple[0];
    return garder(['b', i, l, colonnes, etiquette, court].join(), () => {
      const avant = [bloc.className, bloc.dataset.etiquette, bloc.dataset.court];
      bloc.classList.add('regle'); bloc.dataset.etiquette = etiquette; bloc.dataset.court = court ? 'oui' : '';
      const r = sonder(bloc, { width:l + 'px', '--cols':colonnes }, () => {
        bloc.style.setProperty('--cols', colonnes); bloc.style.setProperty('--ecart', '11px');
        for (const e of bloc.children) {
          if (e.scrollWidth > e.clientWidth + 2) return Infinity;   // un mot plus large que la carte
          const b = genre === 'cartes' && e.querySelector('b');
          if (b && b.offsetHeight > 46) return Infinity;            // un titre de carte haché sur trois lignes
        }
        if (!g.complet) return bloc.offsetHeight;
        // le rayon le plus haut : six images en deux rangées de trois, ou neuf en deux rangées de cinq
        const rang = bloc.querySelector('#vignettes'), vrai = rang.style.cssText;
        let h = 0;
        for (const [nb, parRang, rond] of [[6, 3, '72px'], [9, 5, '66px']]) {
          const ajouts = [];
          while (rang.children.length < nb) ajouts.push(rang.appendChild(rang.children[0].cloneNode(true)));
          rang.style.setProperty('--rangee', parRang); rang.style.setProperty('--rond', rond);
          h = Math.max(h, bloc.offsetHeight);
          for (const e of ajouts) e.remove();
        }
        rang.style.cssText = vrai;
        return h;
      });
      bloc.className = avant[0]; bloc.dataset.etiquette = avant[1] ?? ''; bloc.dataset.court = avant[2] ?? '';
      return r;
    });
  }
  // la hauteur d'un texte de police f dans une largeur L, en multiples de f : elle ne dépend que de L / f
  function hauteurTexte(i, titre, quoi, rapport) {
    const r = Math.floor((rapport - .04) * 5) / 5;
    return garder(['t', i, quoi, r].join(), () => {
      const p = titre.querySelector(quoi === 'titre' ? 'p' : '.suite');
      return p ? sonder(titre, { width:r * 100 + 'px', fontSize:'100px', padding:'0' }, () => {
        const f = p.style.cssText;
        Object.assign(p.style, { fontSize:'100px', margin:'0', maxWidth:'none', display:'block' });
        const h = p.scrollWidth > p.clientWidth + 6 ? Infinity : p.offsetHeight / 100;
        p.style.cssText = f;
        return h;
      }) : 0;
    });
  }

  // ---- la note d'une combinaison : des gains de moins en moins forts, pour qu'aucun bloc n'écrase les autres ----
  const gain = (r, sous, sur) => r < 1 ? sous * Math.log(r) : sur * Math.log(r);
  function noter({ badge, texte, titre, vide = 0, sansSuite, court, dehors, lignes = 1 }) {
    if (badge <= .12) return -Infinity;
    return gain(badge, .85, 0) + (texte ? gain(Math.min(texte, 1.4), 2.6, .3) : 0) + gain(Math.min(titre, 1.35), .55, .2)
      - .5 * vide - (sansSuite ? .3 : 0) - (court || 0) - (dehors ? .12 : 0) - .09 * Math.max(0, lignes - 3);
  }
  const TEXTES = [1.4, 1.3, 1.2, 1.12, 1.05, 1, .95, .9, .85, .8, .75, .7], TITRES = [1.15, 1, .9, .8, .7, .6, .5, .42];

  // p : { i, titre, bloc, cote ('g' | 'd' | null), empile, taille(L, H), cadre:{ g, d, haut, bas }, basBadge, reserve, w, h }
  // deux passes : la lecture confortable d'abord ; si rien ne tient (très petite fenêtre), des tailles plus serrées
  const resoudre = p => essayer(p, 11.5, 20) ?? essayer(p, 9, 15);
  function essayer(p, planche, petitTitre) {
    const { i, titre, bloc, cote, taille, cadre, w, h } = p;
    const lire = lecture(w, h), grand = affiche(w, h), g = bloc && GENRES[genreDe(bloc)];
    const suite = titre.querySelector('.suite'), detail = suite?.classList.contains('detail');
    const res = L => p.reserve ? p.reserve(L) : 0, plein = Math.max(1, taille(cadre.d - cadre.g, cadre.bas - cadre.haut));
    let mieux = null, note = -Infinity;
    const garderSi = (n, faire) => { if (n > note) { note = n; mieux = faire(); } };
    const textes = [...new Set(TEXTES.map(t => Math.max(planche, t * lire * (planche < 11 ? .85 : 1))))];
    // hauteur du titre et de sa suite, en police f, dans une largeur L
    const tete = (f, L, avecSuite, t) => {
      const a = hauteurTexte(i, titre, 'titre', L / f) * f;
      if (!suite || !avecSuite) return { H:a, sf:0, e:0, lignes:a / f };
      const sf = detail ? Math.min(Math.max(12, t * 1.1), f * .8) : f, e = detail ? Math.max(5, f * .16) : 0;
      return { H:a + e + hauteurTexte(i, titre, 'suite', L / sf) * sf, sf, e, lignes:a / f + (detail ? Math.max(0, hauteurTexte(i, titre, 'suite', L / sf) / 1.28 - 3) * .6 : hauteurTexte(i, titre, 'suite', L / sf)) };
    };
    const cout = bloc && genreDe(bloc) === 'boutique' ? .2 : 1.4;   // ce que coûte la version courte : sans la petite note, ou sans les descriptions
    const etiquettes = g?.etiquettes ?? [''], larges = v => cadre.d - cadre.g >= v;

    if (!p.empile) {
      // ---- deux colonnes : le texte d'un côté, le badge de l'autre ----
      const L = cadre.d - cadre.g, H = cadre.bas - cadre.haut, E = Math.max(12, L * .022);
      for (let part = .32; part <= .661; part += .03) {
        const c = L * part, lb = L - c - E;
        if (c < 170 || lb < 120) continue;
        for (const f0 of TITRES) {
          const f = f0 * grand;
          if (f < petitTitre) continue;
          for (const t of textes) {
            const z = bloc ? t / g.corps : 1, l = c / z;
            if (bloc && (l < g.min || l > g.max * 1.12)) continue;
            for (const avecSuite of suite ? [true, false] : [false]) {
              const ici = tete(f, c, avecSuite, t), la = tete(f, lb, avecSuite, t);
              for (const cols of g?.colonnes ?? [1]) for (const et of etiquettes) for (const court of bloc && !g.souple ? [false, true] : [false]) {
                const hb = bloc ? hauteurBloc(i, bloc, l, cols, et, court) * z : 0, e = bloc ? Math.max(9, f * .3) : 0;
                const commun = { texte:bloc ? t / lire : ici.sf ? ici.sf / lire / 1.1 : 0, titre:f / grand, sansSuite:suite && !avecSuite, court:court && cout };
                const garde = dedans => ({ genre:'colonnes', cote, f, sf:(dedans ? ici : la).sf, e:(dedans ? ici : la).e, z, l, cols, etiquette:et, court, avecSuite, c, lb, E, hb, ecart:e, tete:(dedans ? ici : la).H, dedans });
                // le titre au-dessus du bloc, dans la même colonne
                const pris = ici.H + e + hb;
                if (pris <= H) {
                  const B = taille(lb, H - res(lb)) / plein, reste = Math.max(0, 1 - pris / H - (bloc ? .1 : .5) - (g?.souple ? .5 : 0));
                  garderSi(noter({ ...commun, badge:B, vide:reste, lignes:ici.lignes }), () => garde(true));
                }
                // ou au-dessus du badge : le bloc a toute la hauteur pour lui
                if (bloc && hb <= H && la.H < H * .45) {
                  const B = taille(lb, H - la.H - 8 - res(lb)) / plein;
                  garderSi(noter({ ...commun, badge:B, vide:Math.max(0, 1 - hb / H - .1 - (g.souple ? .5 : 0)), dehors:true, lignes:la.lignes }), () => garde(false));
                }
              }
            }
          }
        }
      }
    }
    if (p.libre) note += -.06;   // à note presque égale, ces deux pages restent centrées
    if (p.empile || p.libre || !mieux) {
      // ---- empilé : le titre, le badge, le bloc en bas ----
      const L = cadre.d - cadre.g, H = cadre.bas - cadre.haut, nb = bloc?.children.length ?? 1;
      const choixCols = g?.colonnes ?? (bloc && genreDe(bloc) === 'cartes' ? [1, 2, 3, 4].filter(n => nb % n === 0) : [1]);
      for (const f0 of TITRES) {
        const f = f0 * grand, Lt = Math.min(L, f * 17);
        if (f < petitTitre) continue;
        for (const t of textes) for (const avecSuite of suite ? [true, false] : [false]) {
          const haut = tete(f, Lt, avecSuite, t), z = bloc ? t / g.corps : 1;
          for (const cols of choixCols) {
            const l = Math.min(L / z, g ? g.max * (genreDe(bloc) === 'fiche' && cols === 2 ? 1.5 : cols) : 0), unite = l / cols;
            if (bloc && (cols > 1 || !larges(300) ? unite < (genreDe(bloc) === 'fiche' ? 158 : 165) : unite < g.min)) continue;
            for (const et of etiquettes) for (const court of bloc && !g.souple ? [false, true] : [false]) {
              const hb = bloc ? hauteurBloc(i, bloc, l, cols, et, court) * z : 0, e = bloc ? 10 : 0;
              const reste = H - haut.H - hb - e - 8 - res(L);
              if (reste < 104) continue;
              garderSi(noter({ badge:taille(L, reste) / plein, texte:bloc ? t / lire : haut.sf ? haut.sf / lire / 1.1 : 0, titre:f / grand, sansSuite:suite && !avecSuite, court:court && cout, lignes:haut.lignes }),
                () => ({ genre:'pile', f, sf:haut.sf, e:haut.e, z, l, cols, etiquette:et, court, avecSuite, Lt, hb, ecart:e, tete:haut.H }));
            }
          }
        }
      }
    }
    return mieux && Object.assign(poser(p, mieux), { note });
  }

  // ---- la solution, en pixels d'écran ----
  function poser(p, s) {
    const { cadre, bloc, w } = p, g = bloc && GENRES[genreDe(bloc)], L = cadre.d - cadre.g, H = cadre.bas - cadre.haut;
    const r = { ...s, align:'left' };
    if (s.genre === 'pile') {
      const x = w / 2;
      Object.assign(r, { align:'center', titre:{ x:x - s.Lt / 2, y:cadre.haut, L:s.Lt }, aere:11,
        bloc:bloc && { x:x - s.l * s.z / 2, y:cadre.bas - s.hb, L:s.l * s.z, H:s.hb },
        badge:{ g:cadre.g, d:cadre.d, haut:cadre.haut + s.tete + 8, bas:cadre.bas - (bloc ? s.hb + s.ecart : 0) } });
      return r;
    }
    const colonne = s.cote === 'g' ? cadre.g : cadre.d - s.c, autre = s.cote === 'g' ? cadre.d - s.lb : cadre.g;
    let hb = s.hb, aere = 11, ecart = s.ecart;
    let libre = H - hb - (s.dedans ? s.tete + ecart : 0);
    // la hauteur qui reste : les menus souples s'étirent, puis les cartes s'écartent un peu
    if (g?.souple) { const plus = borne(libre, 0, (g.souple[1] - g.souple[0]) * s.z); hb += plus; libre -= plus; }
    else if (bloc) {
      const rangs = Math.ceil(bloc.children.length / s.cols) - 1;
      if (genreDe(bloc) !== 'boutique' && rangs > 0) { const plus = Math.min(libre * .5 / rangs, 11 * s.z); aere += plus / s.z; hb += plus * rangs; libre -= plus * rangs; }
      if (s.dedans) { const plus = Math.min(libre * .3, ecart * .8); ecart += plus; libre -= plus; }
    }
    const y = cadre.haut + Math.max(0, libre) * .42;
    Object.assign(r, { aere, hb,
      titre:s.dedans ? { x:colonne, y, L:s.c } : { x:autre, y:cadre.haut, L:s.lb },
      bloc:bloc && { x:colonne, y:s.dedans ? y + s.tete + ecart : y, L:s.c, H:hb },
      badge:{ g:autre, d:autre + s.lb, haut:cadre.haut + (s.dedans ? 0 : s.tete + 8), bas:cadre.bas } });
    if (!s.dedans) r.align = 'center';
    return r;
  }

  // écrit la solution sur la page : positions et tailles, rien d'autre
  function ecrire(s, titre, bloc, jumeau) {
    for (const t of [titre, jumeau]) if (t) {
      Object.assign(t.style, { left:s.titre.x.toFixed(1) + 'px', right:'auto', width:s.titre.L.toFixed(1) + 'px', top:s.titre.y.toFixed(1) + 'px', padding:'0', textAlign:s.align, fontSize:s.f.toFixed(2) + 'px' });
      const suite = t.querySelector('.suite');
      if (suite) {
        suite.style.display = s.avecSuite ? 'block' : 'none';
        if (suite.classList.contains('detail')) Object.assign(suite.style, { fontSize:s.sf.toFixed(2) + 'px', marginTop:s.e.toFixed(1) + 'px', maxWidth:'none', marginInline:'0' });
        else suite.style.marginTop = '0';
      }
    }
    if (!bloc) return;
    bloc.classList.add('regle');
    bloc.dataset.etiquette = s.etiquette; bloc.dataset.court = s.court ? 'oui' : '';
    bloc.style.setProperty('--cols', s.cols); bloc.style.setProperty('--ecart', s.aere.toFixed(2) + 'px');
    // les longueurs d'un élément agrandi sont agrandies avec lui : on les écrit à l'échelle 1
    Object.assign(bloc.style, { zoom:s.z.toFixed(4), left:(s.bloc.x / s.z).toFixed(2) + 'px', right:'auto', top:(s.bloc.y / s.z).toFixed(2) + 'px', bottom:'auto', translate:'none', margin:'0',
      width:(s.bloc.L / s.z).toFixed(2) + 'px', maxWidth:'none', maxHeight:'none', height:GENRES[genreDe(bloc)].souple || GENRES[genreDe(bloc)].complet ? (s.bloc.H / s.z).toFixed(2) + 'px' : 'auto' });
  }

  const style = document.createElement('style');
  style.textContent = `
    html[data-mise] .fiches.regle{gap:var(--ecart, 11px); grid-template-columns:repeat(var(--cols, 1), minmax(0, 1fr));}
    html[data-mise] .fiches.regle:not([hidden]){display:grid;}
    html[data-mise] .fiches.regle article{display:grid; grid-template-columns:auto minmax(0, 1fr); gap:3px 13px; padding:11px 14px 10px; align-content:center; align-items:start;}
    html[data-mise] .fiches.regle i{width:40px; height:40px; grid-row:span 3; translate:none;}
    html[data-mise] .fiches.regle b{font-size:19px; line-height:1.12;} html[data-mise] .fiches.regle span{display:block; order:0; grid-column:auto; font-size:15px; line-height:1.3;}
    html[data-mise] .fiches.regle em{display:block; order:0; font-size:12px; padding:2px 7px; margin:2px 0 0; justify-self:start;}
    html[data-mise] .fiches.regle[data-etiquette="cote"] article{grid-template-columns:auto minmax(0, 1fr) auto; align-items:center;}
    html[data-mise] .fiches.regle[data-etiquette="cote"] i{grid-row:span 2;}
    html[data-mise] .fiches.regle[data-etiquette="cote"] em{order:1; margin:0;} html[data-mise] .fiches.regle[data-etiquette="cote"] span{order:2; grid-column:2 / -1;}
    html[data-mise] :is(.fiches, #fiche).regle[data-court="oui"] span{display:none;}

    html[data-mise] #scene #fiche.regle:not([hidden]){display:grid; grid-template-columns:repeat(var(--cols, 1), minmax(0, 1fr)); gap:var(--ecart, 11px) 16px;}
    html[data-mise] #scene #fiche.regle li{display:grid; grid-template-columns:14px minmax(0, 1fr); gap:1px 10px; align-content:start; align-items:start; font-size:14.5px; line-height:1.28;}
    html[data-mise] #scene #fiche.regle i{width:14px; height:14px; margin-top:3px;} html[data-mise] #scene #fiche.regle b{font-size:18px; line-height:1.15;}

    html[data-mise] #scene .dit .suite.detail{line-height:1.28; text-wrap:balance;}
    html[data-mise] #scene #perso.regle{gap:0;}
    html[data-mise] #scene #perso.regle #onglets{gap:8px; padding:9px 9px 4px;} html[data-mise] #scene #perso.regle #onglets button{font-size:14px; padding:7px 3px 6px; gap:4px;}
    html[data-mise] #scene #perso.regle #onglets span{display:block;} html[data-mise] #scene #perso.regle #onglets i{width:34px; height:34px;}
    html[data-mise] #scene #perso.regle #choix-forme{grid-template-columns:repeat(2, auto); justify-content:space-evenly; align-content:space-evenly; row-gap:8px;}
    html[data-mise] #scene #perso.regle #choix-forme button{width:min(calc((100cqw - 36px) / 2), calc((100cqh - 20px) / 2));}
    @container (min-aspect-ratio:1.9/1){
      html[data-mise] #scene #perso.regle #choix-forme{grid-template-columns:repeat(4, auto);}
      html[data-mise] #scene #perso.regle #choix-forme button{width:min(calc((100cqw - 44px) / 4), calc(100cqh - 16px));}
    }
    html[data-mise] #scene #perso.regle .volet{padding:7px 10px; gap:9px;}
    html[data-mise] #scene #perso.regle .pied{padding:5px 10px 9px; gap:9px;} html[data-mise] #scene #perso.regle #valider{height:48px; font-size:18px; padding-inline:6px; white-space:nowrap;}
    html[data-mise] #scene #perso.regle #hasard{width:56px; height:48px;}
    html[data-mise] #scene #boutique.regle{overflow:visible; min-height:0;}
    html[data-mise] #scene #boutique.regle #rayons{gap:9px; padding:10px 10px 4px;} html[data-mise] #scene #boutique.regle #rayons button{flex-direction:row; justify-content:center; font-size:13.5px; padding:6px 3px; gap:6px; white-space:nowrap;}
    html[data-mise] #scene #boutique.regle #rayons span{display:block;} html[data-mise] #scene #boutique.regle #rayons i{width:26px; height:26px;}
    html[data-mise] #scene #boutique.regle #vignettes{grid-template-columns:repeat(var(--rangee, 5), minmax(0, 1fr)); gap:11px 6px; padding:12px 10px 10px; flex:1 0 auto; align-content:space-evenly;}
    html[data-mise] #scene #boutique.regle #vignettes i{width:min(calc(100% - 6px), var(--rond, 66px)); margin:0 auto; box-shadow:0 0 0 4px var(--c), var(--haut);} html[data-mise] #scene #boutique.regle #vignettes button{font-size:12px; line-height:1.1; padding:0; gap:7px; hyphens:manual;}
    html[data-mise] #scene #boutique.regle p{display:block; font-size:11.5px; padding:7px 12px;} html[data-mise] #scene #boutique.regle[data-court="oui"] p{display:none;}`;
  addEventListener('DOMContentLoaded', () => document.head.appendChild(style));

  return { resoudre, ecrire, oublier:() => { mesures = new Map(); }, lecture, affiche, nombre:() => mesures.size };
})();
