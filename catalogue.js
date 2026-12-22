// Le catalogue des applications partagées : un dépôt GitHub public, pas de serveur.
// Lire et télécharger : sans compte. Publier : on ouvre GitHub avec la fiche déjà remplie (il demande le compte).
// Les mêmes règles que catalogue/verifier.py : une fiche qui ne les respecte pas n'est pas affichée.
// Tout ce qui vient d'une fiche est un texte d'inconnu : textContent seulement, jamais innerHTML.
'use strict';
const Catalogue = (() => {
  const DEPOT = '0klavair/badge-applis';
  const PERMISSIONS = ['accueil', 'micro', 'mouvement', 'pile', 'proches', 'reglages', 'wifi'];
  const LIBRES = ['mouvement', 'pile'], TAILLE_MAX = 65536;
  const RAYONS = ['jeux', 'anti-stress', 'outils'];
  const GITHUB = /^https:\/\/(github\.com|raw\.githubusercontent\.com)\/[A-Za-z0-9._\/~%-]+$/;
  // le fichier : figé sur un commit, et sur la seule adresse de GitHub qu'une page web a le droit de lire
  const FICHIER = /^https:\/\/raw\.githubusercontent\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/[0-9a-f]{40}\/[A-Za-z0-9._\/~%-]+\.fapp$/;
  const adresse = (v, forme = GITHUB) => typeof v === 'string' && v.length <= 300 && forme.test(v) && !v.includes('..');
  const texte = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;

  // rend { champ: phrase } ; vide si la fiche est bonne
  function fautes(f) {
    const x = {};
    if (!texte(f?.id, 23) || !/^[a-z0-9]+([._-][a-z0-9]+)*$/.test(f.id)) x.id = '23 caractères au plus : minuscules, chiffres, points et tirets.';
    if (!texte(f?.nom, 14) || new TextEncoder().encode(f.nom).length > 23) x.nom = 'obligatoire, 14 caractères au plus (une lettre accentuée compte double sur 23).';
    if (!texte(f?.detail, 60)) x.detail = 'obligatoire, 60 caractères au plus.';
    if (!texte(f?.auteur, 39) || !/^[A-Za-z0-9](-?[A-Za-z0-9])*$/.test(f.auteur)) x.auteur = 'ton pseudo GitHub, sans @.';
    if (!RAYONS.includes(f?.rayon)) x.rayon = 'choisis un rayon.';
    if (!Array.isArray(f?.permissions) || f.permissions.some(p => !PERMISSIONS.includes(p))) x.permissions = 'autorisations inconnues.';
    if (!adresse(f?.source)) x.source = 'une adresse https sur github.com.';
    if (f?.fichier != null) {
      if (!adresse(f.fichier, FICHIER)) x.fichier = 'l\'adresse d\'un fichier .fapp à un commit précis.';
      else if (!/^[0-9a-f]{64}$/.test(f.sha256)) x.fichier = 'il manque l\'empreinte du fichier.';
    }
    if (!Number.isInteger(f?.version) || f.version < 1) x.version = 'un entier à partir de 1.';
    return x;
  }

  // ---- le fichier lui-même : un module WebAssembly qui porte sa fiche dans une section « badge » ----
  function ficheDedans(o) {
    let i = 8;
    const entier = () => { let v = 0, d = 0, x; do { x = o[i++]; v += (x & 127) * 2 ** d; d += 7; } while (x >= 128 && d <= 35); return v; };
    try {
      while (i < o.length) {
        const genre = o[i++], taille = entier(), fin = i + taille;
        if (genre === 0) {
          const n = entier();
          if (new TextDecoder().decode(o.subarray(i, i + n)) === 'badge') return JSON.parse(new TextDecoder().decode(o.subarray(i + n, fin)));
        }
        i = fin;
      }
    } catch {}
    return null;
  }
  const moduleValide = o => o.length <= TAILLE_MAX && o[0] === 0 && o[1] === 0x61 && o[2] === 0x73 && o[3] === 0x6d;
  const memes = (a, b) => { const x = v => [...new Set(v)].filter(p => !LIBRES.includes(p)).sort().join(); return Array.isArray(a) && x(a) === x(b); };
  const empreinte = async o => [...new Uint8Array(await crypto.subtle.digest('SHA-256', o))].map(b => b.toString(16).padStart(2, '0')).join('');
  async function charger(url) {
    if (!adresse(url, FICHIER)) throw new Error('adresse');
    if (!globalThis.crypto?.subtle) throw new Error('https');
    return ouvrir(url);
  }
  async function ouvrir(url) {
    if (!globalThis.crypto?.subtle) throw new Error('https');
    const r = await fetch(url);
    if (!r.ok) throw new Error('introuvable');
    const o = new Uint8Array(await r.arrayBuffer());
    if (!moduleValide(o)) throw new Error('format');
    return o;
  }
  // le fichier est-il bien celui qui a été relu, et dit-il la même chose que la fiche ? rend les octets ou lève la raison
  async function telecharger(f) {
    const o = /^applis\/[a-z0-9._-]+\.fapp$/.test(f.fichier) ? await ouvrir(f.fichier) : await charger(f.fichier);
    if (await empreinte(o) !== f.sha256) throw new Error('empreinte');
    const d = ficheDedans(o);
    if (!d || d.id !== f.id || d.version !== f.version || !memes(d.permissions, f.permissions)) throw new Error('fiche');
    return o;
  }
  const RAISONS = { adresse:'adresse refusée.', https:'ouvre le site en https pour vérifier le fichier.', introuvable:'le fichier n\'est plus là.',
    format:'ce n\'est pas une application du badge.', empreinte:'le fichier a changé depuis la relecture.', fiche:'le fichier ne dit pas la même chose que sa fiche.' };
  const raison = e => RAISONS[e?.message] ?? 'téléchargement impossible.';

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

  return { DEPOT, PERMISSIONS, RAYONS, TAILLE_MAX, fautes, lire, lienPublier, charger, telecharger, empreinte, ficheDedans, raison, page:`https://github.com/${DEPOT}` };
})();
