// Effets pixel, aux couleurs du site : balayage à l'ouverture, gerbe de carrés sur ce qui se passe.
export const TEINTES = ['#00c2ff', '#ff2bd6', '#ffcd3c', '#8bd100', '#ff7a1a'];
const calme = localStorage.getItem('badge_calme') === '1';   // comme le site : animé par défaut, coupé par « calmer »
const toile = Object.assign(document.createElement('canvas'), { id:'pixels', ariaHidden:'true' });
toile.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:30';
document.body.append(toile);
const x = toile.getContext('2d');
let grains = [], balayages = [], actif = false;

function dessiner(ms) {
  if (toile.width !== innerWidth || toile.height !== innerHeight) { toile.width = innerWidth; toile.height = innerHeight; }
  x.clearRect(0, 0, toile.width, toile.height);
  balayages = balayages.filter(b => {
    const k = (ms - b.t0) / b.duree;
    if (k >= 1) return false;
    const { left, top, width, height } = b.zone, pas = b.pas, cols = Math.ceil(width / pas), rangs = Math.ceil(height / pas);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rangs; j++) {
      // de bas en haut, chaque colonne avec son retard : le même tri de pixels que sur le site
      const depart = (1 - j / rangs) * .55 + Math.abs(Math.sin(i * 12.9898 + j * 4.1)) * .25;
      if (k < depart - .12 || k > depart + .2) continue;
      x.fillStyle = TEINTES[(i * 3 + j * 5) % TEINTES.length];
      x.fillRect(left + i * pas, top + j * pas, Math.min(pas - 1, left + width - (left + i * pas)), Math.min(pas - 1, top + height - (top + j * pas)));
    }
    return true;
  });
  grains = grains.filter(g => {
    const age = (ms - g.t0) / 1000;
    if (age > g.vie) return false;
    const c = Math.max(3, Math.round(g.c * (1 - age / g.vie)));
    x.fillStyle = g.teinte;
    x.fillRect(Math.round((g.x + g.vx * age) / 4) * 4, Math.round((g.y + g.vy * age + 420 * age * age) / 4) * 4, c, c);
    return true;
  });
  actif = grains.length + balayages.length > 0;
  if (actif) requestAnimationFrame(dessiner);
}
function lancer() { if (!actif) { actif = true; requestAnimationFrame(dessiner); } }

export function balayer(zone = { left:0, top:0, width:innerWidth, height:innerHeight }, duree = 520) {
  if (calme) return;
  balayages.push({ zone, duree, pas:zone.width > 600 ? 40 : 22, t0:performance.now() }); lancer();
}
export function gerbe(px, py, nombre = 26) {
  if (calme) return;
  const t0 = performance.now();
  for (let i = 0; i < nombre; i++) {
    const q = Math.random() * Math.PI * 2, v = 60 + Math.random() * 190;
    grains.push({ x:px, y:py, vx:Math.cos(q) * v, vy:Math.sin(q) * v - 130, c:6 + Math.floor(Math.random() * 3) * 3, vie:.55 + Math.random() * .45, teinte:TEINTES[i % TEINTES.length], t0 });
  }
  lancer();
}

// Un élément qui NAÎT des pixels : il n'est pas là avant. Il n'est découpé (clip-path) que sur les carrés déjà arrivés ;
// les autres sont encore en route, en traînées de couleur. Même recette que la case qui revient dans « sur mesure ».
const VIFS = ['#00e5ff', '#ff2bd6', '#ffd23f', '#0d0d0d'];
const TRAME = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
let chantiers = [], enCours = false;
export function materialiser(elem, { pas = 10, duree = 760, sortie = false, fin } = {}) {
  chantiers = chantiers.filter(c => c.elem !== elem);
  const w = elem.offsetWidth, h = elem.offsetHeight;
  if (calme || !w || !h) { elem.style.clipPath = ''; fin?.(); return; }
  const cols = Math.ceil(w / pas), rangs = Math.ceil(h / pas), retard = Array.from({ length:cols }, () => Math.random() * .24);
  const quand = [];
  for (let j = 0; j < rangs; j++) for (let i = 0; i < cols; i++) quand.push((1 - j / rangs) * .56 + TRAME[j % 4][i % 4] / 16 * .14 + retard[i]);
  const c = { elem, w, h, pas, cols, rangs, quand, duree, sortie, t0:performance.now() };
  c.finir = () => { chantiers = chantiers.filter(x => x !== c); elem.style.clipPath = ''; fin?.(); fin = null; };
  chantiers.push(c);
  decouper(c, sortie ? 9 : -9);
  setTimeout(() => chantiers.includes(c) && c.finir(), duree + 600);   // onglet caché : on n'attend pas l'animation
  if (!enCours) { enCours = true; requestAnimationFrame(construire); }
}
function decouper(c, t) {
  const { w, h, pas, cols, rangs, quand, sortie } = c;
  let d = '';
  for (let j = 0; j < rangs; j++) {
    let debut = -1;
    for (let i = 0; i <= cols; i++) {
      const la = i < cols && (sortie ? t < quand[j * cols + i] : t >= quand[j * cols + i]);
      if (la && debut < 0) debut = i;
      if (!la && debut >= 0) { d += `M${debut * pas} ${j * pas}H${Math.min(w, i * pas)}V${Math.min(h, (j + 1) * pas)}H${debut * pas}Z`; debut = -1; }
    }
  }
  c.elem.style.clipPath = `path('${d || 'M0 0Z'}')`;
}
const dessous = Object.assign(document.createElement('canvas'), { ariaHidden:'true' });
dessous.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:29';
document.body.append(dessous);
const y = dessous.getContext('2d');
function construire(ms) {
  if (dessous.width !== innerWidth || dessous.height !== innerHeight) { dessous.width = innerWidth; dessous.height = innerHeight; }
  y.clearRect(0, 0, dessous.width, dessous.height);
  for (const c of [...chantiers]) {
    const { pas, cols, rangs, quand, sortie } = c, t = (ms - c.t0) / c.duree;
    if (t > 1.16) { c.finir(); continue; }
    decouper(c, t);
    const r = c.elem.getBoundingClientRect(), fx = r.width / c.w, fy = r.height / c.h;
    for (let j = 0; j < rangs; j++) for (let i = 0; i < cols; i++) {
      const age = t - quand[j * cols + i], px = r.left + i * pas * fx, py = r.top + j * pas * fy;
      if (sortie) {   // le carré s'en va : il tombe en couleur
        if (age < 0 || age > .28 || (i + j) % 2) continue;
        y.fillStyle = VIFS[(i + (j >> 2)) % 4]; y.fillRect(px, py + age * age * 900, pas - 1, pas - 1);
      } else if (age < 0) {   // en route vers sa place
        if (age < -.2 || (i + j) % 3) continue;
        y.fillStyle = VIFS[(i + (j >> 2)) % 4]; y.fillRect(px, py - age * -420, pas * .55, pas * 1.6);
      } else if (age < .12) {   // arrivé : un éclair de couleur, puis le vrai contenu
        y.fillStyle = VIFS[(i * 7 + j * 3) % 3]; y.fillRect(px, py, pas - age * 60, pas - age * 60);
      }
    }
  }
  if (chantiers.length) requestAnimationFrame(construire);
  else { enCours = false; y.clearRect(0, 0, dessous.width, dessous.height); }
}
