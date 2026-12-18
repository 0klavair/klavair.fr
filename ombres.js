// Bouton « ombres » : couper ou remettre toutes les ombres du site. Le choix est gardé dans le navigateur.
'use strict';
(() => {
  const style = document.createElement('style');
  style.textContent = `
    html.sans-ombre *, html.sans-ombre *::before, html.sans-ombre *::after{box-shadow:none !important; text-shadow:none !important;}
    html.sans-ombre .ombre-badge{display:none !important;}
    html.sans-ombre #choix-forme img, html.sans-ombre .bulle{filter:none !important;}
    #ombres{position:fixed; right:2vw; top:2vh; z-index:30; border:0; border-radius:100px; cursor:pointer;
      font:700 12px/1.2 'Interphases', sans-serif; background:#f0f0ee; color:#0d0d0d; padding:7px 12px;}
    #ombres[aria-pressed="false"]{background:#0d0d0d; color:#fff;}
    @media (max-width:820px), (max-height:520px){ #ombres{font-size:11px; top:4px; min-height:34px; padding:0 9px;} }`;
  document.head.append(style);

  const bouton = Object.assign(document.createElement('button'), { id:'ombres', type:'button' });
  let ombres = localStorage.getItem('badge_ombres') !== '0';
  const appliquer = () => {
    document.documentElement.classList.toggle('sans-ombre', !ombres);
    bouton.setAttribute('aria-pressed', ombres);
    bouton.textContent = ombres ? 'ombres : oui' : 'ombres : non';
  };
  bouton.onclick = () => {
    ombres = !ombres;
    localStorage.setItem('badge_ombres', ombres ? '1' : '0');
    appliquer();
  };
  appliquer();

  const poser = () => {
    document.body.append(bouton);
    // à côté du bouton « calmer les animations » quand la page en a un
    const voisin = document.getElementById('calme');
    if (!voisin) {
      // sinon dans l'en-tête (ou la barre du haut), à côté de ce qui est déjà à droite : jamais par-dessus
      const hote = document.querySelector('header, #barre');
      if (!hote) return;
      const droite = hote.children.length > 1 ? hote.lastElementChild : null;
      Object.assign(bouton.style, { position:'static', flex:'none', marginLeft:'auto', marginRight:droite ? '8px' : '0' });
      hote.insertBefore(bouton, droite);
      return;
    }
    // mêmes unités et même grossissement que lui : la mise en page adaptative (--k) l'agrandit, il faut suivre
    const placer = () => {
      const s = getComputedStyle(voisin);
      Object.assign(bouton.style, { zoom:s.zoom, top:s.top, fontSize:s.fontSize, minHeight:voisin.offsetHeight + 'px',
        right:(parseFloat(s.right) || 0) + voisin.offsetWidth + 8 + 'px' });
    };
    placer();
    new ResizeObserver(placer).observe(voisin);
    new MutationObserver(placer).observe(document.documentElement, { attributes:true, attributeFilter:['style', 'data-mise'] });
    addEventListener('resize', () => requestAnimationFrame(placer));
  };
  if (document.body) poser(); else addEventListener('DOMContentLoaded', poser);
})();

// ?zones : le détecteur de collisions (zones.js), sur n'importe quelle page
if (new URLSearchParams(location.search).has('zones')) document.head.append(Object.assign(document.createElement('script'), { src:'zones.js' }));
