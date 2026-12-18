// Les textes sont dans langues/<code>.json. Ajouter une langue : un fichier, et son code ci-dessous.
export const LANGUES = ['fr', 'en'];
let textes = {}, secours = {};
export let code = 'fr';

export async function charger(demande) {
  const voulu = demande || localStorage.getItem('langue') || navigator.language.slice(0, 2);
  code = LANGUES.includes(voulu) ? voulu : 'fr';
  const lire = c => fetch(`langues/${c}.json`).then(r => r.json());
  secours = await lire('fr');
  textes = code === 'fr' ? secours : await lire(code).catch(() => secours);
  localStorage.setItem('langue', code);
  document.documentElement.lang = code;
}

const chemin = (objet, cle) => cle.split('.').reduce((o, k) => o?.[k], objet);
export const brut = cle => chemin(textes, cle) ?? chemin(secours, cle) ?? cle;

// {nom} remplacé par vars.nom ; une valeur « @passion.football » est elle-même traduite.
export function t(cle, vars = {}, graine = Math.random()) {
  let v = brut(cle);
  if (Array.isArray(v)) v = v[Math.floor(graine * v.length) % v.length];
  return String(v).replace(/\{(\w+)\}/g, (tout, nom) => {
    const x = vars[nom];
    return x === undefined ? tout : String(x).startsWith('@') ? t(String(x).slice(1), vars, graine) : x;
  });
}
