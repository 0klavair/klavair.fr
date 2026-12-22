// Le point de vue (souris, ou mouvement lent au repos) posé en --mx et --my sur la page : les éléments en relief le suivent.
'use strict';
(() => {
  let x = 0, y = 0, sx = 0, sy = 0, vu = -1e9;
  if (matchMedia('(prefers-reduced-motion:reduce)').matches && localStorage.getItem('badge_calme') === '1') return;
  addEventListener('pointermove', e => { sx = e.clientX / innerWidth * 2 - 1; sy = e.clientY / innerHeight * 2 - 1; vu = performance.now(); });
  requestAnimationFrame(function image(ms) {
    requestAnimationFrame(image);
    const repos = performance.now() - vu > 3500;
    x += ((repos ? Math.sin(ms / 1900) * .35 : sx) - x) * .07;
    y += ((repos ? Math.cos(ms / 2400) * .3 : sy) - y) * .07;
    document.documentElement.style.setProperty('--mx', x.toFixed(3));
    document.documentElement.style.setProperty('--my', y.toFixed(3));
  });
})();
