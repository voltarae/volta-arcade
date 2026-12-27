/* Rescue Arcade: looks after each arcade frame on a page.
   - The frame grows to the height of the game inside it.
   - While a game is being played, the frame fills the window and the page behind it can't scroll, be tapped
     or be reached with the Tab key. The game's own Exit button, Escape or the Back button puts it all back.
   Only messages from this same site, sent by one of the arcade frames, are used. */
(function () {
  var playing = null;   // the frame that fills the window, with what is needed to put the page back

  function frameOf(source) {
    var frames = document.querySelectorAll('iframe.vra-frame');
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === source) return frames[i];
    return null;
  }

  function lock(frame) {
    if (playing) return;
    var p = playing = { frame: frame, y: window.scrollY, off: [], state: false, body: document.body.getAttribute('style') };
    // everything beside the frame is switched off, all the way up the page
    for (var n = frame; n && n !== document.body; n = n.parentElement) {
      var kids = n.parentElement.children;
      for (var i = 0; i < kids.length; i++) {
        if (kids[i] !== n && !kids[i].inert && !/^(SCRIPT|STYLE|LINK)$/.test(kids[i].tagName)) { kids[i].inert = true; p.off.push(kids[i]); }
      }
    }
    frame.classList.add('vra-playing');
    // The top layer sits above any sticky header, whatever the theme does. Older browsers use a high z-index.
    if (frame.showPopover) { frame.setAttribute('popover', 'manual'); try { frame.showPopover(); } catch (e) { frame.removeAttribute('popover'); } }
    document.documentElement.classList.add('vra-locked');
    document.body.style.top = -p.y + 'px';          // iPhones only stop scrolling when the body itself is held still
    try { history.pushState({ vraPlay: 1 }, ''); p.state = true; } catch (e) { /* the Back button just leaves the page */ }
    frame.focus({ preventScroll: true });
  }

  function unlock(keepHistory) {
    var p = playing;
    if (!p) return;
    playing = null;
    if (p.frame.hasAttribute('popover')) { try { p.frame.hidePopover(); } catch (e) { /* already closed */ } p.frame.removeAttribute('popover'); }
    p.frame.classList.remove('vra-playing');
    p.off.forEach(function (n) { n.inert = false; });
    document.documentElement.classList.remove('vra-locked');
    if (p.body === null) document.body.removeAttribute('style'); else document.body.setAttribute('style', p.body);
    var back = function () { window.scrollTo({ top: p.y, left: 0, behavior: 'instant' }); };
    back();
    if (p.state && !keepHistory && history.state && history.state.vraPlay) {
      window.addEventListener('popstate', function () { back(); requestAnimationFrame(back); }, { once: true });
      history.back();
    }
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin || !e.data) return;
    if (e.data.type !== 'volta-arcade-height' && e.data.type !== 'volta-arcade-play') return;
    var frame = frameOf(e.source);
    if (!frame) return;
    if (e.data.type === 'volta-arcade-play') {
      if (e.data.on) { lock(frame); e.source.postMessage({ type: 'volta-arcade-locked' }, window.location.origin); }
      else if (playing && playing.frame === frame) unlock();
      return;
    }
    var h = Number(e.data.height);
    if (isFinite(h)) frame.style.height = Math.max(320, Math.min(20000, Math.round(h))) + 'px';
  });

  // Back button, or a swipe back, during a game: leave the game and stay on the page
  window.addEventListener('popstate', function () {
    if (!playing) return;
    var w = playing.frame.contentWindow;
    playing.state = false;
    unlock(true);
    if (w) w.postMessage({ type: 'volta-arcade-exit' }, window.location.origin);
  });

  // A link inside the game opened another arcade page: that page starts at its normal size
  document.addEventListener('load', function (e) {
    if (playing && e.target === playing.frame) unlock(true);
  }, true);
})();
