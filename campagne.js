// La guerre des couleurs (SCENARIO.md) : 15 chapitres d'une heure de jeu, le Grand Gris, ses sbires, les zombies.
// Aucun affichage ici. Le temps ne compte que quand on joue vraiment : impossible de finir en moins de 15 heures.

export const CHAPITRES = 15, DUREE = 3600, BOSS = 12, BOSS_PV = 90, VIE = 100;
export const but = n => n <= BOSS
  ? { sbires:40 + n * 8, soins:3 + Math.floor(n / 2) }
  : { sbires:30, soins:8 };

export function init(etat) {
  return etat.guerre ??= { chapitre:1, temps:0, sbires:0, soins:0, vie:VIE, zombies:{}, boss:0, fini:false, defaites:0 };
}

export function compter(etat, secondes) {
  const g = init(etat);
  if (!g.fini) g.temps = Math.min(DUREE, g.temps + secondes);
}
export const joue = etat => { const g = init(etat); return (g.chapitre - 1) * DUREE + g.temps; };

export function abattre(etat) { const g = init(etat); g.sbires++; etat.ecus += 1; }

/** Le gris prend un habitant. */
export function aspirer(etat, id) { const g = init(etat); if (g.zombies[id] !== undefined) return false; g.zombies[id] = 0; return true; }
export const zombie = (etat, id) => init(etat).zombies[id] !== undefined;
export const SOINS = 6;
/** Un toucher de plus sur un zombie ; vrai quand ses couleurs reviennent. */
export function soigner(etat, id) {
  const g = init(etat);
  if (g.zombies[id] === undefined) return false;
  if (++g.zombies[id] < SOINS) return false;
  delete g.zombies[id];
  g.soins++; etat.ecus += 5;
  return true;
}

/** La ville prend un coup ; vrai si elle tombe (les sbires du chapitre sont à moitié à refaire). */
export function frapper(etat, degats = 8) {
  const g = init(etat);
  g.vie -= degats;
  if (g.vie > 0) return false;
  g.vie = VIE; g.sbires = Math.floor(g.sbires / 2); g.defaites++;
  return true;
}

/** Le grand combat s'ouvre quand l'heure et les objectifs du chapitre sont remplis. */
export function combatFinal(etat) {
  const g = init(etat), b = but(g.chapitre);
  return !g.fini && g.chapitre === BOSS && g.temps >= DUREE && g.sbires >= b.sbires && g.soins >= b.soins && g.boss < BOSS_PV;
}
export function blesser(etat) {
  const g = init(etat);
  if (!combatFinal(etat)) return false;
  g.boss++;
  return g.boss >= BOSS_PV;
}

/** Passe au chapitre suivant si tout est rempli ; rend le numéro du chapitre terminé, ou 0. */
export function avancer(etat) {
  const g = init(etat), b = but(g.chapitre);
  if (g.fini || g.temps < DUREE || g.sbires < b.sbires || g.soins < b.soins) return 0;
  if (g.chapitre === BOSS && g.boss < BOSS_PV) return 0;
  const fait = g.chapitre;
  etat.ecus += 50 + fait * 10;
  g.vie = VIE;
  if (fait === CHAPITRES) { g.fini = true; g.zombies = {}; return fait; }
  g.chapitre++; g.temps = 0; g.sbires = 0; g.soins = 0;
  return fait;
}
