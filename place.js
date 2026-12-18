// La ville à l'écran : caméra, habitants photographiés (rendus Blender), gestes, panneaux.
import * as T from './three.module.js';
import { ville, LIEUX, PORTES } from './ville.js';
import * as J from './jeu.js';
import { charger, t, LANGUES, code } from './langue.js';
import { gerbe, materialiser } from './pixels.js';
import { commandes } from './commandes.js';
import { ile } from './ile.js';
import * as B from './batiments.js';
import * as P from './partage.js';
import { aventure } from './aventure.js';
import { combat } from './combat.js';
import * as A from './actions.js';

const $ = s => document.querySelector(s), canvas = $('canvas'), V = T.Vector3;
const rnd = a => a[Math.floor(Math.random() * a.length)], clamp = (v, l, h) => Math.max(l, Math.min(h, v));
const HAUT = 1.65;  // hauteur d'un badge dans la ville, anneau compris

await charger(new URLSearchParams(location.search).get('langue'));
await document.fonts.load('900 54px Interphases').catch(() => {});

// ── la partie ───────────────────────────────────────────────────────────────
const aujourdhui = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const nouvelleGraine = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
function maPartie() {
  try { const e = JSON.parse(localStorage.getItem('badgeville')); if (e?.version === 2) return e; } catch { /* partie illisible : on repart */ }
  return J.creer(nouvelleGraine(), aujourdhui());
}
// en visite chez quelqu'un (lien #v=… ou ?village=…), rien n'est enregistré
let chez = null;
try {
  if (location.hash.startsWith('#v=')) chez = await P.decoder(location.hash);
  else if (new URLSearchParams(location.search).has('village')) chez = await P.villeDuReseau(new URLSearchParams(location.search).get('village'));
} catch { /* lien abîmé : on reste chez soi */ }
const etat = chez ? P.visite(chez) : maPartie();
let absence = 0;
if (!chez) {
  let mine = [];
  try { mine = await Habitants.lire(); } catch { /* navigation privée sans stockage */ }
  J.accueillir(etat, mine);
  absence = J.avancer(etat, aujourdhui());
}
const sauver = () => { if (!chez) try { localStorage.setItem('badgeville', JSON.stringify(etat)); } catch { /* stockage plein */ } };
sauver();

// l'heure de la ville : part de l'heure réelle, puis une heure toutes les 45 s (la nuit passe plus vite)
let heure = new Date().getHours() + new Date().getMinutes() / 60;
if (heure < 7 || heure > 21) heure = 9;

// ── la scène ────────────────────────────────────────────────────────────────
const renderer = new T.WebGLRenderer({ canvas, antialias:true });
const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .5, 420);
const blanc = new T.Color(0xffffff), crepuscule = new T.Color(0xffc9b0), soir = new T.Color(0x232a55), chaud = new T.Color(1, .66, .28);
scene.background = blanc.clone(); scene.fog = new T.Fog(0xffffff, 85, 260);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
const ciel = new T.HemisphereLight(0xffffff, 0xd4d7e2, 1.75), sun = new T.DirectionalLight(0xfffaf0, 1.6);
sun.position.set(-14, 28, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .035;
Object.assign(sun.shadow.camera, { left:-26, right:26, top:26, bottom:-26, near:1, far:75 }); sun.shadow.camera.updateProjectionMatrix();
scene.add(ciel, sun);
const terre = ile(etat.graine);
// les boutiques changent de place d'une île à l'autre
{ const places = [-13, -7, 7, 13]; terre.commerces.forEach((c, i) => LIEUX[c] = [[-7, -13, 7, 13][i], -7]); }
const decor = ville(scene, cle => t('lieu.' + cle), terre);
const quartier = B.quartiers(scene, cle => t('lieu.' + cle)), batiments = B.lister(terre);
let dedans = null;   // { bat, etage, groupe, qui } quand on est à l'intérieur
decor.programme(etat.maire?.programme);

const target = new V(), but = new V();
const BAS = .1, HAUTE = 1.47;  // de presque au ras du sol à presque à la verticale
let yaw = .12, tilt = .62, zoom = 1, distance = 40, dirty = true;
function cameraPose() {
  dirty = true;
  camera.position.set(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)).multiplyScalar(distance / zoom).add(target);
  camera.lookAt(target); camera.updateMatrixWorld();
}
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, Math.min(innerWidth, innerHeight) < 700 ? 2.5 : 1.75)); renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  // sur un téléphone tenu droit on montre le cœur de la place, et on glisse pour voir le reste
  distance = innerHeight < 520 ? 30 : clamp(40 / Math.max(.75, camera.aspect), 27, 46);
  // le panneau ouvert ne doit pas cacher celui qu'on regarde : on décale l'image, pas le monde
  decaler(); cameraPose();
}
resize(); addEventListener('resize', resize);
function decaler() {
  const f = document.querySelector('#feuille'), w = innerWidth, h = innerHeight;
  if (!f || f.hidden) camera.clearViewOffset();
  else {
    const r = f.parentElement.getBoundingClientRect();
    if (r.width > w * .8) camera.setViewOffset(w, h, 0, r.height / 2, w, h);
    else camera.setViewOffset(w, h, r.width / 2, 0, w, h);
  }
}
const right = () => new V().setFromMatrixColumn(camera.matrixWorld, 0), up = () => new V().setFromMatrixColumn(camera.matrixWorld, 1);
const profondeur = p => -p.clone().applyMatrix4(camera.matrixWorldInverse).z;
const unit = p => innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360) * profondeur(p));  // pixels CSS par unité

// ── terrain de foot, échiquier ──────────────────────────────────────────────
function solid(parent, geom, color, x, y, z) {
  const m = new T.Mesh(geom, new T.MeshStandardMaterial({ color, roughness:.48 })); m.position.set(x, y, z); parent.add(m); return m;
}
function ink(size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; return map;
}
const shade = ink(128, x => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#0e12248c'); g.addColorStop(.45, '#23243538'); g.addColorStop(1, '#34344800');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
});
const flat = new T.PlaneGeometry(1, 1);
function floor(map, w, h, x, z) {
  const m = new T.Mesh(flat, new T.MeshBasicMaterial({ map, transparent:true, depthWrite:false }));
  m.rotation.x = -Math.PI / 2; m.scale.set(w, h, 1); m.position.set(x, 0, z); m.renderOrder = -2; scene.add(m); return m;
}
floor(ink(1024, x => {
  x.strokeStyle = '#c2c5c9'; x.lineWidth = 5; x.strokeRect(54, 48, 916, 928);
  x.beginPath(); x.moveTo(512, 48); x.lineTo(512, 976); x.stroke();
  x.scale(1, 1.45); x.beginPath(); x.arc(512, 353, 115, 0, 7); x.stroke();
  for (const a of [54, 818]) x.strokeRect(a, 212, 152, 282);
}), 8.8, 6, -5, 0);
for (const a of [-8.92, -1.08]) {
  for (const z of [-1, 1]) solid(scene, new T.CylinderGeometry(.038, .038, 1.16), 0xb2b5b8, a, .58, z);
  solid(scene, new T.BoxGeometry(.08, .08, 2.06), 0xb2b5b8, a, 1.16, 0);
}
const ball = solid(scene, new T.SphereGeometry(.235, 32, 24), 0xffffff, -5, .24, 0);
const ico = new T.IcosahedronGeometry(1).attributes.position;
for (let i = 0; i < ico.count; i++) {
  const n = new V().fromBufferAttribute(ico, i);
  const patch = solid(ball, new T.CircleGeometry(.098, 5), 0x111111, 0, 0, 0); patch.position.copy(n).multiplyScalar(.223); patch.lookAt(n);
}
const ballShadow = floor(shade, .85, .66, -5, 0);
const board = new T.Group(); scene.add(board); board.position.set(5, 0, 0);
floor(shade, 7, 6, 5.2, .1);
solid(board, new T.BoxGeometry(3.98, .17, 3.98), 0x28272a, 0, .09, 0);
const sq = i => [(i % 8 - 3.5) * .47, (Math.floor(i / 8) - 3.5) * .47];
const initial = 'rnbqkbnrpppppppp                                PPPPPPPPRNBQKBNR';
const pieces = [];
for (let i = 0; i < 64; i++) {
  const [a, b] = sq(i);
  solid(board, new T.BoxGeometry(.47, .02, .47), (i + Math.floor(i / 8)) % 2 ? 0x565960 : 0xeeeeec, a, .18, b);
  if (initial[i] === ' ') continue;
  const group = new T.Group(), kind = initial[i].toLowerCase(), c = i < 16 ? 0x222326 : 0xfff8ea;
  const h = ({ k:.65, q:.58, b:.5, n:.43, r:.38, p:.3 })[kind];
  const profile = [[0, 0], [.155, 0], [.157, .045], [.11, .082], [.064, h * .6], [.103, h * .78], [.065, h * .83], [0, h]].map(v => new T.Vector2(...v));
  solid(group, new T.LatheGeometry(profile, 18), c, 0, 0, 0);
  if (kind === 'r') solid(group, new T.CylinderGeometry(.124, .1, .11), c, 0, h, 0);
  else if (kind === 'n') solid(group, new T.BoxGeometry(.13, .15, .23), c, 0, h, .04).rotation.x = .32;
  else solid(group, new T.SphereGeometry(.092, 14, 10), c, 0, h, 0);
  if (kind === 'k') { solid(group, new T.BoxGeometry(.04, .18, .04), c, 0, h + .14, 0); solid(group, new T.BoxGeometry(.13, .04, .04), c, 0, h + .16, 0); }
  board.add(group); pieces.push({ group, i });
}
const moves = [[52, 36], [12, 28], [62, 45], [1, 18], [61, 25], [8, 16], [25, 32], [6, 21], [51, 43], [5, 26], [50, 42], [11, 19]];
let coup = 0;  // la partie n'avance que si deux badges sont à la table
function jeux(dt, temps) {
  const joueurs = actors.filter(a => a.arrive && a.act.type === 'football');
  ball.visible = ballShadow.visible = true;
  if (joueurs.length > 1) {
    const u = temps / 1.6, k = Math.floor(u), f = u - k;
    const a = joueurs[k % joueurs.length], b = joueurs[(k + 1) % joueurs.length];
    ball.position.lerpVectors(a.pos, b.pos, f); ball.position.y = .24 + .7 * Math.sin(f * Math.PI); ball.position.z += .5; ball.rotation.z = -temps * 4;
  }
  ballShadow.position.set(ball.position.x, .02, ball.position.z);
  if (actors.filter(a => a.arrive && a.act.type === 'echecs').length > 1) coup = (coup + dt / 2.5) % (moves.length + 1);
  for (const p of pieces) {
    let i = p.i;
    for (let j = 0; j < Math.floor(coup); j++) if (i === moves[j]?.[0]) i = moves[j][1];
    const move = moves[Math.floor(coup)], q = move?.[0] === i ? Math.min(1, (coup % 1) * 2.5) : 0;
    const [x, z] = sq(i), [a, b] = sq(q ? move[1] : i);
    p.group.position.set(x + (a - x) * q, .2 + .18 * Math.sin(Math.PI * q), z + (b - z) * q);
  }
}

// ── les habitants : uniquement des photos Blender ───────────────────────────
const json = async (url, defaut) => { try { return await (await fetch(url, { cache:'no-store' })).json(); } catch { return defaut; } };
let catalogue = await json('img/catalogue.json', {});
setInterval(async () => { if (!document.hidden) catalogue = await json('img/catalogue.json', catalogue); }, 45000);
const mesures = await json('img/place/mesures.json', {});
const planches = await json('img/place/planches.json', {});

const packs = new Map(), loader = new T.TextureLoader();
function texture(path, color) {
  if (!packs.has(path)) packs.set(path, loader.loadAsync(path).then(tex => {
    tex.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; return tex;
  }).catch(e => { packs.delete(path); throw e; }));
  return packs.get(path);
}
// hauteurs de caméra disponibles en planches d'orbite pour ce badge (photo ET cartes d'écran)
function hauteursDe(p) {
  const de = s => planches[p.forme + '-' + s] ?? [];
  return de(p.peau).filter(h => de('_uv').includes(h) && de('_off').includes(h));
}
async function preload(a, n) {
  a.pending = n;
  const orbite = hauteursDe(a.p).length > 0 && mesures[a.p.forme];
  const get = skin => texture(`img/place/${a.p.forme}-${skin}-${orbite ? 'o' : ''}${n}.webp`, skin !== '_uv');
  try {
    const [base, uv, off] = await Promise.all([get(a.p.peau), get('_uv'), get('_off')]);
    if (!a.sprite.parent) return;
    a.pack = { n, orbite };
    const neuf = !a.fast.map; a.fast.map = base; a.uniforms.uvMap.value = uv; a.uniforms.offMap.value = off; if (neuf) a.fast.needsUpdate = true;
    const de = s => planches[a.p.forme + '-' + s];
    a.lignes = orbite ? { base:de(a.p.peau), uv:de('_uv'), off:de('_off') } : null;
    dirty = true;
  } catch { a.rate = true; } finally { a.pending = 0; }
}
// t = 1 : une image fixe prise hors d'un clignement. L'humeur se lit dans les yeux.
function ecran(a, regard = { x:0, y:0 }, surpris = false) {
  const x = a.uniforms.screenMap.value.image.getContext('2d');
  x.setTransform(384 / 300, 0, 0, 384 / 300, 0, 0);
  const humeur = surpris ? 1.3 : a.h.humeur < 40 ? .5 : 1;
  Ecrans.DESSINS.perso(x, 1, { perso:{ ...a.p, haut:a.p.haut * humeur }, regard, lisse:{ ...regard } });
  a.uniforms.screenMap.value.needsUpdate = true;
}
// La photo, son écran, et la lumière du moment : teinte du ciel et des lampadaires, reflet qui suit l'angle.
function habiller(material, u) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = 'uniform sampler2D uvMap, offMap, screenMap; uniform vec2 cell, grille, cellUv, grilleUv, cellOff, grilleOff; uniform vec3 teinte; uniform float reflet, gris;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        vec4 photo=texture2D(map,(cell+vMapUv)/grille);
        vec3 corps=photo.rgb*teinte*mix(.84,1.06,smoothstep(.15,.85,vMapUv.y));
        float clair=dot(photo.rgb,vec3(.3,.6,.1));
        float bande=smoothstep(.13,.0,abs(vMapUv.x*.75+vMapUv.y*.45-reflet));
        corps+=bande*clair*clair*.55*(teinte+.25);
        vec3 mask=texture2D(uvMap,(cellUv+vMapUv)/grilleUv).rgb;
        if(mask.b>.05){
          vec3 ecran=texture2D(screenMap,mask.rg/mask.b).rgb;
          vec3 verre=texture2D(offMap,(cellOff+vMapUv)/grilleOff).rgb*teinte;
          corps=mix(corps,verre+ecran*(1.-verre),mask.b);   // l'écran éclaire : la nuit il reste vif
          corps+=bande*.16*mask.b;
        }
        corps=mix(corps,vec3(dot(corps,vec3(.3,.6,.1)))*.92,gris);   // les couleurs aspirées
        diffuseColor*=vec4(corps,photo.a);`);
  };
}
function actor(h) {
  const p = { ...Ecrans.reglage.perso, ...h };
  const sprite = new T.Sprite();
  const shadow = floor(shade, 1.7, 1, 0, 0); scene.add(sprite);
  const porte = PORTES[h.maison % PORTES.length];
  const a = { h, p, sprite, shadow, porte, pos:new V(porte[0], 0, porte[1]), but:new V(), cap:0, angle:0, v:0, dy:0, lift:0, free:0,
    phase:(h.maison * 2.39) % 6.28, arrive:false, act:{ type:'dort', lieu:'maison' } };
  const commun = { screenMap:{ value:ink(384, () => {}) }, teinte:{ value:new T.Color(1, 1, 1) }, reflet:{ value:.8 }, gris:{ value:0 } };
  const jeuDe = (cols, rows) => ({ uvMap:{ value:vide }, offMap:{ value:vide }, ...commun,
    grille:{ value:new T.Vector2(cols, rows) }, cell:{ value:new T.Vector2() }, grilleUv:{ value:new T.Vector2(cols, rows) }, cellUv:{ value:new T.Vector2() },
    grilleOff:{ value:new T.Vector2(cols, rows) }, cellOff:{ value:new T.Vector2() } });
  a.uniforms = jeuDe(8, 6); a.net = jeuDe(1, 1);
  a.fast = new T.SpriteMaterial({ transparent:true, depthWrite:false });
  a.detail = new T.SpriteMaterial({ transparent:true, depthWrite:false });
  habiller(a.fast, a.uniforms); habiller(a.detail, a.net);
  sprite.material = a.fast; sprite.visible = false;
  ecran(a); preload(a, 80);
  return a;
}

// angle de la caméra vu depuis le badge, dans le repère du badge (0 = de face)
function visee(a) {
  const d = camera.position.clone().sub(a.sprite.position);
  return { az:((Math.atan2(d.x, d.z) - a.cap - (a.capPlus ?? 0)) * 180 / Math.PI % 360 + 540) % 360 - 180,
           el:Math.atan2(d.y, Math.hypot(d.x, d.z)) * 180 / Math.PI };
}
const proche = (liste, v) => liste.reduce((m, x) => Math.abs(x - v) < Math.abs(m - v) ? x : m);
function cadrer(a) {
  const { az, el } = visee(a), m = mesures[a.p.forme];
  if (a.pack?.orbite) {
    const col = (Math.round((az + 180) / 15) + 24) % 24, ligne = proche(a.lignes.base, el);
    for (const [k, cell, grille] of [['base', 'cell', 'grille'], ['uv', 'cellUv', 'grilleUv'], ['off', 'cellOff', 'grilleOff']]) {
      const rows = a.lignes[k];
      a.uniforms[grille].value.set(24, rows.length);
      a.uniforms[cell].value.set(col, rows.length - 1 - Math.max(0, rows.indexOf(ligne)));
    }
    const vue = `o${col * 15 - 180}_${ligne}`;
    a.want = catalogue[a.p.forme]?.[a.p.peau]?.includes(vue) ? vue : null;
    a.cadre = m.cadre * HAUT / m.haut;  // la photo entière : le badge reste au même endroit à tous les angles
  } else if (a.pack) {  // en attendant les rendus d'orbite : l'ancien tour, à une seule hauteur
    const i = (Math.round(az / 8) + 45) % 45;
    for (const [cell, grille] of [['cell', 'grille'], ['cellUv', 'grilleUv'], ['cellOff', 'grilleOff']]) {
      a.uniforms[grille].value.set(8, 6); a.uniforms[cell].value.set(i % 8, 5 - Math.floor(i / 8));
    }
    a.want = null; a.cadre = HAUT / (1 - 4 / a.pack.n);
  }
}
// De près : la photo entière, en pleine définition, chargée directement (aucune réduction, même sur téléphone).
const vide = new T.DataTexture(new Uint8Array(4), 1, 1); vide.needsUpdate = true;
const photos = new Map();
function pleine(path, couleur) {
  let p = photos.get(path);
  if (p) { photos.delete(path); photos.set(path, p); return p; }   // la dernière vue reste en tête
  p = loader.loadAsync(path).then(tex => {
    tex.colorSpace = couleur ? T.SRGBColorSpace : T.NoColorSpace;
    tex.anisotropy = 4; if (!couleur) { tex.generateMipmaps = false; tex.minFilter = T.LinearFilter; }
    return tex;
  });
  p.catch(() => photos.delete(path)); photos.set(path, p);
  while (photos.size > (innerWidth < 900 ? 36 : 72)) { const [vieux, q] = photos.entries().next().value; photos.delete(vieux); q.then(x => x.dispose(), () => {}); }
  return p;
}
let charges = 0;
async function detailler(a) {
  charges++; a.loading = true;
  const vue = a.want, dossier = `img/${a.p.forme}/`;
  try {
    const cartes = Math.abs(+vue.slice(1).split('_')[0]) <= 90;
    const [photo, uv, off] = await Promise.all([pleine(`${dossier}${a.p.peau}_${vue}.webp`, true),
      cartes ? pleine(`${dossier}_uv_${vue}.webp`, false).catch(() => pleine(`${dossier}_uv_${vue}.png`, false)).catch(() => vide) : vide,
      cartes ? pleine(`${dossier}_off_${vue}.webp`, true).catch(() => vide) : vide]);
    if (!a.sprite.parent || a.want !== vue) return;
    a.net.uvMap.value = off === vide ? vide : uv; a.net.offMap.value = off;
    const neuf = !a.detail.map; a.detail.map = photo; if (neuf) a.detail.needsUpdate = true;
    a.current = vue;
  } catch { a.rates = vue; } finally { charges--; a.loading = false; }
}

// ── où va chacun ────────────────────────────────────────────────────────────
let actors = [], filtre = +(localStorage.getItem('place-filtre') ?? 0), rassemblement = false, choisi = null, drag = null;
function peupler() {
  for (const a of actors) { scene.remove(a.sprite, a.shadow); a.detail.dispose(); a.uniforms.screenMap.value.dispose(); a.fast.dispose(); a.shadow.material.dispose(); }
  actors = etat.habitants.filter(h => filtre === 1 ? h.moi : filtre === 2 ? !h.moi : true).map(actor);
  orienter(true);
}
function orienter(tout = false) {
  const places = {};
  actors.forEach((a, i) => {
    a.act = J.activite(etat, a.h, heure);
    if (rassemblement) {
      const cols = Math.max(3, Math.ceil(Math.sqrt(actors.length * camera.aspect * 1.1))), rows = Math.ceil(actors.length / cols);
      a.but.set((i % cols - (cols - 1) / 2) * 2.1, 0, (Math.floor(i / cols) - (rows - 1) / 2) * 3 + 2);
    } else if (a.act.lieu === 'maison') a.but.set(a.porte[0], 0, a.porte[1]);
    else {
      // autour du lieu, en anneaux : personne ne se marche dessus
      const k = places[a.act.lieu] = (places[a.act.lieu] ?? -1) + 1, [x, z] = LIEUX[a.act.lieu];
      const terrain = a.act.lieu === 'football', table = a.act.lieu === 'echecs';
      const r = table ? 2.9 + Math.floor(k / 6) * 1.3 : terrain ? 1.6 + (k % 3) * 1.1 : .2 + Math.sqrt(k) * 1.35;
      const q = table ? Math.PI * (k % 2) + (Math.floor(k / 2) % 3 - 1) * .55 : k * 2.4 + 1.2;
      a.but.set(x + Math.cos(q) * r, 0, z + Math.sin(q) * r * (terrain ? .8 : 1) + (a.act.lieu === 'fontaine' ? .8 : 0));
    }
    if (tout) { a.pos.copy(a.but); a.arrive = true; }
  });
  if (dedans) asseoir();
  dirty = true;
}
function avancerActeur(a, dt, temps) {
  const dx = a.but.x - a.pos.x, dz = a.but.z - a.pos.z, d = Math.hypot(dx, dz);
  a.arrive = d < .12;
  let cap;
  if (!a.arrive && temps > a.free) {
    const pas = Math.min(d, dt * (guerre?.zombie(a.h.id) ? .5 : 2.6));
    a.pos.x += dx / d * pas; a.pos.z += dz / d * pas;
    cap = Math.atan2(dx, dz); dirty = true;
  } else if (choisi === a || dedans) cap = yaw;                        // seul celui à qui tu parles se tourne vers toi
  else if (rassemblement || a.act.lieu === 'maison') cap = .1;
  else {                                                     // vers les autres ; la caméra peut tourner, eux ne la suivent pas
    const [x, z] = LIEUX[a.act.lieu];
    const vers = Math.atan2(x - a.pos.x, z - a.pos.z);
    cap = Math.atan2(Math.sin(vers) * .6, Math.cos(vers) * .6 + .8) + (a.phase % 2 - 1) * .5;
  }
  const ecart = Math.atan2(Math.sin(cap - a.cap), Math.cos(cap - a.cap));
  if (Math.abs(ecart) > .02) { a.cap += ecart * Math.min(1, dt * 6); dirty = true; }
}

// ── figurants : le Grand Gris et ses sbires, hors de la liste des habitants ──
function figurant(h) {
  const a = actor({ ...h, nom:'', id:'gris' });
  a.fast.rotation = 0;
  return a;
}
function dessiner(a, { taille, y, rot, gris, teinte }) {
  if (!a.pack) return;
  a.sprite.position.set(a.pos.x, HAUT * taille / 2 + y, a.pos.z);
  cadrer(a);
  if (!a.cadre) return;
  a.sprite.visible = a.shadow.visible = true;
  a.sprite.material = a.fast; a.fast.rotation = rot;
  a.sprite.scale.set(a.cadre * taille, a.cadre * taille, 1);
  a.uniforms.gris.value = gris; a.uniforms.teinte.value.setRGB(...teinte);
  a.shadow.position.set(a.pos.x, .014, a.pos.z); a.shadow.scale.set(1.5 * taille, .85 * taille, 1); a.shadow.material.opacity = .8 / (1 + y * .3);
  dirty = true;
}
function cacher(a) { a.sprite.visible = a.shadow.visible = false; }

// ── bulles : ce qu'ils se disent ────────────────────────────────────────────
let prochaine = 0;
const bulle = $('#say');
let parleur = null, finBulle = 0;
function aLEcran(a) { const v = a.sprite.position.clone().project(camera); return v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1; }
function eclat(a, n) {
  const v = a.sprite.position.clone().project(camera);
  gerbe((1 + v.x) * innerWidth / 2, (1 - v.y) * innerHeight / 2, n);
}
function dire(a, texte, temps, duree = 3.4) { parleur = a; finBulle = temps + duree; bulle.textContent = texte; }
function bavarder(temps) {
  if (temps > prochaine) {
    prochaine = temps + 4.5;
    const groupes = {};
    for (const a of actors) if (a.arrive && a.visible && a.act.lieu !== 'maison' && !dedans) (groupes[a.act.lieu] ??= []).push(a);
    const liste = Object.values(groupes).filter(g => g.length > 1);
    if (liste.length && !choisi) {
      const g = rnd(liste), a = rnd(g), b = rnd(g.filter(x => x !== a));
      const quoi = chez ? null : J.rencontrer(etat, a.h, b.h);
      if (quoi) { sauver(); majHud(); if (quoi !== 'dispute') eclat(a, 18); }
      dire(a, quoi ? t(`journal.${quoi}`, { a:a.h.nom, b:b.h.nom, sujet:'@passion.' + a.h.passion }) : t(rnd([`parle.passion.${a.h.passion}`, `parle.salut.${a.h.caractere}`])), temps);
    }
  }
  bulle.hidden = !parleur || temps > finBulle || !parleur.visible || parleur === drag?.a || !aLEcran(parleur);
  if (bulle.hidden) return;
  const v = parleur.sprite.position.clone().project(camera);
  const demi = bulle.offsetWidth / 2 + 8;
  bulle.style.left = clamp((1 + v.x) * innerWidth / 2, demi, innerWidth - demi) + 'px';
  bulle.style.top = Math.max(150, (1 - v.y) * innerHeight / 2 - .95 * unit(parleur.sprite.position)) + 'px';
}

// ── interface ───────────────────────────────────────────────────────────────
const el = (tag, texte, attrs = {}) => { const e = document.createElement(tag); if (texte !== undefined) e.textContent = texte; Object.assign(e, attrs); return e; };
const nomDe = id => id === 'joueur' ? t('ui.moi') : J.trouver(etat, id)?.nom ?? '?';
const feuille = $('#feuille'), contenu = $('#contenu');
let onglet = null;
function majHud() {
  if (etat.parts && Object.keys(etat.parts).length) $('#ecus').title = t('ui.parJour', { n:J.rentrees(etat) });
  $('#jour').textContent = `${t('ui.jour', { n:etat.jour })} · ${String(Math.floor(heure)).padStart(2, '0')}:${String(Math.floor(heure % 1 * 6) * 10).padStart(2, '0')}`;
  $('#ecus').textContent = t('ui.pieces', { n:etat.ecus });
  $('#maire').textContent = etat.maire ? `${t('ui.maire')} : ${nomDe(etat.maire.id)}` : t('ui.sansMaire');
  const reste = etat.missions.filter(m => !m.fait).length;
  $('#pastille').textContent = reste; $('#pastille').hidden = !reste;
}
// les menus s'empilent : un choix dans un menu en fait naître un autre par-dessus, l'ancien reste derrière
let pile = [], courant = null, titreCourant = '', creux = false;
contenu.addEventListener('click', () => { creux = true; setTimeout(() => creux = false, 0); }, true);
function dissoudre() {
  if (feuille.hidden) return;
  const reste = feuille.cloneNode(true);
  const r = feuille.getBoundingClientRect();
  reste.classList.add('fantome'); reste.style.clipPath = '';
  Object.assign(reste.style, { left:r.left + 'px', top:r.top + 'px', width:r.width + 'px', height:r.height + 'px' });
  const toiles = feuille.querySelectorAll('canvas');
  reste.querySelectorAll('canvas').forEach((c, i) => c.getContext('2d').drawImage(toiles[i], 0, 0));
  document.body.append(reste);
  materialiser(reste, { sortie:true, duree:430, fin:() => reste.remove() });
}
function fermer() { dissoudre(); pile = []; courant = null; onglet = null; choisi = null; feuille.hidden = true; decaler(); cameraPose(); document.activeElement?.blur(); document.querySelectorAll('#onglets button').forEach(b => b.setAttribute('aria-pressed', false)); }
function dos() {
  feuille.querySelectorAll('.dos').forEach(e => e.remove());
  pile.slice(-2).reverse().forEach((p, k) => feuille.prepend(el('button', `← ${p.titre}.`, { className:'dos', onclick:() => { pile.splice(pile.length - 1 - k); courant = null; feuille.hidden = true; p.rouvrir(); } })));
}
function ouvrir(nom, ...elements) {
  const nouveau = onglet !== nom || feuille.hidden, rang = [...contenu.querySelectorAll('button, a')].indexOf(document.activeElement);
  if (nouveau && creux && !feuille.hidden && courant) pile.push({ rouvrir:courant, titre:titreCourant });
  else if (nouveau && !creux) pile = [];
  onglet = nom; feuille.hidden = false; feuille.dataset.page = nom; contenu.replaceChildren(...elements);
  titreCourant = (contenu.querySelector('h2')?.textContent || nom).toLowerCase();
  dos(); decaler(); cameraPose();
  const boutons = contenu.querySelectorAll('button, a');
  if (rang >= 0) boutons[Math.min(rang, boutons.length - 1)]?.focus();   // redessiner ne fait pas perdre sa place
  else if (document.body.classList.contains('manette')) boutons[0]?.focus();
  if (nouveau) { contenu.scrollTop = 0; materialiser(feuille); }
  document.querySelectorAll('#onglets button').forEach(b => b.setAttribute('aria-pressed', b.dataset.onglet === nom));
}
addEventListener('pointerdown', e => { if (e.target.closest?.('#onglets button, #contenu button, #contenu a, #etages button, .dos, #haut button')) gerbe(e.clientX, e.clientY, 34); }, true);
const bouton = (texte, action, attrs = {}) => el('button', texte, { onclick:action, ...attrs });
const ligne = (...elements) => { const d = el('div', undefined, { className:'ligne' }); d.append(...elements); return d; };
function jauge(nom, v) {
  const m = el('meter', undefined, { min:0, max:100, value:v });
  return ligne(el('span', nom), m);
}

function allerVers(a) {
  eclat(a, 16); choisi = a; but.copy(a.pos); but.y = .8;
  zoom = Math.max(zoom, distance / (innerWidth < 700 ? 13 : 10)); cameraPose();
}
function profil(a, message) {
  const h = a.h, amis = J.amis(etat, h.id).slice(0, 4).map(x => x.nom).join(', ') || t('ui.aucunAmi');
  const cousin = h.cousin && J.trouver(etat, h.cousin);
  J.visiter(etat, h.id); sauver(); majHud();
  const parler = bouton(t('ui.parler'), () => {
    const r = J.parler(etat, h.id), temps = performance.now() / 1000;
    histoire?.parle(h);
    const textes = r.lignes.map(([cle, v]) => t(cle, v));
    let i = 0;
    const suite = () => { dire(a, textes[i], temps + 100, 1); finBulle = performance.now() / 1000 + 3.2; if (++i < textes.length && choisi === a) setTimeout(suite, 2600); };
    suite(); sauver(); majHud();
    profil(a, textes.join('\n'));
  });
  const offrir = bouton(t('ui.offrir'), () => cadeaux(a));
  parler.className = 'parler';
  ouvrir('profil',
    el('h2', h.nom),
    el('p', `${t('caractere.' + h.caractere)} · ${t('metier.' + h.metier)} · ${t('passion.' + h.passion)}`),
    el('p', `${t('ui.fait')} : ${t('activite.' + a.act.type)}`),
    ...(cousin ? [el('p', t('ui.cousin', { nom:cousin.nom }))] : []),
    ...(message ? [el('p', message, { className:'dit' })] : []),
    ...(histoire?.fiche(a) ?? []),
    ...(guerre?.zombie(h.id) ? [el('p', t('guerre.estGris'), { className:'dit' })] : []),
    el('p', t('ui.liste')), agenda(a),
    jauge(t('ui.humeur'), h.humeur), jauge(t('ui.energie'), h.energie),
    el('p', `${t('ui.amis')} : ${amis}`),
    ligne(parler, offrir));
}
// sa liste d'actions du jour : ce qui est fait, ce qu'il fait, la suite
function agenda(a) {
  const l = a.agenda?.l.length ? a.agenda.l : A.liste(etat.graine, etat.jour, a.h.id), ici = (a.agenda?.rang ?? 0) % l.length;
  const o = el('ol', undefined, { className:'agenda' });
  o.append(...l.map((k, i) => el('li', t('act.' + k), { className:i < ici ? 'fait' : i === ici ? 'ici' : '' })));
  return o;
}
function cadeaux(a) {
  ouvrir('profil', el('h2', t('ui.boutique')), el('p', t('ui.pieces', { n:etat.ecus })),
    ...Object.keys(J.OBJETS).map(o => bouton(`${t('objet.' + o)} · ${J.prix(etat, o)}`, () => {
      const r = J.offrir(etat, a.h.id, o);
      const texte = r.erreur ? t('ui.' + r.erreur) : t(r.adore ? 'ui.cadeauAdore' : 'ui.cadeauOk', { nom:a.h.nom });
      if (!r.erreur) { a.lift = .001; a.dy = 3.4; eclat(a, r.adore ? 60 : 24); }
      sauver(); majHud(); profil(a, texte);
      if (!r.erreur) histoire?.offre(a.h, r.adore);
    }, { className:'choix' })),
    bouton(t('ui.fermer'), () => profil(a)));
}
// la carte : la même île vue de dessus ; toucher un endroit y emmène
function dessinerCarte() {
  const c = el('canvas', undefined, { width:680, height:580, className:'carte-ile', ariaLabel:t('onglet.carte') });
  const x = c.getContext('2d'), k = 6, px = v => 340 + v * k, pz = v => 290 + (v - 1) * k;
  x.fillStyle = '#62d0ef'; x.fillRect(0, 0, 680, 580);
  for (const [marge, teinte] of [[5, '#9fe8f4'], [1.6, '#ffe9b8'], [0, '#eef8e4']]) {
    x.beginPath(); for (let i = 0; i <= 160; i++) { const [a, b] = terre.point(i / 160 * Math.PI * 2, marge); x.lineTo(px(a), pz(b)); }
    x.fillStyle = teinte; x.fill();
  }
  for (const i of terre.ilots) { x.fillStyle = '#ffe9b8'; x.beginPath(); x.arc(px(i.x), pz(i.z), i.t * k, 0, 7); x.fill(); }
  for (const n of terre.nature) { x.fillStyle = { arbre:'#5fb83f', fleurs:'#ff74d2', rocher:'#8f97ad', palmier:'#35b37a' }[n.k]; x.fillRect(px(n.x) - 4, pz(n.z) - 4, 8, 8); }
  for (const b of batiments) { x.fillStyle = b.type === 'aeroport' ? '#7e869e' : b.type === 'tour' ? '#a98bff' : '#c3c9d8'; x.fillRect(px(b.x - b.w / 2), pz(b.z - b.d / 2), b.w * k, b.d * k); }
  x.fillStyle = '#7e869e'; x.fillRect(px(30), pz(-15), 6 * k, 34 * k);
  x.font = '700 17px Interphases, sans-serif'; x.textAlign = 'center';
  const noms = [];
  for (const [cle, [a, b]] of Object.entries(LIEUX)) {
    if (cle === 'banc') continue;
    x.fillStyle = '#ff2bd6'; x.fillRect(px(a) - 6, pz(b) - 6, 12, 12);
    // le nom monte ou descend jusqu'à trouver une place libre
    const nom = t('lieu.' + cle), l = x.measureText(nom).width + 6, gauche = px(a) - l / 2;
    let y = pz(b) - 10;
    for (let i = 0; i < 8 && noms.some(n => gauche < n.g + n.l && gauche + l > n.g && Math.abs(y - n.y) < 19); i++) y = pz(b) - 10 + (i % 2 ? -1 : 1) * 19 * Math.ceil((i + 1) / 2);
    noms.push({ g:gauche, l, y });
    x.fillStyle = '#fffc'; x.fillRect(gauche, y - 14, l, 18);
    x.fillStyle = '#111'; x.fillText(nom, px(a), y);
  }
  for (const a of actors) if (a.visible) { x.fillStyle = a.p.couleur; x.strokeStyle = '#111'; x.lineWidth = 2; x.beginPath(); x.arc(px(a.pos.x), pz(a.pos.z), 6, 0, 7); x.fill(); x.stroke(); }
  c.onclick = e => {
    const r = c.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * 680, mz = (e.clientY - r.top) / r.height * 580;
    fermer(); sortir(); choisi = null; but.set(clamp((mx - 340) / k, -34, 34), .6, clamp((mz - 290) / k + 1, -20, 22)); zoom = 1.3; cameraPose();
  };
  return c;
}
const themeSombre = () => localStorage.getItem('badgeville-theme') === 'sombre';
function habillerMenus() {
  document.body.classList.toggle('sombre', themeSombre());
  document.querySelector('meta[name=theme-color]').content = themeSombre() ? '#1b1e2b' : '#ffffff';
}
habillerMenus();
// les réglages : chaque interrupteur est gardé dans ce navigateur
const INTERRUPTEURS = [['anim', 'badge_calme', '1'], ['relief', 'badgeville-plat', '1'], ['bulles', 'badgeville-muet', '1'], ['manche', 'badgeville-sansmanche', '1'], ['camera', 'badgeville-sanscamera', '1']];
const coupe = cle => localStorage.getItem(cle) === '1';
function appliquerReglages() { for (const [nom, cle] of INTERRUPTEURS) document.body.classList.toggle('sans-' + nom, coupe(cle)); }
appliquerReglages();
const nomVille = () => localStorage.getItem('badgeville-nom') || t('ui.ville');
async function lienVille() { return location.origin + location.pathname + '#v=' + await P.coder(P.emballer(etat, nomVille())); }
function champLien(valeur) {  // sur le Wi-Fi (http), copier n'est pas toujours permis : le texte reste sélectionnable
  const z = el('textarea', undefined, { value:valeur, readOnly:true, rows:3, className:'lien', ariaLabel:t('ui.lien') });
  setTimeout(() => z.select(), 0); return z;
}
async function partager() {
  const lien = await lienVille();
  if (navigator.share) { try { await navigator.share({ title:nomVille(), url:lien }); return; } catch { /* annulé : on montre le lien */ } }
  navigator.clipboard?.writeText(lien).catch(() => {});
  ouvrir('habitants', el('h2', t('ui.partager')), el('p', t('ui.lienExplique')), champLien(lien), bouton(t('ui.fermer'), () => page('habitants'), { className:'choix' }));
}
function aller(url) { location.href = url; if (url.startsWith(location.pathname)) location.reload(); }
async function reseau() {
  const liste = await P.villesDuReseau();
  if (onglet !== 'carte' || !liste) return;
  const zone = contenu.querySelector('.reseau');
  zone?.replaceChildren(el('p', liste.length ? t('ui.surLeWifi') : t('ui.personne')),
    ...liste.map(v => bouton(`${v.nom} · ${v.n}`, () => aller(`${location.pathname}?village=${v.id}`), { className:'choix' })));
}
let guide = 0;
function presenter() {  // la caméra fait le tour toute seule ; toucher l'écran l'arrête
  fermer(); document.body.classList.add('presente');
  let i = 0;
  const pas = () => {
    const liste = actors.filter(a => a.visible);
    if (i % 3 === 2 || !liste.length) { choisi = null; but.set(0, .6, 2); zoom = .62; tilt = .85; }
    else { const a = liste[(i * 7) % liste.length]; choisi = a; zoom = distance / 12; tilt = .42; dire(a, `${a.h.nom} · ${t('activite.' + a.act.type)}`, performance.now() / 1000); }
    yaw += .55; i++; materialiser($('canvas'), { pas:16, duree:900 }); cameraPose();
  };
  pas(); guide = setInterval(pas, 4200);
}
function arreter() { if (!guide) return; clearInterval(guide); guide = 0; document.body.classList.remove('presente'); recentrer(); }
addEventListener('pointerdown', () => guide && arreter(), true);
addEventListener('keydown', () => guide && arreter(), true);

// ── bâtiments : regarder, investir, entrer ──────────────────────────────────
const nomBat = b => b.lieu ? t('lieu.' + b.lieu) : t('bat.' + b.type) + (b.rang === undefined ? '' : ' ' + (b.rang + 1));
const nomEtage = i => i ? t('ui.etage', { n:i }) : t('ui.rdc');
const ajouts = new T.Group(); scene.add(ajouts);
const boiteAjout = new T.BoxGeometry(), matAjout = [0xfbfbfc, 0xff5fc4, 0x37b6ff].map(c => new T.MeshStandardMaterial({ color:c, roughness:.8, envMapIntensity:.28 }));
function dessinerAjouts() {   // les étages qu'on a fait construire se voient
  ajouts.clear();
  for (const b of batiments) for (let i = 0; i < (etat.etages?.[b.id] ?? 0); i++) {
    const bloc = (m, y, h, plus) => { const x = new T.Mesh(boiteAjout, m); x.position.set(b.x, y, b.z); x.scale.set(b.w * .8 + plus, h, b.d * .8 + plus); x.castShadow = true; ajouts.add(x); };
    const y = b.h + .3 + i * 1.1;
    bloc(matAjout[0], y + .45, .9, 0); bloc(matAjout[1 + i % 2], y + .98, .18, .3);
    b.boite.max.y = y + 1.1;
  }
}
dessinerAjouts();
function ficheBat(b, message) {
  const n = J.parts(etat, b.id);
  const moi = () => ficheBat(b);
  const agir = f => () => { const r = f(etat, b); sauver(); majHud(); dessinerAjouts(); ficheBat(b, r.erreur ? t('ui.' + r.erreur) : t('ui.fait2')); if (!r.erreur) gerbe(innerWidth / 2, innerHeight / 2, 50); };
  ouvrir('batiment', el('h2', nomBat(b)),
    el('p', `${t('ui.tesParts')} : ${n}/${J.PARTS_MAX} · ${t('ui.parJour', { n:(etat.parts?.[b.id]?.r ?? b.revenu) * n })}`),
    ...(message ? [el('p', message, { className:'dit' })] : []),
    el('p', t('ui.entrer')),
    ...b.etages.map((g, i) => bouton(`${nomEtage(i)} · ${t('genre.' + g)} · ${B.occupants(b, i, actors).length}`, () => entrer(b, i), { className:'choix' })).reverse(),
    ...(chez ? [] : [ligne(bouton(t('ui.acheterPart', { n:b.prix }), agir(J.investir), { className:'parler' }),
      ...(n >= 5 ? [bouton(t('ui.construire', { n:J.prixEtage(b) }), agir(J.agrandir))] : []))]),
    ...(b.type === 'aeroport' ? [bouton(t('ui.avion'), () => page('carte'), { className:'choix' })] : []));
  courant = moi;
}
function asseoir() {   // les occupants prennent place dans la pièce
  dedans.qui = B.occupants(dedans.bat, dedans.etage, actors);
  dedans.qui.forEach((a, i) => { const [x, z] = B.PLACES[i]; a.pos.set(x, 0, z); a.but.set(x, 0, z); a.arrive = true; a.lift = 0; });
  barreDedans();
}
const caches = [];
function entrer(b, etage) {
  if (!dedans) {
    const garder = new Set([...actors.flatMap(a => [a.sprite, a.shadow]), sun, ciel]);
    for (const o of scene.children) if (o.visible && !o.isLight && !garder.has(o)) { o.visible = false; caches.push(o); }
  } else scene.remove(dedans.groupe);
  const vue = dedans?.vue ?? { x:target.x, z:target.z, zoom, yaw, tilt };
  const teinte = [0xff74d2, 0x43d0ff, 0xffcd3c, 0x8bd64a, 0xa98bff, 0x3fd7b4][(b.rang ?? b.id.length) % 6];
  dedans = { bat:b, etage, vue, qui:[], groupe:B.interieur(b.etages[etage], teinte, `${nomBat(b)} · ${nomEtage(etage)}`) };
  scene.add(dedans.groupe); fermer(); document.body.classList.add('dedans');
  choisi = null; but.set(0, 1.1, -.4); target.copy(but); yaw = 0; tilt = .5;
  zoom = distance / clamp(14 / (.65 * camera.aspect), 19, 44);
  asseoir(); cameraPose(); materialiser($('canvas'), { pas:16, duree:900 }); dirty = true;
}
function sortir() {
  if (!dedans) return;
  const v = dedans.vue;
  scene.remove(dedans.groupe); dedans = null; document.body.classList.remove('dedans');
  for (const o of caches.splice(0)) o.visible = true;
  but.set(v.x, .6, v.z); target.copy(but); zoom = v.zoom; yaw = v.yaw; tilt = v.tilt;
  orienter(true); cameraPose(); materialiser($('canvas'), { pas:16, duree:900 });
}
function barreDedans() {
  $('#etages').replaceChildren(bouton(t('ui.sortir'), () => { fermer(); sortir(); }, { className:'parler' }),
    ...dedans.bat.etages.map((_, i) => bouton(i ? String(i) : t('ui.rdcCourt'), () => entrer(dedans.bat, i), { ariaPressed:String(i === dedans.etage), ariaLabel:nomEtage(i) })),
    el('span', t('ui.presents', { n:dedans.qui.length })));
}
const rayon3 = new T.Raycaster(), point2 = new T.Vector2(), touche = new V();
function viserSol(x, y) {
  point2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); rayon3.setFromCamera(point2, camera);
  let bat = null, pres = Infinity;
  for (const b of batiments) if (rayon3.ray.intersectBox(b.boite, touche)) { const d = touche.distanceTo(camera.position); if (d < pres) { pres = d; bat = b; } }
  if (bat) return { bat };
  return rayon3.ray.intersectPlane(new T.Plane(new V(0, 1, 0), 0), touche) ? { sol:touche.clone() } : {};
}
function toucherDecor(x, y) {
  if (dedans) return fermer();
  const { bat, sol } = viserSol(x, y);
  if (bat) { choisi = null; but.set(bat.x, .8, bat.z + bat.d / 2); zoom = Math.max(zoom, distance / (innerWidth < 700 ? 30 : 24)); cameraPose(); return ficheBat(bat); }
  const ouvert = !feuille.hidden;
  fermer();
  if (!ouvert && sol) { but.set(clamp(sol.x, -34, 34), .6, clamp(sol.z, -20, 22)); gerbe(x, y, 12); }   // on y va
}

const PAGES = {
  carte() {
    const colle = el('input', undefined, { placeholder:t('ui.coller'), ariaLabel:t('ui.coller') });
    const zone = el('div', undefined, { className:'reseau' });
    setTimeout(reseau, 0);
    return [el('h2', t('onglet.carte')), dessinerCarte(),
      ...['mairie', 'aeroport', 'tour2', 'immeuble1'].map(id => batiments.find(b => b.id === id)).map(b => bouton(`${nomBat(b)} · ${t('ui.etagesN', { n:b.etages.length })}`, () => { sortir(); but.set(b.x, .8, b.z + b.d / 2); zoom = distance / 26; ficheBat(b); }, { className:'choix' })), 
      ...(chez ? [] : [ligne(bouton(t('ui.partager'), partager), bouton(t('ui.deposer'), async () => {
        const ok = await P.deposer(P.emballer(etat, nomVille())); reseau();
        if (!ok) zone.replaceChildren(el('p', t('ui.pasDeReseau')));
      }))]),
      zone, el('p', t('ui.visiter')), colle, bouton(t('ui.yAller'), async () => {
        try { await P.decoder(colle.value); aller(`${location.pathname}#v=${colle.value.trim().replace(/^.*#v=/, '')}`); }
        catch { colle.value = ''; colle.placeholder = t('ui.lienAbime'); }
      }, { className:'choix' })];
  },
  missions() {
    return [el('h2', t('ui.missions')), el('p', t('ui.serie', { n:etat.serie })),
      ...etat.missions.map(m => {
        const a = actors.find(x => x.h.id === m.cible);
        const d = ligne(el('span', t('mission.' + m.type, { a:m.cible ? nomDe(m.cible) : '' })), el('b', m.fait ? t('ui.fini') : t('mission.recompense', { n:m.prix })));
        if (!m.fait && a) return bouton('', () => { allerVers(a); profil(a); }, { className:'choix' }).appendChild(d).parentNode;
        if (!m.fait && m.type === 'voter') return bouton('', () => page('election'), { className:'choix' }).appendChild(d).parentNode;
        return d;
      })];
  },
  journal() {
    return [el('h2', t('ui.journal')), ...etat.journal.slice(-40).reverse().map(j => el('p', `${t('ui.jour', { n:j.jour })} · ${t('journal.' + j.k, j.v, 0)}`))];
  },
  election() {
    const reste = J.joursAvantVote(etat);
    return [el('h2', t('ui.election')),
      el('p', etat.maire ? `${t('ui.maire')} : ${nomDe(etat.maire.id)} · ${t('programme.' + etat.maire.programme)}` : t('ui.sansMaire')),
      el('p', reste ? t('ui.vote', { n:reste }) : t('ui.voteCeSoir')),
      ...etat.candidats.map(c => bouton(`${nomDe(c.id)} · ${t('programme.' + c.programme)}${etat.vote === c.id ? ' ✓' : ''}`, () => {
        J.voter(etat, c.id); sauver(); majHud(); page('election');
      }, { className:'choix' })),
      ...(chez || etat.candidats.some(c => c.id === 'joueur') ? [] : [bouton(t('ui.presenterTitre', { n:J.FRAIS_CAMPAGNE }), () => page('candidature'), { className:'parler' })]),
      ...(etat.maire?.id === 'joueur' && !chez ? [bouton(t('ui.gouverner'), () => page('gouverner'), { className:'parler' })] : [])];
  },
  candidature() {
    return [el('h2', t('ui.election')), el('p', t('ui.presenterTitre', { n:J.FRAIS_CAMPAGNE })),
      ...J.PROGRAMMES.map(p => bouton(t('programme.' + p), () => { const r = J.candidater(etat, p); sauver(); majHud(); pile = []; page('election'); if (r.erreur) contenu.prepend(el('p', t('ui.' + r.erreur), { className:'dit' })); }, { className:'choix' }))];
  },
  gouverner() {
    return [el('h2', t('ui.election')), el('p', t('ui.gouverner')),
      ...J.PROGRAMMES.map(p => bouton(t('programme.' + p), () => { J.gouverner(etat, p); decor.programme(p); sauver(); majHud(); page('gouverner'); }, { className:'choix', ariaPressed:String(etat.maire.programme === p) }))];
  },
  reglages() {
    const choix = (titre, options) => [el('p', titre), ligne(...options.map(([nom, actif, faire]) => bouton(nom, () => { faire(); page('reglages'); }, { ariaPressed:String(actif) })))];
    const nomme = el('input', undefined, { value:nomVille(), maxLength:24, ariaLabel:t('ui.nomVille'),
      onchange:e => { localStorage.setItem('badgeville-nom', e.target.value.trim()); $('#titre').textContent = nomVille(); } });
    return [el('h2', t('ui.reglages')),
      ...choix(t('ui.theme'), ['clair', 'sombre'].map(v => [t('ui.' + v), themeSombre() === (v === 'sombre'), () => { localStorage.setItem('badgeville-theme', v); habillerMenus(); }])),
      ...INTERRUPTEURS.flatMap(([nom, cle]) => choix(t('ui.r_' + nom), [[t('ui.oui'), !coupe(cle), () => { localStorage.setItem(cle, ''); appliquerReglages(); }], [t('ui.non'), coupe(cle), () => { localStorage.setItem(cle, '1'); appliquerReglages(); }]])),
      ...choix(t('ui.langue'), LANGUES.map(l => [l.toUpperCase(), code === l, () => { localStorage.setItem('langue', l); location.search = ''; }])),
      ...(chez ? [] : [el('p', t('ui.nomVille')), nomme]),
      bouton(t('ui.presenter'), presenter, { className:'choix' }),
      ...(chez ? [] : [bouton(t('ui.nouvelleIle'), () => {
        if (!confirm(t('ui.sur'))) return;
        localStorage.setItem('badgeville', JSON.stringify(J.creer(nouvelleGraine(), aujourdhui()))); location.reload();
      }, { className:'choix' })])];
  },
  habitants() {
    return [el('h2', t('ui.habitants')),
      ligne(...['tous', 'mesBadges', 'visiteurs'].map((k, i) => bouton(t('ui.' + k), () => {
        filtre = i; localStorage.setItem('place-filtre', i); peupler(); page('habitants');
      }, { ariaPressed:String(filtre === i) }))),
      ...actors.map(a => bouton(`${a.h.nom} · ${t('activite.' + a.act.type)}`, () => { allerVers(a); profil(a); }, { className:'choix' })),
      el('a', t('ui.nouveau'), { href:'recit.html?place=1#1', className:'choix' })];
  },
};
function page(nom) { choisi = null; ouvrir(nom, ...PAGES[nom]()); courant = () => page(nom); [...contenu.children].forEach((e, i) => e.style.setProperty('--n', Math.min(i, 12))); }
// les icônes sont celles du site de vente, au trait blanc sur leur carré de couleur
const ICONES = {
  ville:'<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  carte:'<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  missions:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/>',
  journal:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  election:'<path d="M12 3l8 4v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7z"/>',
  habitants:'<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
};
document.querySelectorAll('#onglets button').forEach((b, i) => {
  b.style.setProperty('--n', i);
  b.insertAdjacentHTML('afterbegin', `<i><svg viewBox="0 0 24 24">${ICONES[b.dataset.onglet]}</svg></i>`);
  b.querySelector('span').textContent = t('onglet.' + b.dataset.onglet);
  b.onclick = () => {
    if (b.dataset.onglet === 'ville') { fermer(); sortir(); recentrer(); }
    else if (onglet === b.dataset.onglet) fermer();
    else page(b.dataset.onglet);
  };
});
$('#fermer').onclick = fermer;
$('#reglages').ariaLabel = t('ui.reglages');
$('#reglages').onclick = () => onglet === 'reglages' ? fermer() : page('reglages');
$('#titre').textContent = chez ? chez.nom : localStorage.getItem('badgeville-nom') || t('ui.ville');
if (chez) {
  document.body.classList.add('visite');
  const barre = el('div', undefined, { id:'visite', className:'carte' });
  barre.append(el('b', t('ui.chez', { nom:chez.nom })),
    bouton(t('ui.rentrer'), () => { location.href = location.pathname; if (location.hash) location.reload(); }),
    bouton(t('ui.commune'), () => {
      const moi = maPartie(); const n = P.reunir(moi, chez);
      localStorage.setItem('badgeville', JSON.stringify(moi)); localStorage.setItem('place-filtre', 0);
      alert(t('ui.arrives', { n })); location.href = location.pathname; if (location.hash) location.reload();
    }));
  document.body.append(barre);
}
$('#jour').onclick = () => { heure = (Math.floor(heure / 3) * 3 + 3) % 24; tranche = -1; };
$('#jour').title = t('ui.avancerHeure');
$('#aide').textContent = t('ui.manette');
$('#groupe').textContent = t('ui.rassembler');
$('#groupe').onclick = () => { sortir(); rassemblement = !rassemblement; $('#groupe').ariaPressed = rassemblement; fermer(); orienter(); recentrer(); };
function recentrer() {
  but.set(0, .6, rassemblement ? 2 : 0); yaw = .12; tilt = .66;
  zoom = camera.aspect < .8 ? .82 : 1; choisi = null; cameraPose();
}

// ── gestes ──────────────────────────────────────────────────────────────────
// un doigt ou clic gauche : se promener (ou attraper un badge) · deux doigts : zoomer, tourner, incliner
// clic droit ou Maj : tourner · molette : zoomer · double clic : zoomer sur l'endroit
const pointers = new Map();
let deux = null;
function mesureDeux() {
  const [a, b] = pointers.values();
  return { d:Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), q:Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX),
           x:(a.clientX + b.clientX) / 2, y:(a.clientY + b.clientY) / 2 };
}
function scaleBy(k) { zoom = clamp(zoom * k, .28, distance / 2.6); cameraPose(); }
function bornes(v) { v.x = clamp(v.x, dedans ? -4 : -34, dedans ? 4 : 34); v.z = clamp(v.z, dedans ? -3 : -20, dedans ? 3 : 22); }
function promener(dx, dy) {  // en pixels : le sol suit le doigt
  const u = unit(target), s = Math.max(.45, Math.sin(tilt));
  target.x += -Math.cos(yaw) * dx / u - Math.sin(yaw) * dy / u / s;
  target.z += Math.sin(yaw) * dx / u - Math.cos(yaw) * dy / u / s;
  bornes(target);
  but.copy(target); choisi = null; cameraPose();
}
function release(temps = performance.now() / 1000) {
  if (drag?.a && drag.moved) {
    const a = drag.a; a.free = temps + 2; a.dy = Math.max(-2, Math.min(3, drag.vy)); a.lift = Math.max(.001, a.pos.y); a.pos.y = 0; dirty = true;
  }
  drag = null;
}
function saisir(x, y) {
  drag = { x, y, px:x, py:y, vx:0, vy:0 };
  let devant = Infinity;
  for (const a of actors) {
    if (!a.sprite.visible) continue;
    const v = a.sprite.position.clone().project(camera), k = unit(a.sprite.position);
    const dx = (x - (1 + v.x) * innerWidth / 2) / k, dy = ((1 - v.y) * innerHeight / 2 - y) / k;
    const z = profondeur(a.sprite.position);
    if (Math.abs(dx) < Math.max(.46, 12 / k) && Math.abs(dy) < Math.max(.8, 15 / k) && z < devant) {
      devant = z;
      Object.assign(drag, { a, dx, dy, k, anneau:dy > .45, point:a.sprite.position.clone().addScaledVector(right(), dx).addScaledVector(up(), dy) });
    }
  }
}
let elan = null, appui = 0;
canvas.onpointerdown = e => {
  pointers.set(e.pointerId, e); canvas.setPointerCapture(e.pointerId);
  elan = null; clearTimeout(appui);
  if (pointers.size > 1) { release(); deux = mesureDeux(); return; }
  saisir(e.clientX, e.clientY);
  drag.vise = drag.a; drag.t = e.timeStamp;
  if (e.pointerType === 'touch' && drag.a) {   // au doigt : un appui long attrape le badge, sinon on se promène
    drag.a = null;
    appui = setTimeout(() => { if (drag?.vise && !drag.moved && pointers.size === 1) { drag.a = drag.vise; drag.moved = true; navigator.vibrate?.(15); eclat(drag.a, 14); dirty = true; } }, 300);
  }
  if (e.shiftKey || e.button === 2 || e.button === 1) drag = { x:e.clientX, y:e.clientY, px:e.clientX, py:e.clientY, tourne:true };
};
canvas.oncontextmenu = e => e.preventDefault();
canvas.onpointermove = e => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, e);
  if (pointers.size > 1) {
    const m = mesureDeux();
    if (deux?.d) {
      const q = Math.atan2(Math.sin(m.q - deux.q), Math.cos(m.q - deux.q));
      yaw += q * 1.6 + (m.x - deux.x) * .011; tilt = clamp(tilt + (m.y - deux.y) * .009, BAS, HAUTE);
      scaleBy((m.d / deux.d) ** 1.35);
    }
    deux = m; return;
  }
  if (!drag) return;
  const x = e.clientX, y = e.clientY;
  if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < (e.pointerType === 'touch' ? 9 : 4)) return;
  drag.moved = true; if (!drag.a) clearTimeout(appui);
  if (drag.tourne) { yaw -= (x - drag.px) * .009; tilt = clamp(tilt + (y - drag.py) * .007, BAS, HAUTE); cameraPose(); }
  else if (drag.a) {
    drag.vx = (x - drag.px) / drag.k * 30; drag.vy = (drag.py - y) / drag.k * 30;
    drag.a.v = clamp(drag.a.v - (x - drag.px) / drag.k * (drag.anneau ? 4 : 2), -10, 10);
    drag.point.addScaledVector(right(), (x - drag.px) / drag.k).addScaledVector(up(), (drag.py - y) / drag.k);
  } else {
    const dt = Math.max(8, e.timeStamp - drag.t) / 1000;
    drag.ex = (x - drag.px) * 1.3 / dt; drag.ey = (y - drag.py) * 1.3 / dt;
    promener((x - drag.px) * 1.3, (y - drag.py) * 1.3);
  }
  drag.px = x; drag.py = y; drag.t = e.timeStamp;
};
function lacher(e, clic) {
  pointers.delete(e.pointerId); clearTimeout(appui);
  if (pointers.size === 1) {   // on relève un doigt : l'autre continue à promener, rien ne reste coincé
    const [p] = pointers.values();
    drag = { x:p.clientX, y:p.clientY, px:p.clientX, py:p.clientY, moved:true }; deux = null; return;
  }
  if (clic && drag && !drag.moved && !deux) { const a = drag.a ?? drag.vise;
    if (!guerre?.toucher(e.clientX, e.clientY) && !histoire?.toucher(e.clientX, e.clientY)) { if (a) { allerVers(a); profil(a); } else toucherDecor(e.clientX, e.clientY); } }
  else if (clic && drag && !drag.a && !drag.tourne && !deux && e.timeStamp - drag.t < 90 && Math.hypot(drag.ex ?? 0, drag.ey ?? 0) > 250) elan = { x:clamp(drag.ex, -2600, 2600), y:clamp(drag.ey, -2600, 2600) };
  deux = null; release();
}
canvas.onpointerup = e => lacher(e, true);
canvas.onpointercancel = e => lacher(e, false);
canvas.onlostpointercapture = e => { if (pointers.has(e.pointerId)) lacher(e, false); };
addEventListener('blur', () => { pointers.clear(); deux = null; release(); });
canvas.ondblclick = e => { if (matchMedia('(pointer:coarse)').matches) return; promener(innerWidth / 2 - e.clientX, innerHeight / 2 - e.clientY); scaleBy(1.6); };
canvas.onwheel = e => { e.preventDefault(); if (!drag?.a) scaleBy(Math.exp(-e.deltaY * .0015)); };

// ── clavier, manette, et boutons de caméra à l'écran ────────────────────────
let rangVoisin = -1;
function viser(a) { if (a) { allerVers(a); profil(a); } }
function marcher(x, y) {
  const v = 22 / Math.sqrt(zoom);
  target.addScaledVector(new V(Math.cos(yaw), 0, -Math.sin(yaw)), x * v).addScaledVector(new V(Math.sin(yaw), 0, Math.cos(yaw)), y * v);
  bornes(target); but.copy(target); choisi = null; cameraPose();
}
function orbiter(dx, dy) { yaw += dx * 1.8; tilt = clamp(tilt + dy, BAS, HAUTE); cameraPose(); }
const suivre = commandes({
  ouvert:() => !feuille.hidden,
  fermer,
  onglet:i => document.querySelectorAll('#onglets button')[i]?.click(),
  voisin(sens) { const l = actors.filter(a => a.visible); rangVoisin = (rangVoisin + sens + l.length) % l.length; viser(l[rangVoisin]); },
  choisir() {  // celui qui est le plus près du centre de l'écran
    const dist = a => { const v = a.sprite.position.clone().project(camera); return Math.hypot(v.x, v.y); };
    viser(actors.filter(a => a.visible).sort((a, b) => dist(a) - dist(b))[0]);
  },
  parler() { if (choisi) { if (onglet !== 'profil') profil(choisi); contenu.querySelector('.parler')?.click(); } },
  rassembler:() => $('#groupe').click(),
  recentrer:() => { fermer(); recentrer(); },
  tourner:sens => document.querySelectorAll('#onglets button')[((['ville', 'carte', 'missions', 'journal', 'election', 'habitants'].indexOf(onglet) + sens) % 6 + 6) % 6].click(),
  marcher, orbiter, zoomer:scaleBy,
});
// maintenus, les boutons continuent : on tourne et on zoome d'un seul pouce
let tenus = null;
for (const b of document.querySelectorAll('#camera button')) {
  const [x, y, z] = b.dataset.pas.split(',').map(Number);
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); tenus = { x, y, z }; };
  b.onpointerup = b.onpointercancel = () => tenus = null;
  b.onclick = e => { if (!e.detail) { orbiter(x * .12, y * .1); if (z) scaleBy(Math.exp(z * .25)); } };   // au clavier
}
function boutonsTenus(dt) {
  if (!tenus) return;
  if (tenus.x || tenus.y) orbiter(tenus.x * dt, tenus.y * dt * .9);
  if (tenus.z) scaleBy(Math.exp(tenus.z * dt * 1.6));
}

// le manche : le pouce en bas à gauche, on avance tant qu'on pousse
const manche = $('#manche'), tige = manche.firstElementChild;
let pousse = null;
function pousser(e) {
  const r = manche.getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
  const n = Math.max(1, Math.hypot(x, y)); x /= n; y /= n;
  pousse = { x, y }; tige.style.translate = `${x * 34}px ${y * 34}px`;
}
manche.onpointerdown = e => { manche.setPointerCapture(e.pointerId); elan = null; pousser(e); };
manche.onpointermove = e => pousse && pousser(e);
manche.onpointerup = manche.onpointercancel = () => { pousse = null; tige.style.translate = ''; };
function glisser(dt) {
  if (pousse) marcher(pousse.x * dt, pousse.y * dt);
  if (elan) {
    promener(elan.x * dt, elan.y * dt);
    const k = Math.exp(-dt * 4.5); elan.x *= k; elan.y *= k;
    if (Math.hypot(elan.x, elan.y) < 30) elan = null;
  }
}

// ── la boucle ───────────────────────────────────────────────────────────────
let last = 0, tranche = -1, ombres = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const temps = ms / 1000, dt = Math.min(.05, temps - last); last = temps;
  if (document.hidden) return;
  const avant = heure;
  heure = (heure + dt / (heure >= 23 || heure < 6 ? 12 : 45)) % 24;
  if (heure < avant && !chez) { const n = J.rentrees(etat); if (n) { etat.ecus += n; sauver(); majHud(); gerbe(innerWidth - 60, 40, 40); } }
  const maintenant = Math.floor(heure * 2);
  if (maintenant !== tranche) {
    tranche = maintenant; orienter();
    if (!chez && etat.date !== aujourdhui()) { J.avancer(etat, aujourdhui()); decor.programme(etat.maire?.programme); sauver(); }
    majHud();
  }
  // le soir tombe de 18 h à 20 h 30, l'aube se lève de 5 h 30 à 7 h 30
  const nuit = dedans ? 0 : heure >= 12 ? clamp((heure - 18) / 2.5, 0, 1) : clamp((7.5 - heure) / 2, 0, 1);   // dedans, c'est allumé
  scene.background.copy(blanc).lerp(crepuscule, Math.sin(Math.PI * nuit) * .55).lerp(soir, nuit * nuit); scene.fog.color.copy(scene.background);
  sun.intensity = 1.6 - 1.42 * nuit; ciel.intensity = 1.75 - 1.2 * nuit;
  sun.color.setRGB(1, .98 - .28 * Math.sin(Math.PI * nuit), .94 - .45 * Math.sin(Math.PI * nuit));
  ciel.color.setRGB(1 - .45 * nuit, 1 - .42 * nuit, 1);
  decor.nuit(nuit); decor.vivre(temps); quartier.nuit(nuit); quartier.vivre(temps);
  if (temps > ombres) { ombres = temps + 2; renderer.shadowMap.needsUpdate = true; }

  // la caméra glisse vers ce qu'on regarde
  if (choisi) { but.copy(choisi.pos); but.y = .8; }
  if (!drag && target.distanceToSquared(but) > 1e-4) { target.lerp(but, 1 - Math.exp(-dt * 5)); cameraPose(); }

  const changed = dirty; dirty = false;
  if (changed) { a_stable = temps + .16; }
  for (const a of actors) {
    const tenu = a === drag?.a && drag.moved;
    a.visible = tenu || (dedans ? dedans.qui.includes(a) : !(a.act.lieu === 'maison' && a.act.type === 'dort' && a.arrive && !rassemblement));
    a.sprite.visible = a.shadow.visible = a.visible && !!a.pack;
    if (tenu) {
      // pendu au point saisi : par l'anneau il se balance librement, par le corps il pivote à peine
      const repos = Math.atan2(drag.dx, drag.dy) * (drag.anneau ? 1 : .3);
      const ecart = Math.atan2(Math.sin(repos - a.angle), Math.cos(repos - a.angle));
      a.v += (ecart * (drag.anneau ? 60 : 25) - a.v * (drag.anneau ? 4 : 8)) * dt; a.angle += a.v * dt;
      const c = Math.cos(a.angle), s = Math.sin(a.angle);
      a.sprite.position.copy(drag.point).addScaledVector(right(), -(drag.dx * c - drag.dy * s)).addScaledVector(up(), -(drag.dx * s + drag.dy * c));
      a.pos.set(a.sprite.position.x, Math.max(0, a.sprite.position.y - HAUT / 2), a.sprite.position.z);
      drag.vx *= .9; drag.vy *= .9; dirty = true;
      ecran(a, { x:clamp(drag.vx / 4, -1, 1), y:clamp(-drag.vy / 4, -1, 1) }, Math.hypot(drag.vx, drag.vy) > 5);
    } else {
      avancerActeur(a, dt, temps);
      a.v += (-55 * a.angle - 7 * a.v) * dt; a.angle += a.v * dt;
      if (a.lift) { a.dy -= dt * 18; a.lift += a.dy * dt; if (a.lift <= 0) { if (a.dy < -3) eclat(a, 14); a.dy *= -.32; a.lift = a.dy > .38 ? .001 : 0; a.v += 2; } dirty = true; }
      const saut = !a.arrive ? Math.abs(Math.sin(temps * 9 + a.phase)) * .14
        : ['danse', 'fete', 'musique', 'course'].includes(a.act.type) && !rassemblement ? Math.abs(Math.sin(temps * 4 + a.phase)) * .22 : 0;
      a.sprite.position.set(a.pos.x, HAUT / 2 + a.lift + saut, a.pos.z);
    }
    const gris = !!guerre?.zombie(a.h.id);
    const g = A.pose(a, etat, temps, !calme && !tenu && !gris && a.visible && a.arrive && !a.lift && !rassemblement && choisi !== a && !dedans);
    if (!tenu) {
      a.sprite.position.x += g.x; a.sprite.position.z += g.z; a.sprite.position.y += g.y - HAUT / 2 * (1 - g.sy);
      a.shadow.position.set(a.sprite.position.x, .012, a.sprite.position.z);
    }
    const tourne = Math.abs((a.capPlus ?? 0) - g.cap) > .02;
    a.capPlus = g.cap;
    a.uniforms.gris.value = gris ? 1 : 0;
    a.fast.rotation = a.detail.rotation = a.angle + g.rot + (gris ? .3 * Math.sin(temps * 1.3 + a.phase) : .02 * Math.sin(temps * 2 + a.phase));
    if (g !== undefined && (g.x || g.y || g.rot || g.sy !== 1 || tourne)) dirty = true;
    // la lampe la plus proche l'éclaire et projette son ombre à l'opposé ; le jour, c'est le soleil
    let lampe = null, pres2 = 30;
    for (const l of decor.lampes) { const d = (l[0] - a.pos.x) ** 2 + (l[1] - a.pos.z) ** 2; if (d < pres2) { pres2 = d; lampe = l; } }
    const halo = lampe ? (1 - pres2 / 30) * nuit : 0, teinte = a.uniforms.teinte.value;
    teinte.setRGB(1 - .72 * nuit, 1 - .68 * nuit, 1 - .5 * nuit);
    teinte.r += chaud.r * halo * .85; teinte.g += chaud.g * halo * .85; teinte.b += chaud.b * halo * .85;
    let ox = .42, oz = -.3;
    if (lampe && nuit > .5) { const n = Math.hypot(a.pos.x - lampe[0], a.pos.z - lampe[1]) || 1; ox = (a.pos.x - lampe[0]) / n * .6; oz = (a.pos.z - lampe[1]) / n * .6; }
    a.shadow.position.set(a.pos.x + g.x + ox * .6, .012, a.pos.z + g.z + oz * .6);
    a.shadow.scale.set(1.5 + Math.hypot(ox, oz), .85, 1); a.shadow.rotation.z = -Math.atan2(oz, ox);
    a.shadow.material.opacity = (nuit > .5 ? .35 + .5 * halo : .9) / (1 + a.lift + (tenu ? a.pos.y : 0));
    if (!a.sprite.visible) continue;
    // le reflet glisse sur la coque quand on tourne autour ou qu'il se balance
    a.uniforms.reflet.value = ((visee(a).az / 90 + a.angle * .8 + temps * .02) % 1.6 + 1.6) % 1.6 - .2;
    if (changed || tenu || tourne) cadrer(a);
    if (!a.cadre) { cadrer(a); if (!a.cadre) continue; }
    const px = unit(a.sprite.position) * HAUT * renderer.getPixelRatio();
    if (px > 130 && a.pack.n === 80 && !a.pending && !a.rate) preload(a, 160);
    // de près et posé : la photo pleine définition du même angle, au même cadrage
    if (a.want !== a.vise) { a.vise = a.want; a.depuis = temps; }   // l'angle doit tenir un instant
    const pres = px > 170 && a.want;
    if (pres && a.want !== a.current && a.want !== a.rates && !a.loading && charges < 3 && temps - a.depuis > .12) detailler(a);
    const fin = pres && a.want === a.current;
    a.sprite.material = fin ? a.detail : a.fast;
    a.sprite.scale.set(a.cadre * g.sx, a.cadre * g.sy, 1);
  }
  guerre?.vivre(temps);
  suivre(dt, temps);
  boutonsTenus(dt);
  glisser(dt);
  if (!dedans) jeux(dt, temps);
  histoire?.vivre(temps, nuit);
  bavarder(temps);
  renderer.render(scene, camera);
}
let a_stable = 0;

// l'aventure ne tourne que chez soi : en visite, rien ne s'enregistre
const histoire = chez ? null : aventure({ scene, camera, etat, t, el, bouton, ouvrir, page, fermer, sauver, majHud,
  actors:() => actors, trouver:J.trouver, allerVers, profil, dedans:() => dedans });
const calme = localStorage.getItem('badge_calme') === '1';
const guerre = chez ? null : combat({ etat, t, el, bouton, ouvrir, page, sauver, majHud, camera, V, figurant, dessiner, cacher,
  actors:() => actors, annoncer:x => histoire.dire(x), calme, pause:() => !!dedans || !feuille.hidden });
if (histoire) {
  if (guerre) PAGES.guerre = guerre.page;
  PAGES.aventure = histoire.page;
  histoire.seDeplacer((x, z) => { but.set(x, .6, z); cameraPose(); });
}
peupler();
recentrer(); target.copy(but); cameraPose(); materialiser($('canvas'), { pas:14, duree:1300 });
majHud();
if (!chez && (absence > 0 || !localStorage.getItem('badgeville-vu'))) {
  localStorage.setItem('badgeville-vu', 1);
  ouvrir('accueil', el('h2', t('ui.bienvenue')), el('p', t('ui.serie', { n:etat.serie })),
    ...etat.journal.slice(-6).reverse().map(j => el('p', t('journal.' + j.k, j.v, 0))),
    bouton(t('ui.missions'), () => page('missions'), { className:'choix' }));
}
histoire?.demarrer();
requestAnimationFrame(frame);
