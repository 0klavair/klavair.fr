// Clavier et manette. La souris et le doigt sont gérés par la ville elle-même.
// La manette et le clavier appellent les mêmes actions : rien n'existe pour l'un et pas pour l'autre.
export function commandes(jeu) {
  const enfoncees = new Set();
  const champ = () => [...document.querySelectorAll('#contenu button, #contenu a, #fermer')];
  function focus(sens) {
    const liste = champ(), i = liste.indexOf(document.activeElement);
    liste[(i + sens + liste.length + (i < 0 && sens < 0 ? 1 : 0)) % liste.length]?.focus();
  }
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    document.body.classList.remove('manette');
    if (jeu.ouvert() && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); return focus(k === 'ArrowUp' ? -1 : 1); }
    if (['z', 'q', 's', 'd', 'w', 'a', 'e', 'r', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', '+', '-', '='].includes(k)) {
      e.preventDefault(); enfoncees.add(k);
    } else if (k >= '1' && k <= '6') jeu.onglet(+k - 1);
    else if (k === 'Escape') jeu.fermer();
    else if (k === 'n') jeu.voisin(1);
    else if (k === 'p') jeu.voisin(-1);
    else if (k === 't') jeu.parler();
    else if (k === 'g') jeu.rassembler();
    else if (k === 'h') jeu.recentrer();
  });
  addEventListener('keyup', e => enfoncees.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  addEventListener('blur', () => enfoncees.clear());

  let avant = [], repete = 0;
  const zone = v => Math.abs(v) < .18 ? 0 : v;
  return function suivre(dt, temps) {
    const tient = (...k) => k.some(x => enfoncees.has(x)) ? 1 : 0;
    // ZQSD (et WASD) déplacent, flèches et A/E tournent
    let marcheX = tient('d') - tient('q', 'a'), marcheY = tient('s') - tient('z', 'w');
    let tourne = tient('ArrowRight', 'e') - tient('ArrowLeft', 'r'), penche = tient('ArrowUp') - tient('ArrowDown'), zoom = tient('+', '=') - tient('-');

    const pad = [...(navigator.getGamepads?.() ?? [])].find(p => p?.connected);
    if (pad) {
      const b = pad.buttons.map(x => x.pressed), a = pad.axes;
      marcheX += zone(a[0] ?? 0); marcheY += zone(a[1] ?? 0); tourne += zone(a[2] ?? 0); penche -= zone(a[3] ?? 0);
      zoom += (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      const neuf = i => b[i] && !avant[i];
      if (b.some(Boolean) || a.some(v => Math.abs(v) > .4)) document.body.classList.add('manette');
      const croix = b[12] ? -1 : b[13] ? 1 : b[14] ? -2 : b[15] ? 2 : 0;
      if (croix && (neuf(12) || neuf(13) || neuf(14) || neuf(15) || temps > repete)) {
        repete = temps + (neuf(12) || neuf(13) || neuf(14) || neuf(15) ? .45 : .16);
        if (jeu.ouvert()) focus(Math.sign(croix)); else jeu.voisin(Math.sign(croix));
      }
      if (neuf(0)) jeu.ouvert() && champ().includes(document.activeElement) ? document.activeElement.click() : jeu.choisir();
      if (neuf(1)) jeu.fermer();
      if (neuf(2)) jeu.parler();
      if (neuf(3)) jeu.rassembler();
      if (neuf(4)) jeu.tourner(-1);
      if (neuf(5)) jeu.tourner(1);
      if (neuf(9)) jeu.onglet(2);
      if (neuf(8)) jeu.recentrer();
      avant = b;
    }
    if (marcheX || marcheY) jeu.marcher(marcheX * dt, marcheY * dt);
    if (tourne || penche) jeu.orbiter(tourne * dt, penche * dt);
    if (zoom) jeu.zoomer(Math.exp(zoom * dt * 1.4));
  };
}
