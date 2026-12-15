// Barriere de previsualisation pour un site statique. Elle ne protege pas les fichiers.
(() => {
  const expected = '8968aa597fbda073fc153e6123a8b6acbb428a06492843d6440e79bc64319c42';
  const key = 'badge_preview_access';
  if (sessionStorage.getItem(key) === expected) {
    document.documentElement.dataset.previewUnlocked = '';
    return;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const layer = document.createElement('div');
    layer.id = 'badge-access';
    layer.innerHTML = `<form><div class="mark">badge<span><i></i><i></i><i></i><i></i></span></div><h1>Entre le code</h1><p>Cette version est en cours de préparation.</p><label for="badge-access-code">Code d’accès</label><input id="badge-access-code" type="password" autocomplete="off" required><button type="submit">ouvrir le site <span aria-hidden="true">→</span></button><p class="error" role="alert" hidden>Ce code ne fonctionne pas.</p></form>`;
    document.body.append(layer);
    const form = layer.querySelector('form');
    const input = layer.querySelector('input');
    const error = layer.querySelector('.error');
    input.focus();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const bytes = new TextEncoder().encode(input.value);
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const value = Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
      if (value === expected) {
        sessionStorage.setItem(key, expected);
        location.reload();
      } else {
        error.hidden = false;
        input.value = '';
        input.focus();
      }
    });
  });
})();
