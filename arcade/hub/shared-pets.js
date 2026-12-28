/* Volta's Arcade: the newest pixel pets visitors shared, on the front page. Only pets Volta has approved
   ever come from this address. With none yet, or no WordPress here, the section stays hidden. */
(function () {
  'use strict';
  const box = document.getElementById('shared-pets'), list = document.getElementById('shared-pets-list');
  if (!box || !list || !window.fetch) return;
  fetch('index.php?rest_route=/arcade/v1/shared-pets&count=12', { credentials: 'omit' })
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (!d || !Array.isArray(d.pets) || !d.pets.length) return;
      d.pets.forEach(p => {
        const li = document.createElement('li'), im = document.createElement('img');
        im.src = p.src; im.alt = p.alt; im.width = 96; im.height = 96; im.loading = 'lazy';
        li.append(im); list.append(li);
      });
      document.getElementById('shared-pets-all').href = d.page;
      box.hidden = false;
    })
    .catch(() => { /* no WordPress beside the arcade */ });
})();
