// « commander » : le badge descend dans son carton, le couvercle se ferme.
// Le carton est rendu dans Blender (render/blender_pipeline/carton.py) : img/carton/ (24 images + la face avant seule).
'use strict';
const Carton = (() => {
  const style = document.createElement('style');
  style.textContent = `
    #emballage{position:fixed; inset:0; z-index:90; background:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; cursor:pointer;}
    #emballage .plateau{position:relative; width:min(96vw, 86vh); aspect-ratio:1; flex:none;}
    #emballage canvas.boite, #emballage img.devant{position:absolute; inset:0; width:100%; height:100%; pointer-events:none;}
    #emballage .dans{position:absolute; inset:0; pointer-events:none;}
    #emballage .dans .badge{position:absolute; top:0; transform:none; will-change:translate; z-index:auto;}
    #emballage p{position:absolute; left:0; right:0; bottom:7vh; margin:0; text-align:center; font-weight:900; font-size:clamp(28px,5vw,60px); opacity:0;}`;
  document.head.append(style);

  let pret = null;
  const preparer = () => pret ??= (async () => {
    const rep = await (await fetch('img/carton/carton.json')).json();
    const charger = nom => { const i = new Image(); i.src = `img/carton/${nom}.webp`; return i.decode().then(() => i); };
    const [devant, ...images] = await Promise.all(['devant', ...Array.from({ length:rep.images }, (_, k) => 'f' + String(k).padStart(2, '0'))].map(charger));
    return { rep, devant, images };
  })().catch(e => { pret = null; throw e; });

  const fermer = () => document.getElementById('emballage')?.remove();
  addEventListener('pageshow', fermer);  // « retour » depuis le paiement : pas de carton resté à l'écran

  // il y a quelqu'un dedans : de petits coups irréguliers, le carton reste posé sur sa base
  const COUPS = [[0, 0, 0], [.07, -6, 0], [.13, 5, 0], [.19, -3, 0], [.25, 0, 0], [.42, 0, 0], [.48, 2, -5], [.55, -4, 0], [.6, 3, -2], [.65, 0, 0],
    [.76, 0, 0], [.8, 7, 0], [.85, -8, -3], [.9, 5, 0], [.95, -2, 0], [1, 0, 0]];
  function remuer(el, force = 1, duree = 1500) {
    el.style.transformOrigin = '50% 78%';
    return el.animate(COUPS.map(([offset, r, y]) => ({ offset, rotate:`${r * force}deg`, translate:`0 ${y * force}%` })), { duration:duree, easing:'ease-in-out' });
  }

  // le choc : quelques carrés de couleur sautent du carton
  function eclats(plateau, x, y) {
    ['#ff2bd6', '#00c2ff', '#8bd100', '#ffc42e', '#ff7a1a', '#8e6bff', '#ff2bd6', '#00c2ff', '#8bd100', '#ffc42e'].forEach((c, k, tout) => {
      const e = document.createElement('i'), a = Math.PI * (1.08 + .84 * k / (tout.length - 1)), loin = plateau.clientWidth * (.22 + (k % 3) * .06);
      e.style.cssText = `position:absolute; left:${x * 100}%; top:${y * 100}%; width:1.8%; aspect-ratio:1; border-radius:2px; background:${c}; pointer-events:none;`;
      plateau.append(e);
      e.animate([{ translate:'0 0', rotate:'0deg', opacity:1 }, { translate:`${Math.cos(a) * loin}px ${Math.sin(a) * loin}px`, rotate:'200deg', opacity:0 }],
        { duration:520 + (k % 4) * 60, easing:'cubic-bezier(.15,.8,.3,1)', fill:'forwards' }).finished.then(() => e.remove(), () => {});
    });
  }

  // rend true quand il est emballé, false si on a renoncé (Échap) ; un clic passe à la fin
  async function emballer(choix, depart) {
    if (document.getElementById('emballage')) return false;
    // comme le reste du site : animé par défaut, seul le bouton « calmer les animations » l'arrête
    const calme = document.body.classList.contains('calme') || localStorage.getItem('badge_calme') === '1';
    let carton;
    try { carton = await preparer(); } catch { return true; }  // images absentes : on passe directement à la suite
    if (calme) return true;
    const { rep, devant, images } = carton;
    // On garde exactement l'image déjà affichée, écran compris, pour que le badge
    // ne change pas d'apparence au moment où le carton recouvre la scène.
    const rect = depart?.toile?.width > 2 ? depart.toile.getBoundingClientRect() : null;
    const copie = rect?.width > 8 && rect.height > 8 ? document.createElement('div') : null;
    if (copie) {
      copie.className = 'badge';
      copie.setAttribute('aria-hidden', 'true');
      for (const original of [depart.ombre, depart.toile]) {
        if (!original) continue;
        const c = document.createElement('canvas');
        c.width = original.width; c.height = original.height;
        c.style.cssText = original === depart.toile
          ? 'display:block;width:100%;height:100%;pointer-events:none;'
          : original.style.cssText;
        c.getContext('2d').drawImage(original, 0, 0);
        copie.append(c);
        if (original === depart.ombre) copie.ombre = c;
      }
    }

    const voile = Object.assign(document.createElement('div'), { id:'emballage' });
    voile.setAttribute('role', 'status');
    voile.innerHTML = '<div class="plateau"><canvas class="boite" width="1200" height="1200"></canvas><div class="dans"><div class="badge"></div></div></div><p>c\'est emballé. enfin, presque calme.</p>';
    const plateau = voile.firstChild, toile = plateau.firstChild, dans = toile.nextSibling;
    const badge = copie || dans.firstChild;
    if (copie) dans.firstChild.remove();
    const avant = Object.assign(devant.cloneNode(), { className:'devant', alt:'' });
    plateau.append(avant);
    const x = toile.getContext('2d');
    x.drawImage(images[0], 0, 0);

    // le badge ne se voit pas sous le carton : on le coupe au bord du bas de la face avant
    const pc = ([a, b]) => `${a * 100}% ${b * 100}%`;
    dans.style.clipPath = `polygon(${rep.hautG[0] * 100}% 0%, ${rep.hautD[0] * 100}% 0%, ${pc(rep.hautD)}, ${pc(rep.basD)}, ${pc(rep.basG)}, ${pc(rep.hautG)})`;
    document.body.append(voile);

    if (copie) {
      const p = plateau.getBoundingClientRect();
      Object.assign(copie.style, {
        position:'absolute', left:rect.left - p.left + 'px', top:rect.top - p.top + 'px',
        width:rect.width + 'px', height:rect.height + 'px', transform:'none', transformOrigin:'top left', zIndex:'auto',
      });
      plateau.insertBefore(copie, avant);
    } else {
      Ecrans.badge(badge);
      badge.forme = choix.forme;
      badge.perso = choix;
      Ecrans.reglage.perso = choix;
      Ecrans.poser(badge, choix.forme, choix.peau, 'face', 'perso');
      Ecrans.auto(badge);
      badge.style.height = '30%';
      badge.style.left = (rep.hautG[0] + rep.hautD[0]) / 2 * 100 + '%';
    }

    let fin = false, renonce = false;
    const jouees = [];
    const passer = () => { fin = true; jouees.forEach(a => a.finish()); };
    const touche = e => { if (e.key === 'Escape') { renonce = true; passer(); } };
    voile.onclick = passer;
    addEventListener('keydown', touche);
    const jouer = (el, images_cles, duree, courbe, retard = 0) => {
      const a = el.animate(images_cles, { duration:duree, easing:courbe, delay:retard, fill:'forwards' });
      jouees.push(a);
      if (fin) a.finish();
      return a.finished.catch(() => {});
    };
    const attendre = ms => jouer(voile, [{ opacity:1 }, { opacity:1 }], ms, 'linear');
    const haut = y => ({ translate:`-50% ${y * plateau.clientHeight}px` });

    jouer(voile, [{ opacity:0 }, { opacity:1 }], 180, 'ease-out');
    for (const el of [toile, avant])
      jouer(el, [{ translate:'0 18%', opacity:0 }, { translate:'0 0', opacity:1 }],
        copie ? 260 : 340, 'cubic-bezier(.2,.8,.2,1)', copie ? 360 : 60);
    if (copie) {
      const h = plateau.clientHeight, p = plateau.getBoundingClientRect();
      const ouverture = (rep.hautD[0] - rep.hautG[0]) * plateau.clientWidth;
      const taille = Math.min(h * .34, ouverture * .78 * rect.height / rect.width);
      const facteur = taille / rect.height;
      const arriveeX = (rep.hautG[0] + rep.hautD[0]) / 2 * plateau.clientWidth - rect.width * facteur / 2;
      const arriveeY = h * .04;
      const departX = rect.left - p.left, departY = rect.top - p.top;
      const deplacementX = arriveeX - departX;
      const vol = copie.animate([
        { transform:'translate(0, 0) scale(1)', offset:0, easing:'cubic-bezier(.45,0,.2,1)' },
        { transform:`translate(${deplacementX}px, ${-h * .1 - departY}px) scale(${facteur})`,
          offset:.42, easing:'cubic-bezier(.3,0,.3,1)' },
        { transform:`translate(${deplacementX}px, ${arriveeY - departY}px) scale(${facteur})`, offset:1 },
      ], { duration:1000, fill:'forwards' });
      jouees.push(vol);
      if (fin) vol.finish();
      await vol.finished.catch(() => {});
      Object.assign(copie.style, { left:arriveeX + 'px', top:arriveeY + 'px',
        width:rect.width * facteur + 'px', height:taille + 'px' });
      jouees.splice(jouees.indexOf(vol), 1);
      vol.cancel();
      dans.append(copie);  // la face avant du vrai rendu masque maintenant sa descente
      await jouer(badge, [{ translate:'0 0' }, { translate:`0 ${-.05 * h}px` }], 180, 'ease-out');
      if (badge.ombre) jouer(badge.ombre, [{ opacity:1 }, { opacity:0 }], 140, 'ease-in');
      await jouer(badge, [{ translate:`0 ${-.05 * h}px` }, { translate:`0 ${.42 * h}px` }], 290, 'cubic-bezier(.7,0,1,.6)');
    } else {
      badge.style.translate = `-50% ${.05 * plateau.clientHeight}px`;
      jouer(badge, [haut(.09), haut(.05)], 300, 'cubic-bezier(.2,.8,.3,1)');
      await attendre(420);
      await jouer(badge, [haut(.05), haut(0)], 240, 'cubic-bezier(.3,.9,.5,1)');
      jouer(badge.ombre, [{ opacity:1 }, { opacity:0 }], 140, 'ease-in');
      await jouer(badge, [haut(0), haut(.47)], 230, 'cubic-bezier(.7,0,1,.6)');
    }
    // bam (il est entièrement dedans : on le retire avant que le carton ne bouge, rien ne dépasse dessous)
    dans.hidden = true;
    if (!fin) eclats(plateau, (rep.hautG[0] + rep.hautD[0]) / 2, (rep.hautG[1] + rep.hautD[1]) / 2);
    await Promise.all([toile, avant].map(el => jouer(el, [{ translate:'0 0' }, { translate:'0 4.5%', rotate:'-2.5deg', offset:.25 },
      { translate:'0 -1.2%', rotate:'1.6deg', offset:.62 }, { translate:'0 0', rotate:'0deg' }], 300, 'ease-out')));

    // le couvercle claque
    avant.hidden = true;
    const debut = performance.now(), duree = 340;
    await new Promise(ok => requestAnimationFrame(function image(ms) {
      const u = fin ? 1 : Math.min(1, Math.max(0, (ms - debut) / duree)), k = Math.round(u * u * (images.length - 1));
      x.clearRect(0, 0, toile.width, toile.height);
      x.drawImage(images[k], 0, 0);
      if (u < 1) requestAnimationFrame(image); else ok();
    }));
    await jouer(toile, [{ translate:'0 0' }, { translate:'0 2.5%', offset:.35 }, { translate:'0 0' }], 180, 'ease-out');
    await attendre(260);
    // il remue là-dedans
    if (!fin) { const a = remuer(toile, 1, 1500); jouees.push(a); await a.finished.catch(() => {}); }
    jouer(voile.lastChild, [{ opacity:0, translate:'0 16px' }, { opacity:1, translate:'0 0' }], 220, 'ease-out');
    await attendre(420);
    removeEventListener('keydown', touche);
    if (renonce) fermer();
    return !renonce;
  }
  return { preparer, emballer, fermer, remuer };
})();
