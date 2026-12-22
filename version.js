// Travail en direct : quand un fichier du site change, on le propose au lieu de recharger la page sous les yeux
// (un rechargement en plein milieu donnait l'impression que les animations revenaient en arrière).
'use strict';
(() => {
  let version = null, bouton = null;
  // au récit, sous le bouton « menu » : nulle part ailleurs il n'est sûr de ne rien couvrir
  const coin = document.getElementById('coin');
  setInterval(async () => {
    const r = await fetch('version', { cache:'no-store' }).catch(() => null);
    if (!r?.ok) return;
    const v = await r.text();
    if (version && v !== version && !bouton) {
      bouton = Object.assign(document.createElement('button'), { id:'nouvelle-version', type:'button', textContent:coin ? '↻ actualiser' : 'nouvelle version · actualiser', onclick:() => location.reload() });
      bouton.style.cssText = (coin ? 'position:absolute; left:0; top:calc(100% + 6px);' : 'position:fixed; right:10px; bottom:70px;') + ' z-index:60; font:700 12px Interphases,sans-serif; background:#0d0d0d; color:#fff; border:0; border-radius:100px; padding:10px 14px; box-shadow:0 8px 18px #0004; cursor:pointer;';
      (coin ?? document.body).appendChild(bouton);
    }
    version ??= v;
  }, 2000);
})();
