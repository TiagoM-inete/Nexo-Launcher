// Aplica config.js: versão, nomes dos ficheiros e ligações (as que faltam ficam "Em breve" ou escondidas).
{
  const cfg = window.NEXO_SITE || {};
  const links = cfg.links || {};
  const v = cfg.version;
  if (v) {
    for (const el of document.querySelectorAll('[data-v]')) el.textContent = v;
    const files = { setup: `NexoSetup-${v}.exe`, portable: `Nexo-Launcher-${v}.exe` };
    for (const el of document.querySelectorAll('[data-file]')) el.textContent = files[el.dataset.file] || el.textContent;
  }
  let missing = false;
  for (const a of document.querySelectorAll('[data-link]')) {
    const url = links[a.dataset.link];
    if (url) {
      a.href = url;
      a.rel = 'noopener';
      continue;
    }
    if (a.dataset.link === 'instalador' || a.dataset.link === 'portatil') {
      missing = true;
      a.classList.add('off');
      a.setAttribute('aria-disabled', 'true');
      const small = a.querySelector('small');
      if (small) small.textContent = 'Em breve';
      a.addEventListener('click', e => e.preventDefault());
    } else if (a.closest('.foot')) {
      a.hidden = true;
    } else {
      a.removeAttribute('href'); // ligação no meio do texto: fica só o texto
    }
  }
  const note = document.getElementById('sem-links');
  if (note) note.hidden = !missing;
}
