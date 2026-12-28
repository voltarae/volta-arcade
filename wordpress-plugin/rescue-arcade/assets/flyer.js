/* Flyers: draw each QR code, make long stories fit, and shrink the sheets to fit a phone's screen. */
(function () {
  document.getElementById('print').addEventListener('click', function () { window.print(); });
  document.querySelectorAll('.qr').forEach(function (el) {
    var qr = qrcode(0, 'M');
    qr.addData(el.getAttribute('data-url'));
    qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    el.firstChild.setAttribute('aria-hidden', 'true');   // the page has the same link in words
  });
  document.querySelectorAll('.flyer').forEach(function (flyer) {
    var story = flyer.querySelector('.story'), img = flyer.querySelector('.top .pic img');
    var full = story.textContent;
    function roomy() {   // a short story leaves room for a bigger picture
      flyer.classList.add('flyer--roomy');
      name();
      if (story.scrollHeight <= story.clientHeight) return;
      flyer.classList.remove('flyer--roomy');
      name();
    }
    function name() {   // a long name gets smaller letters, never a break inside a word
      var h = flyer.querySelector('h1');
      h.style.fontSize = '';
      h.style.overflowWrap = 'normal';
      for (var pt = parseFloat(getComputedStyle(h).fontSize) * 0.75; pt > 18 && h.scrollWidth > h.clientWidth; pt -= 2) h.style.fontSize = pt - 2 + 'pt';
      h.style.overflowWrap = '';
    }
    function size() {
      name();
      story.textContent = full;
      flyer.classList.remove('flyer--roomy');
      for (var pt = 16; pt >= 11; pt--) {
        story.style.fontSize = pt + 'pt';
        if (story.scrollHeight <= story.clientHeight) {
          if (pt === 16) roomy();
          return;
        }
      }
      var words = full.split(' ');   // still too long: the rest is on the animal's page
      while (words.length > 8 && story.scrollHeight > story.clientHeight) { words.length -= 4; story.textContent = words.join(' ').replace(/[\s,;:.]+$/, '') + '…'; }
    }
    function gone() { flyer.classList.add('flyer--nopic'); img.parentNode.remove(); size(); }
    if (img) {
      if (img.complete && !img.naturalWidth) gone();
      else img.addEventListener('error', gone);
    }
    flyer.querySelectorAll('.more img').forEach(function (i) {
      function drop() { var box = i.closest('.more'); if (!box) return; i.parentNode.remove(); if (!box.children.length) box.remove(); size(); }
      if (i.complete && !i.naturalWidth) drop(); else i.addEventListener('error', drop);
    });
    size();
    if (document.fonts) document.fonts.ready.then(size);
  });
  function fit() {
    document.documentElement.style.setProperty('--s', Math.min(1, document.documentElement.clientWidth / 840));
  }
  window.addEventListener('resize', fit);
  fit();
})();
