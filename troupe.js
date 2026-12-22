// Plusieurs badges (2 à 5) dans recit.html : le spectacle, page par page. Rien au hasard : chaque page est un
// numéro écrit, qui tourne en boucle, différent selon qu'ils sont deux, trois, quatre ou cinq.
// Deux choses le font : des figures (où chacun se tient, et à quelle taille : la vedette passe devant en grand,
// la ronde, la tour, la photo de groupe…) et des gestes (tour, saut, poussée…), avec des répliques.
// Les rôles sont numérotés comme les badges (0 = le badge n° 1). Tout se calcule depuis l'instant de la scène.
'use strict';
const Troupe = (() => {
  // ── les places de repos (x, y de -1 à 1 dans la place libre) : une figure par nombre ─────────
  const FIGURES = {
    2:[[-1, 0], [1, 0]],
    3:[[-1, -.82], [1, -.82], [0, .82]],
    4:[[0, -1], [-1, 0], [1, 0], [0, 1]],
    5:[[-1, -.95], [1, -.95], [0, 0], [-1, .95], [1, .95]],
  };
  const LIGNES = { 2:[[-.5, 0], [.5, 0]], 3:[[-.75, .2], [0, -.2], [.75, .2]], 4:[[-.9, .2], [-.3, -.2], [.3, .2], [.9, -.2]], 5:[[-1, .25], [-.5, -.25], [0, .25], [.5, -.25], [1, .25]] };
  // place : { g, d, haut, bas } en pixels ; max : la plus grande taille permise. Rend [{ x, y, t }] en pixels.
  function places(n, { g, d, haut, bas }, max) {
    const L = d - g, H = bas - haut, plat = L > H * 2;
    const [ecartX, ecartY] = n > 3 ? [.84, .92] : [.74, .84];  // à quatre et cinq ils jouent plus au large
    const libres = p => p.every((u, i) => p.every((v, j) => j <= i || Math.abs(u.x - v.x) >= u.t * ecartX || Math.abs(u.y - v.y) >= u.t * ecartY));
    const essayer = figure => {
      const poser = t => figure.map(([x, y]) => ({ x:x * Math.max(0, L - t * .84) / 2, y:y * Math.max(0, H - t) / 2, t }));
      let mini = 40, maxi = Math.min(max, H, L / .84);
      for (let k = 0; k < 14; k++) { const t = (mini + maxi) / 2; if (libres(poser(t))) mini = t; else maxi = t; }
      return { figure, t:mini };
    };
    let choix = essayer((plat ? LIGNES : FIGURES)[n]), enBiais = false;
    if (n === 2 && H > L * .9) {   // place en hauteur : l'un en haut, l'autre en bas, s'ils y gagnent
      const autre = essayer([[-.8, -1], [.8, 1]]);
      if (autre.t > choix.t * 1.1) { choix = autre; enBiais = true; }
    }
    // une place bien plus grande que la troupe : ils restent groupés au milieu au lieu de filer dans les coins
    const { figure, t } = choix;
    const [pasX, pasY] = enBiais ? [2, 2] : plat ? [[2, 1.5, 1.2, 1][n - 2], 9] : [[2, 2, 1, 1][n - 2], [9, 1.64, 1, .95][n - 2]];
    const l = Math.min(L, t * (.84 + 2 * 1.28 / pasX * (plat ? 2 : 1))), h = Math.min(H, t * (1 + 2 * 1.12 / pasY));
    return figure.map(([x, y]) => ({ x:(g + d) / 2 + x * Math.max(0, l - t * .84) / 2, y:(haut + bas) / 2 + y * Math.max(0, h - t) / 2, t }));
  }

  // ── les figures : chacune rend, par rôle, { X, Y (depuis le milieu), s (taille), z, a (angle de vue) } ──
  // S : { n, L, H, t (taille au repos), maison:[{ X, Y }] }
  const dedans = (S, q) => {                  // personne ne sort de la place libre
    const mx = Math.max(0, S.L - q.s * S.t * .84) / 2, my = Math.max(0, S.H - q.s * S.t) / 2;
    q.X = Math.max(-mx, Math.min(mx, q.X)); q.Y = Math.max(-my, Math.min(my, q.Y));
    return q;
  };
  const tourne = (de, a) => Math.abs(a.X - de.X) < de.s * 20 ? 0 : -32 * Math.sign(a.X - de.X);  // se tourner vers quelqu'un
  const F = {
    maison:S => S.maison.map(m => ({ X:m.X, Y:m.Y, s:1, z:2 })),
    // la vedette devant, en grand ; les autres derrière, plus petits, tournés vers elle
    vedette(S, _, k, fort = 1.62) {
      const { n, L, H, t } = S, m = n - 1;
      const s = Math.max(1, Math.min(fort, H * (n > 2 ? .6 : .7) / t, L * .66 / (t * .84)));
      const large = L > H * 1.45, star = { X:n === 2 ? (k ? 1 : -1) * L * .14 : 0, Y:large ? 0 : H / 2 - s * t / 2, s, z:9 };
      let j = 0;
      return Array.from({ length:n }, (_, r) => {
        if (r === k) return star;
        let q;
        if (large) {                                    // place en longueur : de part et d'autre
          const cote = j % 2 ? 1 : -1, rang = Math.floor(j / 2), surCeCote = cote < 0 ? Math.ceil(m / 2) : Math.floor(m / 2);
          const libre = (L - s * t * .84) / 2, petit = Math.min(.85, libre / (t * .84), H / (surCeCote * t));
          q = { X:cote * (s * t * .42 + libre / 2), Y:(rang - (surCeCote - 1) / 2) * petit * t * 1.02, s:petit };
        } else {                                        // en hauteur : une rangée au-dessus
          const petit = Math.min(.86, L / (m * t * .84), (H - s * t) / t * 1.25 + .2);
          q = { X:n === 2 ? (k ? -1 : 1) * L * .28 : (j - (m - 1) / 2) * L / m, Y:-H / 2 + petit * t / 2 + (m > 2 && (j === 0 || j === m - 1) ? petit * t * .18 : 0), s:petit };
        }
        j++;
        q.z = 3; q.a = tourne(q, star);
        return dedans(S, q);
      });
    },
    // la ronde : ils tournent en cercle, devant grands, derrière petits
    ronde(S, u, periode = 5200) {
      const { n, L, H, t } = S, rx = L / 2 - t * .5, ry = Math.max(0, H / 2 - t * .62);
      return Array.from({ length:n }, (_, k) => {
        const o = (u / periode + k / n) * 2 * Math.PI;
        return dedans(S, { X:rx * Math.sin(o), Y:ry * Math.cos(o), s:.98 + .32 * Math.cos(o), z:5 + Math.round(4 * Math.cos(o)), a:46 * Math.sin(o) });
      });
    },
    // le cadran : en cercle, et le cercle avance d'un cran à la fois
    cadran(S, _, cran) {
      const { n, L, H, t } = S;
      return Array.from({ length:n }, (_, k) => {
        const o = (k + cran) / n * 2 * Math.PI - (n === 2 ? Math.PI / 2 : 0);
        return dedans(S, { X:(L / 2 - t * .48) * Math.sin(o), Y:-(H / 2 - t * .52) * Math.cos(o), s:1, z:3 });
      });
    },
    // la tour : les « combien » premiers sont montés les uns sur les autres, les autres attendent en bas
    tour(S, u, combien, roulis = 0) {
      const { n, L, H, t } = S, s = Math.min(1.25, H / (t * (1 + .66 * (n - 1)))), pas = s * t * .66;
      return Array.from({ length:n }, (_, k) => {
        if (k < combien) {
          const penche = roulis * k / Math.max(1, n - 1) * Math.sin(u / 260);
          return { X:(k % 2 ? 1 : -1) * s * t * .05 + penche * t * .34, Y:H / 2 - s * t / 2 - k * pas, s, z:2 + k, p:penche * 17 };
        }
        const cote = (k - combien) % 2 ? 1 : -1, rang = 1 + Math.floor((k - combien) / 2);
        return dedans(S, { X:cote * (s * t * .5 + rang * t * .5), Y:H / 2 - s * t / 2, s:s * .88, z:2, a:30 * cote });
      });
    },
    // serrés pour la photo : un ou deux rangs qui se chevauchent
    photo(S) {
      const { n, L, H, t } = S, devant = n > 3 ? Math.ceil(n / 2) : n, fond = n - devant;
      const s = Math.min(1.45, L / (t * .84 * (devant * .8 + .2)), H / (t * (fond ? 1.62 : 1.1)));
      const rang = (i, m, Y, z) => ({ X:(i - (m - 1) / 2) * s * t * .68, Y, s, z, a:(i - (m - 1) / 2) * 13 });
      return Array.from({ length:n }, (_, k) => k < devant
        ? rang(k, devant, fond ? s * t * .3 : 0, 6 + (k % 2))
        : rang(k - devant, fond, -s * t * .34, 3));
    },
    // le souffle : un seul au milieu, les autres repoussés contre les bords
    souffle(S, _, k) {
      const { n, L, H, t } = S;
      let j = 0;
      return Array.from({ length:n }, (_, r) => {
        if (r === k) return { X:0, Y:0, s:Math.min(1.8, H * .7 / t, L * .6 / (t * .84)), z:9 };
        const cote = j % 2 ? 1 : -1, haut = j < 2 ? -1 : 1;
        j++;
        return dedans(S, { X:cote * L, Y:haut * (n > 3 ? H : H * .1), s:.66, z:2, p:cote * 24 });
      });
    },
    // par terre, en vrac
    chute(S) {
      const { n, L, H, t } = S, s = Math.min(1, L / (t * .84 * n) * 1.15);
      return Array.from({ length:n }, (_, k) => ({ X:(k - (n - 1) / 2) * (L - s * t * .84) / Math.max(1, n - 1), Y:H / 2 - s * t / 2, s, z:2 + k, p:(k % 2 ? 1 : -1) * (14 + 5 * k) }));
    },
    // alignés (en deux rangs s'ils ne tiennent pas)
    ligne(S) {
      const { n, L, H, t } = S, serre = L / n < t * .7;
      const s = serre ? Math.min(1.1, L / (Math.ceil(n / 2) * t * .84 + t * .3), H / (t * 1.8)) : Math.min(1.15, L / (n * t * .8));
      return Array.from({ length:n }, (_, k) => dedans(S, { X:(k - (n - 1) / 2) * (L - s * t * .84) / Math.max(1, n - 1), Y:serre ? (k % 2 ? -1 : 1) * s * t * .46 : 0, s, z:3 + (k % 2 ? 0 : 1) }));
    },
    // chacun prend la place du suivant
    tournent(S, _, r) { return S.maison.map((_, k) => { const m = S.maison[(k + r) % S.n]; return { X:m.X, Y:m.Y, s:1.04, z:2 + (k + r) % S.n }; }); },
    // réveil : « paires » = [qui, chez qui] ; les dormeurs restent penchés à leur place
    pres(S, _, paires, dormeurs = []) {
      const q = F.maison(S), cotes = {};
      for (const k of dormeurs) Object.assign(q[k], { p:(k % 2 ? -17 : 17), s:.94, z:2 });
      for (const [qui, chez] of paires) {
        const m = S.maison[chez], rang = cotes[chez] = (cotes[chez] ?? 0) + 1;
        const vient = Math.sign(S.maison[qui].X - m.X) || 1, cote = rang === 2 ? -vient : vient;
        const x = m.X + (rang > 2 ? 0 : cote * S.t * .8);
        q[qui] = dedans(S, { X:x, Y:m.Y + (rang > 2 ? (m.Y > 0 ? -1 : 1) * S.t * .82 : S.t * .26), s:.94, z:5 + rang, a:rang > 2 ? 0 : 30 * cote });
      }
      return q;
    },
    // seuls les « combien » premiers sont là ; les autres attendent hors de l'écran
    entree(S, _, combien) {
      const { n, L, t } = S;
      return F.maison(S).map((q, k) => k < combien ? q : { ...q, X:(k % 2 ? 1 : -1) * (L + t * 4), z:2 });
    },
  };

  // ── les gestes : des fonctions de u (0 à 1). a = angle de prise de vue (vraies photos), x/y en hauteurs de badge ──
  const bosse = u => Math.sin(Math.PI * u);
  const doux = u => u * u * (3 - 2 * u);
  const tient = u => doux(Math.min(1, u / .22, (1 - u) / .22));          // monte, tient, redescend
  const GESTES = {
    tour:[1400, u => ({ a:360 * doux(u), y:-.1 * bosse(u) })],
    saut:[720, u => u < .18 ? { sx:1 + .5 * u, sy:1 - .6 * u } : { y:-.24 * bosse((u - .18) / .82), sx:1 - .05 * bosse(u), sy:1 + .06 * bosse(u) }],
    balance:[1700, u => ({ p:30 * Math.sin(3 * Math.PI * u) * (1 - u) })],
    oui:[950, u => ({ y:.08 * Math.abs(Math.sin(3 * Math.PI * u)), sy:1 - .06 * Math.abs(Math.sin(3 * Math.PI * u)) })],
    non:[1100, u => ({ a:42 * Math.sin(4 * Math.PI * u) * (1 - u * .4) })],
    tremble:[800, u => ({ x:.04 * Math.sin(12 * Math.PI * u) * (1 - u), p:7 * Math.sin(10 * Math.PI * u) * (1 - u) })],
    grandit:[1500, u => ({ s:1 + .14 * tient(u), y:-.04 * tient(u) })],
    vers:[2100, (u, d) => ({ a:-32 * Math.sign(Math.round(d.x * 2)) * tient(u), x:.04 * d.x * tient(u), y:.04 * d.y * tient(u) })],
    approche:[1900, (u, d) => ({ x:.2 * d.x * tient(u), y:.16 * d.y * tient(u), a:-32 * Math.sign(Math.round(d.x * 2)) * tient(u) })],
    pousse:[760, (u, d) => ({ x:.32 * d.x * bosse(u), y:.32 * d.y * bosse(u), p:-20 * d.x * bosse(u) })],
    recul:[900, (u, d) => ({ x:-.16 * d.x * bosse(u), p:20 * d.x * bosse(u), y:-.05 * bosse(u) })],
    dodo:[1600, u => ({ sy:1 + .05 * bosse(u), sx:1 - .02 * bosse(u), y:-.01 * bosse(u) })],   // il respire
  };

  // ── écrire un numéro ────────────────────────────────────────────────────────
  function plateau(n, noms) {
    const P = { n, noms, figures:[], faits:[], bulles:[], effets:[] };
    P.figure = (t, nom, args = [], { duree = 600, saut = .22, cascade = 0 } = {}) => P.figures.push({ t, nom, args, duree, saut, cascade });
    P.on = (t, qui, geste, a) => P.faits.push({ t, qui:qui % n, geste, vers:a === undefined ? undefined : a % n });
    P.ecran = (t, qui, type, duree = 1e9) => P.faits.push({ t, qui:qui % n, ecran:type, duree });
    P.dit = (t, qui, texte, { geste = 'saut', duree = 1800 } = {}) => {
      P.bulles.push({ t, qui:qui % n, texte, duree });
      if (geste) P.on(t, qui, geste);
    };
    P.effet = (t, genre, quoi = {}) => P.effets.push({ t, genre, ...quoi });
    // son moment : il passe devant en grand et il parle, les autres le regardent
    P.solo = (t, qui, texte, { geste = 'saut', duree = 1900, fort, boum = false } = {}) => {
      P.figure(t, 'vedette', [qui % n, fort]);
      if (texte) P.dit(t + 260, qui, texte, { geste, duree:duree - 300 });
      else if (geste) P.on(t + 260, qui, geste);
      if (boum) P.effet(t + 480, 'boum', { qui:qui % n });
    };
    P.tous = (t, geste, ecart = 130) => { for (let k = 0; k < n; k++) P.on(t + ecart * k, k, geste); };
    return P;
  }

  // une page, un numéro ; chaque fonction rend la durée de sa boucle
  const SCENES = {
    // le réveil (joué une fois) : les uns se lèvent, les autres pas, et il faut aller les chercher
    reveil(P) {
      const { n, noms } = P;
      const leves = { 2:[0], 3:[0, 2], 4:[0, 2], 5:[0, 2, 4] }[n];
      const dorment = [...Array(n).keys()].filter(k => !leves.includes(k));
      const tetu = dorment.at(-1), faciles = dorment.slice(0, -1);
      const leve = (t, qui) => P.effet(t, 'reveille', { qui });
      P.figure(0, 'pres', [[], dorment.concat(leves)], { duree:1, saut:0 });
      for (const k of dorment) for (let t = 100; t < 2000; t += 1500) P.on(t + 120 * k, k, 'dodo');
      // les premiers ouvrent l'œil, chacun à son rythme
      let t = 450;
      leves.forEach((k, j) => {
        leve(t + j * 340, k); P.figure(t + j * 340 - 40, 'pres', [[], dorment.concat(leves.slice(j + 1))], { duree:300, saut:.35 });
      });
      P.dit(t + 200, 0, 'hm ? déjà ?', { geste:'saut', duree:850 });
      t += leves.length * 340 + 650;
      P.dit(t, leves.at(-1), n === 2 ? `${noms[1]} dort encore.` : `regarde ${noms[tetu]}.`, { geste:'oui', duree:900 });
      t += 850;
      // chacun va secouer son dormeur
      const paires = n === 2 ? [[0, 1]] : n === 3 ? [[0, 1], [2, 1]] : n === 4 ? [[0, 1], [2, 3]] : [[0, 1], [2, 1], [4, 3]];
      P.figure(t, 'pres', [paires, dorment], { duree:620, saut:.45, cascade:60 });
      for (const [qui, chez] of paires) { P.on(t + 500, qui, 'pousse', chez); P.on(t + 720, chez, 'recul', qui); }
      P.dit(t + 420, paires[0][0], 'hé. debout.', { geste:null, duree:700 });
      t += 1100;
      P.dit(t, tetu, 'zzz… cinq minutes.', { geste:'balance', duree:950 });
      for (const k of faciles) { leve(t + 300, k); P.on(t + 320, k, 'saut'); P.effet(t + 400, 'boum', { qui:k }); }
      t += 950;
      // tous ceux qui sont levés s'y mettent
      const tous = [...Array(n).keys()].filter(k => k !== tetu);
      P.figure(t, 'pres', [tous.map(k => [k, tetu]), [tetu]], { duree:620, saut:.5, cascade:80 });
      P.dit(t + 350, 0, n === 2 ? 'bon.' : 'à trois.', { geste:'grandit', duree:500 });
      t += 900;
      P.dit(t, 0, 'DEBOUT !!', { geste:null, duree:800 });
      tous.forEach(k => P.on(t + 30, k, 'pousse', tetu));
      leve(t + 250, tetu); P.on(t + 250, tetu, 'saut'); P.on(t + 250, tetu, 'grandit'); P.effet(t + 330, 'boum', { qui:tetu });
      tous.forEach(k => P.on(t + 330, k, 'recul', tetu));
      P.dit(t + 700, tetu, 'QUOI ?!', { geste:'tremble', duree:750 });
      t += 1450;
      P.figure(t, 'maison', [], { duree:520, saut:.45, cascade:70 });
      P.tous(t + 450, 'saut', 70);
      return t + 1050;
    },
    // 0 dans les cases : chacun son entrée, sa case s'avance
    0(P) {
      for (let k = 0; k < P.n; k++) {
        const t = 300 + k * 1700;
        P.effet(t, 'honneur', { qui:k, duree:1500 });
        P.on(t + 80, k, 'tour'); P.on(t + 80, k, 'grandit'); P.effet(t + 900, 'boum', { qui:k });
      }
      return 300 + P.n * 1700 + 700;
    },
    // 1 sur mesure : « ici » est celui qu'on règle ; les autres se penchent vers lui et donnent leur avis
    1(P, ici) {
      const avis = ['ça te va bien.', 'essaie une autre peau ?', 'et des yeux ronds ?', 'garde ça.'];
      for (let k = 1; k < P.n; k++) {
        const t = 900 + (k - 1) * 3000;
        P.on(t, ici + k, 'approche', ici);
        P.dit(t + 300, ici + k, avis[k - 1], { geste:null, duree:2000 });
        P.on(t + 1500, ici, 'oui');
      }
      return 900 + (P.n - 1) * 3000 + 1500;
    },
    // 2 le regard : un concours à qui clignera le dernier
    2(P) {
      const { n } = P;
      let t = 200;
      if (n === 2) {
        P.figure(t, 'ligne'); P.on(t + 300, 0, 'vers', 1); P.on(t + 300, 1, 'vers', 0);
        P.solo(t += 1500, 0, 'concours de regard.');
        P.solo(t += 2100, 1, 'facile.', { geste:'oui' });
        P.figure(t += 2100, 'ronde', [3600]); P.dit(t + 700, 0, 'tu clignes.'); P.dit(t + 2400, 1, 'non, toi.');
        P.solo(t += 4600, 0, 'gagné !', { geste:'tour', boum:true });
        P.solo(t += 2300, 1, 'revanche.', { geste:'non' });
      } else {
        P.solo(t, 0, 'concours de regard.');
        P.solo(t += 2100, 1, 'facile.', { geste:'oui' });
        P.solo(t += 2100, 2, n === 3 ? 'je cligne jamais.' : 'je suis prêt.', { geste:'grandit' });
        if (n > 3) P.solo(t += 2100, 3, 'moi aussi.', { geste:'balance' });
        if (n > 4) P.solo(t += 2100, 4, 'trois, deux, un…', { geste:'tremble' });
        P.figure(t += 2100, 'ronde', [n * 1500]);
        P.dit(t + 1200, 1, 'quelqu\'un a cligné.');
        P.dit(t + 3400, n - 1, 'pas moi.', { geste:'non' });
        P.solo(t += n * 1500, 2, 'gagné !', { geste:'tour', boum:true });
      }
      P.figure(t += 2400, 'maison');
      return t + 1600;
    },
    // 3 l'heure : le cadran tourne cran par cran, puis chacun montre son outil
    3(P) {
      const { n } = P;
      for (let k = 0; k < n; k++) P.ecran(0, k, 'horloge');
      let t = 200;
      for (let c = 0; c <= n + 1; c++, t += 760) {
        P.figure(t, 'cadran', [c], { duree:360, saut:.3 });
        P.dit(t + 60, c % n, c % 2 ? 'tac.' : 'tic.', { geste:null, duree:640 });
      }
      const outils = [['horloge', 'c\'est l\'heure du goûter.', 'oui'], ['menu', 'chrono : partez !', 'tour'], ['fw:lampe', 'j\'éclaire, au cas où.', 'grandit'], ['horloge', 'et le minuteur ? moi.', 'balance'], ['eteint', 'moi, c\'est la sieste.', 'non']];
      for (let k = 0; k < n; k++, t += 2200) {
        const [type, texte, geste] = outils[k];
        P.ecran(t, k, type, 2100);
        P.solo(t, k, texte, { geste });
      }
      P.figure(t, 'maison');
      return t + 1400;
    },
    // 4 le vertige : ils montent les uns sur les autres, ça penche, ça tombe
    4(P) {
      const { n, noms } = P;
      let t = 200;
      P.figure(t, 'tour', [1], { saut:.3 }); P.dit(t + 200, 0, 'on fait une tour.');
      for (let k = 2; k <= n; k++) {
        P.figure(t += 900, 'tour', [k], { duree:620, saut:.7 });
        P.effet(t + 560, 'boum', { qui:k - 2 }); P.on(t + 540, k - 2, 'recul', k - 1);
      }
      P.dit(t += 1100, n - 1, n > 3 ? 'je vois ma maison d\'ici !' : 'je suis le plus haut !', { geste:'grandit' });
      P.figure(t += 2100, 'tour', [n, .45]); P.dit(t + 200, 0, 'ne bouge pas…', { geste:'tremble', duree:1300 });
      P.figure(t += 1500, 'tour', [n, 1.15]); P.dit(t + 100, n > 2 ? 1 : 0, `${noms[n - 1]} !!`, { geste:null, duree:1100 });
      P.figure(t += 1500, 'chute', [], { duree:420, saut:-.1 });
      for (let k = 0; k < n; k++) { P.effet(t + 380 + 70 * k, 'boum', { qui:k }); P.on(t + 420, k, 'tremble'); P.on(t + 200 * k, k, 'tour'); }
      P.dit(t + 1600, 0, 'aïe.');
      P.dit(t + 3000, n - 1, 'on recommence ?');
      P.figure(t += 4600, 'maison', [], { saut:.4, cascade:120 });
      return t + 1800;
    },
    // 5 la voix : un cri souffle tout le monde, puis on le repasse, puis en chœur
    5(P) {
      const { n, noms } = P;
      let t = 200;
      P.ecran(0, 0, 'micro');
      P.solo(t, 0, 'allô ?', { geste:'tremble' });
      P.figure(t += 2000, 'souffle', [0], { duree:420, saut:.1 });
      P.dit(t + 80, 0, 'ALLÔ !!', { geste:'grandit', duree:1700 }); P.effet(t + 150, 'boum', { qui:0 });
      for (let k = 1; k < n; k++) P.on(t + 60 * k, k, 'tour');
      P.ecran(t += 2300, 1, 'lecteur');
      P.solo(t, 1, '« allô ? ALLÔ !! »', { geste:'balance' });
      if (n > 2) P.solo(t += 2200, 2, 'moins fort !', { geste:'non' });
      if (n > 3) P.solo(t += 2200, 3, 'j\'ai rien entendu.', { geste:'oui' });
      if (n > 4) { P.ecran(t += 2200, 4, 'lecteur'); P.solo(t, 4, `tout est enregistré, ${noms[0]}.`, { geste:'tour' }); }
      P.figure(t += 2200, 'ligne');
      for (let k = 0; k < n; k++) { P.on(t + 700 + 260 * k, k, 'saut'); P.dit(t + 700 + 260 * k, k, k === n - 1 ? 'allô !' : 'al…', { geste:null, duree:260 }); }
      P.figure(t += 2900, 'maison');
      return t + 1500;
    },
    // 6 les souvenirs : photo de groupe, flash, puis chacun montre la sienne
    6(P) {
      const { n } = P;
      for (let k = 0; k < n; k++) P.ecran(0, k, 'perso');
      let t = 200;
      P.figure(t, 'photo', [], { duree:700, saut:.4, cascade:110 });
      P.dit(t + 500, 0, 'on se serre !');
      P.dit(t += 2300, 0, '3…', { geste:null, duree:600 }); P.dit(t + 650, 1, '2…', { geste:null, duree:600 }); P.dit(t + 1300, n - 1, '1…', { geste:null, duree:600 });
      P.effet(t += 1950, 'eclair'); P.tous(t + 30, 'saut', 40);
      P.dit(t + 900, n - 1, n === 2 ? 't\'as bougé.' : 'quelqu\'un a bougé.', { geste:'non' });
      P.effet(t += 3000, 'eclair'); P.tous(t + 30, 'grandit', 0);
      const mots = ['ma préférée.', 'là, c\'est en été.', 'moi je suis flou.', 'celle-là, on la garde.', 'j\'en ai fait une vidéo.'];
      t += 1400;
      for (let k = 0; k < n; k++, t += 2100) { P.ecran(t, k, 'fichiers', 2000); P.solo(t, k, mots[k], { geste:k % 2 ? 'oui' : 'balance' }); }
      P.figure(t, 'maison');
      return t + 1400;
    },
    // 7 les ondes : un colis passe de main en main
    7(P) {
      const { n } = P;
      for (let k = 0; k < n; k++) P.ecran(0, k, 'perso');
      let t = 200;
      P.ecran(t, 0, 'lien');
      P.solo(t, 0, 'un colis à faire passer.');
      t += 2100;
      for (let k = 0; k < n; k++, t += 2100) {
        const a = (k + 1) % n;
        P.on(t, k, 'pousse', a);
        P.effet(t + 100, 'colis', { de:k, vers:a, duree:720 });
        P.ecran(t + 800, a, 'lien');
        P.solo(t + 760, a, a ? (a === n - 1 ? 'reçu ! merci.' : 'reçu. je fais suivre.') : 'il revient à moi ?!', { geste:a ? 'saut' : 'tour', duree:1300, boum:true });
      }
      P.figure(t, 'maison'); P.tous(t + 500, 'saut');
      return t + 2200;
    },
    // 8 la récré : saute-mouton, puis chacun son jeu
    8(P) {
      const { n } = P;
      const jeux = ['fw:spinner', 'fw:bulles', 'fw:serpent', 'fw:sable', 'fw:kaleido'];
      const cris = ['regarde, ça tourne.', 'pop. pop. pop.', 'mon serpent grandit.', 'mon sable coule.', 'ooooh, des couleurs.'];
      for (let k = 0; k < n; k++) P.ecran(0, k, jeux[k]);
      let t = 200;
      P.dit(t, 0, 'saute-mouton !');
      for (let r = 1; r <= n; r++) {
        P.figure(t += r === 1 ? 800 : 760 + n * 90, 'tournent', [r % n], { duree:640, saut:.85, cascade:90 });
        P.on(t, r % n, 'tour');
      }
      t += 1500;
      for (let k = 0; k < n; k++, t += 2200) P.solo(t, k, cris[k], { geste:['tour', 'saut', 'balance', 'oui', 'grandit'][k] });
      P.figure(t, 'maison');
      return t + 1400;
    },
    // 9 les rencontres : ils arrivent un par un, puis discutent
    9(P) {
      const { n, noms } = P;
      let t = 0;
      P.figure(t, 'entree', [1], { duree:1, saut:0 });
      P.dit(t + 500, 0, 'personne ?', { geste:'non', duree:1200 });
      for (let k = 1; k < n; k++) {
        P.figure(t += k === 1 ? 1800 : 1500, 'entree', [k + 1], { duree:700, saut:.75 });
        P.effet(t + 660, 'boum', { qui:k }); P.on(t + 640, k, 'saut');
        for (let j = 0; j < k; j++) P.on(t + 500 + 90 * j, j, 'vers', k);
        P.dit(t + 700, k, k === 1 ? 'salut !' : k === n - 1 ? 'et moi !' : 'salut.', { geste:null, duree:900 });
      }
      const textes = {
        2:[[0, 'on se connaît ?'], [1, 'on pend au même trousseau.'], [0, 'ah. ça crée des liens.']],
        3:[[0, 'on est trois, là.'], [2, 'bien compté.'], [1, 'on fait quoi à trois ?'], [0, 'un porte-clés très lourd.']],
        4:[[0, 'deux contre deux ?'], [2, 'au morpion.'], [3, 'je prends les croix.'], [1, 'j\'ai pas de doigts.'], [3, 'personne ici.']],
        5:[[0, 'réunion.'], [1, 'présent.'], [3, 'on est combien ?'], [4, 'cinq. j\'ai compté deux fois.'], [2, 'ça fait beaucoup de poches.']],
      }[n];
      t += 1900;
      textes.forEach(([qui, texte], k) => P.solo(t + k * 2200, qui, texte, { geste:k % 2 ? 'oui' : 'saut', fort:1.55 }));
      t += textes.length * 2200;
      P.figure(t, 'ronde', [4600]); P.dit(t + 900, 0, `à demain, ${noms[1]}.`);
      P.figure(t += 4600, 'maison');
      return t + 1500;
    },
    // 10 sous la coque : celui qu'on inspecte est au milieu, les autres commentent en attendant leur tour
    10(P, ici) {
      const mots = ['ça chatouille ?', 'on voit tout !', 'après, c\'est moi.', 'joli anneau.'];
      for (let k = 1; k < P.n; k++) P.dit(900 + (k - 1) * 2100, ici + k, mots[k - 1], { duree:1700 });
      return 900 + (P.n - 1) * 2100 + 800;
    },
    // 11 la fin : chacun entre en scène avec son nom, puis tout le monde ensemble
    11(P) {
      const { n } = P;
      let t = 200;
      for (let k = 0; k < n; k++, t += 2000) {
        P.solo(t, k, null, { geste:'tour', fort:2, boum:true });
        P.effet(t + 300, 'nom', { qui:k, duree:1650 });
      }
      P.figure(t, 'ligne');
      P.dit(t + 500, 0, 'on y va ?');
      t += 1700;
      for (const d of [0, 900, 1800]) P.tous(t + d, 'saut', 150);
      for (let k = 0; k < n; k++) P.effet(t + 1900 + 150 * k, 'boum', { qui:k });
      P.figure(t += 3000, 'ronde', [4200]);
      P.dit(t + 800, n - 1, 'commande-nous ensemble.', { geste:'grandit', duree:2200 });
      P.figure(t += 4200, 'maison');
      return t + 1400;
    },
  };

  let ecrit = null, cle = '';
  function ecrire(i, n, ici, noms) {
    const c = [i, n, ici, ...noms].join();
    if (c !== cle) {
      cle = c;
      const P = plateau(n, noms);
      const boucle = SCENES[i](P, ici);
      P.figures.sort((a, b) => a.t - b.t);
      ecrit = { boucle, figures:P.figures, faits:P.faits, bulles:P.bulles, effets:P.effets };
    }
    return ecrit;
  }
  // les écrans dont la scène aura besoin
  const ecrans = (i, n, ici, noms) => [...new Set(ecrire(i, n, ici, noms).faits.map(f => f.ecran).filter(Boolean))];

  // i : la page ; t : ms depuis qu'on y est ; p : la place de repos de chaque rôle [{ x, y }] en pixels ;
  // zone : { g, d, haut, bas, t } la place libre et la taille au repos (sans elle, personne ne change de place)
  function jouer(i, n, ici, noms, t, p, zone) {
    const { boucle, figures, faits, bulles, effets } = ecrire(i, n, ici, noms);
    const u = t < 0 ? -1 : i === 'reveil' ? Math.min(t, boucle) : t % boucle, tournee = i === 'reveil' ? 0 : Math.max(0, Math.floor(t / boucle));
    const roles = Array.from({ length:n }, () => ({ dx:0, dy:0, z:0, a:0, p:0, s:1, sx:1, sy:1, ecran:null, regard:null, parle:false, tourne:false }));
    const ou = p.map(q => ({ x:q.x, y:q.y }));           // où chacun se trouve à l'instant
    // les figures : de la précédente à la nouvelle, avec un saut et un petit écrasement à l'arrivée
    if (zone && figures.length) {
      const cx = (zone.g + zone.d) / 2, cy = (zone.haut + zone.bas) / 2;
      const S = { n, L:zone.d - zone.g, H:zone.bas - zone.haut, t:zone.t, maison:p.map(q => ({ X:q.x - cx, Y:q.y - cy })) };
      for (let k = 0; k < n; k++) {
        let j = -1;
        while (j + 1 < figures.length && figures[j + 1].t + figures[j + 1].cascade * k <= u) j++;
        const f = figures[j], avant = j > 0 ? figures[j - 1] : j === 0 && tournee ? figures.at(-1) : null;
        const lire = (g, quand) => (g ? F[g.nom](S, quand - g.t, ...g.args) : F.maison(S))[k];
        const b = lire(f, u), a = f ? lire(avant, j === 0 && avant ? u + boucle : u) : b;
        const v = f ? Math.min(1, (u - f.t - f.cascade * k) / f.duree) : 1, e = doux(Math.max(0, v));
        const m = (x, y) => x + (y - x) * e;
        const r = roles[k];
        const X = m(a.X, b.X), sol = m(a.Y, b.Y);
        const Y = Math.max(sol - (f && v < 1 ? f.saut * S.t * bosse(Math.max(0, v)) : 0), Math.min(sol, -S.H / 2 + S.t * .62));
        r.s = m(a.s, b.s); r.a = m(a.a ?? 0, b.a ?? 0); r.p = m(a.p ?? 0, b.p ?? 0);
        r.z = v > .5 ? b.z : a.z;
        r.dx = cx + X - p[k].x; r.dy = cy + Y - p[k].y;
        const apres = f ? u - f.t - f.cascade * k - f.duree : -1;
        if (apres >= 0 && apres < 200 && f.saut > .1) { const q = bosse(apres / 200) * .12; r.sx *= 1 + q; r.sy *= 1 - q; }
        ou[k] = { x:cx + X, y:cy + Y };
      }
    }
    for (const f of faits) {
      const r = roles[f.qui];
      if (f.ecran) { if (u >= f.t && u < f.t + f.duree) r.ecran = f.ecran; continue; }
      const [duree, forme] = GESTES[f.geste], v = (u - f.t) / duree;
      if (v < 0 || v >= 1) continue;
      let d = { x:0, y:0 };
      if (f.vers !== undefined) {
        const dx = ou[f.vers].x - ou[f.qui].x, dy = ou[f.vers].y - ou[f.qui].y, l = Math.hypot(dx, dy) || 1;
        d = { x:dx / l, y:dy / l };
        r.regard = d;
      }
      const g = forme(v, d), h = (zone?.t ?? 160) * r.s;
      r.a += g.a ?? 0; r.p += g.p ?? 0; r.dx += (g.x ?? 0) * h; r.dy += (g.y ?? 0) * h;
      r.s *= g.s ?? 1; r.sx *= g.sx ?? 1; r.sy *= g.sy ?? 1;
    }
    for (const r of roles) r.tourne = Math.abs(r.a) > 1;
    // au réveil, chacun a ses yeux : fermés (.26) tant que son tour n'est pas venu, puis ils s'ouvrent
    if (i === 'reveil') roles.forEach((r, k) => {
      const e = effets.find(x => x.genre === 'reveille' && x.qui === k);
      r.eveil = .26 + .74 * Math.max(0, Math.min(1, e ? (u - e.t) / 620 : 0));
    });
    let bulle = null, eclair = 0, nom = null, honneur = null, colis = null;
    const boums = [];
    for (const b of bulles) if (u >= b.t && u < b.t + b.duree) bulle = b;
    if (bulle) roles[bulle.qui].parle = true;
    effets.forEach((e, k) => {
      const d = u - e.t;
      if (d < 0) return;
      if (e.genre === 'boum' && d < 200) boums.push({ cle:`${i}.${tournee}.${k}`, qui:e.qui });
      else if (e.genre === 'eclair' && d < 520) eclair = 1 - d / 520;
      else if (e.genre === 'nom' && d < e.duree) nom = e.qui;
      else if (e.genre === 'honneur' && d < e.duree) honneur = e.qui;
      else if (e.genre === 'colis' && d < e.duree) {
        const v = doux(d / e.duree), a = ou[e.de], b = ou[e.vers];
        colis = { x:a.x + (b.x - a.x) * v, y:a.y + (b.y - a.y) * v - (zone?.t ?? 160) * .7 * bosse(d / e.duree), v:d / e.duree };
      }
    });
    return { roles, bulle, boums, eclair, nom, honneur, colis };
  }

  const duree = (i, n, ici, noms) => ecrire(i, n, ici, noms).boucle;

  return { places, jouer, ecrans, duree };
})();
