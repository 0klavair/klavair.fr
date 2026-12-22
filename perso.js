// Panneau du visage : forme et taille des yeux, couleurs libres du visage et des yeux.
// Le corps du badge reste limité aux matières réellement fabriquées.
'use strict';
const Perso = (() => {
  const DEFAUT = { couleur:'#f6c31c', iris:'#1b1b1d', oeil:'origine', larg:100, haut:100, ecart:100, bouche:0, bouche_larg:100, bouche_ecart:100 };
  const NOMS = { origine:'d\'origine', capsule:'capsule', arrondi:'arrondi', carre:'carré', haut:'haut', rond:'rond' };
  const VISAGES_RAPIDES = ['#f6c31c', '#48c2f6', '#ff7eb3', '#5ce08a', '#f4f2ea', '#111114'];

  const style = document.createElement('style');
  style.textContent = `
    #perso .rang{display:flex; flex-wrap:wrap; gap:6px; align-items:center;}
    #perso h3{margin:0; font-size:13px; font-weight:900; letter-spacing:.08em; text-transform:uppercase;}
    #perso .oeil{width:46px; height:40px; padding:0; border-radius:10px; background:#f0f0ee; display:flex; align-items:center; justify-content:center;}
    #perso .oeil canvas{width:40px; height:34px;} #perso .oeil[aria-pressed="true"]{background:#0d0d0d;}
    #perso label{display:grid; grid-template-columns:96px 1fr 34px; align-items:center; gap:8px; font-size:13px; font-weight:700;}
    #perso input[type=range]{width:100%; accent-color:#0d0d0d;}
    /* couleurs : une roue ronde comme l'écran du badge, et des billes */
    .couleur{display:grid; grid-template-columns:auto 1fr auto; grid-template-rows:1fr auto auto auto; gap:12px 10px; align-items:center; justify-items:center; flex:1; width:100%; min-height:0;}
    .couleur .image{grid-column:1 / -1; display:flex; gap:8px; width:100%;}
    #perso .couleur .image button{flex:1; height:34px; padding:0 10px; border:2px solid #0d0d0d; border-radius:0; background:#fff; color:#0d0d0d; font-size:13px; font-weight:900; box-shadow:none;}
    #perso .couleur .image .retirer{flex:0 0 auto;} #perso .couleur .image button[hidden]{display:none;}
    #perso .couleur .image button:hover{background:#0d0d0d; color:#fff;}
    #perso .couleur .note{grid-column:1 / -1; margin:0; font-size:11px; font-weight:700; color:#6a6a66; text-align:center;}
    .couleur .qui{display:flex; flex-direction:column; gap:14px;}
    #perso .couleur .qui button{background:none; box-shadow:none; padding:0; display:flex; flex-direction:column; align-items:center; gap:5px; font-size:12px; color:#0d0d0d;}
    .couleur .qui i{width:46px; height:46px; border-radius:50%; border:3px solid #fff; box-shadow:0 6px 12px #0003;
      background:radial-gradient(circle at 34% 26%, #fffb 0, #fff0 40%), var(--c);}
    .couleur .qui button[aria-pressed="true"] i{box-shadow:0 0 0 3px #0d0d0d, 0 8px 14px #0004; scale:1.1;}
    .couleur .roue{--v:1; position:relative; width:var(--roue, 240px); max-width:100%; aspect-ratio:1; border-radius:50%; cursor:crosshair; touch-action:none;
      border:8px solid #0d0d0d; box-shadow:0 0 0 3px #fff, 0 12px 24px #0004;
      background:radial-gradient(circle closest-side, #fff, #fff0 100%), conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);}
    .couleur .roue::before{content:""; position:absolute; inset:0; border-radius:50%; background:#000; opacity:calc(1 - var(--v)); pointer-events:none;}
    .couleur .roue::after{content:""; position:absolute; inset:0; border-radius:50%; background:radial-gradient(circle at 32% 22%, #ffffff8c, #fff0 34%); pointer-events:none;}
    .couleur .roue b{position:absolute; z-index:1; width:28px; height:28px; border-radius:50%; border:4px solid #fff; box-shadow:0 3px 8px #0006; translate:-50% -50%; pointer-events:none;}
    .couleur .billes{display:grid; grid-template-columns:auto auto; gap:9px;}
    #perso .couleur .billes .pastille{width:34px; height:34px; padding:0; border:3px solid #fff; border-radius:50%; box-shadow:0 5px 10px #0003;}
    .couleur input.lumiere{grid-column:1 / -1; -webkit-appearance:none; appearance:none; width:100%; height:26px; margin:0; border-radius:100px; border:3px solid #fff; box-shadow:0 5px 10px #0002;}
    .couleur input.lumiere::-webkit-slider-thumb{-webkit-appearance:none; width:30px; height:30px; border-radius:50%; background:#fff; border:5px solid #0d0d0d; box-shadow:0 3px 8px #0005;}
    .couleur input.lumiere::-moz-range-thumb{width:22px; height:22px; border-radius:50%; background:#fff; border:5px solid #0d0d0d;}
  `;
  document.head.appendChild(style);

  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const versHex = ([r, v, b]) => '#' + [r, v, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
  const hsv = (t, s, v) => { const f = n => { const k = (n + t / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }; return [f(5), f(3), f(1)]; };
  function depuisHex(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const M = Math.max(r, g, b), d = M - Math.min(r, g, b);
    const t = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [t * 60, M ? d / M : 0, M];
  }

  // construit le panneau dans `zone` ; `choix` est modifié en place, `change()` enregistre
  function installer(zone, zoneCouleur, choix, change) {
    for (const [cle, valeur] of Object.entries(DEFAUT)) choix[cle] ??= valeur;
    const titre = texte => Object.assign(document.createElement('h3'), { textContent:texte });
    const rang = () => Object.assign(document.createElement('div'), { className:'rang' });
    const bouton = (classe, texte) => Object.assign(document.createElement('button'), { className:classe, textContent:texte, type:'button' });

    // forme des yeux : chaque bouton montre le tracé réel du moteur
    const formes = rang();
    for (const oeil of Object.keys(NOMS)) {
      const b = bouton('oeil', '');
      b.title = NOMS[oeil];
      b.setAttribute('aria-label', `yeux ${NOMS[oeil]}`);
      const c = Object.assign(document.createElement('canvas'), { width:80, height:68 });
      b.appendChild(c);
      b.onclick = () => { choix.oeil = oeil; rafraichir(); change(); };
      formes.appendChild(b);
    }
    zone.append(formes);

    const bouche = document.createElement('label');
    bouche.innerHTML = '<span>bouche</span><select aria-label="forme de la bouche"></select>';
    ['selon l’animation', 'sourire', 'grand sourire', 'ouverte', 'petit o', 'triste', 'plate', 'parle', 'vague'].forEach((nom, i) => bouche.children[1].appendChild(Object.assign(document.createElement('option'), { value:i, textContent:nom })));
    bouche.children[1].onchange = () => { choix.bouche = +bouche.children[1].value; change(); };
    zone.append(bouche);

    const curseurs = [['larg', 'largeur', 50, 180], ['haut', 'hauteur', 50, 180], ['ecart', 'écartement', 50, 150],
      ['bouche_larg', 'largeur bouche', 50, 180], ['bouche_ecart', 'distance bouche', 50, 180]].map(([cle, nom, min, max]) => {
      const l = document.createElement('label');
      l.innerHTML = `<span>${nom}</span><input type="range" min="${min}" max="${max}"><output></output>`;
      l.children[1].oninput = e => { choix[cle] = +e.target.value; l.children[2].textContent = choix[cle]; change(); };
      zone.appendChild(l);
      return [cle, l];
    });

    // couleurs libres : on choisit ce qu'on peint, puis n'importe quelle teinte sur la roue
    let cible = 'couleur', t = 0, s = 0, v = 1;
    const bloc = Object.assign(document.createElement('div'), { className:'couleur' });
    const qui = Object.assign(document.createElement('div'), { className:'qui' });
    const boutons = [['couleur', 'visage'], ['iris', 'yeux']].map(([cle, nom]) => {
      const b = bouton('', '');
      b.innerHTML = `<i></i><span>${nom}</span>`;
      b.onclick = () => { cible = cle; rafraichir(); };
      qui.appendChild(b);
      return [cle, b];
    });
    const roue = Object.assign(document.createElement('div'), { className:'roue', tabIndex:0, innerHTML:'<b></b>' });
    roue.setAttribute('role', 'slider');
    roue.setAttribute('aria-label', 'teinte et intensité : gauche et droite pour la teinte, haut et bas pour l\'intensité');
    const billes = Object.assign(document.createElement('div'), { className:'billes' });
    for (const couleur of VISAGES_RAPIDES) {
      const b = bouton('pastille', '');
      b.style.background = `radial-gradient(circle at 34% 26%, #fffb 0, #fff0 40%), ${couleur}`;
      b.setAttribute('aria-label', couleur);
      b.onclick = () => { if (cible === 'couleur') choix.fond = ''; choix[cible] = couleur; rafraichir(); change(); };
      billes.appendChild(b);
    }
    const lumiere = Object.assign(document.createElement('input'), { type:'range', className:'lumiere', min:8, max:100 });
    lumiere.setAttribute('aria-label', 'luminosité');
    // ou une image en fond : recadrée au carré à la taille de la dalle, et gardée dans ce navigateur (envoyée nulle part)
    const image = Object.assign(document.createElement('div'), { className:'image' });
    const fichier = Object.assign(document.createElement('input'), { type:'file', accept:'image/*', hidden:true });
    const importer = bouton('importer', 'importer une image');
    const retirer = bouton('retirer', 'retirer');
    importer.onclick = () => fichier.click();
    retirer.onclick = () => { choix.fond = ''; rafraichir(); change(); };
    fichier.onchange = async () => {
      const f = fichier.files[0];
      fichier.value = '';
      if (!f) return;
      try {
        const i = await createImageBitmap(f), c = Object.assign(document.createElement('canvas'), { width:412, height:412 });
        const cote = Math.min(i.width, i.height);
        c.getContext('2d').drawImage(i, (i.width - cote) / 2, (i.height - cote) / 2, cote, cote, 0, 0, 412, 412);
        i.close();
        choix.fond = c.toDataURL('image/jpeg', .86);
        cible = 'iris';  // le fond est pris : la roue règle maintenant les yeux
        rafraichir(); change();
      } catch (e) {
        importer.textContent = 'ce fichier ne passe pas';
        setTimeout(() => importer.textContent = 'importer une image', 2500);
      }
    };
    image.append(importer, retirer, fichier);
    const note = Object.assign(document.createElement('p'), { className:'note', textContent:'image et animations de changement : bientôt sur le vrai badge.' });
    bloc.append(qui, roue, billes, lumiere, image, note);
    zoneCouleur.append(bloc);

    function montrer() {
      roue.style.setProperty('--v', v);
      const th = t * Math.PI / 180, b = roue.firstChild;
      Object.assign(b.style, { left:50 + Math.sin(th) * s * 46 + '%', top:50 - Math.cos(th) * s * 46 + '%', background:choix[cible] });
      roue.setAttribute('aria-valuetext', choix[cible]);
      lumiere.style.background = `linear-gradient(90deg, #000, ${versHex(hsv(t, s, 1))})`;
      for (const [cle, bt] of boutons) bt.firstChild.style.setProperty('--c', choix[cle]);
    }
    function peindre() {
      if (cible === 'couleur') { choix.fond = ''; retirer.hidden = true; }  // une couleur choisie remplace l'image
      choix[cible] = versHex(hsv(t, s, v));
      montrer();
      change();
    }
    const viser = e => {
      const r = roue.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
      t = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
      s = borne(Math.hypot(dx, dy) / (r.width * .46), 0, 1);
      if (v < .3) { v = 1; lumiere.value = 100; }  // sur une couleur presque noire, la roue ne montrerait rien
      peindre();
    };
    roue.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); roue.setPointerCapture(e.pointerId); viser(e); roue.onpointermove = viser; };
    roue.onpointerup = roue.onpointercancel = () => roue.onpointermove = null;
    roue.onkeydown = e => {
      const pas = { ArrowLeft:[-8, 0], ArrowRight:[8, 0], ArrowUp:[0, .06], ArrowDown:[0, -.06] }[e.key];
      if (!pas) return;
      e.preventDefault(); e.stopPropagation();
      t = (t + pas[0] + 360) % 360; s = borne(s + pas[1], 0, 1);
      peindre();
    };
    lumiere.oninput = () => { v = lumiere.value / 100; peindre(); };

    function rafraichir() {
      bouche.children[1].value = choix.bouche;
      [t, s, v] = depuisHex(choix[cible]);
      lumiere.value = Math.round(v * 100);
      retirer.hidden = !choix.fond;
      for (const [cle, b] of boutons) b.setAttribute('aria-pressed', cle === cible);
      for (const [cle, l] of curseurs) { l.children[1].value = choix[cle]; l.children[2].textContent = choix[cle]; }
      Object.keys(NOMS).forEach((oeil, k) => {
        const b = formes.children[k], actif = choix.oeil === oeil;
        b.setAttribute('aria-pressed', actif);
        const x = b.firstChild.getContext('2d');
        x.clearRect(0, 0, 80, 68);
        x.fillStyle = actif ? '#fff' : '#0d0d0d';
        Ecrans.oeil(x, oeil, 40, 34, 1.6);
      });
      montrer();
    }
    rafraichir();
    return rafraichir;
  }

  return { installer, DEFAUT, NOMS };
})();
