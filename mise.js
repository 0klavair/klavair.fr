// Mise en page adaptative : décrit la place disponible de chaque page, et y applique ce que calcule le solveur.
//   moteur.js  choisit la composition de l'écran :
//     'grand'  : écran couché assez haut ; tout est agrandi d'un facteur commun (--k)
//     'debout' : téléphone ou tablette debout : titre, badge, puis cartes ou menu en bas
//     'couche' : peu de hauteur
//   solveur.js calcule, page par page, la taille du titre, du texte, des cartes et la place du badge
//   cadrage.js range ensuite les badges dans la place vraiment libre
'use strict';
const Mise = (() => {
  // scène : côté de la colonne de texte ; le badge prend l'autre.
  // La première et la dernière page sont centrées, sauf si deux colonnes y donnent nettement mieux. La 9 est toujours centrée.
  const COTE = { 0:'g', 1:'d', 2:'g', 3:'d', 4:'g', 5:'d', 6:'g', 7:'d', 8:'d', 10:'g', 11:'g' };
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const racine = document.documentElement, $ = id => document.getElementById(id);
  const v = {};
  let dits = [], corps = () => null, jauge = () => Object.assign((L, H) => Math.min(H, L / .82), { cle:'' });
  let solutions = new Map(), posees = [], cadres = new Map(), tour = 0;

  function mesurer() {
    const w = innerWidth, h = innerHeight;
    const { mode, k } = Moteur.choisir(w, h);
    const lw = w / k, lh = h / k, S = Math.min(lw, 1700);
    // fenêtre basse et presque carrée : les flèches descendent à côté de la barre, toute la largeur revient à la page
    const fleches = mode === 'debout' || (mode === 'couche' && w < h * 1.5) ? 'bas' : 'cotes';
    Object.assign(v, { mode, fleches, large:mode !== 'debout', k, w, h, lw, lh, S, m:(lw - S) / 2, marge:fleches === 'bas' ? 6 : Math.min(92, w * .09) });
    racine.dataset.mise = mode; racine.dataset.fleches = fleches;
    Moteur.appliquer(mode);
    for (const [nom, valeur] of Object.entries({ k, lw, lh, m:v.m })) racine.style.setProperty('--' + nom, +valeur.toFixed(3));
    solutions.clear(); cadres.clear(); posees = [];
    preparer();
  }

  // le rectangle d'un élément au repos, même s'il est caché ou en train de se balancer
  function repos(e) {
    const cache = e.hidden;
    if (cache) e.hidden = false;
    const r = e.getBoundingClientRect(), t = new DOMMatrix(getComputedStyle(e).transform), z = e.offsetWidth ? r.width / e.offsetWidth : 1;
    if (cache) e.hidden = true;
    return { left:r.left - t.e * z, right:r.right - t.e * z, top:r.top - t.f * z, bottom:r.bottom - t.f * z };
  }

  // ce qui est à la page i : tout l'écran, moins les boutons du haut, la barre, les flèches et les boutons du bas
  function cadre(i) {
    if (!cadres.has(i)) {
      const { w, h, k, fleches } = v, air = Math.max(8, Math.min(w, h) * .014);
      const avant = repos($('precedent')), apres = repos($('suivant')), barre = repos($('etapes'));
      const haut = Math.max(repos($('coin')).bottom, repos($('calme')).bottom) + air * .8;
      const c = fleches === 'bas' ? { g:Math.max(10, w * .022), d:w - Math.max(10, w * .022), haut, bas:Math.min(barre.top, apres.top) - air }
        : { g:avant.right + air * 1.2, d:apres.left - air * 1.2, haut, bas:barre.top - air };
      const pied = i === 0 ? $('entree') : i === dits.length - 1 ? $('fin') : null;   // « combien ? », « commander »
      if (pied) c.bas = Math.min(c.bas, repos(pied).top - air);
      cadres.set(i, c);
    }
    return cadres.get(i);
  }

  function solution(i) {
    if (!dits[i]) return null;
    const j = jauge(i), cle = i + '|' + j.cle;
    if (!solutions.has(cle)) {
      const memo = new Map();   // la même place revient souvent : on ne la calcule qu'une fois
      const taille = (L, H) => { const c = Math.round(L / 3) * 4096 + Math.round(H / 3); if (!memo.has(c)) memo.set(c, L > 40 && H > 40 ? j(L, H) : 0); return memo.get(c); };
      // sous la coque : ses étiquettes au-dessus de lui, les boutons « tourne-le » en dessous
      const reserve = i !== 10 ? null : L => v.mode === 'couche' ? (L < 285 ? 104 : 74) : 110 * v.k;
      solutions.set(cle, Solveur.resoudre({ i, titre:dits[i], bloc:corps(i), cote:COTE[i] ?? null, empile:v.mode === 'debout' || !(i in COTE), libre:i === 0 || i === dits.length - 1, taille, cadre:cadre(i), reserve, w:v.w, h:v.h }));
    }
    return solutions.get(cle);
  }

  // les autres pages se calculent pendant les temps morts : changer de page n'attend jamais
  function preparer() {
    const moi = ++tour, plus_tard = window.requestIdleCallback ?? (f => setTimeout(f, 60));
    const suite = i => { if (moi !== tour || i >= dits.length) return; solution(i); plus_tard(() => suite(i + 1)); };
    if (dits.length) plus_tard(() => suite(0));
  }

  // la place du badge dans la page i, en pixels d'écran (cadrage.js l'affine en arrivant)
  const prevoir = i => { const s = solution(i); return s ? { ...s.badge } : null; };

  // place les badges de la scène i : a = le tien, b et c = les autres (x, y, h en % de la fenêtre)
  function poserPlan(i, a, b, c) {
    const z = prevoir(i);
    if (!z) return;
    const { w, h } = v, L = z.d - z.g, H = z.bas - z.haut, x = px => px / w * 100, y = px => px / h * 100, libre = { l:99 };
    Object.assign(a, { x:x((z.g + z.d) / 2), y:y((z.haut + z.bas) / 2), ...libre });
    if (i === 9) {
      a.h = y(Math.min(H, L * .47 / .82));
      Object.assign(a, { x:x(z.g + L * .27) }); Object.assign(b, { x:x(z.g + L * .73), y:a.y, h:a.h, ...libre });
    } else if (i === dits.length - 1) {
      const t = Math.min(H * .96, L * .5 / .82), ecart = Math.min(L * .31, t * 1.05), petit = Math.min(t * .84, (L / 2 - ecart) * 2 / .82);
      a.h = y(t);
      Object.assign(b, { x:x((z.g + z.d) / 2 + ecart), y:a.y + y(t * .05), h:y(petit), ...libre });
      Object.assign(c, { x:x((z.g + z.d) / 2 - ecart), y:a.y + y(t * .05), h:y(petit), ...libre });
    } else a.h = y(Math.min(H, L / .82));
  }

  // blocDe(i) : le menu ou les cartes de la page ; jaugeDe(i)(L, H) : la taille du badge ou de la troupe dans L × H pixels
  function installer(titres, blocDe, jaugeDe) {
    dits = titres; corps = blocDe; jauge = jaugeDe;
    Solveur.oublier(); mesurer();
  }

  // à chaque image : les pages en vue prennent la solution calculée (on n'écrit que ce qui a changé)
  function caler(pos) {
    dits.forEach((d, i) => {
      if (Math.abs(i - pos) >= 1) return;
      const s = solution(i);
      if (!s || posees[i] === s) return;
      Solveur.ecrire(s, d, corps(i), i === 0 ? $('reveil') : null);
      posees[i] = s;
    });
  }

  const recommencer = () => { Solveur.oublier(); mesurer(); };
  mesurer();
  addEventListener('DOMContentLoaded', mesurer);
  addEventListener('load', recommencer);          // les feuilles ajoutées en route suivent aussi
  document.fonts.ready.then(recommencer);         // la vraie police n'a pas la largeur de celle d'attente
  addEventListener('resize', mesurer);

  const style = document.createElement('style');
  style.textContent = `
    html[data-mise="grand"] :is(.fleche, #etapes, #calme, #coin, #molette, #prise, #entree, #fin, #attente, #memo, .bulle),
    html[data-mise="debout"] :is(.fleche, #etapes, #calme, #coin, #prise, #entree, #fin, #attente, #memo, .bulle){zoom:var(--k);}

    /* ---- grand écran ---- */
    html[data-mise="grand"] .fleche{width:68px; height:68px; font-size:28px;}
    html[data-mise="grand"] #suivant{right:calc((var(--m) + 22) * 1px);}
    html[data-mise="grand"] #precedent{left:calc((var(--m) + 22) * 1px);}
    html[data-mise="grand"] #etapes{bottom:12px;}
    html[data-mise="grand"] #calme{right:calc((var(--m) + 22) * 1px); top:14px; font-size:13px; padding:9px 15px;}
    html[data-mise="grand"] #coin{left:calc((var(--m) + 22) * 1px); top:14px;} html[data-mise="grand"] #coin > *{font-size:13px; padding:9px 15px;}
    html[data-mise="grand"] #molette{right:calc((var(--m) + 22) * 1px); bottom:22px;}
    html[data-mise="grand"] #entree{bottom:54px;} html[data-mise="grand"] #entree button{font-size:18px;}
    html[data-mise="grand"] #fin{bottom:70px; gap:16px;} html[data-mise="grand"] #reserver{font-size:22px; padding:19px 46px;} html[data-mise="grand"] #modifier{font-size:18px; padding:19px 28px;}
    html[data-mise="grand"] #memo{bottom:96px; font-size:15px;}
    html[data-mise="grand"] .bulle{font-size:19px; max-width:420px;}
    html[data-mise="grand"] #prise{font-size:15px;}

    /* ---- debout : les hauteurs suivent la taille de référence ---- */
    html[data-mise="couche"] :is(#entree, #fin){bottom:calc(10px + var(--sur-bas, 0px));}
    html[data-mise="debout"] #memo{bottom:calc(86px + min(360px, calc(var(--lh) * .43px)) + var(--sur-bas, 0px)); max-width:calc(var(--lw) * .92px);}
    html[data-mise="debout"] .bulle{max-width:calc(var(--lw) * .72px);}
    /* au doigt, ces deux boutons gardent une taille qu'on peut viser */
    @media (pointer:coarse){ html[data-mise] :is(#calme, #menu, #mouvement){min-height:calc(36px / var(--k));} }
    @media (pointer:fine){ html[data-mise] :is(#calme, #menu, #mouvement){min-height:calc(30px / var(--k)); font-size:max(13px, calc(12px / var(--k)));} }
    html[data-mise="couche"] .bulle{max-width:210px;}
    /* écran large : « combien ? » et « j'ai déjà le mien » sur une seule ligne, la hauteur gagnée va au badge */
    html[data-mise]:not([data-mise="debout"]) #entree{align-items:center; gap:10px 22px;} html[data-mise]:not([data-mise="debout"]) #combien{flex-basis:auto;}
    /* fenêtre étroite */
    @media (max-width:760px){
      html[data-mise="couche"] #reserver{font-size:15px; padding-inline:20px;} html[data-mise="couche"] #modifier{font-size:13px; padding-inline:13px;}
    }
    /* flèches en bas : elles se rangent à droite de la barre, les boutons de la page passent au-dessus */
    html[data-mise="couche"][data-fleches="bas"] .fleche{top:auto; bottom:calc(8px + var(--sur-bas, 0px)); translate:none;}
    html[data-mise="couche"][data-fleches="bas"] #precedent{left:auto; right:calc(62px + var(--sur-droite, 0px));}
    html[data-mise="couche"][data-fleches="bas"] #etapes{bottom:calc(9px + var(--sur-bas, 0px));}
    html[data-mise="couche"][data-fleches="bas"] :is(#entree, #scene #fin){bottom:calc(62px + var(--sur-bas, 0px));}
    html[data-mise="couche"][data-fleches="bas"] #entree{left:0;} html[data-mise="couche"][data-fleches="bas"] #scene #fin{left:50%; right:auto; translate:-50% 0;}
    html[data-mise="couche"] #prise{gap:6px;} html[data-mise="couche"] #prise :is(span, button){font-size:11.5px; padding:7px 10px;}
    @media (max-width:374px){
      html[data-mise="debout"] #combien{gap:6px; font-size:13px;} html[data-mise="debout"] #entree #combien button{width:42px;}
      html[data-mise="debout"] #reserver{font-size:16px; padding-inline:20px;} html[data-mise="debout"] #modifier{font-size:14px; padding-inline:15px;}
      }
    `;
  // ajoutée après les feuilles de la page et de details.js, pour passer devant elles
  addEventListener('DOMContentLoaded', () => document.head.appendChild(style));

  return { v, COTE, prevoir, solution, installer, poserPlan, caler, mesurer };
})();
