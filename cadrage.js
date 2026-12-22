// La place libre de chaque page, mesurée sur la vraie page (titre, boutons, menus, cartes) et non devinée.
// Les badges sont rangés dedans, avec de l'air autour : ils ne passent sur aucun texte ni aucun bouton,
// quelle que soit la taille de l'écran.
'use strict';
const Cadrage = (() => {
  const visees = {}, affichees = {}, elans = {};     // par page : { g, d, haut, bas } en pixels ; élans : la vitesse du glissé
  let taille = '', mesureA = 0, dernier = null, derniereCle = '', calme = 0;   // la dernière page mesurée prête sa place aux voisines
  const OBSTACLES = '#entree button, #combien, #perso, #boutique, .fiches > *, #fiche li, #reserver, #modifier, .fleche';

  const oublier = () => {
    const t = innerWidth + 'x' + innerHeight;
    if (t === taille) return;
    taille = t;
    dernier = null; derniereCle = '';
    for (const o of [visees, affichees, elans]) for (const k of Object.keys(o)) delete o[k];
  };
  const montre = e => {
    for (let n = e; n && n.id !== 'scene' && n !== document.body; n = n.parentElement) {   // la scène entière est invisible à l'ouverture
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .2) return false;   // dès qu'il apparaît : le badge n'a pas à sauter après
    }
    return true;
  };

  // la page i est posée : on relève ce qui l'occupe. « centre » = où le badge était prévu (pixels)
  // tailleDans(L, H) : la taille que prendrait le badge (ou la troupe) dans une place de L × H pixels
  // auMilieu : page centrée, la place aussi (sinon il part à côté d'un bouton dès qu'il y gagne un peu)
  // reserve : ce qui doit rester libre au-dessus et en dessous de lui (étiquettes et boutons de l'analyse)
  // depart : où la page pense que sera sa place, pour la toute première image
  function mesurer(i, titre, centre, ms, tailleDans, { auMilieu = false, reserve = null, enPlus = '', depart = null, net = false } = {}) {
    oublier();
    if (ms - mesureA < 160) return;
    mesureA = ms;
    const W = innerWidth, H = innerHeight;
    const obstacles = [];
    for (const p of [...titre.querySelectorAll('p'), ...document.querySelectorAll('#reveil p')]) {
      // la suite du titre arrive une seconde plus tard : sa place est gardée dès le début, sinon le badge rétrécit à son arrivée
      if (p.classList.contains('suite') ? getComputedStyle(p).display === 'none' : !montre(p)) continue;
      const lignes = document.createRange();
      lignes.selectNodeContents(p);
      for (const r of lignes.getClientRects()) if (r.width > 4 && r.height > 4) obstacles.push(r);
    }
    for (const e of document.querySelectorAll(OBSTACLES + enPlus)) {
      let r = e.getBoundingClientRect();
      if (r.width > 4 && montre(e)) {
        // la flèche se balance pour attirer l'œil : on compte sa place au repos, sinon le badge respire avec elle
        if (e.matches('.fleche')) { const t = new DOMMatrix(getComputedStyle(e).transform).e * (r.width / e.offsetWidth); r = new DOMRect(r.left - t, r.top, r.width, r.height); }
        obstacles.push(r);
      }
    }
    if (!obstacles.length) return;
    // rien n'a bougé depuis la dernière mesure : la place est la même
    const cle = [i, W, H, tailleDans.cle, Math.round(centre.x / 8), ...obstacles.flatMap(o => [o.left, o.top, o.right, o.bottom].map(Math.round))].join();
    if (cle === derniereCle && visees[i]) { calme++; return; }
    calme = 0;
    derniereCle = cle;
    const barre = document.getElementById('etapes').getBoundingClientRect();
    const haut0 = document.getElementById('calme').getBoundingClientRect();
    // les flèches sont sur les côtés en écran large ; en hauteur elles sont en bas, avec la barre
    const marge = Mise.v.marge;
    let g = marge, d = W - marge, haut = Math.max(6, haut0.height ? haut0.bottom - 6 : 40), bas = barre.height ? barre.top - 4 : H - 8;
    // le plus grand rectangle vide pour le badge : on essaie tous les bords possibles d'un coup. Les prendre
    // obstacle par obstacle menait dans un coin (une rangée de cartes le poussait à droite puis à gauche).
    const vide = Math.max(8, Math.min(W, H) * .018);
    const bords = [...new Set([g, d, ...obstacles.flatMap(o => [o.left - vide, o.right + vide])])].filter(x => x >= g && x <= d).sort((a, b) => a - b);
    let choix = null, meilleur = 0;
    const toute = Math.max(1, bas - haut);
    const essayer = (a, b, c, e, milieu) => {
      if (milieu) { const demi = Math.min(W / 2 - a, b - W / 2); a = W / 2 - demi; b = W / 2 + demi; }
      if (e - c < 64 || b - a < 90) return;
      // à taille presque égale, on préfère la place haute (sinon quelques pixels de largeur gagnés sous une flèche
      // l'envoient tout en bas de l'écran), puis le côté où il était prévu : un choix stable d'une image à l'autre
      const note = tailleDans(b - a, e - c) * (1 + .4 * (e - c) / toute) * (a <= centre.x && centre.x <= b ? 1.2 : 1) + 1e-6 * (b - a) * (e - c);
      if (note > meilleur) { meilleur = note; choix = [a, b, c, e]; }
    };
    const chercher = milieu => {
    for (let u = 0; u < bords.length; u++) for (let v = u + 1; v < bords.length; v++) {
      const a = bords[u], b = bords[v];
      if (b - a < 90) continue;
      let y = haut;
      for (const [t, f] of obstacles.filter(o => o.right + vide > a + .5 && o.left - vide < b - .5).map(o => [o.top - vide, o.bottom + vide]).sort((p, q) => p[0] - q[0])) {
        essayer(a, b, y, Math.min(t, bas), milieu);
        y = Math.max(y, f);
      }
      essayer(a, b, y, bas, milieu);
    }
    };
    if (auMilieu) chercher(true);
    if (!choix) chercher(false);
    if (choix) [g, d, haut, bas] = choix;
    if (!choix) return;   // pas de place lisible : on garde le plan d'origine
    if (reserve && bas - haut > 200) { haut += reserve.haut; bas -= reserve.bas; g += reserve.cote; d -= reserve.cote; }
    visees[i] = { g, d, haut, bas };
    if (net || dernier === null) affichees[i] = { ...visees[i] };   // ouverture ou fenêtre redimensionnée : tout de suite à sa place
    affichees[i] ??= { ...(depart ?? affichees[dernier] ?? { g:0, d:W, haut:0, bas:H }) };  // il part de la place d'avant, puis glisse
    dernier = i;
    elans[i] ??= { g:0, d:0, haut:0, bas:0 };
  }

  function avancer(dt) {
    oublier();
    // ressort sans rebond : départ et arrivée en douceur, jamais d'à-coup
    const raideur = 8, t = Math.min(dt, .05), ecrase = Math.exp(-raideur * t);
    for (const [i, v] of Object.entries(visees)) for (const c of ['g', 'd', 'haut', 'bas']) {
      const x = affichees[i][c] - v[c], n = (elans[i][c] + raideur * x) * t;
      affichees[i][c] = v[c] + (x + n) * ecrase;
      elans[i][c] = (elans[i][c] - raideur * n) * ecrase;
    }
  }
  // une page pas encore vue : la place que la mise en page lui prévoit, à défaut celle de la page d'avant
  const zone = i => affichees[i] ?? Mise.prevoir(i) ?? affichees[dernier] ?? null;

  // e : un badge du plan (x, y, h en % de la fenêtre) ; grandit : sa photo est plus haute que h de ce facteur
  // (les formes partagent le même écran, pas la même coque) ; part : la part de la largeur qui lui revient
  function ranger(i, e, hauteurPx, grandit = 1, part = 1) {
    const z = zone(i);
    if (!z || !e.o) return e;
    const W = innerWidth, H = innerHeight;
    const max = Math.min((z.bas - z.haut) * .92, (z.d - z.g) * part / .82 * .94) / grandit;
    const h = Math.min(hauteurPx, max), vu = h * grandit;
    const borne = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
    const y = borne(e.y / 100 * H, z.haut + vu / 2, z.bas - vu / 2);
    const x = borne(e.x / 100 * W, z.g + vu * .41, z.d - vu * .41);
    return { ...e, x:x / W * 100, y:y / H * 100, h:h / H * 100, l:99 };
  }

  return { mesurer, avancer, zone, ranger, posee:() => calme > 1 };   // posee : deux mesures de suite sans que rien ne bouge
})();
