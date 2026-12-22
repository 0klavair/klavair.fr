// Les gestes du badge : selon la scène, il fait de temps en temps quelque chose (parfois en sortant par le côté),
// il fuit la souris quand il écoute, et il a sa figure d'une scène à l'autre. Jamais de geste sans raison.
// Tout est un décalage ajouté à sa place : x, y (pixels), r (tour sur son centre, degrés), p (balancier sur
// l'anneau, degrés), s (taille), sx/sy (écrasement), a (angle de prise de vue : les vraies photos tout autour).
'use strict';
const Gestes = (() => {
  const REPOS = { x:0, y:0, r:0, p:0, s:1, sx:1, sy:1, a:0 };
  const COURBES = {
    lin:t => t,
    doux:t => t * t * (3 - 2 * t),
    part:t => t * t * t,                        // part doucement, finit vite
    pose:t => 1 - (1 - t) ** 3,                 // arrive vite, se pose
    rebond:t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,  // dépasse puis revient
  };

  // images clés : [instant 0..1, valeurs, courbe pour y arriver]. Ce qui n'est pas dit reste au repos.
  // W/E/N/S = décalage qui le met hors du cadre à gauche, à droite, en haut, en bas
  const REPERTOIRE = {
    fronde:{ ms:1900, dehors:true, cles:({ W, E, vw }) => [[0, {}],
      [.2, { x:vw * .08, r:18, sx:.92, sy:1.06 }, 'doux'], [.42, { x:W, r:-55, sx:1.18, sy:.88 }, 'part'],
      [.4201, { x:E, r:55 }], [.72, { x:-vw * .045, r:-14, sx:.94 }, 'pose'], [1, {}, 'rebond']] },
    roulade:{ ms:2300, dehors:true, cles:({ W, E, vh }) => [[0, {}],
      [.12, { r:-25 }, 'doux'], [.44, { x:E, r:540 }, 'part'], [.4401, { x:W, r:-540 }],
      [.6, { x:W * .45, y:-vh * .11, r:-300 }, 'lin'], [.74, { x:W * .2, r:-150, sy:.88, sx:1.1 }, 'lin'],
      [.86, { x:W * .07, y:-vh * .045, r:-50 }, 'pose'], [1, {}, 'rebond']] },
    coucou:{ ms:2700, dehors:true, cles:({ W, E, h }) => [[0, {}],
      [.14, { x:W, r:-40 }, 'part'], [.26, { x:W, r:40 }], [.38, { x:W + h * .8, r:38 }, 'rebond'], [.52, { x:W + h * .8, r:28 }, 'doux'],
      [.6, { x:W, r:40 }, 'part'], [.6001, { x:E, r:-40 }], [.7, { x:E - h * .8, r:-38 }, 'rebond'], [.79, { x:E - h * .8, r:-26 }, 'doux'],
      [1, {}, 'rebond']] },
    rebonds:{ ms:1700, cles:({ vh }) => [[0, {}],
      [.1, { sx:1.14, sy:.84, y:vh * .025 }, 'doux'], [.27, { y:-vh * .2, sx:.93, sy:1.08, r:-8 }, 'pose'], [.42, { sx:1.16, sy:.82, y:vh * .03 }, 'part'],
      [.57, { y:-vh * .11, sy:1.05, r:7 }, 'pose'], [.7, { sx:1.1, sy:.89 }, 'part'], [.82, { y:-vh * .045, r:-3 }, 'pose'],
      [.91, { sx:1.04, sy:.96 }, 'part'], [1, {}, 'doux']] },
    pendule:{ ms:2600, cles:() => [[0, {}],
      [.16, { p:40 }, 'doux'], [.34, { p:-33 }, 'doux'], [.52, { p:23 }, 'doux'], [.68, { p:-14 }, 'doux'], [.83, { p:7 }, 'doux'], [1, {}, 'doux']] },
    toupie:{ ms:1800, photos:true, cles:({ vh }) => [[0, {}],
      [.16, { a:-26 }, 'doux'], [.82, { a:372, y:-vh * .03 }, 'doux'], [1, { a:360 }, 'rebond']] },
    hop:{ ms:1500, cles:({ h }) => [[0, {}],
      [.12, { sx:1.1, sy:.88, y:h * .02 }, 'doux'], [.3, { y:-h * .08, sx:.95, sy:1.07, r:-5 }, 'pose'], [.46, { sx:1.1, sy:.9 }, 'part'],
      [.62, { y:-h * .05, r:5 }, 'pose'], [.77, { sx:1.06, sy:.94 }, 'part'], [1, {}, 'doux']] },
    danse:{ ms:2600, cles:({ h }) => [[0, {}],
      [.12, { x:-h * .05, r:-9, sy:.95 }, 'doux'], [.27, { x:h * .05, r:9, sy:1.03 }, 'doux'], [.42, { x:-h * .05, r:-9, sy:.95 }, 'doux'],
      [.57, { x:h * .05, r:9, sy:1.03 }, 'doux'], [.74, { r:-6, y:-h * .04, sx:.97 }, 'doux'], [.86, { sx:1.07, sy:.92 }, 'part'], [1, {}, 'rebond']] },
  };
  const NOMS = Object.keys(REPERTOIRE);
  // ce qu'il a le droit de faire, scène par scène. Liste vide : il se tient tranquille, on regarde autre chose.
  const PAR_SCENE = [
    ['pendule', 'hop'],                          // 0  ouverture
    ['toupie', 'fronde', 'pendule', 'roulade'],  // 1  perso
    [],                                          // 2  gros plan : il regarde
    ['hop', 'danse', 'pendule'],                 // 3  horloge
    ['hop'],                                     // 4  mouvement : c'est la souris qui le penche
    ['coucou', 'pendule', 'toupie'],             // 5  micro (et il fuit la souris, voir fuir)
    ['toupie', 'pendule'],                       // 6  souvenirs
    ['pendule', 'toupie', 'danse'],              // 7  téléphone
    ['danse', 'pendule', 'hop'],                 // 8  boutique
    ['pendule', 'hop', 'danse'],                 // 9  rencontre
    [],                                          // 10 dedans
    ['toupie', 'danse', 'rebonds'],              // 11 fin
  ];

  function lire(cles, t) {
    let n = 1;
    while (n < cles.length - 1 && t > cles[n][0]) n++;
    const [t0, u] = cles[n - 1], [t1, v, courbe = 'lin'] = cles[n];
    const f = COURBES[courbe](Math.min(1, Math.max(0, (t - t0) / (t1 - t0 || 1))));
    const out = {};
    for (const cle in REPOS) out[cle] = (u[cle] ?? REPOS[cle]) + ((v[cle] ?? REPOS[cle]) - (u[cle] ?? REPOS[cle])) * f;
    return out;
  }

  // les distances qui le font sortir du cadre, d'après sa place au repos (el.style.left/top/height)
  function cadre(el) {
    const vw = innerWidth, vh = innerHeight, h = parseFloat(el.style.height) || vh * .5;
    const cx = parseFloat(el.style.left) / 100 * vw, cy = parseFloat(el.style.top) / 100 * vh;
    return { vw, vh:el.serre ? vh * .35 : vh, h, W:-(cx + h * .7), E:vw - cx + h * .7, N:-(cy + h * .75), S:vh - cy + h * .75 };
  }

  let coupe = false;
  const hasard = (a, b) => a + Math.random() * (b - a);

  // un geste tiré au sort dans la liste de la scène ; les derniers faits sont écartés
  function tirer(el, liste) {
    const vus = el.vus ??= [];
    let choix = liste.filter(n => !vus.includes(n));
    if (!choix.length) choix = liste;
    const nom = choix[Math.floor(Math.random() * choix.length)];
    vus.push(nom);
    while (vus.length > liste.length >> 1) vus.shift();
    return nom;
  }

  function lancer(el, nom, ms) {
    const g = REPERTOIRE[nom];
    el.geste = { nom, debut:ms, duree:g.ms, cles:g.cles(cadre(el)), dernier:{ ...REPOS } };
  }

  // à chaque image. etat : { permis, liste, photos, calme : [mini, maxi] en ms entre deux gestes }
  function avancer(el, ms, etat) {
    if (coupe || etat.coupe) { el.geste = null; el.prochain = 0; return REPOS; }
    const liste = (etat.liste ?? []).filter(n => etat.photos || !REPERTOIRE[n].photos);
    let g = el.geste;
    if (g && !etat.permis) {  // on a besoin de lui : il revient à sa place sans à-coup
      g.retour ??= { debut:ms, de:{ ...g.dernier, r:((g.dernier.r + 180) % 360 + 360) % 360 - 180, a:((g.dernier.a + 180) % 360 + 360) % 360 - 180 } };
      const f = COURBES.pose(Math.min(1, (ms - g.retour.debut) / 380));
      const out = {};
      for (const cle in REPOS) out[cle] = g.retour.de[cle] + (REPOS[cle] - g.retour.de[cle]) * f;
      if (f >= 1) { el.geste = null; el.prochain = 0; }
      return out;
    }
    if (!g) {
      if (!etat.permis || !liste.length) { el.prochain = 0; return REPOS; }
      el.prochain ||= ms + hasard(1500, 2800);
      if (ms < el.prochain) return REPOS;
      lancer(el, tirer(el, liste), ms);
      g = el.geste;
    }
    const t = (ms - g.debut) / g.duree;
    if (t >= 1) { el.geste = null; el.prochain = ms + hasard(...(etat.calme ?? [2500, 5000])); return REPOS; }
    return g.dernier = lire(g.cles, t);
  }

  // ---- il a peur de la souris : il s'écarte ; au bout de trois fois il va se cacher derrière un bord ----
  function fuir(el, ms, dt, souris, actif) {
    const f = el.fuite ??= { x:0, y:0, r:0, vx:0, vy:0, vr:0, peurs:0, pres:false, cache:null, t:-1e9, but:null };
    const { vw, vh, h } = cadre(el), W = el.offsetWidth || h * .8;
    const cx = parseFloat(el.style.left) / 100 * vw, cy = parseFloat(el.style.top) / 100 * vh;
    const px = cx + f.x, py = cy + f.y, d = Math.hypot(souris.x - px, (souris.y - py) * .8);
    const bouge = ms - souris.t < 2500, large = Mise.v.large, gauche = cx < vw / 2;
    let but = null;
    if (!actif || coupe) Object.assign(f, { peurs:0, pres:false, cache:null, but:null });
    else {
      // les cachettes : le bord de son côté (pas celui du texte) et le bas de la page
      const cachettes = [
        ...(large ? [] : [{ x:-W * .1, y:cy, r:28 }, { x:vw + W * .1, y:cy, r:-28 }]),
        ...(large ? [gauche ? { x:-W * .1, y:vh * .66, r:28 } : { x:vw + W * .1, y:vh * .66, r:-28 },
                     gauche ? { x:-W * .1, y:vh * .3, r:34 } : { x:vw + W * .1, y:vh * .3, r:-34 }] : []),
        { x:large ? cx : vw / 2, y:vh + h * .14, r:0 },
      ];
      const plusLoin = sauf => cachettes.filter(c => c !== sauf && Math.hypot(c.x - (sauf?.x ?? 1e9), c.y - (sauf?.y ?? 1e9)) > 40)
        .reduce((m, c) => Math.hypot(c.x - souris.x, c.y - souris.y) > Math.hypot(m.x - souris.x, m.y - souris.y) ? c : m);
      const peur = bouge && d < h * (f.cache ? .42 : .62);
      if (f.cache) {
        if (peur && !f.pres) { f.cache = plusLoin(f.cache); f.t = ms; }        // découvert : il file ailleurs
        else if (ms - f.t > 1600 && (!bouge || d > Math.max(vw, vh) * .5)) { f.cache = null; f.peurs = 0; }  // la voie est libre
      } else if (peur) {
        if (!f.pres || ms - f.vu > 450) { f.peurs++; f.vu = ms; }  // toujours dessus : coincé, ça compte encore
        if (f.peurs >= 3) { f.cache = plusLoin(null); f.t = ms; }
        else {
          const ux = (px - souris.x) / (d || 1), uy = (py - souris.y) / (d || 1), pas = h * .75 - d * .5;
          const mini = large && !gauche ? vw * .46 : W * .4, maxi = large && gauche ? vw * .54 : vw - W * .4;
          f.but = { x:Math.max(mini, Math.min(maxi, px + ux * pas)), y:Math.max(h * .42, Math.min(vh - h * .36, py + uy * pas)), r:ux * 16 };
          f.t = ms;
        }
      } else if (ms - f.t > 1100) { f.but = null; if (ms - f.t > 6000) f.peurs = 0; }
      f.pres = peur;
      but = f.cache ?? f.but;
    }
    const bx = but ? but.x - cx : 0, by = but ? but.y - cy : 0, br = but ? but.r : 0;
    f.vx += ((bx - f.x) * 80 - f.vx * 13) * dt; f.x += f.vx * dt;
    f.vy += ((by - f.y) * 80 - f.vy * 13) * dt; f.y += f.vy * dt;
    f.vr += ((br - f.r) * 90 - f.vr * 12) * dt; f.r += f.vr * dt;
    el.fuit = !!but || Math.hypot(f.x, f.y) > 1 || Math.abs(f.r) > .2;
    if (!el.fuit) { Object.assign(f, { x:0, y:0, r:0, vx:0, vy:0, vr:0 }); return REPOS; }
    return { ...REPOS, x:f.x, y:f.y, r:f.r };
  }

  // ---- d'une scène à l'autre : une figure par passage, nulle quand on est posé (f = 0 ou 1) ----
  const PASSAGES = [
    null,                                                       // 0→1  le réveil se suffit
    (s, f) => ({ r:-10 * s }),                                  // 1→2  il se penche
    (s, f) => ({ p:16 * Math.sin(2 * Math.PI * f) }),           // 2→3  il se balance
    (s, f) => ({ r:360 * COURBES.doux(f) }),                    // 3→4  il roule vers la droite
    (s, f) => ({ r:-360 * COURBES.doux(f) }),                   // 4→5  puis vers la gauche
    (s, f) => ({ a:360 * COURBES.doux(f) }),                    // 5→6  toupie, en vraies photos
    (s, f) => ({ p:-18 * Math.sin(2 * Math.PI * f) }),          // 6→7
    (s, f) => ({ r:-360 * COURBES.doux(f) }),                   // 7→8
    (s, f, vw, vh) => ({ y:-s * vh * .1 }),                     // 8→9  un petit bond
    null,
    null,
  ];

  function passage(i, f) {
    if (coupe || f <= .001 || f >= .999 || !PASSAGES[i]) return REPOS;
    return { ...REPOS, ...PASSAGES[i](Math.sin(Math.PI * f), f, innerWidth, innerHeight) };
  }

  // rien ne passe sur le texte : la correction qui le garde dans la place z (pixels). cx, cy = son centre au repos,
  // h = sa hauteur, g = son geste (et tout ce qui l'écarte de sa place)
  function borner(g, cx, cy, h, z) {
    // trop grand pour la place (une vedette, un bond qui l'étire) : il rapetisse, sans descendre sous 60 %
    const t = 4, sin = d => Math.abs(Math.sin((d % 360) * Math.PI / 180)), penche = sin(g.r) * .2 + sin(g.p) * .6;
    const s = Math.min(g.s, Math.max(.6, Math.min((z.d - z.g + 2 * t) / (h * .84 * g.sx), (z.bas - z.haut + 2 * t) / (h * (g.sy + penche)))));
    const demiL = h * s * g.sx * .42, demiH = h * s * (g.sy + penche) * .5;
    const dans = (v, mini, maxi) => mini > maxi ? (mini + maxi) / 2 : Math.max(mini, Math.min(maxi, v));
    const x = dans(cx + g.x, z.g + demiL - t, z.d - demiL + t) - cx, y = dans(cy + g.y, z.haut + demiH - t, z.bas - demiH + t) - cy;
    // le balancier : l'anneau tient, c'est le bas qui part sur le côté
    const cote = (g.p > 0 ? cx + x - z.g : z.d - cx - x) + t - demiL;
    const maxi = Math.max(6, Math.asin(Math.max(0, Math.min(1, cote / (h * .75)))) * 180 / Math.PI);
    return { ...g, s, x, y, p:Math.max(-maxi, Math.min(maxi, g.p)) };
  }
  const sort = nom => !!REPERTOIRE[nom]?.dehors;   // ce geste le fait quitter l'écran

  const ajouter = (u, v) => ({ x:u.x + v.x, y:u.y + v.y, r:u.r + v.r, p:u.p + v.p, s:u.s * v.s, sx:u.sx * v.sx, sy:u.sy * v.sy, a:u.a + v.a });

  // le bout de transform correspondant : le tour et la taille se font au centre, pas sur l'anneau
  function css(g, hauteur) {
    const n = v => +v.toFixed(2), d = n(hauteur * .42);  // le pivot de .badge est à 8 % du haut, le centre à 50 %
    return ` translate(${n(g.x)}px, ${n(g.y)}px) rotate(${n(g.p)}deg) translate(0, ${d}px) rotate(${n(g.r % 360)}deg) scale(${n(g.s * g.sx)}, ${n(g.s * g.sy)}) translate(0, ${-d}px)`;
  }

  // traînée de pixels derrière lui quand il file
  const COULEURS = ['#00e5ff', '#ff2bd6', '#ffd23f', '#8bd100', '#ff7a1a', '#8e6bff'];
  let parts = 0;
  function trainee(scene, el, g, dt) {
    const x = parseFloat(el.style.left) / 100 * innerWidth + g.x, y = parseFloat(el.style.top) / 100 * innerHeight + g.y;
    const avant = el.trace;
    el.trace = { x, y };
    if (!avant || !dt || el.style.opacity === '0') return;  // qu'il fasse un geste, fuie ou change de place
    const vitesse = Math.hypot(x - avant.x, y - avant.y) / dt;
    if (vitesse < innerHeight * .75 || vitesse > innerHeight * 12 || parts > 90) return;  // au-delà : il a sauté d'un coup, pas filé
    const taille = Math.max(8, innerHeight / 70), etendue = (parseFloat(el.style.height) || 300) * .3 * g.s;
    for (let n = 0; n < 3; n++) {
      const d = document.createElement('i'), u = Math.random();
      const px = avant.x + (x - avant.x) * u + hasard(-etendue, etendue), py = avant.y + (y - avant.y) * u + hasard(-etendue, etendue);
      if (px < -20 || px > innerWidth + 20 || py < -20 || py > innerHeight + 20) continue;
      const c = taille * (.5 + Math.random());
      d.style.cssText = `position:absolute; z-index:0; pointer-events:none; left:${px - c / 2}px; top:${py - c / 2}px; width:${c}px; height:${c}px; background:${COULEURS[Math.floor(Math.random() * COULEURS.length)]};`;
      scene.appendChild(d);
      parts++;
      d.animate([{ opacity:.9, transform:'scale(1)' }, { opacity:0, transform:'scale(0)' }], { duration:hasard(380, 720), easing:'steps(6)' })
        .onfinish = () => { d.remove(); parts--; };
    }
  }

  return { avancer, fuir, passage, ajouter, borner, sort, css, trainee, REPOS, NOMS, PAR_SCENE,
    couper:oui => coupe = oui,
    // pour les essais : faire un geste précis sur un badge, tout de suite
    jouer:(el, nom) => lancer(el, nom, performance.now()) };
})();
window.Gestes = Gestes;
