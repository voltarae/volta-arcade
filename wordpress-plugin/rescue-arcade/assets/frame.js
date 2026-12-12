/* Rescue Arcade: let each arcade frame grow to the height of the game inside it.
   Only messages from this same site, sent by one of the arcade frames, are used. */
(function () {
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin || !e.data || e.data.type !== 'volta-arcade-height') return;
    var h = Number(e.data.height);
    if (!isFinite(h)) return;
    var frames = document.querySelectorAll('iframe.vra-frame');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) {
        frames[i].style.height = Math.max(320, Math.min(20000, Math.round(h))) + 'px';
      }
    }
  });
})();
