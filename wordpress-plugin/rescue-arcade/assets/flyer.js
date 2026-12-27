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
    var story = flyer.querySelector('.story'), img = flyer.querySelector('.pic img');
    function size() {
      for (var pt = 16; pt >= 11; pt--) {
        story.style.fontSize = pt + 'pt';
        if (story.scrollHeight <= story.clientHeight) return;
      }
    }
    function gone() { flyer.classList.add('flyer--nopic'); img.parentNode.remove(); size(); }
    if (img) {
      if (img.complete && !img.naturalWidth) gone();
      else img.addEventListener('error', gone);
    }
    size();
    if (document.fonts) document.fonts.ready.then(size);
  });
  function fit() {
    document.documentElement.style.setProperty('--s', Math.min(1, document.documentElement.clientWidth / 840));
  }
  window.addEventListener('resize', fit);
  fit();
})();
