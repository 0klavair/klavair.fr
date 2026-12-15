// Détection d'objets façon modèle de vision : un rectangle et un bandeau « nom score » par pièce visible.
// Les boîtes sont calculées sur la photo elle-même, donc elles suivent le badge si les photos changent.
'use strict';
const Vision = (() => {
  const style = document.createElement('style');
  style.textContent = `
    #vision{position:absolute; inset:0; z-index:6; pointer-events:none;}
    #vision[hidden]{display:none;}
    #vision div{position:absolute; border:3px solid var(--c); opacity:0; transition:opacity .12s;}
    #vision div.vu{opacity:1;}
    #vision span{position:absolute; left:-3px; bottom:100%; white-space:nowrap; background:var(--c); color:var(--e,#fff);
      font-size:clamp(11px,1.15vw,19px); font-weight:700; line-height:1; padding:5px 7px 4px; font-variant-numeric:tabular-nums;}
    #vision div.bas span{bottom:auto; top:100%;}
    #vision div.droite span{left:auto; right:-3px;}
  `;
  document.head.appendChild(style);

  // nom, couleur, couleur du texte, score
  const CLASSES = {
    badge:['badge', '#ff3838', '#fff', .98], anneau:['anneau', '#8e2de2', '#fff', .96], coque:['coque', '#ff9d00', '#0d0d0d', .94],
    ecran:['écran 1,46"', '#00c2ff', '#0d0d0d', .99], yeux:['yeux', '#8bd100', '#0d0d0d', .93], micro:['micro', '#ff2bd6', '#fff', .81],
    carte:['carte', '#ff7a1a', '#0d0d0d', .92], puce:['ESP32‑S3', '#0d0d0d', '#fff', .97], batterie:['batterie', '#2fd3a6', '#0d0d0d', .95],  // vus à travers
  };
  const boite = document.createElement('div');
  boite.id = 'vision';
  boite.hidden = true;
  const elements = Object.entries(CLASSES).map(([cle, [, couleur, encre]]) => {
    const d = document.createElement('div');
    d.style.setProperty('--c', couleur);
    d.style.setProperty('--e', encre);
    d.appendChild(document.createElement('span'));
    d.cle = cle;
    boite.appendChild(d);
    return d;
  });
  const reperes = new Map();  // rectangles de chaque photo, en proportion de l'image
  let debut = 0, ouvert = false, prochain = 0, bruit = [];

  function pixels(img, h) {
    const c = document.createElement('canvas');
    c.height = h; c.width = Math.round(img.naturalWidth * h / img.naturalHeight);
    const g = c.getContext('2d', { willReadFrequently:true });
    g.drawImage(img, 0, 0, c.width, c.height);
    return { w:c.width, h, d:g.getImageData(0, 0, c.width, h).data };
  }
  // rectangle englobant des pixels retenus, entre deux lignes
  function cadre({ w, h, d }, garde, de = 0, a = h) {
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = de; y < a; y++) for (let x = 0; x < w; x++) if (garde(d, (y * w + x) * 4)) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
    }
    return x1 > x0 ? [x0 / w, y0 / h, x1 / w, y1 / h] : null;
  }

  function analyser(vue) {
    let r = reperes.get(vue.base.src);
    if (r) return r;
    const photo = pixels(vue.base, 220), plein = (d, i) => d[i + 3] > 60;
    // l'anneau : les lignes étroites du haut, avant que le corps ne s'élargisse
    const largeurs = Array.from({ length:photo.h }, (_, y) => { const c = cadre(photo, plein, y, y + 1); return c ? c[2] - c[0] : 0; });
    const max = Math.max(...largeurs), haut = largeurs.findIndex(l => l > 0);
    let corps = haut;
    while (corps < photo.h && largeurs[corps] < max * .5) corps++;
    r = { badge:cadre(photo, plein), anneau:cadre(photo, plein, haut, corps), coque:cadre(photo, plein, corps) };
    if (vue.uv) {
      const e = cadre(pixels(vue.uv, 220), (d, i) => d[i + 2] > 40);
      if (e) {
        const lx = e[2] - e[0], ly = e[3] - e[1];
        r.ecran = e;
        r.micro = [e[0] + lx * .3, e[3] + ly * .015, e[2] - lx * .3, e[3] + ly * .13];
      }
    }
    reperes.set(vue.base.src, r);
    if (reperes.size > 40) reperes.delete(reperes.keys().next().value);
    return r;
  }

  // sur une photo posée, la carte d'écran dit exactement où chaque point de l'écran apparaît à travers le verre
  const surVerre = new Map();
  function surPhoto(vue, choix) {
    if (!vue?.uv) return null;
    const cle = `${vue.uv.src}|${choix.ecart}|${choix.haut}|${choix.larg}`;
    if (surVerre.has(cle)) return surVerre.get(cle);
    const carte = pixels(vue.uv, 320), couvert = (d, i) => d[i + 2] > 40;
    const large = .18 * choix.ecart / 100 + .09 * choix.larg / 100, haut = .14 * Math.max(.7, choix.haut / 100);
    const ecran = cadre(carte, couvert);
    const yeux = cadre(carte, (d, i) => couvert(d, i) && Math.abs(d[i] / d[i + 2] - .5) < large && Math.abs(d[i + 1] / d[i + 2] - .5) < haut);
    let r = null;
    if (ecran) {
      const lx = ecran[2] - ecran[0], ly = ecran[3] - ecran[1];
      r = { ecran, micro:[ecran[0] + lx * .3, ecran[3] + ly * .015, ecran[2] - lx * .3, ecran[3] + ly * .13], ...(yeux ? { yeux } : {}) };
    }
    surVerre.set(cle, r);
    if (surVerre.size > 60) surVerre.delete(surVerre.keys().next().value);
    return r;
  }

  // badge : l'élément photographié ; choix : ce que le visiteur a réglé (taille et écart des yeux)
  // seule : sur petit écran, une seule pièce encadrée à la fois
  // zones : les rectangles calculés d'après la 3D (nuage.js), justes sous n'importe quel angle
  function suivre(badge, choix, ms, calme, seule, zones) {
    if (!badge.vue) return cacher();
    if (!ouvert) { ouvert = true; debut = ms; }
    boite.hidden = false;
    const r = zones ?? analyser(badge.vue), rect = (badge.toile ?? badge).getBoundingClientRect(), t = calme ? 1e4 : ms - debut;
    if (!zones && r.ecran) {
      const [x0, y0, x1, y1] = r.ecran, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const demi = (x1 - x0) * (.18 * choix.ecart / 100 + .11), h = (y1 - y0) * .17 * Math.max(.7, choix.haut / 100);
      r.yeux = [cx - demi, cy - h, cx + demi, cy + h];
    }
    if (ms > prochain) {  // comme un flux vidéo : les boîtes et les scores tremblent un peu
      prochain = ms + 260;
      bruit = elements.map(() => [(Math.random() - .5) * .3, (Math.random() - .5) * .3, Math.random() - .5]);  // le score tremble, la boîte à peine
    }
    elements.forEach((d, i) => {
      const zone = r[d.cle], vu = zone && (seule !== undefined ? d.cle === seule : t > 250 + i * 260);
      d.classList.toggle('vu', !!vu);
      if (!vu) return;
      const [nom, , , score] = CLASSES[d.cle], [bx, by, bs] = calme ? [0, 0, 0] : bruit[i] ?? [0, 0, 0];
      const marge = d.cle === 'badge' ? 14 : 3, elan = seule !== undefined ? 1 : 1 + Math.max(0, 1 - (t - 250 - i * 260) / 220) * .25;
      const w = (zone[2] - zone[0]) * rect.width + marge * 2, h = (zone[3] - zone[1]) * rect.height + marge * 2;
      Object.assign(d.style, {
        left:rect.left + (zone[0] + zone[2]) / 2 * rect.width - w * elan / 2 + bx * 3 + 'px',
        top:rect.top + (zone[1] + zone[3]) / 2 * rect.height - h * elan / 2 + by * 3 + 'px',
        width:w * elan + 'px', height:h * elan + 'px',
      });
      d.classList.toggle('bas', d.cle === 'micro' || d.cle === 'badge' || d.cle === 'batterie');
      d.classList.toggle('droite', d.cle === 'coque' || d.cle === 'yeux' || d.cle === 'puce');
      d.firstChild.textContent = `${d.cle === 'coque' ? 'coque ' + choix.peau : nom} ${Math.min(.99, score + bs * .03).toFixed(2)}`;
    });
    return t;
  }

  function cacher() {
    ouvert = false;
    boite.hidden = true;
  }

  // rectangle d'une pièce sur la photo affichée, en proportion [x0, y0, x1, y1]
  const zone = (badge, cle) => badge.vue ? analyser(badge.vue)[cle === 'yeux' ? 'ecran' : cle] : null;

  return { installer:scene => scene.appendChild(boite), suivre, surPhoto, cacher, zone, CLASSES };
})();
