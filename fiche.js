// La page perso et les rencontres : ce que les deux pages partagent.
// Règle du contrat (badge3/contrat/echange.md) : le badge ne transporte que { ou, pseudo }, jamais une adresse.
// Tout ce qui vient d'un autre badge est un texte d'inconnu : textContent seulement, jamais innerHTML.
'use strict';
const Fiche = (() => {
  let reseaux = [];
  const pret = fetch('liens.json').then(r => r.json()).then(j => reseaux = j.liens);

  const el = (balise, attributs = {}, ...enfants) => {
    const e = Object.assign(document.createElement(balise), attributs);
    e.append(...enfants.filter(Boolean));
    return e;
  };
  const texte = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const couleur = v => /^#[0-9a-f]{6}$/i.test(v) ? v : '#d8d8d4';
  const valide = l => { const r = reseaux.find(x => x.id === l?.ou); return r && typeof l.pseudo === 'string' && new RegExp(r.motif).test(l.pseudo) ? r : null; };

  // la carte telle que les autres la voient ; exemple : les liens ne s'ouvrent pas
  function carte(f, { exemple = false } = {}) {
    const liens = el('ul', { className:'liens' });
    for (const l of (Array.isArray(f.liens) ? f.liens : []).slice(0, 6)) {
      const r = valide(l);
      if (!r) continue;
      const contenu = [el('b', { textContent:r.nom }), el('span', { textContent:'@' + l.pseudo })];
      liens.append(el('li', {}, exemple ? el('a', {}, ...contenu)
        : el('a', { href:r.url.replace('{pseudo}', encodeURIComponent(l.pseudo)), target:'_blank', rel:'noopener noreferrer' }, ...contenu)));
    }
    const rond = el('i', { className:'rond' });
    rond.style.background = couleur(f.visage?.couleur);
    return el('article', { className:'carte' },
      el('header', {}, rond, el('h3', { textContent:texte(f.nom, 24) || 'sans nom' })),
      f.mot ? el('p', { textContent:texte(f.mot, 80) }) : null,
      liens.children.length ? liens : null);
  }

  // l'état de la liaison, en haut de page : brancher, ou pourquoi ce n'est pas possible
  function liaison(zone, quandBranche) {
    let serie = null;
    BadgeUSB.ecouter(e => {
      const dire = (phrase, bouton) => zone.replaceChildren(el('span', { textContent:phrase }), bouton ?? '');
      if (e.branche && e.info) dire(e.test ? 'badge de test branché' : 'badge branché');
      else if (e.branche) dire('ce badge ne répond pas : son logiciel n\'est pas encore à jour');
      else if (!e.possible) dire('pour brancher ton badge : un ordinateur, avec Chrome ou Edge');
      else dire('aucun badge branché', el('button', { type:'button', textContent:'brancher mon badge', onclick:() => BadgeUSB.chercher().catch(x => x.name === 'NotFoundError' || dire(x.message === 'occupe' ? 'le port est pris par un autre programme' : 'branchement impossible')) }));
      const cle = e.branche && e.info ? e.info.serie + (e.test ? 't' : '') : null;
      if (cle !== serie) { serie = cle; pret.then(() => quandBranche(e)); }
    });
  }

  return { pret, el, carte, liaison, valide, get reseaux() { return reseaux; } };
})();
