// Ce que raconte chaque scène en plus du titre : de petites cartes, à côté du badge (une à la fois sur téléphone).
//
// Étiquettes, à tenir à jour avec le logiciel (sim_pc) :
//   'logiciel' : codé et essayé dans le simulateur ; 'reglage' : codé, encore à régler sur la carte ;
//   'bientot' : décidé, pas fini ; 'idee' : à l'étude. Ne rien annoncer « dans le logiciel » qui n'y est pas.
'use strict';
const Details = (() => {
  const ETIQUETTES = { logiciel:'dans le logiciel', reglage:'en réglage', bientot:'bientôt', idee:'idée' };
  const ICONES = {
    coeur:'<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 12 5.2 5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.500l7 7z"/>',
    sourire:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    lune:'<path d="M12 3a6.5 6.500 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
    horloge:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chrono:'<circle cx="12" cy="14" r="8"/><path d="M10 2h4M12 14l3-3"/>',
    lampe:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.900 19.100 7 17M17 7l2.100-2.100"/>',
    axes:'<path d="M5 9l-3 3 3 3M19 9l3 3-3 3M9 5l3-3 3 3M9 19l3 3 3-3M2 12h20M12 2v20"/>',
    niveau:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3 12h4M17 12h4"/>',
    pas:'<path d="M4 16v-2.4C4 11.500 3 10.500 3 8c0-2.700 1.500-6 4.500-6C9.400 2 10 3.800 10 5.500c0 3.100-2 5.700-2 8.700V16a2 2 0 1 1-4 0zM20 20v-2.400c0-2.100 1-3.100 1-5.600 0-2.700-1.500-6-4.500-6C14.600 6 14 7.800 14 9.500c0 3.100 2 5.700 2 8.700V20a2 2 0 1 0 4 0z"/>',
    micro:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>',
    son:'<path d="M11 5 6 9H2v6h4l5 4zM15.500 8.500a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    musique:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    photo:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3a2 2 0 0 0-3 0L6 21"/>',
    fichier:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
    cadenas:'<rect x="4" y="11" width="16" height="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    envoi:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    maj:'<path d="M21 12a9 9 0 1 1-3-6.700L21 8M21 3v5h-5"/>',
    etincelle:'<path d="M12 3l1.900 5.800L20 11l-6.100 2.200L12 19l-1.900-5.800L4 11l6.100-2.200z"/>',
    badges:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.300"/>',
    salut:'<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.500V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-6-3l-3.400-4a2 2 0 0 1 2.800-2.800L7 14"/>',
    memoire:'<path d="M3 3v5h5M3.100 13a9 9 0 1 0 2.600-6.700L3 8M12 7v5l4 2"/>',
    lien:'<path d="M10 13a5 5 0 0 0 7.500.500l3-3a5 5 0 0 0-7-7l-1.700 1.700M14 11a5 5 0 0 0-7.500-.500l-3 3a5 5 0 0 0 7 7l1.700-1.700"/>',
  };
  const c = (ico, couleur, titre, texte, etat) => ({ ico, couleur, titre, texte, etat });
  // scène : côté où poser les cartes (à l'opposé du badge)
  const SCENES = {
    2:{ cote:'gauche bas', cartes:[
      c('coeur', '#ff3d8b', 'un compagnon', 'il cligne des yeux, suit ton doigt du regard et s\'étonne quand tu le touches.', 'logiciel'),
      c('sourire', '#ff7a1a', 'ses humeurs', 'nourris-le, joue avec lui, laisse-le dormir. batterie faible : il somnole.', 'logiciel'),
      c('lune', '#8b7bff', 'il se repose', 'il se met en veille tout seul et se réveille au toucher.', 'logiciel') ] },
    3:{ cote:'droite', cartes:[
      c('horloge', '#ffb000', 'une vraie horloge', 'une puce garde l\'heure à bord, même quand l\'écran est éteint.', 'logiciel'),
      c('chrono', '#1aa9f0', 'chrono et minuteur', 'ils continuent pendant que tu fais autre chose sur le badge.', 'logiciel'),
      c('lampe', '#12b357', 'petite lampe', 'tout l\'écran s\'allume en blanc pour chercher ta serrure.', 'logiciel') ] },
    4:{ cote:'gauche', cartes:[
      c('axes', '#9b5bff', 'il sent les six axes', 'un gyroscope et un accéléromètre : il sait quand tu le penches ou le secoues.', 'reglage'),
      c('niveau', '#00b8d4', 'niveau à bulle', 'pose-le sur une étagère : la bulle te dit si elle est droite.', 'logiciel'),
      c('pas', '#ff7a1a', 'compte les pas', 'un podomètre, éteint tant que tu ne le demandes pas.', 'reglage') ] },
    5:{ cote:'droite', cartes:[
      c('micro', '#ff3d8b', 'dictaphone', 'un appui pour enregistrer, un autre pour arrêter. tout reste sur la carte mémoire.', 'logiciel'),
      c('son', '#1aa9f0', 'il te les repasse', 'par son haut‑parleur. pas d\'écouteurs bluetooth : sa puce ne sait pas le faire.', 'logiciel'),
      c('musique', '#12b357', 'ta musique', 'des morceaux sans perte (lossless) posés sur la carte microSD, lus par le badge.', 'bientot') ] },
    6:{ cote:'gauche', cartes:[
      c('photo', '#1aa9f0', 'tes photos', 'en vignettes rondes ; reste appuyé sur l\'une d\'elles pour zoomer.', 'logiciel'),
      c('fichier', '#ffb000', 'tes notes et tes sons', 'des textes à relire et tes enregistrements, rangés par type.', 'logiciel'),
      c('cadenas', '#0d0d0d', 'un code à toi', 'sans ton code, un ordinateur branché ne lit pas tes fichiers.', 'reglage') ] },
    7:{ cote:'droite', cartes:[
      c('envoi', '#1aa9f0', 'à côté de toi', 'il cherche les appareils proches et leur envoie une photo ou une note. ce qui arrive, tu l\'acceptes ou non.', 'bientot'),
      c('maj', '#12b357', 'il se met à jour', 'depuis le site, avec retour à la version d\'avant si ça se passe mal.', 'bientot'),
      c('etincelle', '#9b5bff', 'ton IA au bout du doigt', 'tu lui parles, ton assistant répond. ta clé reste sur le serveur, jamais dans le porte‑clés.', 'bientot') ] },
    9:{ cote:'bas rang', cartes:[
      c('badges', '#1aa9f0', 'ils se repèrent', 'un autre badge passe à côté ? il te le dit, avec son nom, et il les compte.', 'logiciel'),
      c('salut', '#ff3d8b', 'ils se saluent', 'touche ses yeux : l\'autre reçoit ton bonjour et le sien réagit.', 'logiciel'),
      c('memoire', '#ff7a1a', 'ils s\'en souviennent', 'la liste de ceux que tu as croisés, et depuis combien de temps.', 'logiciel'),
      c('lien', '#9b5bff', 'et tes liens', 'partager ton instagram ou un petit mot avec qui tu croises, seulement si tu le veux.', 'idee') ] },
  };

  const style = document.createElement('style');
  style.textContent = `
    .fiches{position:absolute; z-index:7; display:flex; flex-direction:column; gap:clamp(10px,1.8vh,20px); pointer-events:none; width:min(520px,34vw); top:28vh;}
    .fiches[hidden]{display:none;}
    .fiches.droite{right:calc(2.5vw + 84px);} .fiches.gauche{left:calc(2.5vw + 84px);}
    .fiches.gauche.bas{top:47vh;}
    .fiches.bas.rang{left:calc(2.5vw + 40px); right:calc(2.5vw + 40px); width:auto; top:auto; bottom:8vh; flex-direction:row; align-items:stretch;}
    .fiches.rang article{flex:1;}
    .fiches article{display:grid; grid-template-columns:auto 1fr; gap:4px 14px; align-content:start; background:#fff; border:1.5px solid #0d0d0d; padding:14px 16px 12px; pointer-events:auto;
      box-shadow:var(--bas); translate:calc(var(--mx, 0) * 7px) calc(var(--my, 0) * 5px); opacity:0; transform:translateY(22px); transition:opacity .35s, transform .45s cubic-bezier(.2,1.4,.4,1);}
    .fiches.la article{opacity:1; transform:none; transition-delay:calc(var(--n) * .12s + .25s);}
    .fiches i{grid-row:span 3; width:clamp(36px,2.7vw,48px); height:clamp(36px,2.7vw,48px); background:var(--c); display:grid; place-items:center; box-shadow:0 3px 6px #0004; translate:calc(var(--mx, 0) * 3px) calc(var(--my, 0) * 2px);}
    .fiches svg{width:60%; height:60%; fill:none; stroke:#fff; stroke-width:2; stroke-linecap:round; stroke-linejoin:round;}
    .fiches b{font-weight:900; font-size:clamp(17px,1.45vw,26px); line-height:1.15; text-shadow:0 2px 3px #00000024;}
    .fiches span{font-size:clamp(14px,1.15vw,20px); line-height:1.35; color:#55554f;}
    .fiches em{justify-self:start; font-style:normal; font-weight:700; font-size:clamp(11px,.8vw,14px); padding:3px 8px; background:#f0f0ee; color:#55554f; margin-top:2px;}
    .fiches em.logiciel{background:#dcf6e5; color:#0f6b33;} .fiches em.reglage{background:#fff0c7; color:#7a5500;} .fiches em.bientot{background:#e4ecff; color:#23489c;}
    .fiches p{display:none;}
    @media (min-aspect-ratio:1/1) and (max-height:820px){
      .fiches{top:27vh; gap:8px;} .fiches article{padding:9px 12px;} .fiches span{font-size:13px; line-height:1.28;} .fiches i{width:30px; height:30px;}
      .fiches.gauche.bas{top:54vh;} html:not([data-mise="grand"]) .fiches.gauche.bas article:nth-child(3){display:none;}
    }
    @media (min-aspect-ratio:1/1) and (max-height:520px){
      .fiches, .fiches.gauche.bas{top:96px; width:38vw; gap:6px;} .fiches.droite{right:62px;} .fiches.gauche{left:62px;}
      .fiches.bas.rang{left:62px; right:62px; width:auto; top:auto; bottom:38px;} .fiches article{padding:6px 9px; gap:2px 9px;} .fiches article:nth-child(n+3){display:none;}
      .fiches.gauche.bas{top:auto; bottom:34px;} .fiches.gauche.bas article:nth-child(n+2){display:none;} .fiches.bas.rang{bottom:30px;} .fiches.rang span{display:none;} .fiches.rang i{grid-row:span 2;}
      .fiches i{width:24px; height:24px;} .fiches b{font-size:13px;} .fiches span{font-size:11px; line-height:1.2;} .fiches em{font-size:9px; padding:1px 5px;}
    }
    /* téléphone debout : une carte à la fois, en bas */
    @media (max-aspect-ratio:1/1){
      .fiches, .fiches.gauche, .fiches.droite, .fiches.gauche.bas, .fiches.bas.rang{left:8px; right:8px; width:auto; top:auto; bottom:calc(70px + var(--sur-bas, 0px)); flex-direction:column;}
      .fiches article{display:none; padding:11px 13px 9px;} .fiches article.active{display:grid;} .fiches i{width:34px; height:34px;} .fiches b{font-size:16px;} .fiches span{font-size:13.5px; line-height:1.3;}
      .fiches p{display:flex; justify-content:center; gap:6px; margin:0 0 -4px; order:-1;}
      .fiches p i{width:18px; height:4px; background:#d8d8d4; box-shadow:none; translate:0 0;} .fiches p i.ici{background:#0d0d0d;}
    }`;
  document.head.appendChild(style);

  const blocs = new Map();
  function installer(scene) {
    for (const [k, { cote, cartes }] of Object.entries(SCENES)) {
      const bloc = document.createElement('section');
      bloc.className = 'fiches ' + cote;
      bloc.hidden = true;
      bloc.innerHTML = cartes.map((d, n) => `<article style="--n:${n}; --c:${d.couleur}"><i><svg viewBox="0 0 24 24">${ICONES[d.ico]}</svg></i><b>${d.titre}</b><span>${d.texte}</span><em class="${d.etat}">${ETIQUETTES[d.etat]}</em></article>`).join('')
        + `<p aria-hidden="true">${cartes.map(() => '<i></i>').join('')}</p>`;
      const etat = { bloc, rang:0, depuis:0 };
      for (const a of bloc.querySelectorAll('article')) a.onclick = () => { etat.rang = (etat.rang + 1) % cartes.length; etat.depuis = performance.now() + 3000; };
      scene.appendChild(bloc);
      blocs.set(+k, etat);
    }
  }
  // à chaque image : les cartes glissent avec leur scène ; sur téléphone elles défilent
  function maj(pos, courante, ms, enVol = false) {
    for (const [k, e] of blocs) {
      const loin = Math.abs(k - pos), la = !enVol && k === courante && loin < .2;
      e.bloc.hidden = loin > .6;
      if (e.bloc.hidden) { e.rang = 0; e.depuis = 0; continue; }
      e.bloc.style.transform = `translateX(${(k - pos) * 16}vw)`;
      e.bloc.style.opacity = Math.max(0, 1 - loin * 2.2);
      e.bloc.classList.toggle('la', la);
      const cartes = e.bloc.querySelectorAll('article'), points = e.bloc.querySelectorAll('p i');
      if (!e.depuis) e.depuis = ms;
      if (ms - e.depuis > 4200) { e.rang = (e.rang + 1) % cartes.length; e.depuis = ms; }
      cartes.forEach((a, n) => a.classList.toggle('active', n === e.rang));
      points.forEach((p, n) => p.classList.toggle('ici', n === e.rang));
    }
  }
  return { installer, maj, SCENES, bloc:k => blocs.get(k)?.bloc };
})();
