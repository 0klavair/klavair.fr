// Plusieurs badges (1 à 5) dans le même parcours (recit.html) : qui est en train d'être réglé, et où chacun se tient.
// Le badge réglé est toujours « choix » ; les autres attendent dans « membres ».
const Equipe = (() => {
  'use strict';
  const MAX = 5, NOMS = ['pixel', 'bulle', 'sucre', 'mochi', 'comète'];
  let choisi = null;         // l'objet « choix » de la page
  let membres = [], n = 1, ici = 0;
  const faits = new Set();   // ceux pour qui on a déjà dit « c'est lui »

  function installer(choix, formes, peaux) {
    let lot = null;
    try { lot = JSON.parse(localStorage.getItem('badge_lot')); } catch { /* illisible : on repart */ }
    const tires = [];        // les nouveaux arrivent assortis au premier (voisins.js)
    while (tires.length < MAX) for (const v of Voisins.tirer(choix).voisins) tires.push({ ...Perso.DEFAUT, ...v.perso, forme:v.forme, peau:v.peau });
    const prises = [choix.peau];
    for (const t of tires.slice(1, MAX)) {
      if (prises.includes(t.peau)) t.peau = peaux.find(p => !prises.includes(p)) ?? t.peau;
      prises.push(t.peau);
    }
    membres = Array.from({ length:MAX }, (_, i) => {
      const m = lot?.badges?.[i];
      const pris = m && formes[m.forme] && peaux.includes(m.peau) ? { ...Perso.DEFAUT, ...m } : tires[i];
      pris.nom ||= NOMS[i];
      return pris;
    });
    n = Math.max(1, Math.min(MAX, lot?.n | 0));
    ici = Math.max(0, Math.min(n - 1, lot?.ici | 0));
    choisi = choix;
    choix.nom = membres[ici].nom;
    membres[ici] = { ...choix };
  }
  function nommer(m, texte) {
    membres[m].nom = texte.trim().slice(0, 10) || NOMS[m];
    if (m === ici) choisi.nom = membres[m].nom;
    sauver(choisi);
  }
  function sauver(choix) {
    membres[ici] = { ...choix };
    try { localStorage.setItem('badge_lot', JSON.stringify({ n, ici, badges:membres })); }
    catch { localStorage.setItem('badge_lot', JSON.stringify({ n, ici, badges:membres.map(m => ({ ...m, fond:'' })) })); }
  }
  // « choix » prend les réglages du badge k (le même objet : tout le reste de la page le suit)
  function vers(k, choix) {
    sauver(choix);
    ici = k;
    for (const cle of Object.keys(choix)) delete choix[cle];
    Object.assign(choix, membres[k]);
    localStorage.setItem('badge_choix', JSON.stringify(choix));
    sauver(choix);
  }
  function compter(k, choix) {
    n = Math.max(1, Math.min(MAX, k));
    for (const f of [...faits]) if (f >= n) faits.delete(f);
    if (ici >= n) vers(0, choix);
    else sauver(choix);
  }
  // le badge n° j de la page (0 = celui qu'on règle) montre quel membre ?
  const membreDe = j => j === 0 ? ici : [...Array(n).keys()].filter(k => k !== ici)[j - 1];

  // ── la place de chacun ─────────────────────────────────────────────────────────
  // au début : une case numérotée par badge, façon écran de sélection ; ils restent dedans
  const TEINTES = ['#ff4d5a', '#2f8bff', '#ffc21a', '#2fc56b', '#a05cff'];
  let cartes = null;          // les cases (x, y en % de la fenêtre, w, h en pixels), rangées par numéro
  // libre : { x0, x1 } en fractions de la largeur, { haut, bas } en pixels ; ce qu'on ne sait pas reste large
  const bords = (W, libre) => {
    const marge = Mise.v.large ? 40 : 7, g = libre.x0 !== undefined ? libre.x0 * W : marge, d = libre.x1 !== undefined ? libre.x1 * W : W - marge;
    return { dispo:d - g, centre:(g + d) / 2 };
  };
  function rangee(a, H, W, Ht, libre) {
    const vide = Mise.v.large ? 12 : 7, { dispo, centre } = bords(W, libre);
    const toit = libre.haut ?? 0, sol = libre.bas ?? Ht, haut = libre.haut === undefined ? Math.min(H * 1.02, sol - toit) : sol - toit;
    // combien de cases par rangée : on essaie tout et on garde celles où le badge est le plus grand (à égalité, le moins de rangées)
    let cols = n, rangs = 1, cw = 0;
    for (let r = 1; r <= n; r++) {
      const c = Math.ceil(n / r), l = Math.min((dispo - vide * (c - 1)) / c, 330 * Mise.v.k, (haut - vide * (r - 1)) / r / 1.3);
      if (l > cw * 1.12) [cols, rangs, cw] = [c, r, l];
    }
    const ch = Math.min((haut - vide * (rangs - 1)) / rangs, cw * (rangs > 1 ? 1.34 : 1.9));
    const tout = rangs * ch + (rangs - 1) * vide, milieu = Math.max(toit + tout / 2, Math.min(sol - tout / 2, a.y / 100 * Ht));
    return Array.from({ length:n }, (_, m) => {
      const r = Math.floor(m / cols), surCeRang = r === rangs - 1 ? n - cols * (rangs - 1) : cols;
      const x = centre + (m - r * cols - (surCeRang - 1) / 2) * (cw + vide);
      const y = milieu + (r - (rangs - 1) / 2) * (ch + vide);
      return { x:x / W * 100, y:y / Ht * 100, w:cw, h:ch };
    });
  }
  // ensuite : une figure par nombre (troupe.js), dans la place laissée libre
  let zone = null, honneur = -1;
  const zones = [];          // la place libre de chaque page (la suivante est calculée en même temps que l'actuelle)
  function groupe(a, H, W, Ht, libre) {
    const marge = Mise.v.large ? 40 : 6, ay = a.y / 100 * Ht;
    const g = libre.x0 !== undefined ? libre.x0 * W : marge, d = libre.x1 !== undefined ? libre.x1 * W : W - marge;
    const haut = libre.haut ?? Math.max(0, ay - H * .62);
    const bas = Math.max(haut + 60, libre.bas ?? Math.min(Ht - (Mise.v.large ? 76 : 0), ay + H * .62));
    const p = Troupe.places(n, { g, d, haut, bas }, libre.haut === undefined ? H * .92 : 1e4);
    zone = { g, d, haut, bas, t:p[0].t };
    return p.map(p => ({ x:p.x / W * 100, y:p.y / Ht * 100, t:p.t }));
  }

  // un badge en grand et les m autres autour : sur les côtés si la place est large, en rang si elle est haute.
  // On garde ce qui donne le plus grand badge ; les autres prennent ce qui reste.
  // Rend { G, x, y, t, autres:[[x, y]] } en pixels depuis le milieu de la place L × H.
  function autour(m, L, H, { part = .34, dessus = false, vide = 10 } = {}) {
    const cotes = Math.min(2, m), parCote = Math.ceil(m / 2);
    const enRang = Math.min(L / .9, (H - vide) / (1 + part)), auxCotes = Math.min(H, L / (.86 + cotes * .9 * part));
    if (enRang > auxCotes) {
      const G = enRang, t = Math.min(H - vide - G, L / (m * .92), G * .52), tout = G + vide + t, sens = dessus ? -1 : 1;
      return { G, x:0, y:-sens * (tout - G) / 2, t, autres:Array.from({ length:m }, (_, j) => [(j - (m - 1) / 2) * Math.min(t * 1.25, L / m), sens * (tout - t) / 2]) };
    }
    const G = auxCotes, t = Math.min((L - .86 * G) / (cotes * .88), H / parCote / 1.03, G * .52), x = m === 1 ? -t * .44 : 0;
    return { G, x, y:0, t, autres:Array.from({ length:m }, (_, j) => {
      const cote = j % 2 || m === 1 ? 1 : -1, surCeCote = m === 1 ? 1 : cote < 0 ? Math.ceil(m / 2) : Math.floor(m / 2), rang = Math.floor(j / 2);
      return [x + cote * (.43 * G + .44 * t), (rang - (surCeCote - 1) / 2) * Math.min(t * 1.15, H / surCeCote) + (surCeCote === 1 ? G * .1 : 0)];
    }) };
  }
  const AUTOUR = { 1:{}, 10:{ part:.3, dessus:true, vide:34 } };
  // la taille que prendrait la troupe à la page i dans L × H pixels (cadrage.js compare les places avec ça)
  const tailleDans = (i, L, H) => i === 0 ? Math.min(H, L / (n * .62)) : AUTOUR[i] ? autour(n - 1, L, H, AUTOUR[i]).G : Troupe.places(n, { g:0, d:L, haut:0, bas:H }, 1e4)[0].t;

  // i : la scène ; a, b : le plan d'un badge seul ; H : sa hauteur en pixels. Rend un état par badge de la page.
  function disposer(i, a, b, H, libre = {}) {
    if (n < 2) return null;
    const W = innerWidth, Ht = innerHeight, large = Mise.v.large;
    const cache = { x:135, y:58, h:46, o:0 };
    const haut = px => ({ h:px / Ht * 100, l:99 });   // l:99 : la hauteur demandée, sans rognage par la largeur
    const look = j => {
      const m = membres[membreDe(j)];
      return { ...a, perso:m, peau:m.peau, forme:m.forme, vue:a.angle ? 'trois_quarts' : 'face', fondu:null, suit:false, detecte:false, bavard:undefined };
    };
    const etats = Array.from({ length:MAX }, () => cache);
    if (i === 0) cartes = rangee(a, H, W, Ht, libre);
    const places = i > 1 && i !== 10 ? groupe(a, H, W, Ht, libre) : null;
    if (places) zones[i] = zone;
    // la place de la page, et chacun autour du badge réglé (ou inspecté) ; .92 : certaines coques sont plus hautes que l'étoile
    const g = (libre.x0 ?? .02) * W, d = (libre.x1 ?? .98) * W, toit = libre.haut ?? a.y / 100 * Ht - H / 2, sol = libre.bas ?? a.y / 100 * Ht + H / 2;
    const cour = AUTOUR[i] && autour(n - 1, (d - g) * .97, (sol - toit) * .92, AUTOUR[i]);
    const versEcran = (x, y) => ({ x:((g + d) / 2 + x) / W * 100, y:((toit + sol) / 2 + y) / Ht * 100 });
    for (let j = 0; j < n; j++) {
      const m = membreDe(j);
      const pose = { z:2, angle:a.angle, detecte:false };
      if (i === 1) {                       // sur mesure
        etats[j] = j ? { ...look(j), ...versEcran(...cour.autres[j - 1]), ...haut(cour.t), type:'perso', z:1 } : { ...a, ...versEcran(cour.x, cour.y), ...haut(cour.G), z:3 };
      } else if (i === 10) {               // sous la coque : celui qu'on inspecte en grand, les autres en rang au-dessus
        const moi = versEcran(cour.x, cour.y), la = j && versEcran(...cour.autres[j - 1]);
        etats[j] = j ? { ...look(j), ...la, ...haut(cour.t), vue:'face', type:'perso', regard:{ x:la.x > moi.x ? -.6 : .6, y:la.y < moi.y - 1 ? 1 : 0 }, z:7 } : { ...a, ...moi, ...haut(cour.G) };
      } else if (i === 0) {                // dans sa case
        const boite = cartes[m], H1 = Math.min(boite.w * .9, (boite.h - 32) * .8);
        const place = { ...pose, x:boite.x, y:boite.y - 14 / Ht * 100, ...haut(H1) };
        etats[j] = j ? { ...look(j), ...place, vue:'face', type:a.type } : { ...a, ...place };
      } else {                             // tous ensemble, avec les écrans et les regards de la scène
        const place = { ...pose, x:places[m].x, y:places[m].y, ...haut(places[m].t) };
        etats[j] = j ? { ...look(j), ...place, type:a.type, regard:a.regard, suit:a.suit, penche:a.penche } : { ...a, ...place };
        if (i === 9) Object.assign(etats[j], { bavard:j < 2 ? j : undefined, type:j ? 'perso' : a.type, regard:{ x:m < (n - 1) / 2 ? 1 : -1, y:0 } });
      }
    }
    return etats;
  }
  const boite = m => cartes?.[m];

  let cases = [];
  function installerCases(scene, toucher) {
    cases = TEINTES.map((teinte, m) => {
      const e = document.createElement('div');
      e.className = 'case';
      e.hidden = true;
      e.style.setProperty('--c', teinte);
      e.innerHTML = `<b>${m + 1}</b><input type="text" maxlength="10" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="nom du badge ${m + 1}">`;
      e.onclick = () => toucher(m);
      const champ = e.lastChild;
      champ.onclick = x => x.stopPropagation();
      champ.onkeydown = x => { if (x.key === 'Enter') champ.blur(); };
      champ.onchange = () => { nommer(m, champ.value); champ.value = membres[m].nom; };
      scene.prepend(e);
      return e;
    });
  }
  // part : combien les cases se voient (1 à la première page, 0 dès qu'on l'a quittée)
  function poserCases(part, calme) {
    cases.forEach((e, m) => {
      const p = n > 1 && part > .02 ? cartes?.[m] : null;
      if (!p) { e.hidden = true; e.dataset.cle = ''; return; }
      const cle = [p.x, p.y, p.w, p.h].map(Math.round).join() + part.toFixed(2) + (m === ici) + (m === honneur);
      if (e.dataset.cle !== cle) {
        e.dataset.cle = cle;
        Object.assign(e.style, { left:p.x + '%', top:p.y + '%', width:p.w + 'px', height:p.h + 'px', opacity:part });
        e.style.setProperty('--cw', p.w + 'px');
        e.classList.toggle('moi', m === ici);
        e.classList.toggle('honneur', m === honneur);
      }
      if (document.activeElement !== e.lastChild && e.lastChild.value !== membres[m].nom) e.lastChild.value = membres[m].nom;
      if (e.hidden) {                        // elle claque à sa place, l'une après l'autre
        e.hidden = false;
        if (!calme) e.animate([{ transform:'translateY(70px) scaleY(.4)', opacity:0 }, { transform:'translateY(-10px) scaleY(1.06)', opacity:1, offset:.7 }, { transform:'none' }], { duration:430, delay:m * 70, easing:'ease-out', fill:'backwards' });
      }
    });
  }

  return { MAX, boite, installerCases, poserCases, installer, sauver, tailleDans, vers, compter, membreDe, disposer, faits,
    nom:m => membres[m].nom, look:m => membres[m], honorer:m => honneur = m, zoneDe:i => zones[i] ?? null, get n() { return n; }, get ici() { return ici; } };
})();
