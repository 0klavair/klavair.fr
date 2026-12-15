// Barre d'étapes compacte (téléphone) : une pastille « étape · 2/12 » ; on la touche pour voir toutes les étapes.
// Sur grand écran la barre reste entière. Elle réutilise ses boutons : rien ne change dans le récit.
'use strict';
(() => {
  const barre = document.getElementById('etapes');
  if (!barre) return;
  const style = document.createElement('style');
  style.textContent = `
    @media (max-aspect-ratio:1/1) and (max-width:700px), (max-height:520px){
      html #etapes{--compacte:1; gap:6px; padding:4px 12px 4px 4px; cursor:pointer;}
      html #etapes button:not([aria-current]){display:none;}
      html #etapes button[aria-current="step"]{width:auto; height:36px; padding:0 14px 0 12px; gap:8px;}
      html #etapes::after{content:attr(data-n); font:700 12px/1 'Interphases', sans-serif; color:#8a8a85; font-variant-numeric:tabular-nums; white-space:nowrap;}
      /* ouverte : toutes les étapes, en deux colonnes, assez hautes pour le doigt */
      html #etapes.ouvert{display:grid; grid-template-columns:1fr 1fr; grid-auto-flow:column; grid-template-rows:repeat(6,auto); gap:6px; padding:10px; border-radius:22px; z-index:40; width:max-content;}
      html #etapes.ouvert::after{content:none;}
      html #etapes.ouvert button{display:flex; justify-content:flex-start; width:100%; height:40px; padding:0 12px; gap:8px; border-radius:12px;}
      html #etapes.ouvert button b{display:block; position:static; translate:none; animation:none; background:none; box-shadow:none; color:inherit; padding:0;}
      html #etapes.ouvert button i{background:var(--c);} html #etapes.ouvert button.verrou{opacity:.4;}
    }
    /* couché : dans le coin, tout le bas est libre */
    @media (min-aspect-ratio:1/1) and (max-height:520px){
      html #etapes{left:calc(10px + var(--sur-gauche, 0px)); translate:none; bottom:calc(6px + var(--sur-bas, 0px));}
      html #etapes.ouvert{grid-template-columns:repeat(3,auto); grid-template-rows:repeat(4,auto);}
    }`;
  document.head.append(style);

  const boutons = [...barre.querySelectorAll('button')];
  const compacte = () => getComputedStyle(barre).getPropertyValue('--compacte').trim() === '1';
  const fermer = () => { barre.classList.remove('ouvert'); barre.removeAttribute('aria-expanded'); };
  const numero = () => { const k = boutons.findIndex(b => b.hasAttribute('aria-current')); if (k >= 0) barre.dataset.n = `${k + 1} / ${boutons.length}`; };
  barre.addEventListener('click', e => {
    if (!compacte()) return;
    if (!barre.classList.contains('ouvert')) {  // fermée : toucher la pastille l'ouvre, sans changer de page
      e.stopPropagation();
      barre.classList.add('ouvert');
      barre.setAttribute('aria-expanded', 'true');
    } else if (e.target.closest('button')) fermer();
  }, true);
  addEventListener('pointerdown', e => { if (!barre.contains(e.target)) fermer(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') fermer(); });
  addEventListener('resize', fermer);
  new MutationObserver(numero).observe(barre, { subtree:true, attributeFilter:['aria-current'] });
  numero();
})();
