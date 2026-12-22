// Écrans animés, plaqués à travers la lentille des photos.
// img/<forme>/_uv_<vue>.png : rouge/vert = point de l'écran visible dans ce pixel, bleu = couverture.
// Photo et écran sont composés dans le même canevas : ils ne peuvent pas se décaler.
// img/<forme>/_off_<vue>.webp : la même photo, écran éteint (on y garde les reflets du verre).
'use strict';
const Ecrans = (() => {
  const T = 300, TYPES = ['yeux', 'yeux_bleus', 'menu', 'horloge', 'lecteur'];
  const menu = new Image();
  menu.src = 'img/menu.png';


  function rond(x, cx, cy, r, couleur) {
    x.fillStyle = couleur;
    x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  }

  // yeux : clignement, regard qui se déplace, de temps en temps plissés ou grands ouverts
  // a.regard {x, y} de -1 à 1 : les yeux visent ce point ; a.parle : la bouche bouge
  function yeux(x, t, bleu, cx = T / 2, cy = T / 2, echelle = 1, a) {
    const pas = Math.floor(t / 2.3), alea = n => Math.abs(Math.sin((pas + n) * 12.9898) * 43758.5453) % 1;
    const avance = Math.min(1, (t / 2.3 - pas) * 5);
    const avant = n => Math.abs(Math.sin((pas - 1 + n) * 12.9898) * 43758.5453) % 1;
    const va = n => avant(n) + (alea(n) - avant(n)) * (1 - (1 - avance) ** 3);
    let vise = a?.regard;
    if (a) {  // le regard glisse vers sa cible au lieu de sauter
      a.lisse ??= { x:0, y:0 };
      const cible = vise ?? { x:(va(1) - .5) * 1.1, y:(va(2) - .5) * .9 };
      a.lisse.x += (cible.x - a.lisse.x) * .25; a.lisse.y += (cible.y - a.lisse.y) * .25;
      vise = a.lisse;
    }
    const dx = (vise ? vise.x * .13 : (va(1) - .5) * .18) * T * echelle;
    const dy = (vise ? vise.y * .11 : (va(2) - .5) * .12) * T * echelle;
    const clin = (t % 3.7) < .16 ? Math.abs((t % 3.7) - .08) / .08 : 1;
    const ouverture = .55 + va(3) * .65;
    const w = (bleu ? .17 : .15) * T * echelle;
    const h = Math.max(.035 * T * echelle, (bleu ? .10 : .25) * T * echelle * clin * ouverture);
    x.fillStyle = bleu ? '#10243a' : '#1b1b1d';
    for (const cote of [-1, 1]) {
      x.beginPath();
      x.roundRect(cx + cote * .18 * T * echelle - w / 2 + dx, cy + dy - h / 2, w, h, Math.min(w, h) / 2);
      x.fill();
    }
    if (a?.parle) {
      const ouvert = Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3));
      const lb = .17 * T * echelle, hb = (.025 + ouvert * .12) * T * echelle;
      x.beginPath();
      x.roundRect(cx - lb / 2 + dx * .7, cy + .2 * T * echelle + dy * .5 - hb / 2, lb, hb, Math.min(lb, hb) / 2);
      x.fill();
    }
  }



  // formes des yeux de Badge/moteur_c3/badge_styles.h : largeur, hauteur, 48 lignes (gauche, droite) sur 255
  const FORMES = {"capsule":[18.06,34.44,[67,188,48,207,41,214,36,219,32,223,29,226,26,229,23,232,21,234,19,236,17,238,15,240,13,242,12,243,10,245,9,246,8,247,7,248,6,249,5,250,4,251,4,251,3,252,2,253,2,253,1,254,1,254,1,254,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,1,254,1,254,1,254,2,253,2,253,3,252,4,251,4,251,5,250,6,249,7,248,8,247,9,246,10,245,12,243,13,242,15,240,17,238,19,236,21,234,23,232,26,229,29,226,32,223,36,219,41,214,48,207,67,188]],"arrondi":[28.56,20.16,[74,181,42,213,31,224,24,231,18,237,14,241,11,244,8,247,6,249,5,250,3,252,2,253,1,254,1,254,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,1,254,1,254,2,253,3,252,5,250,6,249,8,247,11,244,14,241,18,237,24,231,31,224,42,213,74,181]],"carre":[22.68,22.68,[15,240,4,251,1,254,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,1,254,4,251,15,240]],"haut":[19.74,31.92,[20,235,9,246,5,250,3,252,2,253,1,254,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,0,255,1,254,2,253,3,252,5,250,9,246,20,235]],"rond":[26.88,26.88,[127,128,96,159,83,172,74,181,66,189,59,196,53,202,48,207,43,212,39,216,35,220,31,224,28,227,25,230,22,233,19,236,17,238,15,240,13,242,11,244,9,246,8,247,6,249,5,250,4,251,3,252,2,253,2,253,1,254,1,254,0,255,0,255,0,255,0,255,0,255,1,254,1,254,2,253,2,253,3,252,4,251,5,250,6,249,8,247,9,246,11,244,13,242,15,240,17,238,19,236,22,233,25,230,28,227,31,224,35,220,39,216,43,212,48,207,53,202,59,196,66,189,74,181,83,172,96,159,127,128]]};

  // un œil centré en (cx, cy) ; u = taille d'une unité du moteur
  function oeil(x, forme, cx, cy, u, kl = 1, kh = 1) {
    const f = typeof forme === 'string' ? FORMES[forme] : forme;  // un contour entre deux formes, pendant qu'elle change
    if (!f) {  // forme d'origine : une capsule
      const w = 19.5 * u * kl, h = 32.5 * u * kh;
      x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(w, h) / 2); x.fill();
      return;
    }
    const [lw, lh, bords] = f, w = lw * u * kl, h = lh * u * kh, n = bords.length / 2;
    const y = i => cy - h / 2 + h * (i === 0 ? 0 : i === n - 1 ? 1 : (i + .5) / n);
    x.beginPath();
    for (let i = 0; i < n; i++) x.lineTo(cx - w / 2 + w * bords[2 * i] / 255, y(i));
    for (let i = n - 1; i >= 0; i--) x.lineTo(cx - w / 2 + w * bords[2 * i + 1] / 255, y(i));
    x.closePath(); x.fill();
  }

  // visage choisi par le visiteur. v : ce que la transition en cours y change à cet instant (voir « muer »)
  function visage(x, t, a, p, cx = T / 2, cy = T / 2, echelle = 1, v) {
    const pas = Math.floor(t / 2.3), alea = n => Math.abs(Math.sin((pas + n) * 12.9898) * 43758.5453) % 1;
    const cible = a?.regard ?? { x:(alea(1) - .5) * 1.1, y:(alea(2) - .5) * .9 };
    const lisse = a ? (a.lisse ??= { x:0, y:0 }) : cible;
    lisse.x += (cible.x - lisse.x) * .25; lisse.y += (cible.y - lisse.y) * .25;
    const dx = lisse.x * .13 * T * echelle, dy = lisse.y * .11 * T * echelle;
    const clin = (t % 3.7) < .16 ? Math.abs((t % 3.7) - .08) / .08 : 1;
    const u = T / 130 * echelle * (v?.taille ?? 1), ecart = .18 * T * echelle * (v?.ecart ?? p.ecart) / 100;
    x.fillStyle = v?.iris ?? p.iris;
    for (const cote of [-1, 1])
      oeil(x, v?.forme ?? p.oeil, cx + cote * ecart + dx, cy + dy, u, (v?.larg ?? p.larg) / 100,
        Math.max(.08, (v?.haut ?? p.haut) / 100 * clin * (v?.ouvert ?? 1) * (cote > 0 ? v?.clinDoeil ?? 1 : 1)));
  }

  // ---- on change son visage : ça se passe dans l'écran, avec les durées du firmware (moteur_c3/orb_engine.c) ----
  // forme : clignement (80 ms), contour qui passe de l'une à l'autre en 280 ms, réouverture sur ressort
  // couleur du visage : la nouvelle se répand en pixels depuis le centre, puis un clin d'œil
  // couleur des yeux : deux clignements. réglettes : les yeux suivent sur ressort (dépassent d'environ 8 %)
  const ECLATS = ['#00e5ff', '#ff2bd6', '#ffd23f', '#ffffff'];
  function ressort(s, cible, dt, w = 18, z = .62) {
    for (let r = dt; r > 0; r -= .008) { const d = Math.min(r, .008); s.v += (w * w * (cible - s.p) - 2 * z * w * s.v) * d; s.p += s.v * d; }
    return s.p;
  }
  function contour(nom) {
    if (FORMES[nom]) return FORMES[nom];
    const w = 19.5, h = 32.5, r = w / 2, bords = [];  // la forme d'origine, décrite comme les autres
    for (let i = 0; i < 48; i++) {
      const y = h * (i === 0 ? 0 : i === 47 ? 1 : (i + .5) / 48), d = Math.max(0, r - y, y - (h - r)), demi = Math.sqrt(Math.max(0, r * r - d * d));
      bords.push((r - demi) / w * 255, (r + demi) / w * 255);
    }
    return [w, h, bords];
  }
  const entre = ([w1, h1, b1], [w2, h2, b2], k) => [w1 + (w2 - w1) * k, h1 + (h2 - h1) * k, b1.map((v, i) => v + (b2[i] - v) * k)];

  // peint le fond, et rend ce que les yeux doivent être à cet instant. a : le badge, qui garde l'état
  function muer(x, t, a, p) {
    const pose = v => ({ p:v, v:0 });
    const voulu = { decor:p.fond || p.couleur, iris:p.iris, oeil:p.oeil };
    const e = a.mue ??= { t, de:{}, vers:{ ...voulu }, t0:{}, quand:{}, forme:contour(p.oeil), ouvert:pose(1), taille:pose(1), larg:pose(p.larg), haut:pose(p.haut), ecart:pose(p.ecart) };
    const dt = Math.max(0, Math.min(.05, t - e.t)), calme = document.body.classList.contains('calme');
    e.t = t;
    for (const cle of ['decor', 'iris', 'oeil']) {
      if (voulu[cle] === e.vers[cle]) continue;
      // tant qu'on promène le doigt sur la roue, la transition en cours suit sans repartir de zéro
      if (cle === 'decor' || !(t - e.quand[cle] < .25)) { if (cle !== 'decor' || !(t - e.t0.decor < .08)) e.de[cle] = cle === 'oeil' ? e.forme : e.vers[cle]; e.t0[cle] = calme ? -9 : t; }
      e.quand[cle] = t; e.vers[cle] = voulu[cle];
    }
    const age = cle => t - (e.t0[cle] ?? -9);

    // Un court temps de lecture avant que les pixels remplacent la couleur.
    const c = (age('decor') - .08) / .45;
    decor(x, c < 1 ? e.de.decor : voulu.decor);
    if (c < 1) {
      const front = (1 - (1 - c) ** 2) * T * .66, pas = 20, bord = [], dedans = new Path2D();
      for (let i = 0; i < T; i += pas) for (let j = 0; j < T; j += pas) {
        const d = Math.hypot(i + pas / 2 - T / 2, j + pas / 2 - T / 2);
        if (d > front) continue;
        front - d < 26 ? bord.push([i, j]) : dedans.rect(i, j, pas, pas);
      }
      x.save(); x.clip(dedans); decor(x, voulu.decor); x.restore();
      for (const [i, j] of bord) { x.fillStyle = ECLATS[(i / pas * 3 + j / pas * 5) % 4]; x.fillRect(i, j, pas, pas); }
    }

    const ferme = [age('oeil'), age('iris'), age('iris') - .36].find(v => v >= 0 && v < .08);
    if (ferme !== undefined) e.ouvert = pose(1 - ferme / .08 * .94);
    else ressort(e.ouvert, 1, dt, 22, .55);
    if (age('oeil') < .08) e.taille = pose(.7);
    else ressort(e.taille, 1, dt);
    const m = Math.min(1, Math.max(0, (age('oeil') - .06) / .28)), cible = contour(p.oeil);
    e.forme = m < 1 ? entre(e.de.oeil, cible, m * m * (3 - 2 * m)) : cible;
    for (const cle of ['larg', 'haut', 'ecart']) calme ? e[cle] = pose(p[cle]) : ressort(e[cle], p[cle], dt);
    const w = age('decor') - .58;
    return { forme:m < 1 ? e.forme : null, iris:age('iris') < .08 ? e.de.iris : p.iris, larg:e.larg.p, haut:e.haut.p, ecart:e.ecart.p,
      ouvert:e.ouvert.p, taille:e.taille.p, clinDoeil:w > 0 && w < .36 ? 1 - Math.sin(w / .36 * Math.PI) * .92 : 1 };
  }

  // fond d'écran : la couleur choisie, ou l'image importée par le visiteur (un « data: » carré, gardé chez lui)
  const fonds = new Map();
  function decor(x, d) {
    if (d[0] === '#') { x.fillStyle = d; x.fillRect(0, 0, T, T); return; }
    let i = fonds.get(d);
    if (!i) fonds.set(d, i = Object.assign(new Image(), { src:d }));
    if (i.complete && i.naturalWidth) x.drawImage(i, 0, 0, T, T);
    else { x.fillStyle = '#111114'; x.fillRect(0, 0, T, T); }
  }

  const reglage = { eveil:0, perso:{ couleur:'#f6c31c', iris:'#1b1b1d', oeil:'origine', larg:100, haut:100, ecart:100 } };  // 0 endormi, 1 réveillé (piloté par la page)

  // couleurs de visage proposées à la personnalisation
  const VISAGES = { yeux:'#f6c31c', yeux_bleus:'#48c2f6', yeux_roses:'#ff7eb3', yeux_verts:'#5ce08a', yeux_blancs:'#f4f2ea' };

  const DESSINS = {
    perso(x, t, a) {
      const p = a.perso ?? reglage.perso;
      visage(x, t, a, p, T / 2, T / 2, 1, muer(x, t, a, p));
    },
    yeux_roses(x, t, a) { x.fillStyle = VISAGES.yeux_roses; x.fillRect(0, 0, T, T); yeux(x, t, false, T / 2, T / 2, 1, a); },
    yeux_verts(x, t, a) { x.fillStyle = VISAGES.yeux_verts; x.fillRect(0, 0, T, T); yeux(x, t, false, T / 2, T / 2, 1, a); },
    yeux_blancs(x, t, a) { x.fillStyle = VISAGES.yeux_blancs; x.fillRect(0, 0, T, T); yeux(x, t, false, T / 2, T / 2, 1, a); },
    // ce sont les écrans du firmware, capturés dans le simulateur : rien n'est imité
    micro(x, t) { filme(x, 'dictaphone', t); },
    fichiers(x, t) { filme(x, 'fichiers', t); },
    lien(x, t) { filme(x, 'telephone', t); },
    niveau(x, t, a) {  // une capture par inclinaison (9 × 9) : il suit le mouvement avec ses vrais pixels
      const p = a?.incline ?? { x:Math.sin(t) * .3, y:Math.cos(t * .7) * .3 };
      const f = planche('niveau_incline');
      x.fillStyle = '#000'; x.fillRect(0, 0, T, T);
      if (!f.complete || !f.naturalWidth) return;
      const c = f.naturalWidth / 9, rang = v => Math.round((Math.max(-1, Math.min(1, v)) + 1) * 4);
      x.drawImage(f, rang(p.x) * c, rang(p.y) * c, c, c, 0, 0, T, T);
    },
    eteint(x) { x.fillStyle = '#000'; x.fillRect(0, 0, T, T); },
    reveil(x, t, a) {
      const e = a?.eveil ?? reglage.eveil, p = a?.perso ?? reglage.perso;  // à plusieurs, chacun s'éveille à son heure
      x.fillStyle = '#000'; x.fillRect(0, 0, T, T);
      x.globalAlpha = Math.min(1, e * 2.5);
      decor(x, p.fond || p.couleur);
      x.globalAlpha = 1;
      if (e > .15) {
        x.fillStyle = p.iris;
        const ouvert = Math.max(.08, (e - .35) / .65);
        for (const cote of [-1, 1]) oeil(x, p.oeil, T / 2 + cote * .18 * T * p.ecart / 100, T / 2, T / 130, p.larg / 100, p.haut / 100 * ouvert);
      }
    },
    yeux(x, t, a) { x.fillStyle = '#f6c31c'; x.fillRect(0, 0, T, T); yeux(x, t, false, T / 2, T / 2, 1, a); },
    yeux_bleus(x, t, a) { x.fillStyle = '#48c2f6'; x.fillRect(0, 0, T, T); yeux(x, t, true, T / 2, T / 2, 1, a); },
    menu(x, t) {  // ton menu (capture du simulateur) : l'anneau tourne, le visage reste droit
      x.fillStyle = '#000'; x.fillRect(0, 0, T, T);
      if (!menu.complete || !menu.naturalWidth) return;
      const s = menu.naturalWidth;
      x.save();
      x.translate(T / 2, T / 2);
      x.rotate(t * .45);
      x.drawImage(menu, s * 46 / 504, s * 46 / 504, s * 412 / 504, s * 412 / 504, -T / 2, -T / 2, T, T);  // la dalle, sans le cerclage
      x.restore();
      rond(x, T / 2, T / 2, T * .215, '#f6c31c');
      yeux(x, t, false, T / 2, T / 2, .42);
    },
    horloge(x, t) { filme(x, 'horloge', t); },
    lecteur(x, t) { filme(x, 'lecteur', t); },
  };

  // écrans du vrai firmware, filmés dans le simulateur : planche de 6 × 4 images
  const films = new Map();
  let cadences = {};
  fetch('img/firmware/liste.json').then(r => r.json()).then(l => cadences = l).catch(() => {});
  function planche(nom) {
    let f = films.get(nom);
    if (!f) films.set(nom, f = Object.assign(new Image(), { src:`img/firmware/${nom}.webp` }));
    return f;
  }
  const ecransFilms = { horloge:'horloge', niveau:'niveau_incline', micro:'dictaphone', lecteur:'lecteur', fichiers:'fichiers', lien:'telephone' };
  function anticiper(type) {
    const nom = type.startsWith('fw:') ? type.slice(3) : ecransFilms[type];
    if (!nom) return;
    const f = planche(nom);
    f.pret ??= f.decode().catch(() => {});
  }
  function filme(x, nom, t) {
    const f = planche(nom);
    x.fillStyle = '#000'; x.fillRect(0, 0, T, T);
    if (!f.complete || !f.naturalWidth) return;
    const c = f.naturalWidth / 6, i = Math.floor(t * 1000 / (cadences[nom]?.pas ?? 100)) % 24;
    x.drawImage(f, i % 6 * c, Math.floor(i / 6) * c, c, c, 0, 0, T, T);
  }

  // ---- rendu : photo + écran dans la MÊME image, déformation de la lentille calculée par la carte graphique ----
  // ce que l'écran affiche : la résolution de la vraie dalle ronde (les dessins restent écrits sur 300)
  const DALLE = 412;
  const source = document.createElement('canvas');
  source.width = source.height = DALLE;
  const sx = source.getContext('2d');
  sx.scale(DALLE / T, DALLE / T);
  const toileGL = document.createElement('canvas');
  toileGL.width = toileGL.height = 1800;
  const gl = toileGL.getContext('webgl', { antialias:false });

  const programme = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER,
    'attribute vec2 a; varying vec2 p; void main(){ p = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }'],
    [gl.FRAGMENT_SHADER,
    `precision highp float; varying vec2 p; uniform sampler2D carte, eteint, ecran; uniform float pas;
     void main(){
       vec4 m = texture2D(carte, p);
       if (m.b < .05) discard;                               // hors écran
       vec3 somme = vec3(0.);                                // moyenne des voisins : sans elle, les bords crénellent (carte en 8 bits)
       for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) somme += texture2D(carte, p + vec2(float(i), float(j)) * pas).rgb;
       vec2 uv = somme.b > .05 ? somme.rg / somme.b : m.rg / m.b;
       vec3 lumiere = texture2D(ecran, vec2(uv.x, 1. - uv.y)).rgb;
       lumiere = floor(lumiere * vec3(31., 63., 31.) + .5) / vec3(31., 63., 31.);   // couleurs 16 bits de la dalle
       vec3 reflet = texture2D(eteint, p).rgb;               // verre et reflets, écran éteint
       gl_FragColor = vec4((reflet + lumiere * (1. - reflet)) * m.b, m.b);
     }`]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(programme, shader);
  }
  gl.linkProgram(programme);
  gl.useProgram(programme);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(programme, 'a');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  ['carte', 'eteint', 'ecran'].forEach((nom, i) => gl.uniform1i(gl.getUniformLocation(programme, nom), i));
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);  // la carte contient des données, pas des couleurs

  function texture(unite) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unite);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [nom, valeur] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, nom, valeur);
    return t;
  }
  const texEcran = texture(2), uPas = gl.getUniformLocation(programme, 'pas');
  const enCarte = new Map();  // textures des cartes déjà envoyées, les plus anciennes sont libérées
  let enGPU = 0;

  function textures(cle, c) {
    cle += ':' + c.uv.naturalWidth;  // la même vue décodée à une autre taille est une autre texture
    let t = enCarte.get(cle);
    if (t) { enCarte.delete(cle); enCarte.set(cle, t); return t; }
    t = [texture(0), null];
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.uv);
    t[1] = texture(1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.off);
    t[2] = c.uv.naturalWidth * c.uv.naturalHeight * 8;
    enCarte.set(cle, t);
    enGPU += t[2];
    while (enGPU > (tactile ? 64 : 256) * 1048576 && enCarte.size > 2) {
      const [vieux, ts] = enCarte.entries().next().value;
      ts.slice(0, 2).forEach(x => gl.deleteTexture(x));
      enGPU -= ts[2];
      enCarte.delete(vieux);
    }
    return t;
  }

  // chargement : une photo n'est affichée que lorsqu'elle ET sa carte d'écran sont prêtes
  // img/hd/ : les mêmes en grand, pour les grands écrans ; tant qu'elles n'y sont pas, on montre les normales
  const tactile = matchMedia('(pointer:coarse)').matches;  // le téléphone a peu de mémoire : images normales
  // au doigt aussi quand l'écran est assez dense et qu'il n'y a qu'un badge : sinon sa photo posée est agrandie, donc molle
  const enGrand = () => innerHeight * devicePixelRatio > 1150 && (!tactile || !reglage.groupe);
  const enHD = vue => enGrand() && !flou(vue) && !(tactile && /^[sto]-?\d/.test(vue));  // les centaines de vues de mouvement : pas en grand sur téléphone
  const flou = vue => /^v-?\d/.test(vue);  // images de rotation : une seule taille
  const suivi = vue => /^[st]-?\d+_/.test(vue);  // la tête qui suit la souris : s et t, tous les 3,5°
  const images = new Map();
  // Ne garder que les requêtes en cours : le cache HTTP conserve les fichiers compressés.
  const fichiers = new Map();
  function fichier(src) {
    let f = fichiers.get(src);
    if (!f) fichiers.set(src, f = fetch(src + '?3').then(r => r.ok ? r.blob() : Promise.reject())  // ?2 : oublier les anciennes petites photos
      .finally(() => fichiers.delete(src)));
    return f;
  }
  // toutes les images sont décodées une fois pour toutes (ImageBitmap) et gardées : une <img> décodée peut être
  // jetée par le navigateur puis redécodée au moment de l'afficher, ce qui bloque la page un quart de seconde.
  // Elles sont ramenées à la taille de l'écran (jamais agrandies) : moins de mémoire, envoi plus rapide à la carte graphique.
  // genre : 'photo' (dessinée), 'eteint' (texture couleur), 'carte' (texture de nombres : sans lissage ni correction)
  const BRUT = { premultiplyAlpha:'none', colorSpaceConversion:'none' };
  let poids = 0;
  let hautTour = 0;  // à plusieurs : les tours complets sont décodés à la taille des badges, sinon ils ne tiennent pas en mémoire
  const deTour = src => /_r-?\d+\./.test(src);
  function tours(h) {
    if (h === hautTour) return;
    hautTour = h;   // tout est redécodé à la nouvelle taille (un badge qui affichait l'ancienne garde son dessin en attendant)
    for (const [src, e] of [...images]) if (deTour(src) && e.ok && e.i.entree) { poids -= e.i.width * e.i.height * 4; e.i.close(); images.delete(src); }
  }
  const hauteurUtile = () => Math.max(420, Math.ceil(innerHeight * devicePixelRatio * 1.05));
  function preparer(src, genre, haut) {
    let e = images.get(src);
    if (e) return e;
    images.set(src, e = { i:null, ok:false, rate:false, vu:performance.now() });
    const brut = genre !== 'photo';
    e.fini = fichier(src).then(b => createImageBitmap(b, brut ? BRUT : {})).then(async bm => {
      const h = Math.min(bm.height, haut ?? hauteurUtile());
      if (bm.height > h * 1.08) {
        const petit = await createImageBitmap(bm, { resizeHeight:h, resizeWidth:Math.round(bm.width * h / bm.height),
          resizeQuality:genre === 'carte' ? 'pixelated' : 'high', ...(brut ? BRUT : {}) });
        bm.close();
        bm = petit;
      }
      e.i = Object.assign(bm, { src, naturalWidth:bm.width, naturalHeight:bm.height, entree:e });
      e.ok = true;
      poids += bm.width * bm.height * 4;
      liberer();
    }, () => { e.rate = true; setTimeout(() => images.delete(src), src.startsWith('img/hd/') ? 60000 : 8000); });
    return e;
  }
  function liberer() {  // au-delà du budget, les plus anciennes qu'aucun badge n'affiche (rechargées vite : le fichier reste en mémoire)
    const budget = (tactile ? 192 : 640) * 1048576, limite = performance.now() - 3000;
    if (poids <= budget) return;
    for (const [src, e] of [...images].filter(([, e]) => e.ok && e.i.entree && e.vu < limite).sort((a, b) => (hautTour ? deTour(a[0]) - deTour(b[0]) : 0) || a[1].vu - b[1].vu)) {  // les tours partent en dernier
      poids -= e.i.width * e.i.height * 4;
      e.i.close();
      images.delete(src);
      if (poids <= budget * .85) return;
    }
  }
  // la carte d'écran existe aussi en WebP sans perte : mêmes pixels, deux fois moins lourde
  const carteDe = chemin => dispo.has(chemin + '.webp') || (!dispo.size && /_uv_o/.test(chemin)) ? chemin + '.webp' : chemin + '.png';
  const doublon = c => c.endsWith('.png') && c.includes('/_uv_') && dispo.has(c.slice(0, -3) + 'webp');  // inutile de précharger les deux
  // au doigt, le site n'affiche jamais les images de mouvement au-delà de 640 px : img/tel les a déjà à cette taille
  const leger = c => { const tel = 'img/tel/' + c.slice(4); return tactile && !/_s-?\d/.test(c) && dispo.has(tel) ? tel : c; };
  function jeu(dossier, forme, peau, vue) {
    const sansEcran = 'rov'.includes(vue[0]) && !Number.isNaN(parseInt(vue.slice(1), 10)) && Math.abs(parseInt(vue.slice(1), 10)) > 80;
    // en mouvement, la photo est préparée à la taille à laquelle on la voit (jamais agrandie)
    // vues de mouvement et de suivi : il y en a des centaines, on les garde juste à la taille où on les voit
    const haut = /^[vst]-?\d/.test(vue) ? Math.round(Math.min(tactile ? 940 : 1200, Math.max(500, innerHeight * devicePixelRatio * .85)))
      : vue[0] === 'r' && hautTour || (tactile && dossier === 'img/hd' ? 1400 : undefined);
    const hautCarte = haut && Math.round(haut * (vue[0] === 'r' ? .7 : .55));
    return { dossier, sansEcran, base:preparer(leger(`${dossier}/${forme}/${peau}_${vue}.webp`), 'photo', haut),
             uv:sansEcran ? null : preparer(leger(carteDe(`${dossier}/${forme}/_uv_${vue}`)), 'carte', hautCarte),
             off:sansEcran ? null : preparer(leger(`${dossier}/${forme}/_off_${vue}.webp`), 'eteint', hautCarte) };
  }
  const rendu = (forme, vue, j, avecEcran) => ({ cle:`${j.dossier}/${forme}/${vue}`, vue, base:j.base.i, uv:avecEcran ? j.uv.i : null, off:avecEcran ? j.off.i : null });
  function photo(forme, peau, vue, miniature=false) {
    if (!miniature && enHD(vue) && (dispo.size ? dispo.has(`img/hd/${forme}/${peau}_${vue}.webp`) : listee)) {
      const g = jeu('img/hd', forme, peau, vue);
      if (g.base.ok && (g.sansEcran || (g.uv.ok && g.off.ok))) return rendu(forme, vue, g, !g.sansEcran);
      // la grande existe : on l'attend, plutôt que de montrer la petite puis de la voir devenir nette
      if (dispo.has(`img/hd/${forme}/${peau}_${vue}.webp`) && !g.base.rate && !g.uv?.rate && !g.off?.rate) return null;
    }
    const j = jeu('img', forme, peau, vue), { base, uv, off, sansEcran } = j;
    if (!(base.ok && (sansEcran || (uv.ok && off.ok) || uv.rate || off.rate))) return null;
    return rendu(forme, vue, j, !sansEcran && uv.ok && off.ok);
  }
  function precharger(forme, peau, vue) {
    const jeux = [jeu('img', forme, peau, vue), ...(enHD(vue) && (!dispo.size || dispo.has(`img/hd/${forme}/${peau}_${vue}.webp`)) ? [jeu('img/hd', forme, peau, vue)] : [])];
    return Promise.all(jeux.flatMap(j => [j.base, j.uv, j.off]).filter(Boolean).map(e => e.fini));
  }
  // Consulte les vues déjà décodées sans lancer de téléchargement supplémentaire.
  function disponible(forme, peau, vue) {
    const dossier = 'img', prefixe = `${dossier}/${forme}/`;
    const base = images.get(leger(`${prefixe}${peau}_${vue}.webp`));
    const horsEcran = 'rov'.includes(vue[0]) && !Number.isNaN(parseInt(vue.slice(1), 10)) && Math.abs(parseInt(vue.slice(1), 10)) > 80;
    if (!base?.ok) return false;
    if (horsEcran) return true;
    return !!images.get(leger(carteDe(`${prefixe}_uv_${vue}`)))?.ok && !!images.get(leger(`${prefixe}_off_${vue}.webp`))?.ok;
  }

  // ---- tout charger d'avance ----
  let dispo = new Map();  // chemin -> poids
  let listee = false;  // sans liste (hébergement simple), on tente les grandes images comme avant
  const lister = () => fetch(location.hostname === 'localhost' && location.port === '5173' ? 'images' : 'img/manifest.json').then(r => r.ok ? r.json() : fetch('images', { cache:'no-store' }).then(x => x.json()))
    .then(l => dispo = new Map(Object.entries(l))).catch(() => dispo).finally(() => listee = true);
  const liste = lister();
  // les fichiers d'un badge (cette forme, cette peau) et ce qui sert à tous
  function duBadge(forme, peau) {
    const dossiers = [`img/${forme}/`, ...(!tactile && enGrand() ? [`img/hd/${forme}/`] : [])];
    return [...dispo.keys()].filter(c => {
      if (doublon(c) || /_[vt]-?\d/.test(c)) return false;  // images de mouvement floues : le site ne les montre plus
      const d = dossiers.find(x => c.startsWith(x));
      if (!d) return c.startsWith('img/firmware/') || c.startsWith('img/nuage/') || c === 'img/menu.png';
      const nom = c.slice(d.length);
      return nom.startsWith(peau + '_') || nom.startsWith('_');
    }).map(leger);
  }
  // charge les fichiers en mémoire (n à la fois) ; progres(part de 0 à 1)
  async function reserver(chemins, progres, n = 8) {
    const total = chemins.reduce((s, c) => s + (dispo.get(c) || 1), 0);
    let fait = 0, k = 0;
    await Promise.all(Array.from({ length:n }, async () => {
      while (k < chemins.length) {
        const c = chemins[k++];
        if (c.endsWith('.json') && !c.startsWith('img/nuage/')) continue;
        await fichier(c).catch(() => {});
        progres?.((fait += dispo.get(c) || 1) / total);
      }
    }));
  }

  // un badge = un seul canevas dans son élément
  function badge(el) {
    if (!el.toile) {
      el.toile = document.createElement('canvas');
      el.toile.width = el.toile.height = 2;
      el.toile.style.cssText = 'display:block; height:100%; width:auto; pointer-events:none;';
      el.prepend(el.toile);
      el.ombre = Object.assign(document.createElement('canvas'), { className:'ombre-badge', width:1, height:1 });
      el.ombre.style.cssText = 'position:absolute; left:-20%; top:-20%; width:140%; height:140%; z-index:-1; pointer-events:none; translate:calc(var(--mx, 0) * -7.3px) calc(4% - var(--my, 0) * 5px);';
      el.prepend(el.ombre);
      el.ctx = el.toile.getContext('2d');
      el.phase = Math.random() * 40;
    }
    return el;
  }
  // fondu : { vue, f } superpose la photo voisine (entre deux angles, pendant un mouvement)
  function poser(el, forme, peau, vue, type, fondu) {
    badge(el);
    el.type = type;
    el.veut = [forme, peau, vue];
    el.fondu = fondu ? { veut:[forme, peau, fondu.vue], f:fondu.f } : null;
  }

  // la silhouette de la photo, noircie et floutée (par shadowBlur, que tous les navigateurs savent faire)
  function ombrer(el, base) {
    if (el.ombreDe === base.src || !el.ombre) return;
    el.ombreDe = base.src;
    let faite = ombres.get(base.src);
    if (!faite) {
      const H = 220, L = Math.round(H * base.naturalWidth / base.naturalHeight), o = document.createElement('canvas'), x = o.getContext('2d');
      o.width = Math.round(L * 1.4); o.height = Math.round(H * 1.4);
      x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 19; x.shadowOffsetX = o.width * 2;
      x.drawImage(base, L * .2 - o.width * 2, H * .2, L, H);
      ombres.set(base.src, faite = o);
      if (ombres.size > 260) ombres.delete(ombres.keys().next().value);
    }
    const o = el.ombre;
    if (o.width !== faite.width || o.height !== faite.height) { o.width = faite.width; o.height = faite.height; }
    const x = o.getContext('2d');
    x.clearRect(0, 0, o.width, o.height);
    x.drawImage(faite, 0, 0);
  }
  const ombres = new Map();

  // Trames réutilisées : un seul dessin de 300 px est posé sur la dalle lors
  // d'un changement d'écran, sans recalculer une grille de pixels à chaque image.
  const DUREE_ACTUALISATION = 360, N_TRAMES = 12, PAS_TRAME = 20;
  const trames = Array.from({ length:N_TRAMES }, (_, n) => {
    const c = document.createElement('canvas'); c.width = c.height = T;
    const x = c.getContext('2d'), avance = n / (N_TRAMES - 1);
    for (let y = 0; y < T; y += PAS_TRAME) for (let i = 0; i < T; i += PAS_TRAME) {
      const seuil = (i + y) / (2 * (T - PAS_TRAME)) * .82 + ((i * 7 + y * 11) / PAS_TRAME % 7) / 7 * .18;
      if (avance >= seuil) continue;
      x.fillStyle = avance > seuil - .10 ? ['#00e5ff', '#ff2bd6', '#ffd23f'][(i / PAS_TRAME + y / PAS_TRAME) % 3] : '#101114';
      x.fillRect(i, y, PAS_TRAME, PAS_TRAME);
    }
    return c;
  });

  const FONDU = 110, FONDU_SUIVI = 90;  // ms
  // dessine la photo demandée (ou garde la précédente tant qu'elle n'est pas prête) puis son écran
  function peindre(el, t) {
    if (!el.veut) return;
    if (el.vue && [el.vue.base, el.vue.uv, el.vue.off].some(i => i && !i.width)) el.vue = null;  // libérée pendant qu'il était caché
    el.vue = photo(...el.veut, el.miniature) ?? el.vue;
    const c = el.vue;
    if (!c) return;
    const vif = flou(c.vue), maintenant = performance.now();
    // la vraie dalle ne dépasse pas 60 images par seconde (ses films en ont une dizaine, éteinte aucune) :
    // recomposer la photo entière à 120 ou 180 ne se voit pas et coûte trois fois plus
    const cle = `${c.cle} ${el.type} ${innerHeight} ${c.base.naturalWidth}`;
    const film = el.type === 'eteint' ? 0 : el.type?.startsWith('fw:') ? Math.floor((t + el.phase) * 1000 / (cadences[el.type.slice(3)]?.pas ?? 100)) : null;
    if (el.actualiseA && document.body.classList.contains('calme')) { el.actualiseA = 0; el.peintCle = ''; }
    if (cle === el.peintCle && !el.voileDepuis && !el.fondu && (film === null || el.actualiseA ? maintenant - el.peintA < (tactile ? 32 : 24) : film === el.peintFilm)) return;
    el.peintCle = cle; el.peintA = maintenant; el.peintFilm = film;
    // il s'arrête : la dernière image de mouvement s'efface peu à peu sur la nette, sans à-coup de netteté
    const mouvement = /^[vr]-?\d/, avant = el.peinte;
    el.peinte = c.vue;
    const tourne = avant && avant !== c.vue && suivi(avant) && suivi(c.vue);
    if (mouvement.test(c.vue)) el.voileDepuis = 0;
    else if ((tourne || avant && mouvement.test(avant)) && el.toile.width) {
      el.voileDuree = tourne ? FONDU_SUIVI : FONDU;
      const v = el.voile ??= document.createElement('canvas');
      v.width = el.toile.width; v.height = el.toile.height;
      v.getContext('2d').drawImage(el.toile, 0, 0);
      el.voileDepuis = maintenant;
    }
    for (const i of [c.base, c.uv, c.off]) if (i?.entree) i.entree.vu = maintenant;
    // hauteur de travail constante : petites et grandes photos se superposent exactement
    // (en mouvement, à la taille de l'image : inutile d'agrandir ce qui est flou)
    // en suivi : une seule taille pour toutes les vues (grandes ou non), la toile n'est pas refaite à chaque changement
    const h = el.miniature ? Math.min(544,c.base.naturalHeight) : vif ? c.base.naturalHeight : suivi(c.vue) ? Math.round(Math.min(1200, Math.max(500, innerHeight * devicePixelRatio * .85)))
      : Math.min(1700, Math.max(900, c.base.naturalHeight)), w = Math.round(c.base.naturalWidth * h / c.base.naturalHeight);
    if (el.toile.width !== w || el.toile.height !== h) { el.toile.width = w; el.toile.height = h; }
    else el.ctx.clearRect(0, 0, w, h);
    el.ctx.drawImage(c.base, 0, 0, w, h);
    if (!vif || !el.ombreDe) ombrer(el, c.base);  // l'ombre floutée coûte cher : en mouvement on garde la précédente
    const voisine = el.fondu && photo(...el.fondu.veut);
    if (voisine) {
      const wv = voisine.base.naturalWidth * h / voisine.base.naturalHeight;
      el.ctx.globalAlpha = el.fondu.f;
      el.ctx.drawImage(voisine.base, (w - wv) / 2, 0, wv, h);
      el.ctx.globalAlpha = 1;
    }
    const voiler = () => {
      const reste = el.voileDepuis ? 1 - (maintenant - el.voileDepuis) / el.voileDuree : 0;
      if (reste <= 0) { el.voileDepuis = 0; return; }
      const large = el.voile.width * h / el.voile.height;
      el.ctx.globalAlpha = reste;
      el.ctx.drawImage(el.voile, (w - large) / 2, 0, large, h);
      el.ctx.globalAlpha = 1;
    };
    if (!c.uv || !el.type) return voiler();
    sx.save();
    if (el.type.startsWith('fw:')) filme(sx, el.type.slice(3), t);
    else DESSINS[el.type](sx, t + el.phase, el);
    sx.restore();
    if (el.ecranType !== el.type) {
      if (el.ecranType !== undefined && !document.body.classList.contains('calme')) el.actualiseA = maintenant;
      el.ecranType = el.type;
    }
    if (el.actualiseA && maintenant - el.actualiseA < DUREE_ACTUALISATION) {
      const cran = Math.min(N_TRAMES - 1, Math.floor((maintenant - el.actualiseA) / DUREE_ACTUALISATION * N_TRAMES));
      sx.drawImage(trames[cran], 0, 0, T, T);
    }
    else el.actualiseA = 0;
    const [carte, eteint] = textures(c.cle, c);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, carte);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, eteint);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texEcran);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.uniform1f(uPas, 1.1 / c.uv.naturalWidth);
    gl.viewport(0, toileGL.height - c.uv.naturalHeight, c.uv.naturalWidth, c.uv.naturalHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    el.ctx.drawImage(toileGL, 0, 0, c.uv.naturalWidth, c.uv.naturalHeight, 0, 0, w, h);
    voiler();
  }

  // pour les pages qui n'ont pas leur propre boucle
  const automatiques = new Set();
  function auto(el) {
    if (!automatiques.size) requestAnimationFrame(function boucle(ms) {
      requestAnimationFrame(boucle);
      if (document.hidden) return;
      for (const a of automatiques) {
        if (!a.isConnected) { automatiques.delete(a); continue; }
        const r = a.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) peindre(a, ms / 1000);
      }
    });
    automatiques.add(el);
  }

  // DESSINS : une page peut y ajouter son propre écran (x = contexte 2D de T × T pixels)
  const tout = () => [...dispo.keys()].filter(c => !/_[vt]-?\d/.test(c) && (enGrand() || !c.startsWith('img/hd/')) && !c.startsWith('img/tel/') && !doublon(c)).map(leger);
  // Photo du groupe : résolution standard, sans les téléchargements HD du gros plan.
  async function portrait(p, vue) {
    const j = jeu('img', p.forme, p.peau, vue);
    await Promise.all([j.base, j.uv, j.off].filter(Boolean).map(e => e.fini));
    if (!j.base.ok) throw new Error('Photo manquante '+vue);
    if (p.fond && !fonds.has(p.fond)) fonds.set(p.fond, Object.assign(new Image(), {src:p.fond}));
    if (p.fond) await fonds.get(p.fond).decode().catch(()=>{});
    const el = badge(document.createElement('div'));
    Object.assign(el, {ombre:null, phase:1, perso:p, miniature:true, regard:{x:0,y:0}});
    poser(el, p.forme, p.peau, vue, 'perso');
    peindre(el, 0);
    if (!el.vue) throw new Error('Vue indisponible '+vue);
    return el.toile;
  }
  return { portrait, badge, poser, peindre, anticiper, auto, precharger, disponible, tours, reserver, duBadge, tout, liste, lister, enGrand, oeil, TYPES, VISAGES, reglage, DESSINS, T };
})();
