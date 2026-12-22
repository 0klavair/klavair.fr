// Barriere de previsualisation pour un site statique. Elle ne protege pas les fichiers.
(() => {
  const expected = '8968aa597fbda073fc153e6123a8b6acbb428a06492843d6440e79bc64319c42';
  const inviteExpected = 'd059b6d7a94986fb90576e94d8651cfd635550e2d65e1e4015c244235d9db1c7';
  const key = 'badge_preview_access';
  if (localStorage.getItem(key) === expected) {
    document.documentElement.dataset.previewUnlocked = '';
    return;
  }

  const hashText = async value => {
    const bytes = new TextEncoder().encode(value);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
  };

  const showForm = () => {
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
      const value = await hashText(input.value);
      if (value === expected) {
        localStorage.setItem(key, expected);
        location.reload();
      } else {
        error.hidden = false;
        input.value = '';
        input.focus();
      }
    });
  };

  (async () => {
    const url = new URL(location.href);
    const invite = url.searchParams.get('acces');
    if (invite && await hashText(invite) === inviteExpected) {
      localStorage.setItem(key, expected);
      url.searchParams.delete('acces');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
      document.documentElement.dataset.previewUnlocked = '';
      return;
    }
    if (document.readyState === 'loading') {
      await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, {once:true}));
    }
    showForm();
  })();
})();
