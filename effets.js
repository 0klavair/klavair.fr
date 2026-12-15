// DA « hack » du badge : texte qui se décode et balayage en pixels tramés.
// Les effets restent autour du badge, jamais sur lui.
'use strict';
const Effets = (() => {
  const COULEURS = ['#00e5ff', '#ff2bd6', '#ffe600', '#0d0d0d'];
  const BLOCS = '█▓▒░▀▄▌▐■▖▗▘▝';
  const TRAME = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];  // matrice de Bayer 4 × 4
  const hasard = liste => liste[Math.floor(Math.random() * liste.length)];
  let calme = false;

  const style = document.createElement('style');
  style.textContent = `
    .lettre{position:relative; display:inline-block;}
    .lettre.brouille{color:transparent;}
    .lettre.brouille::after{content:attr(data-bloc); position:absolute; inset:0; color:var(--teinte); overflow:hidden; text-align:center;}
    .mot{display:inline-block; white-space:nowrap;}
    .saute{animation:saute .42s steps(1) 1;}
    @keyframes saute{
      0%{text-shadow:-.07em 0 #00e5ff, .07em 0 #ff2bd6; clip-path:inset(0 0 58% 0); translate:-14px 0;}
      20%{clip-path:inset(40% 0 22% 0); translate:18px 0;}
      40%{text-shadow:.05em 0 #00e5ff, -.05em 0 #ff2bd6; clip-path:inset(70% 0 0 0); translate:-8px 0;}
      60%{clip-path:inset(0 0 0 0); translate:6px 0;}
      80%{text-shadow:-.02em 0 #00e5ff, .02em 0 #ff2bd6; translate:0 0;}
      100%{text-shadow:none; translate:0 0;}
    }
    #balayage{position:absolute; inset:0; width:100%; height:100%; pointer-events:none; image-rendering:pixelated;}
    .calme .saute{animation:none;} .calme #balayage{display:none;}
  `;
  document.head.appendChild(style);

  // ---- texte qui se décode : la mise en page ne bouge pas, chaque lettre est d'abord un bloc ----
  function decoder(el, duree = 650) {
    if (!el) return;
    if (!el.lettres) {
      const texte = el.textContent;
      el.setAttribute('aria-label', texte);
      el.textContent = '';
      el.lettres = [];
      texte.split(/( )/).forEach(morceau => {
        if (morceau === ' ') return el.append(' ');
        const mot = document.createElement('span');
        mot.className = 'mot';
        mot.setAttribute('aria-hidden', 'true');
        for (const c of morceau) {
          const lettre = document.createElement('span');
          lettre.className = 'lettre';
          lettre.textContent = c;
          mot.appendChild(lettre);
          el.lettres.push(lettre);
        }
        el.appendChild(mot);
      });
    }
    clearInterval(el.decodage);
    el.classList.remove('saute');
    if (calme) return el.lettres.forEach(l => l.classList.remove('brouille'));
    void el.offsetWidth;
    el.classList.add('saute');
    const debut = performance.now();
    const tour = () => {
      const avance = (performance.now() - debut) / duree;
      el.lettres.forEach((l, k) => {
        const fini = avance > (k / el.lettres.length) * .75 + .2;
        l.classList.toggle('brouille', !fini);
        if (!fini) { l.dataset.bloc = hasard(BLOCS); l.style.setProperty('--teinte', Math.random() < .75 ? '#0d0d0d' : hasard(COULEURS)); }
      });
      if (avance >= 1) clearInterval(el.decodage);
    };
    el.decodage = setInterval(tour, 45);
    tour();
  }

  // ---- balayage : bandes de pixels tramés qui traversent derrière les badges ----
  const toile = document.createElement('canvas');
  toile.id = 'balayage';
  const x = toile.getContext('2d');
  let debutBalayage = -1e9, sens = 1, bandes = [];

  function balayer(direction) {
    if (calme) return;
    sens = direction || 1;
    debutBalayage = performance.now();
    toile.width = Math.ceil(innerWidth / 12);
    toile.height = Math.ceil(innerHeight / 12);
    bandes = Array.from({ length:9 }, () => ({
      y:Math.floor(Math.random() * toile.height), h:1 + Math.floor(Math.random() ** 2 * 9),
      retard:Math.random() * .35, long:.18 + Math.random() * .5, couleur:hasard(COULEURS),
    }));
    requestAnimationFrame(peindreBalayage);
  }

  function peindreBalayage(ms) {
    const t = (ms - debutBalayage) / 620;
    x.clearRect(0, 0, toile.width, toile.height);
    if (t >= 1) return;
    const W = toile.width;
    for (const b of bandes) {
      const p = Math.max(0, Math.min(1, (t - b.retard) / (1 - b.retard)));
      if (!p) continue;
      const longueur = b.long * W;
      const tete = sens > 0 ? W - p * (W + longueur) : p * (W + longueur) - longueur;
      x.fillStyle = b.couleur;
      for (let i = 0; i < longueur; i++) {
        const force = (sens > 0 ? 1 - i / longueur : i / longueur);  // dense à l'avant, se dissout derrière
        const col = Math.round(tete + i);
        for (let j = 0; j < b.h; j++)
          if (force * 16 > TRAME[((b.y + j) % 4) * 4 + (col % 4 + 4) % 4] + 1) x.fillRect(col, b.y + j, 1, 1);
      }
    }
    requestAnimationFrame(peindreBalayage);
  }

  // ---- jaillissements : des pixels de couleur qui sortent de derrière lui ----
  const VIFS = ['#00e5ff', '#ff2bd6', '#ffd23f', '#8bd100', '#ff7a1a', '#8e6bff'];
  const PIXELS = [  // carré, croix, losange, carré creux, damier
    '', 'clip-path:polygon(33% 0,67% 0,67% 33%,100% 33%,100% 67%,67% 67%,67% 100%,33% 100%,33% 67%,0 67%,0 33%,33% 33%);',
    'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);',
    'clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,30% 30%,70% 30%,70% 70%,30% 70%,30% 30%);',
    'clip-path:polygon(0 0,50% 0,50% 100%,100% 100%,100% 50%,0 50%);'];
  let scene_ = null, vivants = 0;
  // cx, cy : le centre du badge (dans la scène) ; rayon : sa demi-taille. angle : de quel côté (rien : tout autour)
  function jaillir(cx, cy, rayon, { combien = 14, angle = null, ouverture = Math.PI * 2 } = {}) {
    if (calme || !scene_ || vivants > 110) return;
    const u = Math.max(9, Math.round(innerHeight / 66)), depart = Math.random() * 6;
    for (let n = 0; n < combien; n++) {
      const a = angle === null ? depart + n / combien * Math.PI * 2 + (Math.random() - .5) * .5 : angle + (Math.random() - .5) * ouverture;
      const c = u * hasard([1, 1, 1.5, 1.5, 2.2, 3]), d = document.createElement('i');
      const x0 = cx + Math.cos(a) * rayon * .62, y0 = cy + Math.sin(a) * rayon * .62;  // encore derrière lui : ils en sortent
      const loin = rayon * (.55 + Math.random() * .7), dx = Math.cos(a) * loin, dy = Math.sin(a) * loin;
      d.style.cssText = `position:absolute; z-index:0; pointer-events:none; left:${x0 - c / 2}px; top:${y0 - c / 2}px; width:${c}px; height:${c}px; background:${hasard(VIFS)}; ${hasard(PIXELS)}`;
      scene_.appendChild(d);
      vivants++;
      // ils filent, ralentissent en restant entiers, puis retombent et disparaissent
      d.animate([{ translate:'0 0', scale:1, opacity:1, easing:'cubic-bezier(.2,.75,.35,1)' },
        { offset:.66, translate:`${dx}px ${dy}px`, scale:1, opacity:1, easing:'cubic-bezier(.5,0,1,1)' },
        { translate:`${dx * 1.1}px ${dy + rayon * .2}px`, scale:0, opacity:.4 }],
        { duration:760 + Math.random() * 520, delay:Math.random() * 90, fill:'backwards' })
        .onfinish = () => { d.remove(); vivants--; };
    }
  }

  function installer(scene) {
    scene_ = scene;
    scene.prepend(toile);
  }

  return { installer, decoder, balayer, jaillir, calmer:oui => { calme = oui; } };
})();
