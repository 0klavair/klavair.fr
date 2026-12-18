// Le scénario à l'écran : objectif du moment, trouvailles, services, surprises, clés. Les règles sont dans histoire.js.
import * as H from './histoire.js';
import { monde } from './monde.js';
import { gerbe, materialiser } from './pixels.js';

export function aventure({ scene, camera, etat, t, el, bouton, ouvrir, page, fermer, sauver, majHud, actors, trouver, allerVers, profil, dedans }) {
  const av = H.init(etat), mo = monde(scene), jour = H.special();
  const acteur = id => actors().find(a => a.h.id === id);
  const nom = id => trouver(etat, id)?.nom ?? '?';
  const objet = k => t('av.obj.' + k);
  av.demandes = av.demandes.filter(d => trouver(etat, d.id) && (!d.vers || trouver(etat, d.vers)));
  while (av.sol.length < 7 && H.pousser(etat));
  while (av.demandes.length < 2 && H.demander(etat));

  const quete = el('button', undefined, { id:'quete', onclick:() => page('aventure') });
  const annonce = el('div', undefined, { id:'annonce', hidden:true });
  annonce.setAttribute('role', 'status');
  document.body.append(quete, annonce);
  let fin = 0;
  function dire(texte) {
    annonce.textContent = texte; annonce.hidden = false; materialiser(annonce, { pas:9, duree:450 });
    clearTimeout(fin); fin = setTimeout(() => annonce.hidden = true, 3200);
  }
  const consigne = d => t('av.demande.' + d.type, { nom:nom(d.id), vers:nom(d.vers), obj:d.obj ? objet(d.obj) : '', prix:d.prix });

  function maj() {
    const cle = H.verifier(etat);
    mo.cles(av.cle); mo.poser(av.sol);
    const p = H.progres(etat);
    quete.replaceChildren();
    const pastille = el('i'); pastille.style.background = p?.couleur ?? '#f6c31c';
    quete.append(pastille, el('b', p ? t('av.cle', { n:p.rang }) : t('av.finTitre')), el('span', p ? `${t('av.but.' + p.but)} ${p.fait}/${p.n}` : t('av.special.' + jour)));
    sauver(); majHud();
    if (cle) {
      for (let i = 0; i < 4; i++) setTimeout(() => gerbe(innerWidth * (.2 + i * .2), innerHeight * (.25 + (i % 2) * .15), 50), i * 160);
      ouvrir('profil', el('h2', t('av.trouvee', { n:cle.rang })), el('p', t('av.histoire.' + (cle.rang - 1))), el('p', t('av.gagne', { n:cle.prix })),
        bouton(t('av.suite'), () => page('aventure'), { className:'choix' }));
    }
  }

  function aller(x, z) { fermer(); const a = { pos:{ x, z } }; vers(a); }
  let vers = () => {};

  const PAGES = () => {
    const p = H.progres(etat);
    const sac = H.TROUVAILLES.map(x => {
      const n = av.album[x.k] ?? 0, c = el('div', undefined, { className:'case' }), i = el('i');
      i.style.background = n ? x.couleur : '#d8d8d2';
      c.append(i, el('span', n ? objet(x.k) : '?'), el('small', n ? '×' + (av.sac[x.k] ?? 0) : ''));
      return c;
    });
    const album = el('div', undefined, { className:'album' }); album.append(...sac);
    return [el('h2', t('av.titre')), el('p', p ? t('av.histoireIntro') : t('av.fini')),
      el('p', `${t('av.cles')} ${av.cle}/${H.CLES.length}${p ? ' · ' + t('av.but.' + p.but) + ' ' + p.fait + '/' + p.n : ''}`, { className:'dit' }),
      el('p', `${t('av.aujourdhui')} : ${t('av.special.' + jour)}`),
      el('h2', t('av.services')),
      ...(av.demandes.length ? av.demandes.map(d => bouton(consigne(d), () => { const a = acteur(d.id); if (a) { allerVers(a); profil(a); } }, { className:'choix' })) : [el('p', t('av.aucun'))]),
      el('h2', `${t('av.album')} ${Object.keys(av.album).length}/${H.TROUVAILLES.length}`), album];
  };

  // ce que la fiche d'un habitant montre en plus
  function fiche(a) {
    const id = a.h.id, n = H.niveau(etat, id), d = H.faisable(etat, id), attend = av.demandes.find(x => x.id === id);
    const coeurs = el('p', '♥'.repeat(n) + '♡'.repeat(5 - n), { className:'coeurs', ariaLabel:t('av.coeurs', { n }) });
    const plus = [coeurs];
    if (attend) plus.push(el('p', consigne(attend), { className:'dit' }));
    if (d) plus.push(bouton(t(d.type === 'message' ? 'av.donnerMessage' : 'av.rendre'), () => {
      const gain = H.rendre(etat, d);
      if (!gain) return;
      a.lift = .001; a.dy = 3.4; gerbe(innerWidth / 2, innerHeight * .4, 40);
      dire(t('av.merci', { nom:a.h.nom, n:gain })); profil(a); maj();
    }, { className:'choix service' }));
    if (n >= 2) plus.push(bouton(t('av.enVrai', { nom:a.h.nom }), () => {
      const h = a.h, choix = {};
      for (const k of ['forme', 'peau', 'couleur', 'iris', 'oeil', 'larg', 'haut', 'ecart', 'fond']) if (h[k] !== undefined) choix[k] = h[k];
      localStorage.setItem('badge_choix', JSON.stringify(choix));
      location.href = 'recit.html#1';
    }, { className:'choix envrai' }));
    return plus;
  }

  // les surprises : la ville ne reste jamais tranquille longtemps
  let prochainSol = 8, prochaineDemande = 30, prochaineSurprise = 14, t0 = 0;
  const hasard = liste => liste[Math.floor(Math.random() * liste.length)];
  function surprise(temps, nuit) {
    const dehors = actors().filter(a => a.visible);
    const choix = [nuit > .5 ? 'etoile' : 'ballon', nuit > .5 ? 'etoile' : 'ballon', 'cadeau', 'chamaillerie'];
    if (jour === 'ballons') choix.push('ballon', 'ballon');
    if (jour === 'etoiles') choix.push('etoile', 'etoile');
    const k = hasard(choix);
    if (k === 'ballon' || k === 'etoile') { if (mo.lancer(k, temps)) dire(t('av.' + k)); return; }
    if (dehors.length < 2) return;
    const a = hasard(dehors);
    if (k === 'cadeau') {
      const x = hasard(H.TROUVAILLES);
      av.album[x.k] = (av.album[x.k] ?? 0) + 1; av.sac[x.k] = (av.sac[x.k] ?? 0) + 1; a.lift = .001; a.dy = 3;
      dire(t('av.cadeauVoisin', { nom:a.h.nom, obj:objet(x.k) })); maj();
    } else {
      const b = hasard(dehors.filter(x => x !== a));
      dire(t('av.chamaillerie', { a:a.h.nom, b:b.h.nom })); a.lift = b.lift = .001; a.dy = b.dy = 2.6;
    }
  }

  const marques = [];
  return {
    fiche, maj, dire,
    page:PAGES,
    seDeplacer(f) { vers = a => f(a.pos.x, a.pos.z); },
    parle(h) { if (H.connaitre(etat, h.id)) dire(t('av.coeurPlus', { nom:h.nom })); maj(); },
    offre(h, adore) { if (H.aimer(etat, h.id, adore ? 6 : 3)) dire(t('av.coeurPlus', { nom:h.nom })); maj(); },
    demarrer() {
      const aujourdhui = new Date().toDateString();
      if (av.cadeau !== aujourdhui && actors().length) {
        av.cadeau = aujourdhui;
        const a = hasard(actors()), gain = 6 + Math.floor(Math.random() * 4) * 3;
        etat.ecus += gain;
        dire(t('av.bienvenue', { nom:a.h.nom, n:gain, jour:'@av.special.' + jour }));
      }
      maj();
    },
    vivre(temps, nuit) {
      const pasDedans = !dedans();
      marques.length = 0;
      if (pasDedans) for (const d of av.demandes) for (const id of d.vers ? [d.id, d.vers] : [d.id]) { const a = acteur(id); if (a?.visible) marques.push(a.sprite.position); }
      mo.marquer(marques); mo.vivre(temps);
      if (!t0) t0 = temps;
      const s = temps - t0;
      if (s > prochainSol) { prochainSol = s + 9; if (H.pousser(etat)) { mo.poser(av.sol); sauver(); } }
      if (s > prochaineDemande) { prochaineDemande = s + 40; const d = H.demander(etat); if (d) { dire(t('av.besoin', { nom:nom(d.id) })); sauver(); } }
      if (s > prochaineSurprise && pasDedans && !mo.vol) { prochaineSurprise = s + 28 + Math.random() * 20; surprise(temps, nuit); }
    },
    // vrai si le doigt a attrapé quelque chose
    toucher(x, y) {
      if (dedans()) return false;
      const c = mo.toucher(x, y, camera);
      if (!c) return false;
      if (c.vol) {
        const gain = H.colis(etat);
        mo.finir(); gerbe(x, y, 60); dire(t('av.colis.' + c.vol, { n:gain }));
      } else {
        const r = H.ramasser(etat, c.objet);
        gerbe(x, y, r.nouveau ? 40 : 18);
        dire(r.perdu ? t('av.perduTrouve', { nom:nom(r.perdu), obj:objet(r.k) }) : t(r.nouveau ? 'av.nouveau' : 'av.ramasse', { obj:objet(r.k), n:r.gain }));
      }
      maj();
      return true;
    },
  };
}
