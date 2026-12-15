// Détecteur de collisions. Ouvrir une page avec ?zones : les problèmes sont entourés en rouge, en direct.
//   ?zones            zones sûres réelles de l'appareil
//   ?zones=ilot       simule un iPhone à Dynamic Island en plein écran (59 px en haut, 34 en bas)
//   ?zones=couche     simule le même, couché (59 px à gauche et à droite, 21 en bas)
// Touche « z » : montrer ou cacher. Zones.verifier() rend la liste des problèmes (utilisée par appareils.py).
'use strict';
const Zones = (() => {
  const SIMULER = { ilot:[59, 34, 0, 0], couche:[0, 21, 59, 59] };  // haut, bas, gauche, droite
  const choix = new URLSearchParams(location.search).get('zones');
  const racine = document.documentElement;
  if (SIMULER[choix]) ['haut', 'bas', 'gauche', 'droite'].forEach((c, i) => racine.style.setProperty('--sur-' + c, SIMULER[choix][i] + 'px'));

  const sonde = document.createElement('div');
  sonde.style.cssText = 'position:fixed; inset:0; visibility:hidden; pointer-events:none; padding:var(--sur-haut, env(safe-area-inset-top, 0px)) var(--sur-droite, env(safe-area-inset-right, 0px)) var(--sur-bas, env(safe-area-inset-bottom, 0px)) var(--sur-gauche, env(safe-area-inset-left, 0px));';
  const sur = () => {
    if (!sonde.isConnected) racine.append(sonde);
    const s = getComputedStyle(sonde);
    return { haut:parseFloat(s.paddingTop) || 0, droite:parseFloat(s.paddingRight) || 0, bas:parseFloat(s.paddingBottom) || 0, gauche:parseFloat(s.paddingLeft) || 0 };
  };

  // effets qui passent exprès par-dessus : éclats de pixels, bulles de parole, cadres d'analyse
  const EXPRES = '.eclat, .bulle, #viseur, #vision, #zones-calque, .ombre-badge, [data-zones="libre"]';
  function opacite(e) {
    let o = 1;
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === 'none') return 0;
      o *= +s.opacity;
    }
    return getComputedStyle(e).visibility === 'hidden' ? 0 : o;
  }
  const nom = e => {
    const porteur = e.closest('[id]');
    const texte = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22);
    return `${porteur && porteur !== racine && porteur.id !== 'scene' ? '#' + porteur.id + ' ' : ''}${e.tagName.toLowerCase()}${texte ? ` « ${texte} »` : ''}`;
  };
  const aire = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

  // la partie d'un rectangle qui n'est pas masquée par un parent qui coupe (défilement, overflow)
  function visible(e, r) {
    let { left, top, right, bottom } = r;
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = n.getBoundingClientRect();
      left = Math.max(left, c.left); top = Math.max(top, c.top); right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom);
    }
    return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom } : null;
  }

  // tout ce qui se lit ou se touche
  function elements(seuil) {
    const liste = [], vus = new Map();
    const ajouter = (e, r, genre) => {
      const v = visible(e, r);
      if (v) liste.push({ e, r:v, genre });
    };
    const bon = e => {
      if (!vus.has(e)) vus.set(e, !e.closest(EXPRES) && opacite(e) >= seuil);
      return vus.get(e);
    };
    for (const e of document.querySelectorAll('button, a[href], input, select')) {
      if (e.disabled || !bon(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) ajouter(e, r, 'commande');
    }
    const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const gamme = document.createRange();
    for (let t; (t = marche.nextNode());) {
      const e = t.parentElement;
      if (!t.data.trim() || !e || /^(SCRIPT|STYLE)$/.test(e.tagName) || e.closest('button, a[href]') || !bon(e)) continue;
      gamme.selectNodeContents(t);
      for (const r of gamme.getClientRects()) {
        // la boîte d'une ligne déborde les lettres : on la resserre
        const marge = r.height * .14;
        if (r.width > 2) ajouter(e, { left:r.left, right:r.right, top:r.top + marge, bottom:r.bottom - marge }, 'texte');
      }
    }
    return liste;
  }

  // la silhouette réelle du badge (ses pixels opaques), pas son rectangle
  const petite = document.createElement('canvas');
  function silhouettes() {
    return [...document.querySelectorAll('.badge')].flatMap(b => {
      const toile = b.querySelector('canvas:not(.ombre-badge)');
      if (!toile || toile.width < 50 || opacite(toile) < .5) return [];
      const r = toile.getBoundingClientRect(), L = 30, H = 38, points = [];
      petite.width = L; petite.height = H;
      const x = petite.getContext('2d', { willReadFrequently:true });
      x.drawImage(toile, 0, 0, L, H);
      const d = x.getImageData(0, 0, L, H).data;
      for (let j = 0; j < H; j++) for (let i = 0; i < L; i++)
        if (d[(j * L + i) * 4 + 3] > 200) points.push([r.left + (i + .5) * r.width / L, r.top + (j + .5) * r.height / H]);
      return points.length ? [{ e:b, r, points }] : [];
    });
  }

  function verifier({ seuil = .35, badge = true } = {}) {
    const L = innerWidth, H = innerHeight, marge = sur(), liste = elements(seuil), pb = new Map();
    const noter = (type, a, b, r) => { const cle = `${type} | ${a}${b ? ' | ' + b : ''}`; if (!pb.has(cle)) pb.set(cle, { type, a, b, r }); };
    const lie = (a, b) => a === b || a.contains(b) || b.contains(a);
    for (let i = 0; i < liste.length; i++) {
      const a = liste[i];
      for (let j = i + 1; j < liste.length; j++) {
        const b = liste[j];
        if (lie(a.e, b.e) || (a.genre === 'texte' && b.genre === 'texte' && a.e.parentElement === b.e.parentElement)) continue;
        if (aire(a.r, b.r) > 24) noter('superposés', nom(a.e), nom(b.e), a.r);
      }
      const { left, top, right, bottom } = a.r;
      if (left < -1 || top < -1 || right > L + 1 || bottom > H + 1) noter('hors écran', nom(a.e), '', a.r);
      else if (top < marge.haut - 1 || bottom > H - marge.bas + 1 || left < marge.gauche - 1 || right > L - marge.droite + 1) noter('zone interdite', nom(a.e), '', a.r);
      // ce qui est par-dessus au milieu : un voile ou un panneau qui cache une commande
      const dessus = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      if (dessus && !lie(a.e, dessus) && !dessus.closest(EXPRES + ', .badge') && getComputedStyle(a.e).pointerEvents !== 'none' && a.genre === 'commande')
        noter('recouvert', nom(a.e), nom(dessus), a.r);
      if (a.genre === 'texte' && a.e.scrollWidth > a.e.clientWidth + 2 && getComputedStyle(a.e).overflow !== 'visible') noter('texte coupé', nom(a.e), '', a.r);
    }
    // images qui sortent de leur bouton
    for (const img of document.querySelectorAll('button img, button canvas')) {
      const b = img.closest('button');
      if (opacite(img) < seuil || !b) continue;
      const r = img.getBoundingClientRect(), c = b.getBoundingClientRect();
      const d = Math.max(c.left - r.left, r.right - c.right, c.top - r.top, r.bottom - c.bottom);
      if (r.width > 1 && d > Math.max(6, c.width * .12)) noter('image qui déborde', nom(b), '', r);
    }
    // le badge sous un texte ou un menu (le labo le montre volontairement de très près)
    if (badge && !document.querySelector('#scene.labo')) {
      const panneaux = [...document.querySelectorAll('.panneau, #fiche li, .fiches > *, #reveil p, .dit p, .dit .suite')]
        .filter(e => !e.closest(EXPRES) && opacite(e) >= seuil).map(e => ({ e, r:e.getBoundingClientRect() }));
      for (const s of silhouettes()) for (const p of panneaux) {
        const caches = s.points.filter(([x, y]) => x > p.r.left && x < p.r.right && y > p.r.top && y < p.r.bottom).length;
        if (caches > s.points.length * .04) noter('badge caché', nom(p.e), '', p.r);
      }
    }
    if (document.documentElement.scrollWidth > L + 1) noter('défilement de côté', 'page', '', { left:0, top:0, right:L, bottom:H });
    return [...pb.values()];
  }

  // le calque visible : zones à éviter hachurées, problèmes entourés
  let calque = null, liste = null, minuterie = 0;
  function dessiner() {
    const m = sur(), pb = verifier();
    const boite = (css, classe) => `<i class="${classe}" style="${css}"></i>`;
    calque.innerHTML = [
      m.haut && boite(`left:0;right:0;top:0;height:${m.haut}px`, 'interdit'),
      m.bas && boite(`left:0;right:0;bottom:0;height:${m.bas}px`, 'interdit'),
      m.gauche && boite(`top:0;bottom:0;left:0;width:${m.gauche}px`, 'interdit'),
      m.droite && boite(`top:0;bottom:0;right:0;width:${m.droite}px`, 'interdit'),
      ...pb.map((p, i) => `<i class="pb" style="left:${p.r.left}px;top:${p.r.top}px;width:${p.r.right - p.r.left}px;height:${p.r.bottom - p.r.top}px"><b>${i + 1}</b></i>`),
    ].filter(Boolean).join('');
    liste.textContent = `${innerWidth}×${innerHeight} · ${pb.length} problème${pb.length > 1 ? 's' : ''}\n` + pb.map((p, i) => `${i + 1}. ${p.type} : ${p.a}${p.b ? ' / ' + p.b : ''}`).join('\n');
  }
  function montrer(oui) {
    if (!calque) {
      const style = document.createElement('style');
      style.textContent = `#zones-calque, #zones-liste{position:fixed; z-index:99999; pointer-events:none;}
        #zones-calque{inset:0;} #zones-calque i{position:absolute; font-style:normal;}
        #zones-calque .interdit{background:repeating-linear-gradient(45deg, #ff2d5533 0 6px, #ff2d5514 6px 12px);}
        #zones-calque .pb{border:2px solid #ff2d55; background:#ff2d5518;} #zones-calque b{position:absolute; left:-2px; top:-13px; background:#ff2d55; color:#fff; font:700 10px/13px monospace; padding:0 3px;}
        #zones-liste{left:4px; top:42%; max-width:min(360px, 80vw); max-height:40vh; overflow:hidden; white-space:pre-wrap; background:#000c; color:#fff; font:10px/1.35 monospace; padding:6px 8px; margin:0;}`;
      calque = Object.assign(document.createElement('div'), { id:'zones-calque' });
      liste = Object.assign(document.createElement('pre'), { id:'zones-liste' });
      liste.dataset.zones = calque.dataset.zones = 'libre';
      document.head.append(style);
      racine.append(calque, liste);
    }
    clearInterval(minuterie);
    calque.hidden = liste.hidden = !oui;
    if (oui) { dessiner(); minuterie = setInterval(dessiner, 500); }
  }
  if (choix !== null) {
    montrer(true);
    addEventListener('keydown', e => { if (e.key === 'z' && !e.target.closest('input, textarea')) montrer(calque.hidden); });
  }
  return { verifier, montrer, sur };
})();
