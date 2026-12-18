import * as T from './three.module.js';

// Où se passent les choses (x, z). La caméra regarde depuis les z positifs.
export const LIEUX = {
  football:[-5, 0], echecs:[5, 0], fontaine:[0, 5.6], kiosque:[0, -4.6], piste:[-10, -3.4], parc:[0, 12.5],
  boulangerie:[-13, -7], cafe:[-7, -7], mairie:[0, -7.6], bibliotheque:[7, -7], poste:[13, -7],
  atelier:[-11, 6.5], marche:[10.5, 6.5], boutique:[11.5, -1.5], banc:[-9, 7.8],
};
// Une porte par habitant : pavillons sur les côtés, appartements au fond.
export const PORTES = [
  ...[-1, 1].flatMap(s => [-8, -3.6, .8, 5.2, 9.6, 14].map(z => [s * 17.6, z])),
  ...[-16, -8.5, 8.5, 16].flatMap(x => [-2.1, -.7, .7, 2.1].map(d => [x + d, -13.6])),
];

export function ville(scene, nom, ile) {
  const cube = new T.BoxGeometry(), sphere = new T.SphereGeometry(1, 20, 14), cyl = new T.CylinderGeometry(1, 1, 1, 24);
  const toit = new T.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4), cone = new T.ConeGeometry(1, 1, 9);
  const obj = new T.Object3D();
  const lampes = [], brillants = [];   // ce qui s'allume à la tombée du jour
  // blanc d'abord, puis des couleurs franches : celles du site (rose, bleu, vert, jaune, orange)
  const snow = 0xfbfbfc, stone = 0xe4e6ec, iron = 0x8f97ad, verre = 0x6fc6f0;
  const ROSE = 0xff5fc4, BLEU = 0x37b6ff, VERT = 0x8bd64a, JAUNE = 0xffcd3c, ORANGE = 0xff8a3d, VIOLET = 0xa98bff, MENTHE = 0x3fd7b4, BOIS = 0xc99462;
  const boule = new T.IcosahedronGeometry(1, 1);  // facettes : un feuillage qui accroche la lumière
  const COMMERCES = { cafe:ROSE, boulangerie:ORANGE, bibliotheque:VIOLET, poste:JAUNE };
  const MURS = [0xffe3ef, 0xdff1ff, 0xfff1cc, 0xe2f7d9, 0xefe6ff, 0xffe6d6], TOITS = [ROSE, BLEU, ORANGE, VERT, VIOLET, MENTHE];

  // Chaque lot devient un groupe d'objets instanciés : peu d'appels de dessin, même avec une grande ville.
  function lot(groupe = scene) {
    const batches = new Map();
    const add = (g, c, x, y, z, w, h, d, r = 0) => {
      const key = g.id + '-' + c;
      if (!batches.has(key)) batches.set(key, { g, c, list:[] });
      obj.position.set(x, y, z); obj.rotation.set(0, r, 0); obj.scale.set(w, h, d); obj.updateMatrix();
      batches.get(key).list.push(obj.matrix.clone());
    };
    const poser = () => {
      for (const { g, c, list } of batches.values()) {
        const m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color:c, roughness:.8, envMapIntensity:.28 }), list.length);
        list.forEach((v, i) => m.setMatrixAt(i, v)); m.castShadow = m.receiveShadow = true; groupe.add(m);
        if (c === verre || c === 0xfff0b8) { m.material.emissive.set(c === verre ? 0xffc35a : 0xffdf8a); brillants.push([m.material, c === verre ? .75 : 1.6]); m.material.emissiveIntensity = 0; }
      }
      return groupe;
    };
    return { add, poser };
  }

  const fixe = lot(), { add } = fixe;
  function bench(a, x, z) {
    for (const s of [-1, 1]) { a(cube, iron, x + s * .84, .25, z, .13, .5, .49); a(cube, iron, x + s * .84, .69, z - .26, .1, .79, .09); }
    for (let i = 0; i < 3; i++) a(cube, BOIS, x, .55, z - .21 + i * .21, 2.2, .11, .185);
    for (let i = 0; i < 2; i++) a(cube, BOIS, x, .79 + i * .22, z - .32, 2.2, .19, .09);
  }
  // quatre sortes d'arbres, choisies d'après leur place : feuillu, cerisier en fleurs, érable, sapin
  function tree(a, x, z) {
    const k = Math.abs(Math.round(x * 3 + z * 7)) % 4;
    a(cyl, snow, x, .22, z, .62, .44, .62); a(cyl, 0x8a5a3c, x, 1, z, .13, 1.5, .13);
    if (k === 3) {
      for (let i = 0; i < 4; i++) a(cone, i % 2 ? 0x35b37a : 0x2a9d6e, x, 1.45 + i * .52, z, .98 - i * .19, .85, .98 - i * .19);
      return;
    }
    const [c1, c2, c3] = [[0x7fcf4d, 0x98de5c, 0x5fb83f], [0xff9ccf, 0xffbfe0, 0xff74b8], [0xff9a3c, 0xffc14a, 0xff6f4a]][k];
    for (const [dx, dy, dz, r, c] of [[0, 2.15, 0, .82, c1], [.55, 1.85, .15, .55, c2], [-.55, 1.95, -.05, .52, c3], [.1, 2.8, -.1, .52, c2], [-.2, 1.75, .5, .42, c1]])
      a(boule, c, x + dx, dy, z + dz, r, r, r);
  }
  function fleurs(x, z, n = 14) {
    add(cyl, 0x9ad96a, x, .03, z, 1.15, .06, .75);
    for (let i = 0; i < n; i++) {
      const q = i * 2.4, r = Math.sqrt(i / n), px = x + Math.cos(q) * r, pz = z + Math.sin(q) * r * .62;
      add(cyl, 0x4f9e3a, px, .14, pz, .018, .22, .018); add(boule, [ROSE, JAUNE, snow, VIOLET, ORANGE][i % 5], px, .28, pz, .085, .075, .085);
    }
  }
  function lamp(x, z) {
    lampes.push([x, z]);
    add(cyl, 0x4a5578, x, 1.48, z, .055, 2.96, .055); add(cyl, stone, x, .25, z, .15, .5, .15);
    add(cyl, iron, x, 2.97, z, .23, .09, .23); add(sphere, 0xfff0b8, x, 3.23, z, .28, .32, .28);
  }
  function enseigne(texte, x, y, z, w = 3.4) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#111'; g.font = "900 54px Interphases, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(texte, 256, 50, 500);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(w, w * 96 / 512), new T.MeshBasicMaterial({ map, transparent:true }));
    m.position.set(x, y, z); scene.add(m);
  }
  function shop(cle, x, z, w, h) {
    const c = COMMERCES[cle];
    add(cube, snow, x, h / 2, z, w, h, 3); add(cube, c, x, h + .08, z, w + .3, .28, 3.3); add(cube, c, x, .12, z, w + .08, .24, 3.08);
    for (let j = 0; j < w - 1; j++) {
      const px = x - w / 2 + .92 + j;
      add(cube, c, px, 1.06, z + 1.5, .92, 1.78, .03); add(cube, verre, px, 1.04, z + 1.52, .8, 1.62, .03); add(cube, snow, px, 1.04, z + 1.545, .04, 1.62, .02);
      if (h > 4) {
        add(cube, c, px, 3.05, z + 1.51, .66, .8, .03); add(cube, verre, px, 3.05, z + 1.53, .52, .66, .03);
        add(cube, BOIS, px, 2.6, z + 1.6, .7, .12, .2);
        for (let i = 0; i < 4; i++) add(boule, i % 2 ? ROSE : VERT, px - .22 + i * .15, 2.72, z + 1.62, .09, .09, .09);
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = x - w / 2 + w * (i + .5) / 12;
      add(cube, i % 2 ? snow : c, a, 2.27, z + 1.94, w / 12, .13, 1.02);
      add(sphere, i % 2 ? snow : c, a, 2.19, z + 2.45, w / 24, .17, .05);
    }
    enseigne(nom(cle), x, h - .45, z + 1.6);
  }
  function maison(x, z, k) {
    const s = Math.sign(x), h = 2.3 + (k % 3) * .35;
    const mur = MURS[k % MURS.length], tc = TOITS[(k * 5 + 2) % TOITS.length];
    add(cube, mur, x + s * 1.9, h / 2, z, 2.8, h, 3.2);
    add(toit, tc, x + s * 1.9, h + .65, z, 2.6, 1.3, 2.9);
    add(cube, iron, x + s * 2.6, h + 1.05, z - .6, .32, .8, .32);
    add(cube, tc, x + s * .49, .75, z, .05, 1.5, .8);                          // porte, côté place
    add(sphere, JAUNE, x + s * .45, .75, z + .24, .05, .05, .05);
    for (const d of [-1.05, 1.05]) {
      add(cube, snow, x + s * .5, 1.35, z + d, .04, .84, .74); add(cube, verre, x + s * .48, 1.35, z + d, .05, .7, .6);
      add(cube, BOIS, x + s * .4, .9, z + d, .2, .12, .7); add(boule, ROSE, x + s * .4, 1.02, z + d - .2, .1, .1, .1); add(boule, JAUNE, x + s * .4, 1.02, z + d + .2, .1, .1, .1);
    }
    add(cube, stone, x + s * .25, .04, z, .5, .08, 1.2);
  }
  function immeuble(x, z, k) {
    const h = 6 + (k % 2) * 1.4;
    const c = TOITS[(k * 3 + 1) % TOITS.length];
    add(cube, MURS[(k * 2 + 1) % MURS.length], x, h / 2, z - 2, 6, h, 3); add(cube, c, x, h + .1, z - 2, 6.3, .3, 3.3);
    for (let e = 0; e * 1.35 + 2.3 < h - .5; e++) for (const d of [-2.1, -.7, .7, 2.1]) {
      add(cube, verre, x + d, 2.3 + e * 1.35, z - .48, .75, .8, .05);
      add(cube, c, x + d, 1.82 + e * 1.35, z - .4, .95, .1, .24);
    }
    for (const d of [-2.1, -.7, .7, 2.1]) add(cube, c, x + d, .65, z - .48, .7, 1.3, .05);
  }

  ile.commerces.forEach((c, i) => shop(c, [-7, -13, 7, 13][i], -10, 5, i % 2 ? 3.4 : 4.2));
  // la mairie : fronton, colonnes, marches
  add(cube, snow, 0, 2.3, -11, 6.6, 4.6, 3); add(toit, BLEU, 0, 5.35, -11, 4.9, 1.5, 2.3); add(sphere, JAUNE, 0, 6.3, -11, .28, .28, .28);
  add(cyl, iron, 0, 6.7, -11, .03, 1.1, .03); add(cube, ROSE, .36, 7.05, -11, .7, .4, .03);
  for (const x of [-2.6, -1.3, 1.3, 2.6]) add(cyl, stone, x, 1.7, -9.25, .17, 3.4, .17);
  add(cube, BLEU, 0, 3.52, -9.25, 6.2, .24, .55); add(cube, ORANGE, 0, 1.05, -9.48, 1.3, 2.1, .06);
  for (let i = 0; i < 3; i++) add(cube, stone, 0, .06 + i * .02, -8.7 - i * .2, 5.6 - i * .4, .1, .5);
  enseigne(nom('mairie'), 0, 4.05, -9.45);

  PORTES.slice(0, 12).forEach(([x, z], k) => maison(x, z, k));
  [-16, -8.5, 8.5, 16].forEach((x, k) => immeuble(x, -13.6, k));

  // kiosque à musique, fontaine, étals, atelier, fleuriste
  add(cyl, stone, 0, .09, -4.6, 1.5, .18, 1.5); for (let i = 0; i < 6; i++) add(cyl, iron, Math.cos(i) * 1.3, 1.2, -4.6 + Math.sin(i) * 1.3, .05, 2.2, .05);
  add(toit, ROSE, 0, 2.75, -4.6, 2.2, .9, 2.2); add(sphere, JAUNE, 0, 3.3, -4.6, .18, .18, .18);
  add(cyl, stone, 0, .25, 4, 1.3, .5, 1.3); add(cyl, 0x5fd2f5, 0, .52, 4, 1.15, .06, 1.15);
  add(cyl, stone, 0, .85, 4, .22, 1.2, .22); add(cyl, snow, 0, 1.45, 4, .55, .14, .55); add(sphere, 0x5fd2f5, 0, 1.75, 4, .2, .28, .2);
  for (let i = 0; i < 10; i++) add(sphere, 0x9fe6ff, Math.cos(i * .628) * .8, .62 + (i % 3) * .06, 4 + Math.sin(i * .628) * .8, .07, .11, .07);
  for (const d of [-1.3, 1.3]) {
    add(cube, snow, 10.5 + d, .5, 5.4, 2, 1, .9); add(cube, d < 0 ? VERT : ORANGE, 10.5 + d, 2.15, 5.4, 2.3, .14, 1.3);
    for (const e of [-.95, .95]) add(cyl, iron, 10.5 + d + e, 1.55, 5, .045, 1.15, .045);
    for (let i = 0; i < 5; i++) add(sphere, [0xf6c31c, 0xff7eb3, 0x5ce08a, 0x48c2f6, 0xff7a59][i], 10.5 + d - .7 + i * .35, 1.12, 5.55, .14, .14, .14);
  }
  add(cube, snow, -11, 1.2, 4.6, 3.6, 2.4, 1.6); add(cube, MENTHE, -11, 2.48, 4.6, 3.8, .2, 1.9); add(cube, verre, -11, 1.1, 5.42, 2.6, 1.5, .05);
  enseigne(nom('atelier'), -11, 2.95, 5.45, 2.6); enseigne(nom('marche'), 10.5, 2.75, 5.45, 2.6);
  add(cube, snow, 13.6, 1.2, -2.6, 2, 2.4, 2); add(cube, ROSE, 13.6, 2.45, -2.6, 2.2, .2, 2.2); add(cube, verre, 12.58, 1.1, -2.6, .05, 1.6, 1.4);
  for (let i = 0; i < 6; i++) { add(cyl, stone, 12.3, .2, -3.4 + i * .34, .12, .4, .12); add(sphere, [0xff7eb3, 0xffd23f, 0xc77dff][i % 3], 12.3, .5, -3.4 + i * .34, .15, .15, .15); }

  for (const s of [-1, 1]) {
    tree(add, s * 10.5, -6); tree(add, s * 14.5, 3); tree(add, s * 5, 10); tree(add, s * 8, 14);
    lamp(s * 8.6, -5.7); lamp(s * 9.5, 3); lamp(s * 6, 9); lamp(s * 16, 12);
    bench(add, s * 4.5, -6); bench(add, s * 9, 8.4); bench(add, s * 3, 13.5);
    for (const z of [-3, 2]) {
      const x = s * 15;
      add(cyl, snow, x, .85, z, .89, .12, .89); add(cyl, iron, x, .42, z, .1, .85, .1);
      for (const a of [-1, 1]) { add(cyl, stone, x, .47, z + a * 1.22, .39, .11, .39); add(cyl, iron, x, .23, z + a * 1.22, .08, .46, .08); }
    }
  }
  // le sol : allées en pavés de couleur, pelouses, massifs
  add(cyl, 0xfdeff6, 0, -.022, 4, 3.6, .02, 3.6); add(cyl, 0xe6f6ff, 0, -.018, 4, 2.5, .02, 2.5);
  for (let x = -16; x <= 16; x += .72) add(cube, [0xffd6ec, 0xd6efff, 0xfff0bd, 0xdcf5cf][Math.abs(Math.round(x / .72)) % 4], x, -.02, -5.6, .62, .02, .62);
  for (let z = -4.6; z <= 14; z += .72) for (const x of [0]) if (z < .6 || z > 7.6) add(cube, [0xd6efff, 0xffd6ec, 0xdcf5cf, 0xfff0bd][Math.abs(Math.round(z / .72)) % 4], x, -.02, z, .62, .02, .62);
  add(cyl, 0xc6ecaa, 0, -.026, 13, 6.5, .02, 3.4);
  for (const s of [-1, 1]) add(cyl, 0xd4f1bd, s * 13.5, -.024, 9.5, 3, .02, 4);
  for (const [x, z] of [[-3.4, 7.8], [3.4, 7.8], [-7, 12], [7, 12], [-2.2, 14.4], [2.2, 14.4], [-14, 6.5], [14, 9], [-9, -5], [9, -5]]) fleurs(x, z);
  fixe.poser();

  // Ce que le maire change se voit dans la ville : un groupe par programme.
  const programmes = {};
  function programme(cle, dessiner) {
    const groupe = new T.Group(); groupe.visible = false; scene.add(groupe);
    const l = lot(groupe); dessiner(l.add); programmes[cle] = l.poser();
  }
  programme('fetes', a => {
    const couleurs = [0xff23a8, 0xffd23f, 0x48c2f6, 0x5ce08a];
    for (const s of [-1, 1]) {
      a(cyl, iron, s * 4, 1.8, 7.5, .05, 3.6, .05);
      for (let i = 0; i < 12; i++) a(sphere, couleurs[i % 4], s * 4 * (1 - i / 12), 3.5 - Math.sin(Math.PI * i / 24) * .7, 7.5, .13, .17, .13);
    }
  });
  programme('parc', a => { for (const [x, z] of [[-3, 14.5], [3, 14.5], [-12, 11], [12, 11], [-3.5, -7.4], [3.5, -7.4], [-13, 0], [13, 9]]) tree(a, x, z); });
  programme('sport', a => { for (let i = 0; i < 9; i++) { a(cyl, iron, -9.4 + i * 1.1, .8, 3.3, .025, 1.6, .025); a(cube, i % 2 ? 0xff23a8 : 0x48c2f6, -9.2 + i * 1.1, 1.42, 3.3, .38, .3, .03); } });
  programme('livres', a => {
    for (const x of [6, 8]) { a(cube, snow, x, .9, -5.4, 1.6, 1.8, .5); for (let e = 0; e < 3; e++) for (let i = 0; i < 7; i++) a(cube, [0xff7a59, 0x8b7bff, 0x35c9e0, 0xffd23f][(i + e) % 4], x - .66 + i * .22, .35 + e * .55, -5.12, .15, .4, .04); }
  });
  programme('marche', a => { for (const x of [3.6, 6.2]) { a(cube, snow, x, .5, 9, 1.9, 1, .9); a(cube, stone, x, 2, 9, 2.2, .13, 1.3); for (const e of [-.9, .9]) a(cyl, iron, x + e, 1.5, 8.6, .045, 1.1, .045); } });
  programme('calme', a => { for (const [x, z] of [[-3, 9.5], [3, 9.5], [-13.5, -5], [13.5, 8]]) bench(a, x, z); });

  // ── l'île : herbe claire, plage, falaise, puis la mer ──
  const contour = marge => {
    const s = new T.Shape();
    for (let i = 0; i <= 160; i++) { const [x, z] = ile.point(i / 160 * Math.PI * 2, marge); i ? s.lineTo(x, -z) : s.moveTo(x, -z); }
    return s;
  };
  const terre = (marge, y, c, epais = 0) => {
    const g = epais ? new T.ExtrudeGeometry(contour(marge), { depth:epais, bevelEnabled:false }) : new T.ShapeGeometry(contour(marge));
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color:c, roughness:.95 }));
    m.rotation.x = -Math.PI / 2; m.position.y = y - epais; scene.add(m); return m;
  };
  terre(0, -.04, 0xf7fbf2);                  // le sol de la ville, presque blanc
  terre(1.6, -.075, 0xffe9b8, .55);          // la plage
  const ecume = terre(2.5, -.6, 0xffffff), fond = terre(5, -.66, 0x9fe8f4);
  const eau = document.createElement('canvas'); eau.width = eau.height = 256;
  const e = eau.getContext('2d'); e.fillStyle = '#62d0ef'; e.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { e.fillStyle = ['#7bdcf4', '#8fe4f7', '#55c5e8', '#ffffff'][i % 4]; e.fillRect(Math.floor(Math.abs(Math.sin(i * 12.9)) * 31) * 8, Math.floor(Math.abs(Math.sin(i * 7.3)) * 31) * 8, i % 4 === 3 ? 8 : 24, 8); }
  const vagues = new T.CanvasTexture(eau); vagues.colorSpace = T.SRGBColorSpace; vagues.wrapS = vagues.wrapT = T.RepeatWrapping;
  vagues.repeat.set(28, 28); vagues.magFilter = T.NearestFilter;
  const mer = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshStandardMaterial({ map:vagues, roughness:.6 }));
  mer.rotation.x = -Math.PI / 2; mer.position.y = -.72; scene.add(mer);

  const autour = lot();
  for (const n of ile.nature) {
    if (n.k === 'arbre') tree(autour.add, n.x, n.z);
    else if (n.k === 'rocher') { autour.add(boule, stone, n.x, .25 * n.e, n.z, .8 * n.e, .55 * n.e, .7 * n.e); autour.add(boule, iron, n.x + .7, .12, n.z + .3, .34, .26, .34); }
    else if (n.k === 'fleurs') { autour.add(cyl, 0x9ad96a, n.x, 0, n.z, 1.1 * n.e, .05, .8 * n.e); for (let i = 0; i < 9; i++) autour.add(boule, [ROSE, JAUNE, VIOLET][i % 3], n.x + Math.cos(i * 2.4) * .8 * Math.sqrt(i / 9), .18, n.z + Math.sin(i * 2.4) * .55 * Math.sqrt(i / 9), .09, .09, .09); }
    else {
      autour.add(cyl, BOIS, n.x, 1.1 * n.e, n.z, .12, 2.2 * n.e, .12);
      for (let i = 0; i < 6; i++) autour.add(sphere, i % 2 ? 0x45c06a : 0x63d27c, n.x + Math.cos(i * 1.05) * .6, 2.2 * n.e - .08, n.z + Math.sin(i * 1.05) * .6, .72, .09, .24, -i * 1.05);
      autour.add(boule, ORANGE, n.x, 2.05 * n.e, n.z, .17, .17, .17);
    }
  }
  for (const i of ile.ilots) {
    autour.add(cyl, 0xffe9b8, i.x, -.62, i.z, i.t, .28, i.t * .8); autour.add(cyl, 0x9ad96a, i.x, -.44, i.z, i.t * .65, .12, i.t * .5);
    autour.add(cone, 0x35b37a, i.x, .45, i.z, i.t * .25, 1.5, i.t * .25);
  }
  // le ponton et sa barque
  const [px, pz] = ile.point(ile.ponton, 1.4), q = -ile.ponton + Math.PI / 2;
  const ex = Math.cos(ile.ponton), ez = Math.sin(ile.ponton);
  for (let i = 0; i < 9; i++) {
    autour.add(cube, BOIS, px + ex * i * .62, -.12, pz + ez * i * .62, 1.7, .12, .54, q);
    if (i % 4 === 2) for (const c of [-.8, .8]) autour.add(cyl, 0x8a5a3c, px + ex * i * .62 - ez * c, -.25, pz + ez * i * .62 + ex * c, .09, .8, .09);
  }
  autour.add(sphere, ROSE, px + ex * 4.4 - ez * 1.9, -.52, pz + ez * 4.4 + ex * 1.9, .62, .34, 1.35, q);
  autour.add(cube, snow, px + ex * 4.4 - ez * 1.9, -.2, pz + ez * 4.4 + ex * 1.9, .7, .1, .5, q);
  autour.poser();

  const sol = new T.Mesh(new T.PlaneGeometry(180, 180), new T.ShadowMaterial({ opacity:.13 }));
  sol.rotation.x = -Math.PI / 2; sol.position.y = -.025; sol.receiveShadow = true; scene.add(sol);
  // halos et flaques de lumière sous chaque lampadaire, invisibles le jour
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, '#fff3cfff'); d.addColorStop(.25, '#ffd98a99'); d.addColorStop(1, '#ffb44a00');
  g.fillStyle = d; g.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const options = { map, transparent:true, depthWrite:false, blending:T.AdditiveBlending, opacity:0, fog:false };
  const halo = new T.SpriteMaterial(options), flaque = new T.MeshBasicMaterial(options), rond = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (const [x, z] of lampes) {
    const s = new T.Sprite(halo); s.position.set(x, 3.23, z); s.scale.set(2.6, 2.6, 1); scene.add(s);
    const f = new T.Mesh(rond, flaque); f.position.set(x, .006, z); f.scale.set(8, 1, 8); scene.add(f);
  }
  return {
    lampes,
    vivre(temps) { vagues.offset.set((temps * .006) % 1, Math.sin(temps * .5) * .004); ecume.scale.setScalar(1 + .006 * Math.sin(temps * 1.4)); fond.position.y = -.66; },
    programme:cle => { for (const [k, g] of Object.entries(programmes)) g.visible = k === cle; },
    nuit(k) { halo.opacity = .95 * k; flaque.opacity = .6 * k; halo.visible = flaque.visible = k > .01; for (const [m, force] of brillants) m.emissiveIntensity = force * k; },
  };
}
