// Liaison avec le badge, partagée par toutes les pages : vraie carte en USB (Web Serial), ou badge simulé (mode test).
//
// Protocole (brouillon de site_proto/dev.html) : une ligne JSON par message, 115200 bauds.
//   {"op":"hello"}                      -> {"ok":true, nom, version, serie, premiere, visage, applis:[id]}
//   {"op":"visage","visage":{...}}      -> {"ok":true}
//   {"op":"installer","id":"..."}        -> {"ok":true}      {"op":"retirer","id":"..."} -> {"ok":true}
// Page perso et rencontres : contrat commun avec le logiciel du badge, badge3/contrat/echange.md.
//   fiche, rencontres, oublier, bloquer, heure, vu, bloques, debloquer. Proposé, pas encore sur le badge : installer un
//   fichier par morceaux (hello porte alors « fapp » : la taille maximale), applis, retirer.
// Le logiciel du badge ne répond pas encore à ces messages : seul le mode test les joue en entier.
'use strict';
const BadgeUSB = (() => {
  const ESPRESSIF = 0x303a;
  const ecouteurs = new Set();
  let port = null, lecteur = null, tampon = '', attentes = [];
  let info = null;        // réponse à hello, null si muet ou débranché
  let branche = false;

  // ---- mode test : un faux badge gardé dans le navigateur, pour essayer sans carte ----
  const ETAT_NEUF = { premiere:true, visage:null, applis:[], serie:'TEST-0001' };
  const FICHE_VIDE = { partage:false, nom:'', mot:'', liens:[] };
  // des rencontres inventées, qui n'existent qu'en mode test (les pages les disent « exemple » et n'ouvrent pas leurs liens)
  const exemples = () => [
    { id:'ex000001', le:'2026-12-22 18:40', fois:2, nom:'exemple : léa', mot:'salut, moi c\'est léa', liens:[{ ou:'instagram', pseudo:'exemple' }, { ou:'youtube', pseudo:'exemple' }], visage:{ couleur:'#ffd23f' }, nouveau:true },
    { id:'ex000002', le:'2026-12-22 17:05', fois:1, nom:'exemple : sami', mot:'je cherche des joueurs de dames', liens:[{ ou:'tiktok', pseudo:'exemple' }], visage:{ couleur:'#1aa9f0' }, nouveau:true },
    { id:'ex000003', le:null, fois:4, nom:'exemple : noé', mot:'', liens:[], visage:{ couleur:'#ff3d8b' }, nouveau:false },
  ];
  const lireTest = () => JSON.parse(localStorage.getItem('badge_test') || 'null');   // { actif, branche, etat }
  const ecrireTest = t => { localStorage.setItem('badge_test', JSON.stringify(t)); signaler(); };
  function repondreTest(m) {
    const t = lireTest(), e = t.etat;
    e.fiche ??= { ...FICHE_VIDE }; e.rencontres ??= exemples(); e.bloques ??= [];
    if (m.op === 'hello') return { ok:true, nom:'badge', version:'0.3 (simulé)', serie:e.serie, premiere:e.premiere, visage:e.visage, applis:e.applis, contrat:4, fapp:65536, fiche:e.fiche, rencontres:e.rencontres.filter(r => r.nouveau).length };
    if (m.op === 'rencontres') {   // 8 par réponse, comme le badge
      const de = m.apres || 0;
      return { ok:true, liste:e.rencontres.slice(de, de + 8), suite:de + 8 < e.rencontres.length ? de + 8 : 0 };
    }
    if (m.op === 'bloques') return { ok:true, liste:e.bloques };
    if (m.op === 'heure') return { ok:true };
    e.ajoutees ??= [];
    if (m.op === 'applis') return { ok:true, liste:e.ajoutees };
    if (m.op === 'installer' && (m.taille || m.fin || m.annule || m.b64)) {   // un fichier ; sans ça, une appli d'exemple par son id
      if (m.annule) { delete e.recoit; ecrireTest(t); return { ok:true }; }
      if (m.taille) {   // annonce
        if (m.taille > 65536) return { ok:false, err:'taille' };
        if (e.ajoutees.some(a => a.id === m.id && a.version > m.version)) return { ok:false, err:'version' };
        e.recoit = { id:m.id, version:m.version, taille:m.taille, b64:'', recu:0 };
        ecrireTest(t); return { ok:true, morceau:600 };
      }
      const r = e.recoit;
      if (!r) return { ok:false, err:'debut', recu:0 };
      if (m.b64) {
        if (m.debut !== r.recu) return { ok:false, err:'debut', recu:r.recu };
        const octets = atob(m.b64);
        r.b64 = btoa(atob(r.b64) + octets); r.recu += octets.length;
        ecrireTest(t); return { ok:true, recu:r.recu };
      }
      // fin : le vrai badge recalcule aussi l'empreinte ; le faux se contente de la taille et de la fiche
      if (r.recu !== r.taille) return { ok:false, err:'taille' };
      const d = typeof Catalogue === 'undefined' ? null : Catalogue.ficheDedans(Uint8Array.from(atob(r.b64), c => c.charCodeAt(0)));
      if (!d) return { ok:false, err:'format' };
      const remplace = e.ajoutees.some(a => a.id === r.id);
      e.ajoutees = [...e.ajoutees.filter(a => a.id !== r.id), { id:r.id, nom:d.nom, version:r.version, taille:r.taille, permissions:d.permissions, signee:false }];
      delete e.recoit;
      ecrireTest(t);
      return { ok:true, id:r.id, nom:d.nom, version:r.version, permissions:d.permissions, signee:false, remplace };
    }
    if (m.op === 'fiche') e.fiche = m.fiche;
    else if (m.op === 'vu') for (const r of e.rencontres) r.nouveau = false;
    else if (m.op === 'oublier') e.rencontres = m.tout ? [] : e.rencontres.filter(r => r.id !== m.id);
    else if (m.op === 'bloquer') {
      const r = e.rencontres.find(r => r.id === m.id);
      if (r) e.bloques.push({ id:r.id, nom:r.nom });
      e.rencontres = e.rencontres.filter(r => r.id !== m.id);
    } else if (m.op === 'debloquer') e.bloques = e.bloques.filter(b => b.id !== m.id);
    else if (m.op === 'visage') { e.visage = m.visage; e.premiere = false; }
    else if (m.op === 'installer') e.applis = [...new Set([...e.applis, m.id])];
    else if (m.op === 'retirer') { e.applis = e.applis.filter(id => id !== m.id); e.ajoutees = e.ajoutees.filter(a => a.id !== m.id); }
    else return { ok:false, err:'op' };
    ecrireTest(t);
    return { ok:true };
  }

  function signaler() {
    const t = lireTest();
    if (t?.actif) { branche = !!t.branche; info = branche ? repondreTest({ op:'hello' }) : null; }
    for (const f of ecouteurs) f(etat());
  }
  const etat = () => ({ branche, info, test:!!lireTest()?.actif, reel:!!port, possible:possible() });
  const possible = () => !!lireTest()?.actif || ('serial' in navigator && isSecureContext);

  // ---- vraie carte ----
  async function lire() {
    const decodeur = new TextDecoder();
    while (port?.readable) {
      lecteur = port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await lecteur.read();
          if (done) break;
          tampon += decodeur.decode(value, { stream:true });
          let fin;
          while ((fin = tampon.indexOf('\n')) >= 0) {
            const ligne = tampon.slice(0, fin).trim();
            tampon = tampon.slice(fin + 1);
            if (!ligne.startsWith('{')) continue;  // ses journaux de démarrage passent aussi par là
            try { attentes.shift()?.(JSON.parse(ligne)); } catch {}
          }
        }
      } catch { break; } finally { lecteur.releaseLock(); }
    }
  }

  let file = Promise.resolve();  // une seule ecriture a la fois sur le port
  const ecrire = message => file = file.catch(() => {}).then(async () => {
    if (!port?.writable) return;
    const w = port.writable.getWriter();
    try { await w.write(new TextEncoder().encode(JSON.stringify(message) + '\n')); } finally { w.releaseLock(); }
  });
  // tant que la page est ouverte, le badge sait que son personnage est ici
  setInterval(() => port && ecrire({ op:'ping' }).catch(() => {}), 2000);
  addEventListener('pagehide', () => port && ecrire({ op:'bye' }).catch(() => {}));

  async function demander(message, delai = 1500) {
    if (lireTest()?.actif) {
      await new Promise(r => setTimeout(r, 180));  // un badge met un peu de temps à répondre
      return lireTest().branche ? repondreTest(message) : null;
    }
    if (!port) return null;
    // on s'inscrit avant d'écrire : une réponse très rapide arriverait sinon avant qu'on l'attende
    const reponse = new Promise(ok => {
      const rep = m => { clearTimeout(t); ok(m); };
      const t = setTimeout(() => { attentes = attentes.filter(a => a !== rep); ok(null); }, delai);
      attentes.push(rep);
    });
    ecrire(message).catch(() => {});
    return reponse;
  }

  async function ouvrir(p) {
    try {
      await p.open({ baudRate:115200 });
      // ne pas tirer sur les lignes de contrôle : sur l'ESP32-S3 elles redémarrent la puce
      await p.setSignals?.({ dataTerminalReady:false, requestToSend:false }).catch(() => {});
    } catch {
      throw new Error('occupe');
    }
    port = p;
    branche = true;
    lire();
    info = await demander({ op:'hello' });
    // le badge n'a pas d'horloge à lui : on lui donne l'heure du lieu à chaque branchement (pour dater les rencontres)
    if (info?.ok) await demander({ op:'heure', t:new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16).replace('T', ' ') });
    signaler();
  }

  // bouton « chercher mon badge » : seule une action du visiteur peut ouvrir la liste des appareils
  async function chercher() {
    const t = lireTest();
    if (t?.actif) { ecrireTest({ ...t, branche:true }); return etat(); }
    if (!possible()) throw new Error('impossible');
    await ouvrir(await navigator.serial.requestPort({ filters:[{ usbVendorId:ESPRESSIF }] }));
    return etat();
  }

  async function deconnecter() {
    const t = lireTest();
    if (t?.actif) return ecrireTest({ ...t, branche:false });
    try { await ecrire({ op:'bye' }); } catch {}
    try { await lecteur?.cancel(); } catch {}
    try { await port?.close(); } catch {}
    port = null; branche = false; info = null;
    signaler();
  }

  if ('serial' in navigator && isSecureContext) {
    // autorisé lors d'une visite précédente : reconnu dès qu'il est branché
    navigator.serial.addEventListener('connect', e => !port && !lireTest()?.actif && ouvrir(e.target).catch(() => {}));
    navigator.serial.addEventListener('disconnect', e => { if (e.target === port) { port = null; branche = false; info = null; signaler(); } });
    navigator.serial.getPorts().then(p => p[0] && !port && !lireTest()?.actif && ouvrir(p[0]).catch(() => {}));
  }
  addEventListener('storage', e => e.key === 'badge_test' && signaler());  // autre onglet

  const test = {
    actif: () => !!lireTest()?.actif,
    activer(oui) { ecrireTest(oui ? { actif:true, branche:false, etat:{ ...ETAT_NEUF } } : null); if (!oui) localStorage.removeItem('badge_test'), signaler(); },
    brancher(oui) { const t = lireTest(); if (t) ecrireTest({ ...t, branche:oui }); },
    remettreANeuf() { const t = lireTest(); if (t) ecrireTest({ ...t, etat:{ ...ETAT_NEUF } }); },
  };

  // petit panneau « mode test », à poser sur n'importe quelle page : document.body.append(BadgeUSB.panneauTest())
  function panneauTest() {
    const p = document.createElement('div');
    p.className = 'mode-test';
    const style = document.createElement('style');
    style.textContent = `.mode-test{position:fixed; left:12px; bottom:12px; z-index:50; display:flex; gap:6px; align-items:center; flex-wrap:wrap;
      font:700 11px/1 Interphases,sans-serif; background:#ffd84d; color:#111; border-radius:100px; padding:4px; box-shadow:0 2px 10px #0003; max-width:calc(100vw - 24px);}
      .mode-test[data-actif="false"]{background:#f0f0ee; color:#555;}
      .mode-test button{font:inherit; border:0; border-radius:100px; padding:0 11px; min-height:30px; cursor:pointer; background:#111; color:#fff;}
      .mode-test[data-actif="false"] button{background:#fff; color:#111;}
      .mode-test span{padding:0 4px;}`;
    p.append(style);
    const maj = () => {
      const t = lireTest();
      p.dataset.actif = !!t?.actif;
      p.querySelectorAll('button, span').forEach(e => e.remove());
      const bouton = (texte, f) => p.appendChild(Object.assign(document.createElement('button'), { type:'button', textContent:texte, onclick:f }));
      if (!t?.actif) return bouton('mode test', () => test.activer(true));
      p.appendChild(Object.assign(document.createElement('span'), { textContent:'test' }));
      bouton(t.branche ? 'débrancher' : 'brancher', () => test.brancher(!t.branche));
      bouton('à neuf', () => test.remettreANeuf()).title = 'badge simulé remis comme sorti de la boîte';
      bouton('×', () => test.activer(false)).setAttribute('aria-label', 'quitter le mode test');
    };
    ecouteurs.add(maj);
    maj();
    return p;
  }

  setTimeout(signaler, 0);
  return { chercher, deconnecter, demander, etat, test, panneauTest, ecouter:f => (ecouteurs.add(f), f(etat())) };
})();
