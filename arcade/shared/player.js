/* Volta's Arcade: arcade accounts in every game.
 *
 * Shows a small account bar (log in / sign up, or "Playing as …"; on a page with data-arcade-player="compact",
 * two small buttons where Sign up opens a note on what an account is for), saves finished games to the player's account
 * and shows the arcade high-score boards. It talks to the arcade's WordPress (wp/mu-plugins/arcade-accounts).
 * Where there's no WordPress (GitHub Pages, a copy on your own computer, the rescue plugin) it does nothing at all,
 * and the games keep their scores on the device as before.
 *
 * For a game:
 *   <script src="../shared/player.js" defer></script>
 *   const box = ArcadePlayer.scoreBox('pets-quiz', 'sandy-and-the-crew:cats', 420);   // an element to put on the end screen
 * The game id must be listed in the arcade's game list (arc_games() in wp/mu-plugins/arcade-accounts/scores.php).
 */
(function () {
  'use strict';
  if (window.ArcadePlayer) return;

  const me = document.currentScript && document.currentScript.src;
  const ROOT = me ? new URL('../', me) : new URL('/', location.href);
  const PENDING = 'arcade-pending-score';
  const fmt = n => Number(n).toLocaleString();
  let session = null;

  function el(tag, attrs, kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(c => c != null && e.append(c));
    return e;
  }

  function css() {
    if (document.getElementById('ap-css')) return;
    const s = el('style', { id: 'ap-css' });
    s.textContent =
      '.ap-bar{display:flex;flex-wrap:wrap;gap:.4rem 1rem;align-items:center;justify-content:flex-end;padding:.45rem 1rem;background:#120d33;color:#f6f1ff;font:600 .95rem/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;border-bottom:3px solid #5b4fb3}' +
      '.ap-bar a{color:#ffe066}.ap-bar a:hover{color:#fff}.ap-bar a:focus-visible{outline:3px solid #ffe066;outline-offset:2px}' +
      '.ap-bar .ap-note{margin-right:auto;color:#c9c0ea;font-weight:400}' +
      '[data-arcade-player] .ap-bar{background:transparent;border:0;padding:0;justify-content:flex-start}' +
      '.ap-box{margin:1rem auto;max-width:30rem;text-align:left;padding:.75rem 1rem;border:3px solid currentColor;border-radius:4px}' +
      '.ap-box h3{margin:.2rem 0 .5rem;font-size:1.05rem}.ap-box ol{margin:.3rem 0;padding-left:2rem}.ap-box li{margin:.15rem 0}' +
      '.ap-box .ap-me{font-weight:700}.ap-box .ap-status{margin:.3rem 0 .6rem;font-weight:600}.ap-box p{margin:.3rem 0}';
    document.head.append(s);
  }

  /* Ask the arcade who's playing. null: no arcade accounts here. */
  const ready = (async () => {
    if (!/^https?:$/.test(location.protocol)) return null;
    try {
      const u = new URL('index.php', ROOT);
      u.searchParams.set('arcade', 'session');
      u.searchParams.set('next', location.href);
      const r = await fetch(u, { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) return null;
      const j = await r.json();
      return j && j.wp ? (session = j) : null;
    } catch (e) { return null; }
  })();

  async function api(method, path, body, params) {
    const s = await ready;
    if (!s) throw new Error('no arcade');
    const u = new URL(s.api, location.href);
    u.searchParams.set('rest_route', u.searchParams.get('rest_route') + path);
    for (const k in params || {}) u.searchParams.set(k, params[k]);
    const h = { Accept: 'application/json' };
    if (body) h['Content-Type'] = 'application/json';
    if (s.nonce) h['X-WP-Nonce'] = s.nonce;
    const r = await fetch(u, { method, credentials: 'same-origin', cache: 'no-store', headers: h, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.message || 'Something went wrong.'), { status: r.status, code: j.code, body: j });
    return j;
  }

  /* The quiet version, for a page that asks for it with data-arcade-player="compact" (the arcade's front page):
     small Log in and Sign up buttons, and Sign up opens a short note on what an account is for. */
  function mini(s, slot) {
    let kids;
    if (s.in) {
      kids = [el('span', { class: 'ap-who ap-note' }, ['Playing as ', el('strong', { text: s.name })]),
        el('a', { class: 'ap-btn', href: s.links.account, text: 'Your account' }),
        el('a', { class: 'ap-btn', href: s.links.logout, text: 'Log out' })];
    } else {
      kids = [el('a', { class: 'ap-btn', href: s.links.login, text: 'Log in' })];
      if (s.links.join) {
        const id = 'ap-join-' + Math.random().toString(36).slice(2, 8);
        const btn = el('button', { type: 'button', class: 'ap-btn', 'aria-expanded': 'false', 'aria-controls': id, text: 'Sign up' });
        const pop = el('div', { class: 'ap-pop', id, hidden: '' }, [
          el('p', { text: 'A free arcade account saves your scores in every game and puts your best ones on the high-score boards.' }),
          el('p', { text: 'All it takes is a name, an email and a password. You can play every game without one.' }),
          el('p', null, [el('a', { href: s.links.join, text: 'Make my free account' })])]);
        const open = on => { pop.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false'); };
        btn.addEventListener('click', () => open(pop.hidden));
        pop.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); open(false); btn.focus(); } });
        btn.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); open(false); } });
        document.addEventListener('click', e => { if (!pop.hidden && !slot.contains(e.target)) open(false); });
        kids.push(btn, pop);
      }
    }
    const nav = el('nav', { class: 'ap-mini', 'aria-label': 'Arcade account' }, kids);
    slot.replaceChildren(nav);
    return nav;
  }

  function bar(s) {
    css();
    const slot = document.querySelector('[data-arcade-player]');
    if (slot && slot.getAttribute('data-arcade-player') === 'compact') return mini(s, slot);
    const kids = s.in
      ? [el('span', { class: 'ap-note' }, ['Playing as ', el('strong', { text: s.name })]),
         el('a', { href: s.links.account, text: 'Your account' }),
         el('a', { href: s.links.logout, text: 'Log out' })]
      : [el('span', { class: 'ap-note', text: 'Save your scores with a free arcade account.' }),
         el('a', { href: s.links.login, text: 'Log in' }),
         s.links.join ? el('a', { href: s.links.join, text: 'Sign up' }) : null];
    const nav = el('nav', { class: 'ap-bar', 'aria-label': 'Arcade account' }, kids);
    if (slot) { slot.replaceChildren(nav); return nav; }
    const first = document.body.firstElementChild;
    if (first && first.matches('a[href^="#"]')) first.after(nav); else document.body.prepend(nav);
    return nav;
  }

  /* After logging in from an end screen, save the game they just finished. */
  async function savePending(s, nav) {
    let p = null;
    try { p = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); sessionStorage.removeItem(PENDING); } catch (e) { return; }
    if (!p || !s.in || Date.now() - p.t > 30 * 60 * 1000) return;
    try {
      const r = await api('POST', 'scores', { game: p.game, board: p.board, score: p.score, extra: p.extra });
      const old = nav.querySelector('.ap-note');
      const note = el('p', { role: 'status', class: old ? old.className : 'ap-note', text: 'Saved your score of ' + ((p.extra && p.extra.disp) || fmt(p.score)) + ' to your account' + (r.newBest ? ', a new best!' : '.') });
      if (old) old.replaceWith(note); else nav.prepend(note);
    } catch (e) { /* nothing to undo */ }
  }

  function boardList(rows) {
    if (!rows.length) return el('p', { text: 'No arcade scores here yet. Yours could be the first!' });
    return el('ol', null, rows.map(r => el('li', { class: r.me ? 'ap-me' : null },
      [r.name + ': ' + (r.disp || fmt(r.score)) + (r.me ? ' (you)' : '')])));
  }

  /**
   * An end-screen box: saves the score (when logged in) and shows this board's top 10.
   * Returns an element right away; it fills in, or removes itself where there are no arcade accounts.
   */
  function scoreBox(game, board, score, extra) {
    css();
    const id = 'ap-h-' + Math.random().toString(36).slice(2, 8);
    const status = el('p', { class: 'ap-status', role: 'status' });
    const list = el('div');
    const box = el('section', { class: 'ap-box', 'aria-labelledby': id, hidden: '' }, [el('h3', { id, text: 'Arcade high scores' }), status, list]);
    (async () => {
      const s = await ready;
      if (!s) { box.remove(); return; }
      box.hidden = false;
      board = String(board || '');
      if (s.in) {
        status.textContent = 'Saving your score…';
        try {
          const r = await api('POST', 'scores', { game, board, score, extra: extra || {} });
          status.textContent = 'Saved to your account.' + (r.newBest ? ' A new personal best!' : ' Your best here is ' + (r.bestDisp || fmt(r.best)) + '.') +
            (r.rank ? ' You\'re number ' + r.rank + ' on this board.' : '');
        } catch (e) { status.textContent = 'This score couldn\'t be saved: ' + e.message; }
      } else {
        try { sessionStorage.setItem(PENDING, JSON.stringify({ game, board, score, extra: extra || {}, t: Date.now() })); } catch (e) { /* private mode */ }
        status.replaceChildren('Want this score on the board? ', el('a', { href: s.links.login, text: 'Log in' }),
          s.links.join ? ' or ' : '', s.links.join ? el('a', { href: s.links.join, text: 'make a free account' }) : '',
          ' and it saves to your account.');
      }
      if (s.boards === false) { list.replaceChildren(el('p', { text: 'The arcade high-score boards are resting for now.' })); return; }
      try { list.replaceChildren(boardList((await api('GET', 'scores', null, { game, board })).scores || [])); }
      catch (e) { list.replaceChildren(el('p', { text: 'The high-score board couldn\'t load just now.' })); }
    })();
    return box;
  }

  window.ArcadePlayer = {
    ready,
    get session() { return session; },
    saveScore: (game, board, score, extra) => api('POST', 'scores', { game, board: String(board || ''), score, extra: extra || {} }),
    board: (game, board) => api('GET', 'scores', null, { game, board: String(board || '') }).then(j => j.scores || []),
    /* For games that keep their own saves in the account (the Virtual Foster Pet): a plain call to the arcade's
       REST routes. Errors carry the HTTP status and the server's JSON as body. */
    api,
    scoreBox
  };

  const start = () => ready.then(s => { if (s) savePending(s, bar(s)); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
