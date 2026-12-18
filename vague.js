// La vague de couleur entre deux pages : elle naît sous le doigt, couvre tout, puis se retire sur la page suivante.
// Un cercle découpé (clip-path) sur un voile plein écran : net à toutes les tailles, au-dessus de tout.
(() => {
  'use strict';
  const calme = () => localStorage.getItem('badge_calme') === '1';
  const voile = couleur => {
    const v = document.createElement('div');
    v.className = 'vague';
    v.style.cssText = `position:fixed;inset:-2px;z-index:2147483647;background:${couleur};pointer-events:none`;
    (document.body || document.documentElement).appendChild(v);
    return v;
  };
  const rond = (r, x, y) => ({ clipPath:`circle(${r}px at ${x}px ${y}px)` });
  const rayon = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 4;
  const enlever = () => document.querySelectorAll('.vague').forEach(v => v.remove());

  window.Vague = {
    partir(x, y, couleur, lien) {
      if (document.querySelector('.vague')) return;   // deux doigts, une seule vague
      if (calme()) { location.href = lien; return; }
      const v = voile(couleur), r = rayon(x, y);
      try { sessionStorage.setItem('badge_vague', JSON.stringify({ couleur, x:x / innerWidth, y:y / innerHeight, t:Date.now() })); } catch { /* privé */ }
      let parti = false;
      const aller = () => { if (!parti) { parti = true; location.href = lien; } };
      v.animate([rond(0, x, y), rond(r, x, y)], { duration:420, easing:'cubic-bezier(.6,0,.4,1)', fill:'forwards' }).finished.then(aller, aller);
      setTimeout(aller, 700);
    },
  };

  // à l'arrivée : la couleur est déjà là, elle se retire vers son point de départ
  let d = null;
  try { d = JSON.parse(sessionStorage.getItem('badge_vague')); sessionStorage.removeItem('badge_vague'); } catch { /* rien à retirer */ }
  if (d && Date.now() - d.t < 6000 && !calme()) {
    const v = voile(d.couleur), x = d.x * innerWidth, y = d.y * innerHeight;
    let fait = false;
    const retirer = () => {
      if (fait) return;
      fait = true;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const a = v.animate([rond(rayon(x, y), x, y), rond(0, x, y)], { duration:480, easing:'cubic-bezier(.6,0,.3,1)', fill:'forwards' });
        a.finished.then(() => v.remove(), () => v.remove());
      }));
    };
    addEventListener('load', retirer);
    setTimeout(retirer, 1100);                 // une page lourde ne reste pas cachée
    setTimeout(() => v.remove(), 2600);        // quoi qu'il arrive, le voile ne reste jamais
  }
  addEventListener('pageshow', e => { if (e.persisted) enlever(); });   // retour arrière : page remise telle quelle
})();
