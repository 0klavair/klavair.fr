// Montrer sa ville : elle tient dans un lien. Ce qui vient d'ailleurs est vérifié champ par champ.
import * as J from './jeu.js';

const texte = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>{}]/g, '').slice(0, n);
const dans = (v, liste, defaut = liste[0]) => liste.includes(v) ? v : defaut;
const nombre = (v, min, max, defaut) => Number.isFinite(+v) ? Math.max(min, Math.min(max, +v)) : defaut;
const couleur = (v, defaut) => /^#[0-9a-f]{6}$/i.test(v) ? v : defaut;

function habitant(h, i) {
  return { id:/^[a-z0-9-]{1,24}$/i.test(h?.id) ? h.id : 'x' + i, nom:texte(h?.nom, 24) || 'Badge', moi:!!h?.moi,
    forme:dans(h?.forme, J.FORMES), peau:dans(h?.peau, J.PEAUX), couleur:couleur(h?.couleur, J.COULEURS[0]), iris:couleur(h?.iris, '#141522'),
    oeil:dans(h?.oeil, J.YEUX), larg:nombre(h?.larg, 60, 140, 100), haut:nombre(h?.haut, 60, 140, 100), ecart:nombre(h?.ecart, 60, 140, 100),
    caractere:dans(h?.caractere, J.CARACTERES), passion:dans(h?.passion, J.PASSIONS), metier:dans(h?.metier, Object.keys(J.METIERS)),
    aime:dans(h?.aime, Object.keys(J.OBJETS)), humeur:nombre(h?.humeur, 0, 100, 70), energie:nombre(h?.energie, 0, 100, 80),
    decalage:nombre(h?.decalage, -2, 2, 0), maison:Math.floor(nombre(h?.maison, 0, 999, i)) };
}

export function verifier(v) {
  if (v?.v !== 1 || !Array.isArray(v.habitants) || !v.habitants.length) throw new Error('ville illisible');
  return { v:1, graine:texte(v.graine, 16).replace(/[^a-z0-9]/gi, '') || 'ile', nom:texte(v.nom, 24) || 'Badgeville', jour:nombre(v.jour, 1, 1e5, 1),
    programme:dans(v.programme, J.PROGRAMMES, null), habitants:v.habitants.slice(0, 48).map(habitant) };
}
export const emballer = (etat, nom) => verifier({ v:1, graine:etat.graine, nom, jour:etat.jour, programme:etat.maire?.programme, habitants:etat.habitants });

const enBase = octets => btoa(Array.from(octets, c => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deBase = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const passer = async (octets, flux) => new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(flux)).arrayBuffer());

export const coder = async ville => enBase(await passer(new TextEncoder().encode(JSON.stringify(ville)), new CompressionStream('gzip')));
export async function decoder(code) {
  const brut = code.trim().replace(/^.*#v=/, '');
  if (brut.length > 20000) throw new Error('ville trop grande');
  return verifier(JSON.parse(new TextDecoder().decode(await passer(deBase(brut), new DecompressionStream('gzip')))));
}

/** La partie qu'on regarde chez un autre : jamais enregistrée. */
export function visite(ville) {
  const etat = J.creer(ville.graine, new Date().toISOString().slice(0, 10));
  return Object.assign(etat, { nom:ville.nom, jour:ville.jour, habitants:ville.habitants, candidats:[], missions:[], journal:[],
    maire:ville.programme ? { id:ville.habitants[0].id, programme:ville.programme } : null });
}

/** Ville commune : leurs badges (et quelques voisins) viennent vivre chez moi. */
export function reunir(etat, ville) {
  const marque = 'a' + ville.graine.slice(0, 8) + '-';
  etat.habitants = etat.habitants.filter(h => !h.id.startsWith(marque));
  const venus = [...ville.habitants.filter(h => h.moi), ...ville.habitants.filter(h => !h.moi)].slice(0, 8);
  for (const [i, h] of venus.entries()) etat.habitants.push({ ...h, id:(marque + h.id).slice(0, 24), moi:false, ami:ville.nom, maison:30 + i });
  return venus.length;
}

// sur le Wi-Fi de la maison, le petit serveur du PC garde les villes déposées
export const villesDuReseau = () => fetch('villages', { cache:'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
export const villeDuReseau = id => fetch('villages/' + encodeURIComponent(id), { cache:'no-store' }).then(r => r.json()).then(verifier);
export const deposer = ville => fetch('villages', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(ville) }).then(r => r.ok).catch(() => false);
