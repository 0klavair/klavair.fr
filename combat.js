// La guerre des couleurs à l'écran. Le Grand Gris et ses sbires sont de vrais rendus de badges, éteints et assombris.
import * as C from './campagne.js';
import { gerbe } from './pixels.js';

const LOOK = { peau:'noir', couleur:'#8b8f9c', iris:'#ff2b2b', oeil:'carre', larg:90, haut:70, ecart:100, humeur:80 };

export function combat({ etat, t, el, bouton, ouvrir, page, sauver, majHud, camera, V, figurant, dessiner, cacher, actors, annoncer, calme, pause }) {
  const g = C.init(etat);
  const barre = el('button', undefined, { id:'menace', onclick:() => page('guerre') });
  document.body.append(barre);
  let boss = null, pret = [], sbires = [], dernierGeste = performance.now(), avant = 0;
  let vague = 20, aspiration = 75, ombre = 45, sauvegarde = 0, horloge = 0, affichage = 0, finVisite = 0;
  for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, () => dernierGeste = performance.now(), true);

  const hasard = l => l[Math.floor(Math.random() * l.length)];
  const bord = () => { const q = Math.random() * Math.PI * 2; return { x:Math.cos(q) * 17, z:Math.sin(q) * 11 + 2 }; };

  function creerSbire() {
    const s = pret.pop() ?? figurant({ ...LOOK, forme:hasard(['N10_etoile', 'G', 'L', 'N1_galet']), maison:0 });
    const d = bord(), libres = actors().filter(a => a.visible && !C.zombie(etat, a.h.id));
    s.pos.set(d.x, 0, d.z);
    s.proie = Math.random() < .5 && libres.length ? hasard(libres) : null;   // un habitant, sinon la fontaine
    s.pv = 3; s.coup = 0;
    sbires.push(s);
  }
  function retirer(s) { sbires.splice(sbires.indexOf(s), 1); cacher(s); pret.push(s); }
  function visiteDuGris(temps, duree) {
    boss ??= figurant({ ...LOOK, forme:'N10_etoile', couleur:'#3b2a52', maison:1 });
    boss.arrivee = temps; finVisite = temps + duree;
  }
  const chapitreTitre = () => t('guerre.titre.' + (g.chapitre - 1));

  function majBarre() {
    const b = C.but(g.chapitre), reste = Math.max(0, Math.ceil((C.DUREE - g.temps) / 60));
    barre.replaceChildren(el('b', g.fini ? t('guerre.gagne') : t('guerre.chapitre', { n:g.chapitre })),
      el('span', g.fini ? '' : C.combatFinal(etat) ? t('guerre.boss', { n:C.BOSS_PV - g.boss })
        : `${t('guerre.sbires')} ${Math.min(g.sbires, b.sbires)}/${b.sbires} · ${t('guerre.soins')} ${Math.min(g.soins, b.soins)}/${b.soins} · ${reste ? reste + ' min' : '✓'}`));
    const vie = el('i'); vie.style.width = g.vie + '%'; vie.className = g.vie < 35 ? 'bas' : '';
    const jauge = el('em'); jauge.append(vie); jauge.title = t('guerre.vie');
    barre.append(jauge);
  }

  function chapitre() {
    const fait = C.avancer(etat);
    if (!fait) return;
    for (let i = 0; i < 6; i++) setTimeout(() => gerbe(innerWidth * (.1 + i * .16), innerHeight * (.2 + (i % 3) * .15), 60), i * 130);
    for (const s of [...sbires]) retirer(s);
    sauver(); majHud(); majBarre();
    ouvrir('profil', el('h2', t(fait === C.CHAPITRES ? 'guerre.fin' : 'guerre.gagneChapitre', { n:fait })), el('p', t('guerre.recit.' + (fait - 1))),
      el('p', t('av.gagne', { n:50 + fait * 10 })), bouton(t('av.suite'), () => page('guerre'), { className:'choix' }));
  }

  const PAGE = () => {
    const b = C.but(g.chapitre), heures = Math.floor(C.joue(etat) / 3600), min = Math.floor(C.joue(etat) % 3600 / 60);
    return [el('h2', t('guerre.nom')), el('p', t('guerre.intro')),
      el('p', g.fini ? t('guerre.gagne') : `${t('guerre.chapitre', { n:g.chapitre })} / ${C.CHAPITRES} · ${chapitreTitre()}`, { className:'dit' }),
      ...(g.fini ? [] : [el('p', `${t('guerre.sbires')} : ${g.sbires}/${b.sbires}`), el('p', `${t('guerre.soins')} : ${g.soins}/${b.soins}`),
        el('p', `${t('guerre.heure')} : ${Math.floor(g.temps / 60)}/60 min`), ...(g.chapitre === C.BOSS ? [el('p', t('guerre.annonceBoss'))] : [])]),
      el('p', `${t('guerre.vie')} : ${g.vie}/${C.VIE} · ${t('guerre.gris', { n:Object.keys(g.zombies).length })}`),
      el('p', t('guerre.joue', { h:heures, m:min })), el('p', t('guerre.aide'))];
  };

  const v = new V();
  const loin = (s, x, y) => { v.copy(s.sprite.position).project(camera); return v.z < 1 ? Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y) : Infinity; };

  majBarre();
  return {
    page:PAGE,
    zombie:id => C.zombie(etat, id),
    // le doigt : le Gris, un sbire, puis un zombie
    toucher(x, y) {
      if (boss && finVisite && loin(boss, x, y) < 80) {
        gerbe(x, y, 14);
        if (C.combatFinal(etat)) {
          boss.coup = .25;
          if (C.blesser(etat)) { annoncer(t('guerre.vaincu')); finVisite = 0; cacher(boss); chapitre(); }
          else if (g.boss % 15 === 0) { for (let i = 0; i < 5; i++) creerSbire(); annoncer(t('guerre.renforts')); }
        } else annoncer(t('guerre.invincible'));
        majBarre(); return true;
      }
      for (const s of sbires) if (loin(s, x, y) < 48) {
        s.coup = .2; gerbe(x, y, 8);
        if (--s.pv <= 0) { C.abattre(etat); gerbe(x, y, 34); retirer(s); majHud(); chapitre(); }
        majBarre(); return true;
      }
      for (const a of actors()) if (a.visible && C.zombie(etat, a.h.id) && loin(a, x, y) < 48) {
        a.lift = .001; a.dy = 2.2; gerbe(x, y, 10);
        if (C.soigner(etat, a.h.id)) { gerbe(x, y, 70); annoncer(t('guerre.soigne', { nom:a.h.nom })); sauver(); majHud(); chapitre(); }
        majBarre(); return true;
      }
      return false;
    },
    vivre(temps) {
      const dt = avant ? Math.min(.25, temps - avant) : 0; avant = temps;
      // on ne compte que le temps vraiment joué : page visible et un geste dans les 90 dernières secondes
      const actif = !document.hidden && performance.now() - dernierGeste < 90000;
      if (actif) { C.compter(etat, dt); horloge += dt; }
      if (temps > sauvegarde) { sauvegarde = temps + 10; sauver(); }
      if (temps > affichage) { affichage = temps + 1; majBarre(); chapitre(); }
      const gele = pause() || !actif;
      if (!gele && !g.fini) {
        const retour = g.chapitre > C.BOSS;   // après la victoire, il ne reste que des traînards
        if (horloge > vague) {
          vague = horloge + (retour ? 55 : Math.max(22, 48 - g.chapitre * 2));
          const n = retour ? 2 : Math.min(6, 2 + Math.floor(g.chapitre / 3));
          for (let i = 0; i < n && sbires.length < 8; i++) creerSbire();
          annoncer(t('guerre.attaque'));
        }
        if (!retour && horloge > aspiration) {
          aspiration = horloge + 150;
          const libres = actors().filter(a => a.visible && !C.zombie(etat, a.h.id));
          const pris = libres.sort(() => Math.random() - .5).slice(0, 2);
          if (pris.length) {
            visiteDuGris(temps, 9);
            for (const a of pris) C.aspirer(etat, a.h.id);
            annoncer(t('guerre.aspire', { a:pris.map(a => a.h.nom).join(', ') }));
            sauver();
          }
        }
        if (!retour && horloge > ombre) { ombre = horloge + 240; visiteDuGris(temps, 8); }
      }
      if (C.combatFinal(etat) && (!boss || !finVisite)) visiteDuGris(temps, 1e9);
      // les sbires avancent
      for (const s of [...sbires]) {
        const cible = s.proie ? s.proie.pos : { x:0, z:5.6 };
        const dx = cible.x - s.pos.x, dz = cible.z - s.pos.z, d = Math.hypot(dx, dz);
        s.coup = Math.max(0, s.coup - dt);
        if (!gele && !s.coup) { const pas = Math.min(d, dt * (.75 + g.chapitre * .04)); s.pos.x += dx / (d || 1) * pas; s.pos.z += dz / (d || 1) * pas; s.cap = Math.atan2(dx, dz); }
        const saut = calme ? 0 : Math.abs(Math.sin(temps * 7 + s.phase)) * .22;
        dessiner(s, { taille:s.coup ? .8 : .72, y:saut, rot:s.coup ? Math.sin(temps * 60) * .3 : Math.sin(temps * 7 + s.phase) * .12, gris:.55, teinte:[.62, .5, .85] });
        if (d < .9 && !gele) {
          if (s.proie) { if (C.aspirer(etat, s.proie.h.id)) annoncer(t('guerre.aspire', { a:s.proie.h.nom })); }
          else if (C.frapper(etat)) annoncer(t('guerre.defaite')); else annoncer(t('guerre.touchee'));
          retirer(s); sauver(); majBarre();
        }
      }
      // le Grand Gris : il plane au-dessus de la ville
      if (boss && finVisite) {
        if (temps > finVisite) { finVisite = 0; cacher(boss); }
        else {
          const final = C.combatFinal(etat), a = temps * (final ? .35 : .18);
          boss.coup = Math.max(0, (boss.coup ?? 0) - dt);
          boss.pos.set(Math.sin(a) * 6, 0, Math.cos(a * 1.7) * 3 - 1); boss.cap = 0;
          dessiner(boss, { taille:boss.coup ? 3.4 : 3, y:2.2 + Math.sin(temps * 1.5) * .35, rot:boss.coup ? Math.sin(temps * 55) * .15 : Math.sin(temps) * .08, gris:.45, teinte:[.5, .28, .75] });
        }
      }
    },
  };
}
