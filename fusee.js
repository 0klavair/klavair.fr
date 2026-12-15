// La forme choisie quitte le menu en fusée : un petit recul, le décollage, et un feu d'artifice à l'arrivée.
// Tout est en pixels : dessiné sur une petite grille agrandie, les disparitions se font par tramage (matrice de Bayer),
// les éclats coulent comme dans un tri de pixels, et l'arrivée déclenche des tranches « glitch ».
'use strict';
const Fusee = (() => {
  const toile = document.createElement('canvas');
  toile.style.cssText = 'position:absolute; left:0; top:0; z-index:24; pointer-events:none; image-rendering:pixelated;';
  const x = toile.getContext('2d');
  let grains = [], vols = [], anneaux = [], tranches = [], tourne = false, avant = 0, c = 7;  // c : côté d'un pixel
  const DA = ['#00e5ff', '#ff2bd6', '#ffd23f', '#0d0d0d'];
  const TRAME = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  // un pixel de la grille ; part < 1 : il en manque selon la trame, au lieu de devenir transparent
  function point(i, j, part, couleur) {
    if (part * 16 <= TRAME[j & 3][i & 3]) return;
    x.fillStyle = couleur;
    x.fillRect(i, j, 1, 1);
  }
  function carre(px, py, cote, part, couleur) {
    const i = Math.round(px / c), j = Math.round(py / c);
    for (let b = 0; b < cote; b++) for (let a = 0; a < cote; a++) point(i + a, j + b, part, couleur);
  }

  // sur un petit écran, les éclats vont moins loin
  const echelleEcran = () => Math.max(.55, Math.min(1, innerWidth / 1100));
  function grain(px, py, vx, vy, couleur, vie, cote, coule = 0) {
    const k = echelleEcran();
    grains.push({ x:px, y:py, vx:vx * k, vy:vy * k, couleur, vie, reste:vie, cote, coule });
  }
  function exploser(px, py, couleur, grand) {
    const n = grand ? 80 : 30;
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + Math.random() * .25, v = (grand ? 760 : 320) * (.4 + Math.random() * .7);
      grain(px, py, Math.cos(a) * v, Math.sin(a) * v - 60, k % 3 ? couleur : DA[(k / 3 | 0) % 4], .4 + Math.random() * .35, k % 5 ? 1 : 2, k % 2 ? 2 + Math.random() * 6 : 0);
    }
    anneaux.push({ x:px, y:py, age:0, vie:.42, rayon:(grand ? 250 : 120) * echelleEcran() });
    tranches.push({ x:px, y:py, reste:.16, large:(grand ? 280 : 130) * echelleEcran() });
  }

  // visuel : l'élément qui vole (copie) ; de : son rectangle de départ ; vers : { x, y, hauteur }
  function lancer(visuel, de, vers, couleur, arrivee, grand = true) {
    Object.assign(visuel.style, { position:'absolute', left:de.left + 'px', top:de.top + 'px', width:de.width + 'px', height:de.height + 'px',
      margin:0, zIndex:25, pointerEvents:'none', objectFit:'contain', animation:'none',
      filter:'drop-shadow(3px 0 0 #00e5ff) drop-shadow(-3px 0 0 #ff2bd6)' });
    toile.parentNode.appendChild(visuel);
    const sx = de.left + de.width / 2, sy = de.top + de.height / 2;
    vols.push({ visuel, sx, sy, cx:sx + (vers.x - sx) * .35, cy:Math.max(60, Math.min(sy, vers.y) - (grand ? 260 : 150)), tx:vers.x, ty:vers.y,
      grossi:Math.max(.2, vers.hauteur / de.height), couleur, arrivee, grand, debut:performance.now(), px:sx, py:sy });
    if (!tourne) { tourne = true; avant = performance.now(); requestAnimationFrame(image); }
  }

  function image(ms) {
    const dt = Math.min(.05, Math.max(0, (ms - avant) / 1000));
    avant = ms;
    c = innerWidth < 700 ? 4 : 7;
    const L = Math.ceil(innerWidth / c), H = Math.ceil(innerHeight / c);
    if (toile.width !== L || toile.height !== H) {
      Object.assign(toile, { width:L, height:H });
      Object.assign(toile.style, { width:L * c + 'px', height:H * c + 'px' });
    }
    x.clearRect(0, 0, L, H);
    vols = vols.filter(v => {
      const t = Math.max(0, ms - v.debut), recul = 110, duree = v.grand ? 560 : 420;
      if (t < recul) {  // il prend son élan
        const k = Math.sin(t / recul * Math.PI / 2);
        v.visuel.style.transform = `translateY(${12 * k}px) scale(${1 + .12 * k}, ${1 - .18 * k})`;
        for (let i = 0; i < 2; i++) grain(v.sx + (Math.random() - .5) * 36, v.sy + 22, (Math.random() - .5) * 150, 60 + Math.random() * 100, DA[i], .3, 1);
        return true;
      }
      const p = Math.min(1, (t - recul) / duree), e = p * p * (1.9 - .9 * p), q = 1 - e;  // il accélère
      const px = q * q * v.sx + 2 * q * e * v.cx + e * e * v.tx, py = q * q * v.sy + 2 * q * e * v.cy + e * e * v.ty;
      const pente = Math.atan2(px - v.px, v.py - py || 1) * 180 / Math.PI, echelle = 1 + (v.grossi - 1) * e;
      v.visuel.style.transform = `translate(${px - v.sx}px, ${py - v.sy}px) rotate(${Math.max(-35, Math.min(35, pente * .4)) * q}deg) scale(${echelle * (1 - .12 * q)}, ${echelle * (1 + .14 * q)})`;
      for (let i = 0; i < (v.grand ? 5 : 3); i++) {  // la traînée
        const f = Math.random();
        grain(v.px + (px - v.px) * f + (Math.random() - .5) * 26, v.py + (py - v.py) * f + (Math.random() - .5) * 26,
          (v.px - px) * 3 + (Math.random() - .5) * 80, (v.py - py) * 3 + (Math.random() - .5) * 80,
          i % 2 ? v.couleur : DA[(i / 2 | 0) % 4], .28 + Math.random() * .28, i ? 1 : 2, i === 3 ? 4 : 0);
      }
      v.px = px; v.py = py;
      if (p < 1) return true;
      v.visuel.remove();
      exploser(v.tx, v.ty, v.couleur, v.grand);
      v.arrivee();
      return false;
    });
    // les éclats : des pixels, avec une coulure verticale comme un tri de pixels
    grains = grains.filter(g => {
      g.reste -= dt;
      if (g.reste <= 0) return false;
      g.vx *= 1 - 2.6 * dt; g.vy = g.vy * (1 - 2.6 * dt) + 520 * dt;
      g.x += g.vx * dt; g.y += g.vy * dt;
      const part = g.reste / g.vie;
      carre(g.x, g.y, g.cote, part * 1.4, g.couleur);
      if (g.coule) {
        const i = Math.round(g.x / c), j = Math.round(g.y / c), long = Math.round(g.coule * (1.3 - part));
        for (let k = 1; k <= long; k++) point(i, j + k, part * (1 - k / (long + 1)), g.couleur);
      }
      return true;
    });
    // l'onde de choc : un anneau de pixels, dédoublé en cyan et magenta
    anneaux = anneaux.filter(a => {
      a.age += dt;
      const p = a.age / a.vie;
      if (p >= 1) return false;
      const r = a.rayon * (1 - (1 - p) ** 3), pas = Math.max(24, Math.round(2 * Math.PI * r / c));
      for (let k = 0; k < pas; k++) {
        const th = k / pas * Math.PI * 2, px = a.x + Math.cos(th) * r, py = a.y + Math.sin(th) * r;
        carre(px - c, py, 1, (1 - p) * 1.2, '#00e5ff');
        carre(px + c, py, 1, (1 - p) * 1.2, '#ff2bd6');
      }
      return true;
    });
    // le glitch : des tranches horizontales qui sautent d'une image à l'autre
    tranches = tranches.filter(t => {
      t.reste -= dt;
      if (t.reste <= 0) return false;
      for (let k = 0; k < 7; k++) {
        const j = Math.round((t.y + (Math.random() - .5) * t.large * .8) / c), i = Math.round((t.x + (Math.random() - .7) * t.large) / c);
        const long = 3 + Math.random() * t.large / c * .6 | 0, haut = Math.random() < .3 ? 2 : 1, couleur = DA[Math.random() * 4 | 0];
        for (let b = 0; b < haut; b++) for (let a = 0; a < long; a++) point(i + a, j + b, t.reste / .16 * .8, couleur);
      }
      return true;
    });
    if (vols.length || grains.length || anneaux.length || tranches.length) requestAnimationFrame(image);
    else { tourne = false; x.clearRect(0, 0, L, H); }
  }

  return { installer:scene => scene.appendChild(toile), lancer };
})();
