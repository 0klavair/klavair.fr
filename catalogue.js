// Le catalogue des applications partagées : un dépôt GitHub public, pas de serveur.
// Lire et télécharger : sans compte. Publier : on ouvre GitHub avec la fiche déjà remplie (il demande le compte).
// Les mêmes règles que catalogue/verifier.py : une fiche qui ne les respecte pas n'est pas affichée.
// Tout ce qui vient d'une fiche est un texte d'inconnu : textContent seulement, jamais innerHTML.
'use strict';
const Catalogue = (() => {
  const DEPOT = '0klavair/badge-applis';
  const PERMISSIONS = ['fichiers', 'micro', 'mouvement', 'proches', 'pile', 'wifi'];
  const RAYONS = ['jeux', 'anti-stress', 'outils'];
  const GITHUB = /^https:\/\/(github\.com|raw\.githubusercontent\.com)\/[A-Za-z0-9._\/~%-]+$/;
  const adresse = v => typeof v === 'string' && v.length <= 300 && GITHUB.test(v) && !v.includes('..');
  const texte = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

  // rend { champ: phrase } ; vide si la fiche est bonne
  function fautes(f) {
    const x = {};
    if (!texte(f?.id, 23) || !/^[a-z0-9]+([._-][a-z0-9]+)*$/.test(f.id)) x.id = '23 caractères au plus : minuscules, chiffres, points et tirets.';
    if (!texte(f?.nom, 14)) x.nom = 'obligatoire, 14 caractères au plus.';
    if (!texte(f?.detail, 60)) x.detail = 'obligatoire, 60 caractères au plus.';
    if (!texte(f?.auteur, 39) || !/^[A-Za-z0-9](-?[A-Za-z0-9])*$/.test(f.auteur)) x.auteur = 'ton pseudo GitHub, sans @.';
    if (!RAYONS.includes(f?.rayon)) x.rayon = 'choisis un rayon.';
    if (!Array.isArray(f?.permissions) || f.permissions.some(p => !PERMISSIONS.includes(p))) x.permissions = 'autorisations inconnues.';
    if (!adresse(f?.source)) x.source = 'une adresse https sur github.com.';
    if (f?.fichier != null && !(adresse(f.fichier) && f.fichier.endsWith('.fapp'))) x.fichier = 'une adresse sur github.com qui finit par .fapp.';
    if (!Number.isInteger(f?.version) || f.version < 1) x.version = 'un entier à partir de 1.';
    return x;
  }

  async function lire() {
    const garde = JSON.parse(sessionStorage.getItem('badge_catalogue') || 'null');
    if (garde && Date.now() - garde.le < 5 * 60e3) return garde.fiches;
    const r = await fetch(`https://api.github.com/repos/${DEPOT}/contents/applis`);
    if (!r.ok) throw new Error('github ' + r.status);
    const lues = await Promise.all((await r.json()).filter(f => f.name.endsWith('.json')).slice(0, 200).map(async f => {
      try {
        const fiche = await (await fetch(f.download_url)).json();
        return f.name === fiche.id + '.json' && !Object.keys(fautes(fiche)).length ? fiche : null;
      } catch { return null; }
    }));
    const fiches = lues.filter(Boolean);
    sessionStorage.setItem('badge_catalogue', JSON.stringify({ le:Date.now(), fiches }));
    return fiches;
  }

  // GitHub : « nouveau fichier » prérempli ; sans droit d'écriture il propose tout seul une copie puis une demande
  const lienPublier = f => `https://github.com/${DEPOT}/new/main?filename=${encodeURIComponent(`applis/${f.id}.json`)}&value=${encodeURIComponent(JSON.stringify(f, null, 2) + '\n')}`;

  return { DEPOT, PERMISSIONS, RAYONS, fautes, lire, lienPublier, page:`https://github.com/${DEPOT}` };
})();
