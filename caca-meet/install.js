(() => {
  'use strict';

  const address = document.getElementById('extensions-address');
  const copyButton = document.getElementById('copy-address');
  const status = document.getElementById('copy-status');
  const options = [...document.querySelectorAll('[data-browser]')];
  let clearStatus;

  function chooseBrowser(browser) {
    const selected = browser === 'edge' ? 'edge' : 'chrome';
    address.textContent = selected === 'edge' ? 'edge://extensions/' : 'chrome://extensions/';
    for (const option of options) {
      const active = option.dataset.browser === selected;
      option.classList.toggle('selected', active);
      option.setAttribute('aria-pressed', String(active));
    }
    status.textContent = '';
  }

  for (const option of options) {
    option.addEventListener('click', () => chooseBrowser(option.dataset.browser));
  }

  if (/Edg\//.test(navigator.userAgent)) chooseBrowser('edge');

  copyButton.addEventListener('click', async () => {
    clearTimeout(clearStatus);
    try {
      await navigator.clipboard.writeText(address.textContent);
      status.textContent = 'Adresse copiée. Colle-la dans la barre d’adresse de ton navigateur.';
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(address);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'L’adresse est sélectionnée. Copie-la, puis colle-la dans la barre de ton navigateur.';
    }
    clearStatus = setTimeout(() => { status.textContent = ''; }, 12000);
  });
})();
