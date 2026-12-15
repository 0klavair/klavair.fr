// Mise en page adaptative : la page est composée à une taille de référence, puis agrandie d'un facteur commun (--k).
// Ainsi un grand écran montre la même composition en plus grand, au lieu des mêmes petits menus perdus dans le blanc.
//   'grand'  : écran couché assez haut : deux colonnes centrées (badge d'un côté, texte et menu de l'autre)
//   'debout' : téléphone ou tablette debout : le badge remplit la place entre le titre et le menu
//   'couche' : téléphone couché : les règles d'origine de la page
'use strict';
const Mise = (() => {
  // scène : côté de la colonne de texte ; le badge prend l'autre
  const COTE = { 1:'d', 2:'g', 3:'d', 4:'g', 5:'d', 6:'g', 7:'d', 8:'d', 10:'g' };
  const borne = (x, a, b) => Math.max(a, Math.min(b, x));
  const racine = document.documentElement;
  const sonde = document.createElement('div');
  sonde.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--sur-haut) 0 var(--sur-bas);';
  racine.append(sonde);
  const v = {};
  let dits = [], corps = () => null;
  const hauts = [];  // hauteur de chaque titre, en pixels d'écran

  function mesurer() {
    const w = innerWidth, h = innerHeight;
    const marges = getComputedStyle(sonde);
    const safeTop = parseFloat(marges.paddingTop) || 0, safeBottom = parseFloat(marges.paddingBottom) || 0;
    const mode = w > h ? (h >= 520 ? 'grand' : 'couche') : 'debout';
    const k = mode === 'grand' ? borne(Math.min(w / 1440, h / 810), .72, 3)
      : mode === 'debout' ? borne(Math.min(w / 390, h / 800), 1, 2.1) : 1;
    const lw = w / k, lh = h / k, S = Math.min(lw, 1700);
    Object.assign(v, { mode, k, w, h, lw, lh, S, safeTop, safeBottom, m:(lw - S) / 2, C:borne(S * .4, 500, 640) });
    racine.dataset.mise = mode;
    for (const [nom, valeur] of Object.entries({ k, lw, lh, m:v.m, col:v.C })) racine.style.setProperty('--' + nom, +valeur.toFixed(3));
  }

  // la place du badge dans une scène à colonnes, en pixels de référence
  function aire(i) {
    const { m, S, C } = v, marge = 116, ecart = 10;
    return COTE[i] === 'g' ? [m + marge + C + ecart, m + S - 70] : [m + 70, m + S - marge - C - ecart];
  }

  // place les badges de la scène i : a = le tien, b et c = les autres (x, y, h en % de la fenêtre)
  function poserPlan(i, a, b, c) {
    if (v.mode === 'grand') return grand(i, a, b, c);
    if (v.mode === 'debout') return debout(i, a, b, c);
    couche(i, a, b, c);
  }

  // téléphone couché : le titre est en haut, le badge prend toute la hauteur qui reste
  function couche(i, a, b, c) {
    if (i === 2) return;  // déjà en gros plan
    if (i === 9) { for (const e of [a, b]) Object.assign(e, { y:43, h:38 }); return; }  // les cartes sont en bas
    if (i === 11) {  // le bouton « commander » est sous eux
      Object.assign(a, { y:53, h:44 });
      for (const e of [b, c]) Object.assign(e, { y:55, h:38 });
      return;
    }
    // ailleurs les cartes sont à gauche : le badge va à droite, au-dessus de la barre d'étapes
    Object.assign(a, i === 0 ? { y:52, h:54 } : i === 1 ? { x:29, y:58, h:62 } : i === 10 ? { y:56, h:78 } : i === 8 ? { y:58, h:60 } : { x:69, y:57, h:62 });
  }

  function grand(i, a, b, c) {
    const { lw, lh, S, m, k, h } = v, x = px => px / lw * 100;
    if (i in COTE) {
      const [x0, x1] = aire(i), place = x1 - x0;
      const max = i === 2 ? Math.min(.93, place * 1.3 / lh) : Math.min(i === 10 ? .72 : .81, place * 1.16 / lh);
      Object.assign(a, { x:x((x0 + x1) / 2), y:i === 2 ? 51 : i === 10 ? 49 : 51.5, h:max * 100 });
      return;
    }
    const milieu = m + S / 2, titre = (hauts[i] ?? 190 * k) + 56 * k;  // le titre et sa marge, en pixels d'écran
    if (i === 0) {
      const haut = titre - 10 * k, bas = h - 100 * k;
      Object.assign(a, { x:x(milieu), y:(haut + bas) / 2 / h * 100, h:Math.min(bas - haut, S * k * .62) / h * 100 });
    } else if (i === 9) {
      const bas = h - 248 * k, haut = titre + 70 * k;
      const taille = Math.min((bas - haut) * 1.03, S * k * .34) / h * 100;
      Object.assign(a, { x:x(milieu - S * .2), y:(haut + bas) / 2 / h * 100, h:taille });
      Object.assign(b, { x:x(milieu + S * .2), y:a.y, h:taille });
    } else {
      const bas = h - 142 * k, haut = titre - 8 * k;
      const taille = Math.min(bas - haut, S * k * .44) / h * 100;
      Object.assign(a, { x:x(milieu), y:(haut + bas) / 2 / h * 100, h:taille });
      Object.assign(b, { x:x(milieu + S * .3), y:a.y + taille * .05, h:taille * .84 });
      Object.assign(c, { x:x(milieu - S * .3), y:a.y + taille * .05, h:taille * .84 });
    }
  }

  // debout : le badge occupe tout l'espace entre le bas du titre et le haut de ce qui est posé en bas
  function debout(i, a, b, c) {
    if (i === 10) return;  // le viseur a son propre cadre
    const { w, h, lh, k, safeTop, safeBottom } = v, panneau = Math.min(i === 8 ? 372 : 340, lh * .45) + 78;
    const pied = (i === 1 || i === 8 ? panneau : i === 0 ? 128 : i === 11 ? 178 : 218) * k + safeBottom;
    const haut = (hauts[i] ?? 150 * k) + Math.max(46 * k, h * .06) + safeTop + (i === 9 ? 60 * k : 0);
    const bas = Math.max(haut + 120, h - pied);
    const libre = (bas - haut) / h * 100, y = (haut + bas) / 2 / h * 100;
    const large = part => w * part / .8 / h * 100;  // .8 = largeur / hauteur d'une photo
    a.l = 9;
    if (i === 9) {
      Object.assign(a, { x:26, y, h:Math.min(libre * .94, large(.47)) });
      Object.assign(b, { x:74, y, h:a.h, l:9 });
    } else if (i === 11) {
      const taille = Math.min(libre * .92, large(.6));
      Object.assign(a, { y, h:taille });
      for (const [e, x] of [[b, 79], [c, 21]]) Object.assign(e, { x, y:y + taille * .04, h:taille * .68, l:9 });
    } else {
      Object.assign(a, { y, h:Math.min(libre * (i === 2 ? 1.08 : i === 1 || i === 8 ? .93 : 1.02), large(i === 2 ? .98 : i === 4 ? .76 : .9)) });
      const marge = i === 2 || i === 4 ? 16 * k / h * 100 : 0;  // ces titres-là tombent sur l'anneau
      a.h = a.h * .97 - marge; a.y += marge / 2;
    }
  }

  function installer(titres, blocDe) {
    dits = titres; corps = blocDe;
    dits.forEach((d, k) => { if (k in COTE) d.classList.add('col', 'col-' + COTE[k]); else d.classList.add('centre'); });
  }

  const ecrire = (el, cle, valeur) => { if (el.style[cle] !== valeur) el.style[cle] = valeur; };

  // mesurer une hauteur force la page à recalculer tout son style sur-le-champ : on ne le fait que quand elle change
  const tailles = new WeakMap();
  const guet = new ResizeObserver(liste => { for (const { target } of liste) tailles.set(target, target.offsetHeight); });
  function hauteur(el) {
    if (!tailles.has(el)) { guet.observe(el); tailles.set(el, el.offsetHeight); }
    return tailles.get(el);
  }

  // à chaque image : titre et menu forment un bloc, centré dans la hauteur
  function caler(pos) {
    const { mode, k, h, lh } = v;
    dits.forEach((d, i) => {
      if (Math.abs(i - pos) >= 1) return;
      hauts[i] = hauteur(d);
      const bloc = corps(i);
      if (mode !== 'grand' || !(i in COTE)) {
        ecrire(d, 'top', '');
        if (bloc) { ecrire(bloc, 'top', ''); ecrire(bloc, 'height', ''); ecrire(bloc, 'maxHeight', ''); }
        return;
      }
      const titre = hauts[i], ecart = 30 * k, reste = lh - titre / k - 176;
      let hb = 0;
      if (i === 1) { hb = Math.min(560, reste); ecrire(bloc, 'height', hb + 'px'); }
      else if (bloc) {
        if (i === 8) ecrire(bloc, 'maxHeight', reste + 26 + 'px');
        const mesure = hauteur(bloc);
        hb = mesure || bloc.dataset.haut || 0;
        if (mesure && +bloc.dataset.haut !== mesure) bloc.dataset.haut = mesure;
      }
      const tout = titre + (hb ? ecart + hb * k : 0);
      const top = Math.max(58 * k, (h - tout) / 2 - 8 * k);
      ecrire(d, 'top', top.toFixed(0) + 'px');
      if (bloc) ecrire(bloc, 'top', ((top + titre + ecart) / k).toFixed(0) + 'px');
    });
  }

  mesurer();
  addEventListener('DOMContentLoaded', mesurer);
  addEventListener('resize', mesurer);

  const style = document.createElement('style');
  style.textContent = `
    html[data-mise="grand"] :is(#perso, #boutique, .fiches, #fiche, .fleche, #etapes, #calme, #mouvement, #molette, #prise, #entree, #reserver, #attente, #memo, .bulle),
    html[data-mise="debout"] :is(#perso, #boutique, .fiches, #fiche, .fleche, #etapes, #calme, #mouvement, #prise, #entree, #reserver, #attente, #memo, .bulle, #viseur span, #viseur b, #pieces){zoom:var(--k);}

    /* ---- grand écran ---- */
    html[data-mise="grand"] .dit, html[data-mise="grand"] #reveil{top:calc(var(--k) * 58px); font-size:calc(var(--k) * 76px); line-height:1;}
    html[data-mise="grand"] .dit .suite.detail{font-size:calc(var(--k) * 22px); line-height:1.3; margin-top:calc(var(--k) * 14px); max-width:calc(var(--k) * 760px); margin-inline:auto; text-wrap:balance;}
    html[data-mise="grand"] .dit.centre{left:0; width:100%; text-align:center; padding:0 4vw;}
    html[data-mise="grand"] .dit.col{width:calc(var(--col) * var(--k) * 1px); padding:0; text-align:left; font-size:calc(var(--k) * 70px);}
    html[data-mise="grand"] .dit.col .suite.detail{display:block; margin-inline:0;}
    html[data-mise="grand"] .dit.col.gauche{font-size:calc(var(--k) * 54px);}
    html[data-mise="grand"] .dit.col-g{left:calc((var(--m) + 116) * var(--k) * 1px);}
    html[data-mise="grand"] .dit.col-d{left:auto; right:calc((var(--m) + 116) * var(--k) * 1px);}

    html[data-mise="grand"] #perso{right:calc((var(--m) + 116) * 1px); width:calc(var(--col) * 1px); translate:none;}
    html[data-mise="grand"] #boutique{right:calc((var(--m) + 116) * 1px); width:calc(var(--col) * 1px); translate:none; overflow-y:auto;}
    html[data-mise="grand"] #perso #onglets button, html[data-mise="grand"] #boutique #rayons button{font-size:16px;}
    html[data-mise="grand"] #onglets i, html[data-mise="grand"] #rayons i{width:44px; height:44px;}
    html[data-mise="grand"] #vignettes i{width:min(100%, 86px);}
    html[data-mise="grand"] #boutique #vignettes{grid-template-columns:repeat(5, 1fr); padding:12px 14px; gap:12px 8px;}  /* deux rangées : rien à faire défiler */
    html[data-mise="grand"] #vignettes button{font-size:15px;}
    html[data-mise="grand"] #perso #valider{font-size:21px; height:64px;}
    html[data-mise="grand"] #perso #hasard{width:68px; height:64px;}

    html[data-mise="grand"] .fiches:not(.rang){width:calc(var(--col) * 1px); gap:14px;}
    html[data-mise="grand"] .fiches.droite{right:calc((var(--m) + 116) * 1px); left:auto;}
    html[data-mise="grand"] .fiches.gauche{left:calc((var(--m) + 116) * 1px); right:auto;}
    html[data-mise="grand"] .fiches.bas.rang{left:calc((var(--m) + 24) * 1px); right:calc((var(--m) + 24) * 1px); width:auto; top:auto; bottom:62px; gap:14px;}
    html[data-mise="grand"] .fiches article{padding:15px 18px 13px;}
    html[data-mise="grand"] .fiches i{width:46px; height:46px; translate:none;}
    html[data-mise="grand"] .fiches b{font-size:22px;}
    html[data-mise="grand"] .fiches span{font-size:17px; line-height:1.32;}
    html[data-mise="grand"] .fiches em{font-size:12.5px;}

    html[data-mise="grand"] #fiche{left:calc((var(--m) + 116) * 1px); width:calc(var(--col) * 1px); bottom:auto; gap:13px;}
    html[data-mise="grand"] #fiche li{font-size:17px; line-height:1.3;}

    html[data-mise="grand"] .fleche{width:68px; height:68px; font-size:28px;}
    html[data-mise="grand"] #suivant{right:calc((var(--m) + 22) * 1px);}
    html[data-mise="grand"] #precedent{left:calc((var(--m) + 22) * 1px);}
    html[data-mise="grand"] #etapes{bottom:12px;}
    html[data-mise="grand"] #calme{right:calc((var(--m) + 22) * 1px); top:14px; font-size:13px; padding:9px 15px;}
    html[data-mise="grand"] #molette{right:calc((var(--m) + 22) * 1px); bottom:22px;}
    html[data-mise="grand"] #entree{bottom:54px;} html[data-mise="grand"] #entree button{font-size:18px;}
    html[data-mise="grand"] #reserver{bottom:66px; font-size:22px; padding:19px 46px;}
    html[data-mise="grand"] #reserver:has(+ #attente:not([hidden])){bottom:96px;}
    html[data-mise="grand"] #attente{bottom:60px; left:0; right:0; margin:0 auto; width:max-content; max-width:92%; font-size:15px;}
    html[data-mise="grand"] #memo{bottom:96px; font-size:15px;}
    html[data-mise="grand"] .bulle{font-size:19px; max-width:420px;}
    html[data-mise="grand"] #prise{font-size:15px;}

    /* ---- debout : les hauteurs suivent la taille de référence ---- */
    html[data-mise="debout"] #perso{height:min(340px, calc(var(--lh) * .45px));}
    html[data-mise="debout"] #boutique{height:min(372px, calc(var(--lh) * .45px));}
    html[data-mise="debout"] #perso .couleur input.lumiere{height:24px;}
    html[data-mise="debout"] :is(#perso, #boutique){bottom:calc(78px + var(--sur-bas, 0px));}
    html[data-mise="couche"] :is(#entree, #reserver){bottom:calc(10px + var(--sur-bas, 0px));}
    html[data-mise="debout"] .dit.gauche{font-size:calc(min(var(--lw) * .082, 36) * var(--k) * 1px);}
    html[data-mise="debout"] #vignettes i{width:min(100%, calc(var(--lh) * .07px));}
    html[data-mise="debout"] #reserver:has(+ #attente:not([hidden])){bottom:max(19vh, calc(148px + var(--sur-bas, 0px)));}
    html[data-mise="debout"] #memo{bottom:calc(86px + min(360px, calc(var(--lh) * .43px)) + var(--sur-bas, 0px)); max-width:calc(var(--lw) * .92px);}
    html[data-mise="debout"] #viseur{bottom:calc(var(--k) * 212px + var(--sur-bas, 0px));}
    html[data-mise="debout"] #pieces{bottom:calc(156px + var(--sur-bas, 0px));}
    html[data-mise="debout"] .dit .suite.detail{font-size:calc(var(--k) * 14.5px);}
    html[data-mise="debout"] .bulle{max-width:calc(var(--lw) * .72px);}
    /* au doigt, ces deux boutons gardent une taille qu'on peut viser */
    @media (pointer:coarse){ html[data-mise] :is(#calme, #mouvement){min-height:calc(36px / var(--k));} html[data-mise="grand"] .dit.centre{top:calc(var(--k) * 58px + 10px);} }
    html[data-mise="couche"] #perso{top:40px; height:calc(100dvh - 48px - var(--sur-bas, 0px));}
    html[data-mise="couche"] #attente{bottom:32px;}
    /* peu de hauteur : les menus se resserrent pour ne rien avoir à faire défiler */
    html[data-mise="couche"] :is(#perso #onglets, #boutique #rayons){padding:5px 6px 0; gap:6px;}
    html[data-mise="couche"] :is(#perso #onglets, #boutique #rayons) button{padding:4px 0; gap:0;}
    html[data-mise="couche"] :is(#perso #onglets, #boutique #rayons) span{display:none;}
    html[data-mise="couche"] :is(#onglets, #rayons) i{width:26px; height:26px;}
    html[data-mise="couche"] #perso .volet{padding:3px 8px; gap:4px;}
    html[data-mise="couche"] #perso .pied{padding:3px 8px 6px; gap:8px;}
    html[data-mise="couche"] #perso #valider, html[data-mise="couche"] #perso #hasard{height:36px;}
    html[data-mise="couche"] #perso #hasard{width:44px;}
    html[data-mise="couche"] #boutique #vignettes{padding:8px; gap:5px;}
    @media (max-height:620px){
      html[data-mise="debout"] :is(#perso #onglets, #boutique #rayons){padding:5px 6px 0; gap:6px;}
      html[data-mise="debout"] :is(#perso #onglets, #boutique #rayons) button{padding:3px 0; gap:0;}
      html[data-mise="debout"] #boutique #rayons span{display:none;}
      html[data-mise="debout"] :is(#onglets, #rayons) i{width:26px; height:26px;}
      html[data-mise="debout"] #perso .volet{padding:3px 8px; gap:4px;}
      html[data-mise="debout"] #perso .pied{padding:3px 8px 6px;}
      html[data-mise="debout"] #perso #valider, html[data-mise="debout"] #perso #hasard{height:38px;}
      html[data-mise="debout"] #boutique #vignettes{padding:6px; gap:4px;}
      html[data-mise="debout"] #vignettes i{width:min(100%, 46px);}
    }`;
  // ajoutée après les feuilles de la page et de details.js, pour passer devant elles
  addEventListener('DOMContentLoaded', () => document.head.appendChild(style));

  return { v, COTE, installer, poserPlan, caler, mesurer };
})();
