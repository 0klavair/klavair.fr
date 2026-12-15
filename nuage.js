// Le badge en nuage de points : sa vraie géométrie (img/nuage/<forme>.json, sortie de la CAO), vue par la même
// caméra que les photos. Elle donne le nuage qu'on voit quand on le tourne, et la place exacte de chaque pièce.
'use strict';
const Nuage = (() => {
  const FOCALE = 105 / 36;  // objectif et capteur de render/blender_pipeline/studio.py
  const PARTIES = ['coque', 'anneau', 'verre', 'ecran', 'pcb', 'puce', 'batterie', 'nappe'];
  const formes = new Map();

  const octets = texte => Uint8Array.from(atob(texte), c => c.charCodeAt(0)).buffer;
  function charger(forme) {
    if (!formes.has(forme)) {
      formes.set(forme, null);
      fetch(`img/nuage/${forme}.json`).then(r => r.json()).then(j => {
        const n = Object.values(j.parts).reduce((s, p) => s + new Int16Array(octets(p.p)).length / 3, 0);
        const points = new Float32Array(n * 3), normales = new Float32Array(n * 3), partie = new Float32Array(n), ou = {};
        let k = 0;
        for (const [nom, p] of Object.entries(j.parts)) {
          const xyz = new Int16Array(octets(p.p)), dir = new Int8Array(octets(p.n));
          ou[nom] = [k, k + xyz.length / 3];
          for (let i = 0; i < xyz.length; i++) { points[k * 3 + i] = xyz[i] / 50; normales[k * 3 + i] = dir[i] / 127; }
          partie.fill(PARTIES.indexOf(nom), k, k + xyz.length / 3);
          k += xyz.length / 3;
        }
        formes.set(forme, { dist:j.dist, ecran:j.ecran, points, normales, partie, ou, n });
      }).catch(() => formes.delete(forme));
    }
    return formes.get(forme);
  }

  // la caméra des rendus : az tourne autour de lui, haut monte (degrés)
  function camera(dist, az, haut) {
    const a = az * Math.PI / 180, e = haut * Math.PI / 180;
    const C = [dist * Math.sin(a) * Math.cos(e), -dist * Math.cos(a) * Math.cos(e), dist * Math.sin(e)];
    const F = C.map(v => -v / dist), R = [F[1], -F[0], 0].map(v => v / Math.hypot(F[0], F[1]));
    const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    return { C, F, R, U };
  }
  // point -> place dans l'image carrée du rendu, de 0 à 1
  function projeter({ C, F, R, U }, x, y, z) {
    const vx = x - C[0], vy = y - C[1], vz = z - C[2], p = vx * F[0] + vy * F[1] + vz * F[2];
    return [.5 + (vx * R[0] + vy * R[1] + vz * R[2]) / p * FOCALE, .5 - (vx * U[0] + vy * U[1] + vz * U[2]) / p * FOCALE];
  }
  const boite = () => [1e9, 1e9, -1e9, -1e9];
  const ajouter = (b, [u, v]) => { b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u); b[3] = Math.max(b[3], v); };

  // les rectangles des pièces sous cet angle, dans l'image carrée ; absents : pas visibles d'ici
  const memo = new Map();
  function pieces(forme, az, haut, choix, transparent) {
    const cle = `${forme}|${az.toFixed(1)}|${haut.toFixed(1)}|${choix.ecart}|${choix.haut}|${!!transparent}`;
    if (memo.has(cle)) return memo.get(cle);
    const r = mesurer(forme, az, haut, choix, transparent);
    if (r) { memo.set(cle, r); if (memo.size > 400) memo.delete(memo.keys().next().value); }
    return r;
  }
  function mesurer(forme, az, haut, choix, transparent) {
    const d = charger(forme);
    if (!d) return null;
    const cam = camera(d.dist, az, haut), r = {};
    const tour = (nom, ...noms) => {
      const b = boite();
      for (const n of noms) {
        const [de, a] = d.ou[n] ?? [0, 0];
        for (let i = de; i < a; i += 2) ajouter(b, projeter(cam, d.points[i * 3], d.points[i * 3 + 1], d.points[i * 3 + 2]));
      }
      if (b[2] > b[0]) r[nom] = b;
    };
    tour('badge', 'coque', 'anneau');
    tour('anneau', 'anneau');
    tour('coque', 'coque');
    if (transparent) { tour('carte', 'pcb'); tour('puce', 'puce'); tour('batterie', 'batterie'); }
    const { c, r:rayon } = d.ecran;
    const deFace = (c[1] - cam.C[1]) / Math.hypot(cam.C[0] - c[0], cam.C[1] - c[1], cam.C[2] - c[2]);  // 1 : pile en face, 0 : de profil
    if (deFace < .42) return r;  // vu de trop biais, ou de dos : ni écran, ni yeux, ni micro
    const fond = d.ou.ecran ? d.points[d.ou.ecran[0] * 3 + 1] : c[1];  // la dalle, 7 mm derrière la face du verre : c'est là que sont les points
    const rectangle = (nom, x0, x1, z0, z1) => {
      const b = boite();
      for (const x of [x0, x1]) for (const z of [z0, z1]) ajouter(b, projeter(cam, c[0] + x, fond, c[2] + z));
      r[nom] = b;
    };
    const rond = boite();
    for (let i = 0; i < 32; i++) ajouter(rond, projeter(cam, c[0] + rayon * Math.cos(i / 5.093), fond, c[2] + rayon * Math.sin(i / 5.093)));
    r.ecran = rond;
    const D = rayon * 2, large = D * (.18 * choix.ecart / 100 + .11), hautes = D * .17 * Math.max(.7, choix.haut / 100);
    rectangle('yeux', -large, large, -hautes, hautes);
    rectangle('micro', -D * .2, D * .2, -rayon - D * .13, -rayon - D * .015);
    return r;
  }

  // où se trouve l'image carrée du rendu quand l'élément à l'écran montre une photo recadrée au plus juste
  function carre(forme, az, haut, rect, entiere) {
    if (entiere) return { x:rect.left, y:rect.top, w:rect.width, h:rect.height };
    const b = pieces(forme, az, haut, { ecart:100, haut:100 }, false)?.badge;
    if (!b) return null;
    const demi = Math.max(.5 - b[0], b[2] - .5), w = rect.width / (demi * 2), h = rect.height / (b[3] - b[1]);
    return { x:rect.left - (.5 - demi) * w, y:rect.top - b[1] * h, w, h };
  }

  // ---- le dessin : des points doux, éclairés, qui se dispersent quand il tourne vite ----
  const toile = document.createElement('canvas');
  toile.id = 'nuage';
  toile.style.cssText = 'position:absolute; left:0; top:0; width:100%; height:100%; z-index:5; pointer-events:none; display:none;';
  const gl = toile.getContext('webgl', { antialias:false, premultipliedAlpha:true });
  const prog = gl && gl.createProgram();
  const lieu = {}, tampons = {};
  let chargee = '';
  if (gl) {
    for (const [type, code] of [[gl.VERTEX_SHADER, `
      attribute vec3 p, n; attribute float g;
      uniform vec3 C, R, U, F, teintes[8]; uniform vec4 cadre; uniform vec2 fen; uniform vec3 iris;
      uniform float dist, temps, eparpille, taille, force, balai, travers; uniform vec4 oeil;
      varying vec4 couleur;
      void main(){
        float h = fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        vec3 q = p + n * eparpille * (h - .35) * 7.
               + vec3(sin(temps * 2.3 + h * 40.), cos(temps * 1.9 + h * 23.), sin(temps * 2.7 + h * 11.)) * eparpille * 1.4;
        vec3 v = q - C; float z = dot(v, F);
        vec2 s = vec2(dot(v, R), dot(v, U)) / z * ${FOCALE.toFixed(5)};
        vec2 px = cadre.xy + vec2(.5 + s.x, .5 - s.y) * cadre.zw;
        gl_Position = vec4(px.x / fen.x * 2. - 1., 1. - px.y / fen.y * 2., (z - dist) / 120., 1.);
        int k = int(g + .5);
        vec3 base = teintes[0];
        for (int i = 0; i < 8; i++) if (i == k) base = teintes[i];
        if (k == 3) {  // les yeux, dans l'écran
          vec2 e = vec2(abs(p.x - oeil.x) - oeil.z, p.z - oeil.y);
          if (abs(e.x) < oeil.z * .42 && abs(e.y) < oeil.w) base = iris;
        }
        vec3 N = normalize(n), V = normalize(C - q);
        if (dot(N, V) < 0.) N = -N;
        vec3 L = normalize(vec3(-.45, -.75, .62));
        float lumiere = .5 + .62 * max(dot(N, L), 0.), eclat = pow(max(dot(reflect(-L, N), V), 0.), 24.);
        float raie = exp(-pow((p.z - balai) / 2.4, 2.));                       // le balayage, au repos
        float a = max(force, raie * .85);
        if (k == 2) a *= .2;
        if (k >= 4) a *= travers;
        couleur = vec4(mix(base * lumiere + eclat * .55, vec3(0., .72, 1.), raie * (1. - force)), a);
        gl_PointSize = taille * (.65 + .9 * h) * (1. + eparpille * .5);
      }`], [gl.FRAGMENT_SHADER, `precision mediump float; varying vec4 couleur;
      void main(){
        vec2 d = gl_PointCoord * 2. - 1.;
        float a = couleur.a * exp(-dot(d, d) * 2.6);
        if (a < .03) discard;
        gl_FragColor = vec4(couleur.rgb * a, a);
      }`]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);
    for (const nom of ['p', 'n', 'g']) { lieu[nom] = gl.getAttribLocation(prog, nom); tampons[nom] = gl.createBuffer(); gl.enableVertexAttribArray(lieu[nom]); }
    for (const nom of ['C', 'R', 'U', 'F', 'teintes', 'cadre', 'fen', 'iris', 'dist', 'temps', 'eparpille', 'taille', 'force', 'balai', 'travers', 'oeil'])
      lieu[nom] = gl.getUniformLocation(prog, nom === 'teintes' ? 'teintes[0]' : nom);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  const rgb = hexa => [1, 3, 5].map(i => parseInt(hexa.slice(i, i + 2), 16) / 255);
  const PEAUX = { chrome:'#a9b0bc', noir:'#2b2c33', laiton:'#c89a3e', jaune:'#f2b705', lilas:'#8f7ad6', cristal:'#6fc4e8' };

  // options : { az, haut, carre, force (0..1), eparpille, balai (mm), peau, choix, temps }
  function dessiner(forme, o) {
    const d = charger(forme);
    if (!gl || !d || !o.carre) return cacher();
    const net = Math.min(devicePixelRatio || 1, 1.6), W = Math.round(toile.clientWidth * net), H = Math.round(toile.clientHeight * net);
    toile.style.display = 'block';
    if (W && (toile.width !== W || toile.height !== H)) { toile.width = W; toile.height = H; }
    if (chargee !== forme) {
      chargee = forme;
      for (const [nom, donnees, taille] of [['p', d.points, 3], ['n', d.normales, 3], ['g', d.partie, 1]]) {
        gl.bindBuffer(gl.ARRAY_BUFFER, tampons[nom]);
        gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW);
        gl.vertexAttribPointer(lieu[nom], taille, gl.FLOAT, false, 0, 0);
      }
    }
    const cam = camera(d.dist, o.az, o.haut), cristal = o.peau === 'cristal', D = d.ecran.r * 2;
    gl.viewport(0, 0, toile.width, toile.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (cristal) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);  // transparent : on voit tout au travers
    for (const [nom, v] of Object.entries({ C:cam.C, R:cam.R, U:cam.U, F:cam.F })) gl.uniform3fv(lieu[nom], v);
    gl.uniform3fv(lieu.teintes, [PEAUX[o.peau] ?? PEAUX.chrome, '#b9bdc6', '#9fd8f2', o.choix.couleur, '#e59a1a', '#5b5f6b', '#9aa0aa', '#d9791b'].flatMap(rgb));
    gl.uniform3fv(lieu.iris, rgb(o.choix.iris));
    gl.uniform4f(lieu.oeil, d.ecran.c[0], d.ecran.c[2], D * .18 * o.choix.ecart / 100, D * .12 * o.choix.haut / 100);
    const ici = toile.getBoundingClientRect();
    gl.uniform4f(lieu.cadre, (o.carre.x - ici.left) * net, (o.carre.y - ici.top) * net, o.carre.w * net, o.carre.h * net);
    gl.uniform2f(lieu.fen, toile.width, toile.height);
    gl.uniform1f(lieu.dist, d.dist);
    gl.uniform1f(lieu.temps, o.temps);
    gl.uniform1f(lieu.eparpille, o.eparpille);
    gl.uniform1f(lieu.taille, Math.max(2.5, o.carre.h * net / 150));
    gl.uniform1f(lieu.force, o.force);
    gl.uniform1f(lieu.balai, o.balai);
    gl.uniform1f(lieu.travers, cristal ? 1 : 0);
    gl.drawArrays(gl.POINTS, 0, d.n);
  }
  const cacher = () => { toile.style.display = 'none'; };

  return { installer:scene => scene.appendChild(toile), charger, pieces, carre, dessiner, cacher };
})();
