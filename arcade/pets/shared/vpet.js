/* Virtual Foster Pet: the page. The rules are in vpet-core.js (VP), icons in icons.js (FA).
   The pet lives on a keychain device: an LCD with 8 menu icons and 3 buttons (Select, OK, Back),
   like a classic pocket pet. Every icon is also a real button, so a tap, a click, a keyboard
   or a screen reader all work. */
(function () {
  'use strict';
  const $ = RA.$, el = RA.el;
  const ic = (n, l) => FA.icon(n, l);
  const lbl = (icon, text) => [ic(icon), ' ' + text];
  const KEY = 'ra-vpet-v1', BOOK = 'ra-memory-book-v1', GAME = 'foster';
  /* ?speed=60 runs pet time 60 times faster, for trying the game out */
  const SPEED = Math.max(1, Math.min(1440, Number(RA.params.get('speed')) || 1));
  const SCREENS = ['vp-start', 'vp-play', 'vp-game', 'vp-vet', 'vp-adopt', 'vp-book'];
  let pet = null, st = null, pick = null, portrait = null, anim = 0, timer = 0, lastAlerts = null, adoptKey = '', bookBack = 'vp-start';
  let sel = -1, sub = null, subSel = 0, msgT = 0;
  const motionOff = () => RA.settings.motionOff;
  const wait = ms => new Promise(r => setTimeout(r, motionOff() ? Math.min(ms, 150) : ms));
  const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const N = () => pet.name;
  const fmtDate = ms => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  /* ── Saving ── */
  function store() { return RA.LS.get(KEY, {}) || {}; }
  function mine() { const r = store()[RA.rescueId] || {}; return r.pets || {}; }
  /* quiet: a save from time passing, sent to the arcade account less often than a save from play */
  function save(quiet) {
    if (!st) return;
    st.saved = Date.now();
    const a = store(), r = a[RA.rescueId] || {};
    r.pets = r.pets || {}; r.pets[st.petId] = st; r.active = st.petId; a[RA.rescueId] = r;
    RA.LS.set(KEY, a);
    pushSoon(st.petId, quiet ? 60000 : 2500);
  }
  function putLocal(id, s) {
    const a = store(), r = a[RA.rescueId] || {};
    r.pets = r.pets || {};
    if (s) r.pets[id] = s; else { delete r.pets[id]; if (r.active === id) r.active = null; }
    a[RA.rescueId] = r; RA.LS.set(KEY, a);
  }
  function drop(id) {
    putLocal(id, null);
    const c = cl();
    if (c.base[id]) { delete c.base[id]; c.gone[id] = Date.now(); setCl(c); sendGone(); }
  }
  /* the shell look is a choice for this device, not for one pet: clear (see-through, parts inside) or solid */
  const SHELL = 'vp-shell';
  function shell() { return RA.LS.get(SHELL, 'clear') === 'solid' ? 'solid' : 'clear'; }
  function paintShell() { $('vp-device').classList.toggle('solid', shell() === 'solid'); }
  function book() { return (RA.LS.get(BOOK, {}) || {})[RA.rescueId] || []; }
  function setBook(list) { const a = RA.LS.get(BOOK, {}) || {}; a[RA.rescueId] = list; RA.LS.set(BOOK, a); }
  const pageKey = e => e.petId + '|' + Math.round(Number(e.started) || 0);

  /* ── The arcade account ──
     Logged in to the arcade, every pet and Memory Book page is also kept in the account (pets.php), so the
     same pet opens in Safari, in the Home Screen app and on any device. Each device remembers the saved time
     it last had from the account (base); if another device saved since, the account sends its copy back. */
  const CLOUD = 'ra-vpet-cloud-v1';
  const cloudOk = () => !!(window.ArcadePlayer && window.ArcadePlayer.api) && /^[a-z0-9][a-z0-9-]{0,59}$/.test(RA.rescueId || '');
  let who = null, arcade = null, pushT = 0, due = 0, pulling = null, lastPull = 0, bookT = 0;
  const pending = new Set();
  function cl() { const c = (RA.LS.get(CLOUD, {}) || {})[RA.rescueId] || {}; return { base: c.base || {}, gone: c.gone || {}, bookRemove: c.bookRemove || [] }; }
  function setCl(c) { const a = RA.LS.get(CLOUD, {}) || {}; a[RA.rescueId] = c; RA.LS.set(CLOUD, a); }
  const API = (m, path, body, params) => window.ArcadePlayer.api(m, path, body, params);
  const idOk = id => /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id);
  function pushSoon(id, ms) {
    if (!who || !idOk(id)) return;
    pending.add(id);
    const at = Date.now() + ms;
    if (pushT && due <= at) return;
    clearTimeout(pushT); due = at; pushT = setTimeout(flush, ms);
  }
  async function flush() {
    clearTimeout(pushT); pushT = 0; due = 0;
    if (!who) return;
    const ids = Array.from(pending); pending.clear();
    for (const id of ids) await pushPet(id);
  }
  async function pushPet(id) {
    const s = mine()[id];
    if (!VP.valid(s)) return;
    const c = cl();
    try {
      const r = await API('PUT', 'pets/' + RA.rescueId + '/' + id, { state: s, saved: s.saved || Date.now(), base: c.base[id] || 0 });
      const n = cl(); n.base[id] = r.saved; setCl(n); paintCloud();
    } catch (e) {
      if (e.status === 409 && e.body && e.body.newer && VP.valid(e.body.newer.state)) {
        putLocal(id, e.body.newer.state); const n = cl(); n.base[id] = e.body.newer.saved; setCl(n);
        reloadOpen([id], 'Updated from your other device!');
      } else if (e.status === 410) {
        putLocal(id, null); const n = cl(); delete n.base[id]; setCl(n);
        cloudPull().then(() => reloadOpen([id]));
      } else cloudTrouble(e);
    }
  }
  async function sendGone() {
    if (!who) return;
    const c = cl();
    for (const id of Object.keys(c.gone)) {
      try { await API('DELETE', 'pets/' + RA.rescueId + '/' + id); const n = cl(); delete n.gone[id]; setCl(n); } catch (e) { cloudTrouble(e); return; }
    }
  }
  /* Bring the account and this device together. Sends back the ids of pets that changed here. */
  function cloudPull() {
    if (!who) return Promise.resolve([]);
    if (pulling) return pulling;
    pulling = (async () => {
      await sendGone();
      let j;
      try { j = await API('GET', 'pets', null, { rescue: RA.rescueId }); } catch (e) { cloudTrouble(e); return []; }
      lastPull = Date.now();
      const c = cl(), a = store(), r = a[RA.rescueId] || {}, pets = r.pets = r.pets || {};
      const srv = j.pets || {}, gone = j.gone || {}, changed = [], push = [];
      for (const id of Object.keys(pets)) {
        const s = pets[id];
        if (srv[id] || !VP.valid(s)) continue;
        if (c.base[id] || (gone[id] && (Number(s.started) || 0) <= gone[id])) { delete pets[id]; if (r.active === id) r.active = null; delete c.base[id]; changed.push(id); }
        else if (idOk(id)) push.push(id);   // played here before logging in: send it up
      }
      for (const id of Object.keys(srv)) {
        const have = srv[id], s = pets[id];
        if (!have || !VP.valid(have.state)) continue;
        if (!VP.valid(s)) { pets[id] = have.state; c.base[id] = have.saved; changed.push(id); continue; }
        if ((s.saved || 0) === have.saved) { c.base[id] = have.saved; continue; }
        if (c.base[id] === have.saved) { push.push(id); continue; }   // only this device played since
        if (have.saved > (s.saved || 0)) { pets[id] = have.state; changed.push(id); } else push.push(id);
        c.base[id] = have.saved;
      }
      a[RA.rescueId] = r; RA.LS.set(KEY, a); setCl(c);
      // the Memory Book: pages from both, less the ones removed anywhere
      const sGone = new Set((j.bookGone || []).concat(c.bookRemove)), seen = new Map();
      (j.book || []).forEach(e => { if (e && e.petId && !sGone.has(pageKey(e))) seen.set(pageKey(e), e); });
      const add = book().filter(e => e && e.petId && !sGone.has(pageKey(e)) && !seen.has(pageKey(e)));
      add.forEach(e => seen.set(pageKey(e), e));
      const merged = Array.from(seen.values()).sort((x, y) => (y.adopted || 0) - (x.adopted || 0));
      if (JSON.stringify(merged) !== JSON.stringify(book())) { setBook(merged); changed.push('book'); }
      if (add.length || c.bookRemove.length) await sendBook(add.slice(0, 80));
      push.forEach(id => pending.add(id));
      if (push.length) await flush();
      paintCloud();
      return changed;
    })().finally(() => { pulling = null; });
    return pulling;
  }
  async function sendBook(add) {
    if (!who) return;
    const c = cl(), remove = c.bookRemove.slice(0, 80);
    try {
      const r = await API('PUT', 'pets-book/' + RA.rescueId, { add: add || [], remove });
      const n = cl(); n.bookRemove = n.bookRemove.filter(k => !remove.includes(k)); setCl(n);
      const g = new Set(n.bookRemove);
      if (Array.isArray(r.book)) setBook(r.book.filter(e => !g.has(pageKey(e))));
    } catch (e) { cloudTrouble(e); }
  }
  function bookSoon() { clearTimeout(bookT); bookT = setTimeout(() => sendBook([]), 1500); }
  /* A pet changed in the account: show the new copy, or go back to the start if it was adopted. */
  function reloadOpen(ids, note) {
    if (!$('vp-start').hidden) { buildStart(); return; }
    if (!st || !ids.includes(st.petId)) return;
    const s = mine()[st.petId];
    if (!VP.valid(s)) {
      const n = N(); pet = null; st = null; stopTimer(); cancelAnimationFrame(anim);
      try { history.replaceState(null, '', RA.link('foster.html')); } catch (e) { /* */ }
      buildStart(); $('vp-h').focus(); RA.say(n + ' was adopted on your other device! See the Memory Book.');
      return;
    }
    st = s; catchUp();
    if (!$('vp-play').hidden) refresh();
    if (note) { msg(note); RA.say(note); }
  }
  function cloudTrouble(e) {
    const box = $('vp-cloud'); if (!box) return;
    if (e && e.status === 401) { who = null; paintCloud(); return; }
    box.hidden = false;
    box.replaceChildren(ic('cloud'), ' ' + (e && e.status === 429 ? 'Lots of saving! Your account catches up in a little while.' : 'Saved on this device. Your account catches up when you’re back online.'));
  }
  function paintCloud() {
    const box = $('vp-cloud'); if (!box) return;
    if (!arcade) { box.hidden = true; return; }
    box.hidden = false;
    const name = pet ? pet.name : 'your pets';
    if (pet && pet.mine) box.replaceChildren(ic('mobile-screen'), ' ' + name + ' is kept on this device only.');
    else if (who) box.replaceChildren(ic('cloud'), ' Saved to your arcade account' + (who.name ? ' as ' + who.name : '') + '.');
    else box.replaceChildren(ic('right-to-bracket'), ' ', el('a', { href: arcade.links.login, text: 'Log in' }), ' to keep ' + name + ' on every device.');
    if (sub && sub.items) paintSub();
  }
  async function cloudStart() {
    if (!cloudOk()) return [];
    let s = null;
    try { s = await window.ArcadePlayer.ready; } catch (e) { s = null; }
    arcade = s && s.links ? s : null;
    who = s && s.in ? s : null;
    paintCloud();
    return who ? cloudPull() : [];
  }

  /* ── The Home Screen ── */
  const standalone = () => window.navigator.standalone === true || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  function paintHome() {
    const h = $('vp-home-h'); if (!h) return;
    h.replaceChildren(...lbl('mobile-screen', standalone() ? 'You’re on the Home Screen!' : 'Put ' + (pet ? pet.name : 'your pet') + ' on your Home Screen'));
    const note = $('vp-home-note');
    if (note) note.textContent = !arcade ? 'Your pet stays on the device you add it on.' : who ? 'On the Home Screen, log in once and your pet comes right over.' : 'Log in to your arcade account first, so the Home Screen app finds your pet.';
  }
  function openHome() {
    const d = $('vp-homebox'); if (!d) return;
    paintHome(); d.open = true; d.scrollIntoView({ block: 'nearest' });
    $('vp-home-h').focus();
  }

  /* ── Pets ── */
  const FALLBACK = [{ id: 'vp-cat', name: 'Pixel', species: 'cat', status: 'adoptable', tagline: 'A playful, curious kitten' }, { id: 'vp-dog', name: 'Byte', species: 'dog', status: 'adoptable', tagline: 'A loving, energetic pup' }];
  function choices() { const l = RA.adoptable(); return l.length ? l : FALLBACK; }
  function petFor(id, s) {
    if (RA.isMine(id)) return RA.myPets().find(p => p.id === id) || { id, name: (s && s.name) || 'Your pet', species: (s && s.species) || 'dog', status: 'mine', mine: true };
    return (RA.pets || []).find(p => p.id === id) || FALLBACK.find(p => p.id === id) || { id, name: (s && s.name) || 'Your foster pet', species: (s && s.species) || 'dog', status: 'adoptable' };
  }
  function petPic(p, px) {
    const pix = RA.petPixel(p);
    const n = pix ? el('img', { src: pix.src, alt: '' }) : SP.canvas(p.species === 'cat' ? 'cat' : 'dog', px, { coat: RA.petCoat(p) });
    n.setAttribute('aria-hidden', 'true');
    return n;
  }
  function show(id) { SCREENS.forEach(s => { $(s).hidden = s !== id; }); }

  /* ── Start screen ── */
  function buildStart() {
    if (RA.play.on) RA.play.exit();
    stopTimer(); cancelAnimationFrame(anim);
    document.title = 'Virtual Foster Pet · ' + (RA.arcadeTitle || 'Rescue Arcade');
    show('vp-start');
    $('vp-h').replaceChildren(...lbl('paw', 'Virtual Foster Pet'));
    const saved = mine(), ids = Object.keys(saved).filter(id => VP.valid(saved[id]));
    $('vp-mine-box').hidden = !ids.length;
    $('vp-mine').replaceChildren(...ids.map(id => {
      const s = saved[id], p = petFor(id, s), real = (RA.pets || []).find(x => x.id === id);
      const pic = petPic(p, 4);
      const note = real && real.status === 'adopted' ? 'Adopted for real! Tap to celebrate.' : VP.stage(s).label + ' · month ' + (VP.month(s) + 1) + (s.paused ? ' · paused' : '');
      return el('li', {}, [el('button', { class: 'ra-btn', type: 'button', onclick: () => { full(); begin(p); } }, [pic, el('span', {}, [el('b', { text: p.name }), el('br'), el('small', { text: note })])])]);
    }));
    const list = choices().filter(p => !saved[p.id]);
    const want = RA.params.get('pet');
    const own = RA.myPets().filter(p => !saved[p.id]), all = list.concat(own);
    pick = all.find(p => p.id === want) || all.find(p => p.id === (pick && pick.id)) || all[0] || null;
    const ul = $('vp-pets'), start = $('vp-start');
    $('vp-pick-h').textContent = list.length ? 'Pick a pet to foster' : 'You’re fostering every pet here!';
    const button = p => {
      const c = petPic(p, 6); c.style.width = '96px'; c.style.height = '96px'; c.style.imageRendering = 'pixelated'; c.style.objectFit = 'contain';
      const b = el('button', { class: 'ra-btn ra-pet-pick', type: 'button', 'aria-pressed': p === pick ? 'true' : 'false' }, [c, el('span', { text: p.name })]);
      b.addEventListener('click', () => { pick = p; start.querySelectorAll('.ra-pet-pick').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); goLabel(); RA.say('You picked ' + p.name + '!'); });
      return b;
    };
    ul.replaceChildren(...list.map(p => el('li', {}, [button(p)])));
    $('vp-own').replaceChildren(RA.myPetsBox(own.map(button)));
    goLabel();
    const n = book().length;
    $('vp-book-open').replaceChildren(...lbl('book-open', 'Memory Book' + (n ? ' (' + n + ')' : '')));
  }
  /* Fill the window from the moment a pet is picked. Leaving saves the pet and goes back to the pet list. */
  function full() { RA.play.enter({ title: 'Virtual Foster Pet', leave: () => { if (st) goAll(); else { buildStart(); $('vp-h').focus({ preventScroll: true }); } } }); }
  function goLabel() {
    $('vp-go').hidden = !pick;
    if (pick) $('vp-go').replaceChildren(...lbl('play', (pick.mine ? 'Look after ' : 'Foster ') + pick.name + '!'));
  }

  /* ── Time ── */
  function catchUp(first) {
    const now = Date.now(), had = st.messes, wasBond = st.bond;
    const r = VP.tick(st, now - st.last, hour(), SPEED);
    st.last = now;
    if (first && r.hours >= 1) {
      const lo = VP.alerts(st, pet, hour()).map(a => a.text.toLowerCase());
      const text = 'While you were away (' + VP.when(r.hours).replace('in ', '') + '): ' + (lo.length ? VP.list(lo) + '.' : N() + ' did great!') + (st.bond < wasBond - 0.05 ? ' ' + N() + ' missed you.' : '');
      VP.addLog(st, text);
    } else if (st.messes > had) VP.addLog(st, 'Oops! ' + N() + ' made a mess.');
    save(true);
    return r;
  }
  function startTimer() {
    stopTimer();
    timer = setInterval(() => { if (!st || $('vp-play').hidden) return; catchUp(); refresh(true); }, SPEED > 1 ? 5000 : 20000);
  }
  function stopTimer() { clearInterval(timer); timer = 0; }

  /* ── Your pet ── */
  // The pet's own bookmarkable link: this page's address with ?pet= added, so
  // rescue, embed and site settings stay as they are.
  function petUrl(p) { const u = new URL(location.href); u.hash = ''; u.searchParams.set('pet', (p || pet).id); return u.toString(); }
  function begin(p) {
    pet = p;
    const s = mine()[p.id];
    const fresh = !VP.valid(s);
    st = fresh ? VP.newState(p, Date.now()) : s;
    if (fresh) VP.addLog(st, p.name + ' came home with you. Welcome! First stop: a vet checkup.');
    catchUp(!fresh);
    if (fresh) save();   // a new foster pet goes to the arcade account right away
    portrait = null;
    RA.portrait(p, im => { portrait = im; draw(0); });
    try { history.replaceState(null, '', petUrl(p)); } catch (e) { /* file: pages */ }
    lastAlerts = null; adoptKey = '';
    const real = (RA.pets || []).find(x => x.id === p.id);
    if (real && real.status === 'adopted') { adoption('real'); return; }
    show('vp-play');
    buildPlay();
    refresh();
    loop(); startTimer();
    $('vp-name-h').focus();
    if (fresh) { RA.say(p.name + ' is home! A vet checkup is due.'); msg('Hi! I’m ' + p.name + '!'); }
  }

  /* ── The device menu ── */
  function menus() {
    const dog = VP.isDog(pet);
    return [
      { id: 'food', icon: 'bowl-food', label: 'Food', needs: ['food', 'water'], items: [
        { act: 'feed', icon: 'bowl-food', label: 'Meal' },
        { act: 'water', icon: 'droplet', label: 'Water' },
        { act: 'treat', icon: 'cookie-bite', label: 'Treat' },
        { game: 'puzzle', icon: 'puzzle-piece', label: 'Puzzle feeder' }] },
      { id: 'play', icon: 'gamepad', label: 'Play', needs: ['fun'], items: [
        { act: 'cuddle', icon: 'hand-holding-heart', label: 'Cuddle' },
        { game: 'fetch', icon: dog ? 'baseball' : 'feather', label: dog ? 'Fetch' : 'Wand chase' },
        { game: 'toys', icon: 'magnifying-glass', label: 'Toy search' },
        { game: 'tricks', icon: 'wand-magic-sparkles', label: 'Tricks' },
        { game: 'agility', icon: 'flag-checkered', label: 'Agility' }] },
      { id: 'learn', icon: 'graduation-cap', label: 'Fact Time', needs: [], run: () => playGame('facts') },
      { id: 'clean', icon: 'broom', label: 'Clean', needs: ['clean', 'mess'], items: [
        { act: 'clean', icon: dog ? 'person-walking' : 'broom', label: dog ? 'Potty walk' : 'Scoop litter' },
        { game: 'groom', icon: dog ? 'shower' : 'brush', label: dog ? 'Bath time' : 'Brushing' }] },
      { id: 'sleep', icon: 'moon', label: 'Sleep', needs: ['rest', 'lights'], items: [
        { act: 'lights', icon: 'lightbulb', label: 'Lights' },
        { act: 'nap', icon: 'bed', label: 'Nap' }] },
      { id: 'vet', icon: 'stethoscope', label: 'Vet', needs: ['vet'], run: vetClinic },
      { id: 'status', icon: 'heart-pulse', label: 'Status', needs: [], run: openStatus },
      { id: 'more', icon: 'gear', label: 'Settings', needs: [], items: [
        { fn: 'copy', icon: 'copy', label: 'Copy pet link' },
        { fn: 'move', icon: 'share-nodes', label: 'Moving link' },
        { fn: 'pace', icon: 'sliders', label: 'Pace' },
        { fn: 'sitter', icon: 'clock', label: 'Pet sitter' },
        { fn: 'shell', icon: 'palette', label: 'Shell' },
        { fn: 'cloud', icon: 'cloud', label: 'Arcade account' },
        { fn: 'home', icon: 'mobile-screen', label: 'Home Screen' },
        { fn: 'book', icon: 'book-open', label: 'Memory Book' },
        { fn: 'all', icon: 'list', label: 'All my pets' }] }
    ];
  }
  const GAMES = { facts: () => factTime(), fetch: () => fetchGame(), toys: () => toySearch(), tricks: () => trickTraining(), groom: () => groomGame(), puzzle: () => puzzleGame(), agility: () => agilityGame() };
  function menuBtns() { return Array.from(document.querySelectorAll('#vp-menu .vp-mi')); }
  function needsFor(m) { const ids = VP.alerts(st, pet, hour()).map(a => a.id); return m.needs.some(n => ids.includes(n)); }

  function buildPlay() {
    const dog = VP.isDog(pet);
    $('vp-device').classList.toggle('cat', !dog);
    paintShell();
    sel = -1; sub = null;
    const ms = menus();
    const btns = ms.map((m, i) => {
      const b = el('button', { class: 'vp-mi ' + (i < 4 ? 'top' : 'bot'), type: 'button', 'data-menu': m.id, tabindex: i ? '-1' : '0', 'aria-haspopup': m.items ? 'dialog' : null }, [ic(m.icon)]);
      b.addEventListener('click', () => { select(i, true); activate(); });
      b.addEventListener('keydown', e => menuKey(e, i));
      return b;
    });
    const view = el('div', { class: 'vp-view', id: 'vp-view', 'aria-hidden': 'true' }, [
      el('canvas', { id: 'vp-scene', width: '160', height: '96' }),
      el('span', { class: 'vp-alert', id: 'vp-alert' }),
      el('p', { class: 'vp-msg', id: 'vp-msg' })]);
    $('vp-menu').replaceChildren(...btns, view);
    $('vp-sub').hidden = true;
    $('vp-ka').replaceChildren(ic('chevron-right'));
    $('vp-kb').replaceChildren(ic('circle'));
    $('vp-kc').replaceChildren(ic('arrow-left'));
    $('vp-link-h').replaceChildren(...lbl('link', N() + '’s link'));
    $('vp-copy').replaceChildren(...lbl('copy', 'Copy'));
    $('vp-move').replaceChildren(...lbl('share-nodes', 'Copy moving link'));
    $('vp-set-h').replaceChildren(...lbl('sliders', 'Settings'));
    $('vp-log-h').replaceChildren(...lbl('book-open', 'Diary'));
    $('vp-back').replaceChildren(...lbl('arrow-left', 'All my foster pets'));
    $('vp-vet-h').replaceChildren(...lbl('stethoscope', 'Vet care'));
    $('vp-adopt-h').replaceChildren(...(pet.mine ? lbl('heart-pulse', 'Best friends') : lbl('house', 'Adoption day')));
    syncSettings();
    $('vp-url').value = petUrl();
    paintCloud(); paintHome();
  }
  function syncSettings() {
    document.querySelectorAll('input[name="vp-pace"]').forEach(r => { r.checked = r.value === st.pace; });
    $('vp-pause').checked = !!st.paused;
  }
  function menuLabel(i) {
    const m = menus()[i];
    return m.label + (needsFor(m) ? ', needed now' : '');
  }
  function select(i, quiet) {
    const btns = menuBtns();
    sel = i;
    btns.forEach((b, k) => { b.classList.toggle('sel', k === i); b.tabIndex = k === Math.max(0, i) ? 0 : -1; if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if (!quiet && i >= 0) RA.say(menuLabel(i));
  }
  function menuKey(e, i) {
    const k = e.key, n = 8;
    let to = null;
    if (k === 'ArrowRight') to = (i + 1) % n;
    else if (k === 'ArrowLeft') to = (i + n - 1) % n;
    else if (k === 'ArrowDown' || k === 'ArrowUp') to = (i + 4) % n;
    else if (k === 'Home') to = 0;
    else if (k === 'End') to = n - 1;
    if (to === null) return;
    e.preventDefault();
    select(to, true);
    menuBtns()[to].focus();
  }
  function activate() {
    if (sel < 0) { select(0); return; }
    const m = menus()[sel];
    if (m.items) openSub(m); else { closeSub(); m.run(); }
  }

  /* Sub menus show on the LCD itself */
  function itemState(it) {
    const h = hour();
    if (it.act) {
      const why = VP.blocked(st, it.act, pet, h);
      let hint = '';
      if (it.act === 'lights') hint = st.lights ? 'On' : 'Off';
      if (it.act === 'clean' && st.messes) hint = String(st.messes);
      if (it.act === 'treat') { const n = st.treats.month === VP.month(st) ? st.treats.n : 0; hint = (3 - n) + ' left'; }
      return { why, hint };
    }
    if (it.game) return { why: VP.canPlay(st, pet, h), hint: '' };
    if (it.fn === 'pace') return { why: null, hint: st.pace === 'relaxed' ? 'Relaxed' : 'Normal' };
    if (it.fn === 'sitter') return { why: null, hint: st.paused ? 'On' : 'Off' };
    if (it.fn === 'shell') return { why: null, hint: shell() === 'solid' ? 'Solid' : 'Clear' };
    if (it.fn === 'cloud') return { why: null, hint: who ? 'Saved' : arcade ? 'Log in' : 'Off' };
    if (it.fn === 'home') return { why: null, hint: standalone() ? 'On' : 'Add' };
    return { why: null, hint: '' };
  }
  function openSub(m) {
    sub = m; subSel = 0;
    const box = $('vp-sub');
    box.replaceChildren(el('h3', { id: 'vp-sub-h' }, lbl(m.icon, m.label)),
      el('ul', {}, m.items.map((it, k) => {
        const b = el('button', { class: 'vp-si', type: 'button', 'data-k': String(k), 'data-act': it.act || null, 'data-game': it.game || null, 'data-fn': it.fn || null }, [ic(it.icon), el('span', { text: it.label }), el('small')]);
        b.addEventListener('click', () => { subSel = k; markSub(); runItem(k); });
        b.addEventListener('keydown', e => subKey(e, k));
        return el('li', {}, [b]);
      })));
    box.hidden = false;
    paintSub(); markSub();
    const first = box.querySelector('.vp-si');
    if (first) first.focus();
  }
  function paintSub() {
    if (!sub || !sub.items) return;
    $('vp-sub').querySelectorAll('.vp-si').forEach((b, k) => {
      const it = sub.items[k], s = itemState(it);
      b.setAttribute('aria-disabled', s.why ? 'true' : 'false');
      b.querySelector('small').textContent = s.why ? 'Not now' : s.hint;
      b.setAttribute('aria-label', it.label + (s.hint && !s.why ? ': ' + s.hint : '') + (s.why ? ', not now' : ''));
    });
  }
  function markSub() { $('vp-sub').querySelectorAll('.vp-si').forEach((b, k) => { b.classList.toggle('sel', k === subSel); b.tabIndex = k === subSel ? 0 : -1; }); }
  function subKey(e, k) {
    const all = $('vp-sub').querySelectorAll('.vp-si'), n = all.length;
    let to = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') to = (k + 1) % n;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') to = (k + n - 1) % n;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = n - 1;
    else if (e.key === 'Escape') { e.preventDefault(); back(); return; }
    if (to === null) return;
    e.preventDefault(); subSel = to; markSub(); all[to].focus();
  }
  function closeSub(focusMenu) {
    if (!sub) return;
    const inside = $('vp-sub').contains(document.activeElement);
    sub = null; $('vp-sub').hidden = true; $('vp-sub').replaceChildren();
    if ((inside || focusMenu) && sel >= 0) menuBtns()[sel].focus();
  }
  function runItem(k) {
    const it = sub.items[k], s = itemState(it);
    if (s.why) { RA.beep('wrong'); msg(s.why); RA.say(s.why); return; }
    if (it.act) { closeSub(true); act(it.act); return; }
    if (it.game) { closeSub(); playGame(it.game); return; }
    const f = it.fn;
    if (f === 'copy') copy(petUrl(), 'Link copied! Bookmark it to visit ' + N() + '.');
    else if (f === 'move') { catchUp(); copy(petUrl() + '#vp=' + VP.pack(st), 'Moving link copied! Open it on your other device.'); }
    else if (f === 'pace') { catchUp(); st.pace = st.pace === 'relaxed' ? 'normal' : 'relaxed'; save(); syncSettings(); paintSub(); RA.say(st.pace === 'relaxed' ? 'Relaxed pace: half as needy.' : 'Normal pace.'); }
    else if (f === 'sitter') { setPaused(!st.paused); paintSub(); }
    else if (f === 'shell') { const to = shell() === 'solid' ? 'clear' : 'solid'; RA.LS.set(SHELL, to); paintShell(); paintSub(); RA.say(to === 'solid' ? 'Solid purple shell.' : 'Clear purple shell. You can see the parts inside!'); }
    else if (f === 'cloud') {
      if (who) { RA.say(N() + ' is saved to your arcade account.'); msg('Saved!'); flush(); }
      else if (arcade) { save(); location.href = arcade.links.login; }
      else RA.say('The arcade account isn’t on here, so ' + N() + ' saves on this device.');
    }
    else if (f === 'home') { closeSub(); openHome(); }
    else if (f === 'book') { closeSub(); openBook('vp-play'); }
    else if (f === 'all') { closeSub(); goAll(); }
  }
  function openStatus() {
    sub = { id: 'status' };
    const h = hour(), full = Math.floor(st.bond);
    const row = (icon, name, v) => [el('span', {}, [ic(icon)]), el('span', { class: 'bar', role: 'img', 'aria-label': name + ' ' + v + '%' }, [el('span', { style: 'width:' + v + '%' })])];
    const box = $('vp-sub');
    box.replaceChildren(el('h3', { id: 'vp-sub-h' }, lbl('heart-pulse', N())),
      el('p', { style: 'margin:0;font:400 8px/1.4 "Press Start 2P",monospace', text: VP.mood(st, pet, h) }),
      el('div', { class: 'vp-stat' }, [
        el('span', {}, [ic('heart')]), el('span', { role: 'img', 'aria-label': 'Trust ' + full + ' of ' + VP.MAX_BOND + ' hearts', style: 'display:flex;gap:1px' }, Array.from({ length: VP.MAX_BOND }, (_, i) => ic(i < full ? 'heart' : 'heart-o'))),
        ...VP.NEEDS.flatMap(n => row(n.icon, n.label, Math.round(st.m[n.id]))),
        ...row('stethoscope', 'Health', VP.health(st))]),
      el('ul', {}, [el('li', {}, [el('button', { class: 'vp-si sel', type: 'button', id: 'vp-stat-x', onclick: () => back() }, lbl('arrow-left', 'Back'))])]));
    box.hidden = false;
    $('vp-stat-x').focus();
    RA.say(VP.mood(st, pet, h) + ' ' + full + (full === 1 ? ' heart. ' : ' hearts. ') + VP.NEEDS.map(n => n.label + ' ' + Math.round(st.m[n.id]) + '%').join(', ') + '. Health ' + VP.health(st) + '%.');
  }

  /* The three buttons */
  function keyA() {
    if (sub && sub.items) {
      const n = sub.items.length; subSel = (subSel + 1) % n; markSub();
      const it = sub.items[subSel], s = itemState(it);
      RA.beep('flip'); RA.say(it.label + (s.why ? ', not now' : s.hint ? ': ' + s.hint : ''));
      return;
    }
    if (sub) return;
    RA.beep('flip');
    select((sel + 1) % 8);
  }
  function keyB() {
    if (sub && sub.items) { runItem(subSel); return; }
    if (sub) { back(); return; }
    activate();
  }
  function back() {
    if (sub) { closeSub(true); RA.say('Back.'); return; }
    if (sel >= 0) { select(-1, true); menuBtns()[0].tabIndex = 0; RA.say('Back to ' + N() + '.'); }
  }

  function msg(t) {
    const m = $('vp-msg'); if (!m) return;
    m.textContent = t; clearTimeout(msgT);
    msgT = setTimeout(() => { if ($('vp-msg')) $('vp-msg').textContent = ''; }, 3500);
  }

  function refresh(fromTimer) {
    const h = hour(), night = VP.isNight(h);
    $('vp-name-h').textContent = N() + ' · ' + (VP.isDog(pet) ? 'dog' : 'cat') + ' · month ' + (VP.month(st) + 1);
    const stage = VP.stage(st);
    $('vp-stage').replaceChildren(ic(VP.face(st)), stage.label + ': ' + stage.text);
    $('vp-mood').textContent = VP.mood(st, pet, h) + (st.paused ? ' (Time is paused.)' : '');
    const full = Math.floor(st.bond);
    $('vp-hearts').replaceChildren(el('span', { role: 'img', 'aria-label': 'Trust: ' + full + ' of ' + VP.MAX_BOND + ' hearts', style: 'display:flex;gap:.15rem;flex-wrap:wrap' },
      Array.from({ length: VP.MAX_BOND }, (_, i) => ic(i < full ? 'heart' : 'heart-o'))));
    const meter = (icon, name, v, low, lowText, color) => el('li', { class: v < low ? 'low' : '' }, [
      el('span', {}, lbl(icon, name)),
      el('span', { class: 'vp-meter', role: 'progressbar', 'aria-label': name, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-valuetext': v + '%' + (v < low ? ', ' + lowText : '') }, [el('span', { style: '--c:' + color + ';width:' + v + '%' })]),
      el('span', { class: 'pct', text: v + '%' })]);
    $('vp-meters').replaceChildren(...VP.NEEDS.map(n => meter(n.icon, n.label, Math.round(st.m[n.id]), 25, 'low', n.color)),
      meter('heart-pulse', 'Health', VP.health(st), 70, 'time for the vet', '#e0453a'));
    $('vp-vetlist').replaceChildren(...VP.VET_ORDER.map(id => {
      const left = VP.vetLeft(st, id), late = VP.vetLate(st, id);
      return el('li', {}, [ic(VP.VET[id].icon), el('span', {}, [VP.VET[id].title + ': ', el('span', { class: left <= 0 ? 'due' : '', text: left <= 0 ? (late ? 'late by ' + (late === 1 ? '1 month' : late + ' months') : 'due now') : 'next ' + VP.when(left) })])]);
    }));
    // adoption
    const ready = VP.readiness(st), key = ready.map(r => r.id).join(',') + '|' + Math.floor(st.bond) + '|' + VP.month(st);
    if (key !== adoptKey) {
      adoptKey = key;
      const body = $('vp-adoptbody'); body.replaceChildren();
      $('vp-adoptbox').classList.toggle('vp-ready', !ready.length);
      if (pet.mine) {   // already home for good: no adoption day, and nothing about being adopted
        body.append(ready.some(r => r.id !== 'months') ? el('p', { style: 'margin:0', text: 'Earn ' + VP.ADOPT_BOND + ' hearts and keep up vet care to become best friends.' }) : el('p', { style: 'margin:0', text: N() + ' is happy, healthy and your best friend. Keep it up!' }));
      } else if (!ready.length) {
        const b = el('button', { class: 'ra-btn ra-btn-primary', type: 'button' }, lbl('gift', 'Hold adoption day'));
        b.addEventListener('click', () => { if (confirm('Hold adoption day for ' + N() + '? ' + N() + ' goes home with a family and gets a page in your Memory Book.')) adoption('game'); });
        body.append(el('p', { style: 'margin:0 0 .6rem', text: N() + ' is ready for a forever home! Hold adoption day when you’re ready.' }), b);
      } else {
        body.append(el('p', { style: 'margin:0 0 .4rem', text: 'To get ' + N() + ' ready:' }),
          el('ul', { style: 'margin:0;padding-left:1.2rem' }, ready.map(r => el('li', { text: r.text }))));
      }
      if (RA.pets && RA.pets.find(x => x.id === pet.id)) body.append(el('p', { class: 'ra-muted', style: 'margin:.6rem 0 0', text: 'If ' + N() + ' gets adopted for real, you’ll see it here!' }));
    }
    // the device
    const alerts = VP.alerts(st, pet, h);
    const ms = menus();
    menuBtns().forEach((b, i) => {
      const need = needsFor(ms[i]);
      b.querySelectorAll('.vp-dot').forEach(d => d.remove());
      if (need) b.append(el('span', { class: 'vp-dot', 'aria-hidden': 'true' }));
      b.setAttribute('aria-label', menuLabel(i));
    });
    const view = $('vp-view');
    view.classList.toggle('dark', !st.lights);
    const badge = $('vp-alert');
    badge.classList.toggle('on', alerts.length > 0);
    badge.replaceChildren(...(alerts.length ? [ic(alerts[0].icon), alerts.length > 1 ? ' ' + alerts.length : ''] : []));
    view.querySelectorAll('.vp-bubble,.vp-mess').forEach(n => n.remove());
    if (alerts.length && !(night && !st.lights)) view.append(el('span', { class: 'vp-bubble' }, [ic(alerts[0].icon)]));
    for (let i = 0; i < st.messes; i++) view.append(el('span', { class: 'vp-mess', style: 'left:' + (10 + i * 9) + '%' }, [ic('poop')]));
    if (sub && sub.items) paintSub();
    $('vp-log').replaceChildren(...st.log.slice(0, 6).map(l => el('li', { text: 'Month ' + (l.m + 1) + ': ' + l.text })));
    document.title = (alerts.length ? '(' + alerts.length + ') ' : '') + N() + ' · Virtual Foster Pet';
    // say new needs out loud, once
    const ids = alerts.map(a => a.id);
    if (lastAlerts && fromTimer) {
      const fresh = alerts.filter(a => !lastAlerts.includes(a.id));
      if (fresh.length) { const t = VP.list(fresh.map(a => a.text)) + '!'; RA.say(t); msg(t); RA.beep('flip'); }
    }
    lastAlerts = ids;
    draw(0);
  }

  function dayPart(h) { return VP.isNight(h) ? 'night' : h < 12 ? 'morning' : 'afternoon'; }
  function draw(t) {
    const cv = $('vp-scene'); if (!cv) return;
    const h = hour(), sleep = VP.isNight(h) && !st.lights;
    ST.drawScene(cv, 'foster', { species: pet.species, coat: RA.petCoat(pet), time: dayPart(h), sleep: sleep || (VP.isNight(h)), still: motionOff(), img: portrait }, t);
    $('vp-scene-desc').textContent = N() + ' at home, ' + ({ morning: 'in the morning', afternoon: 'in the afternoon', night: 'at night' })[dayPart(h)] + '.' + (sleep ? ' Lights off.' : '') + ' ' + VP.mood(st, pet, h) + (st.messes ? ' ' + (st.messes === 1 ? 'One mess' : st.messes + ' messes') + ' on the floor.' : '');
  }
  function loop() {
    cancelAnimationFrame(anim);
    const tick = t => { if ($('vp-play').hidden) return; draw(t); if (!motionOff() && !document.hidden) anim = requestAnimationFrame(tick); };
    tick(0);
  }
  function pop(icon) {
    if (motionOff()) return;
    const p = el('span', { class: 'vp-pop', 'aria-hidden': 'true' }, [ic(icon)]);
    $('vp-view').append(p); setTimeout(() => p.remove(), 1300);
  }
  function act(id) {
    catchUp();
    const why = VP.blocked(st, id, pet, hour());
    if (why) { RA.say(why); msg(why); RA.beep('wrong'); return; }
    const r = VP.act(st, id, pet, hour());
    RA.beep(r.sound); pop(r.icon); save(); refresh(); RA.say(r.text); msg(r.text);
  }
  function playGame(id) {
    catchUp();
    const why = VP.canPlay(st, pet, hour());
    if (why) { RA.say(why); msg(why); RA.beep('wrong'); return; }
    GAMES[id]();
  }
  function setPaused(on) {
    catchUp(); st.paused = on;
    VP.addLog(st, on ? 'A pet sitter is watching ' + N() + '. Time is paused.' : 'You’re back! Time is running again.');
    save(); syncSettings(); refresh();
    RA.say(on ? 'Pet sitter on. Time is paused.' : 'Pet sitter off. Time is running.');
  }
  function goAll() {
    save(); try { history.replaceState(null, '', RA.link('foster.html')); } catch (e) { /* */ }
    const name = pet ? pet.name : 'Your pet';
    buildStart(); $('vp-h').focus(); RA.say('Saved! ' + name + ' will be here when you come back.');
  }
  function backToPet() {
    show('vp-play'); catchUp(); adoptKey = ''; refresh(); loop(); startTimer();
    if (sel >= 0) menuBtns()[sel].focus(); else $('vp-name-h').focus();
  }

  /* ── Links ── */
  function copy(text, ok) {
    const done = () => { RA.say(ok); msg('Copied!'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallback(text, ok));
    else fallback(text, ok);
  }
  function fallback(text, ok) { const d = $('vp-linkbox'); if (d) d.open = true; const i = $('vp-url'); i.value = text; i.focus(); i.select(); RA.say('Copy the link in the box. ' + ok); }

  /* ── Games: shared bits ── */
  function openGame(title, icon) {
    stopTimer(); cancelAnimationFrame(anim); catchUp();
    show('vp-game');
    const box = $('vp-game');
    box.replaceChildren(el('h2', { id: 'vp-game-h', tabindex: '-1' }, lbl(icon, title + ' with ' + N())));
    return box;
  }
  function backButton(text) { return el('button', { class: 'ra-btn', type: 'button', onclick: backToPet }, lbl('arrow-left', text || 'Back to ' + N())); }
  /* A "Did you know?" fact after each game, on what the game was about */
  function tip(re) {
    const pool = petFacts().filter(q => !re || re.test(q.q + ' ' + q.explain));
    const use = pool.length ? pool : petFacts();
    const fresh = use.filter(q => !st.facts.includes(VP.fid(q)));
    const from = fresh.length ? fresh : use;
    const q = from[Math.floor(Math.random() * from.length)];
    if (!q) return null;
    VP.learnFact(st, q);
    return el('div', { class: 'vp-tip' }, [el('p', { style: 'margin:0 0 .2rem' }, [el('strong', {}, lbl('lightbulb', 'Did you know? ')), q.explain]), srcLink(q.source)]);
  }
  function finishGame(box, res, lines, again, re) {
    const before = Object.assign({}, st.m), bond = st.bond;
    VP.played(st, res);
    const t = re === false ? null : tip(re);
    save();
    const up = VP.NEEDS.filter(n => Math.round(st.m[n.id]) > Math.round(before[n.id])).map(n => n.label);
    const gained = Math.floor(st.bond) > Math.floor(bond);
    const end = el('div', { class: 'ra-feedback ra-feedback-good' }, [
      el('h3', { id: 'vp-done-h', tabindex: '-1', style: 'margin:0 0 .4rem' }, lbl('trophy', 'Great job!')),
      ...lines.filter(Boolean).map(x => el('p', { style: 'margin:.2rem 0', text: x })),
      up.length ? el('p', { style: 'margin:.2rem 0', text: VP.list(up) + ' went up!' }) : null,
      gained ? el('p', { style: 'margin:.2rem 0' }, lbl('heart', 'New heart of trust!')) : null]);
    box.append(end, t || '', el('div', { class: 'ra-row' }, [el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: again }, lbl('rotate', 'Play again')), backButton()]));
    RA.beep('win');
    $('vp-done-h').focus();
  }
  function petFacts() { const p = VP.factPool(FACTS.QUESTIONS, pet, null); return p.first.concat(p.rest); }
  function srcLink(s) { return s ? el('p', { class: 'ra-muted', style: 'margin:.3rem 0 0' }, ['Source: ', el('a', { href: s.url, text: s.name })]) : null; }

  /* ── Fact Time: questions about this kind of pet, picked for what it needs most ── */
  function factTime() {
    const box = openGame('Fact Time', 'graduation-cap');
    const al = VP.alerts(st, pet, hour());
    const care = al.length ? VP.careFor(al[0].id) : null;
    const qs = VP.pickFacts(st, FACTS.QUESTIONS, pet, care, 5);
    let i = 0, right = 0, learned = 0;
    box.append(el('p', { class: 'vp-lede', text: 'Answer to cheer up ' + N() + '!' }));
    const cv = el('canvas', { width: '160', height: '96', role: 'img', 'aria-label': N() + ' hosts Fact Time from behind a podium.' });
    box.append(el('div', { class: 'vp-stage-box' }, [cv]));
    const area = el('div'); box.append(area);
    const paint = mood => ST.drawScene(cv, 'facts', { species: pet.species, coat: RA.petCoat(pet), lights: right * 2, mood, still: true, img: portrait }, 0);
    function ask() {
      paint('');
      const q = qs[i];
      const order = RA.shuffle(q.choices.map((c, k) => k));
      area.replaceChildren(el('p', { class: 'ra-muted', text: 'Question ' + (i + 1) + ' of ' + qs.length }), el('h3', { id: 'vp-q', tabindex: '-1', text: q.q }),
        el('ul', { class: 'ra-choices', style: 'list-style:none;padding:0;display:grid;gap:.5rem' }, order.map(k => el('li', {}, [el('button', { class: 'ra-btn', type: 'button', 'data-k': k, onclick: () => answer(k) }, [q.choices[k]])]))));
      $('vp-q').focus();
    }
    function answer(k) {
      const q = qs[i], ok = k === q.answer;
      area.querySelectorAll('[data-k]').forEach(b => { b.disabled = true; if (+b.dataset.k === q.answer) b.prepend(ic('check'), ' '); });
      if (ok) { right++; if (VP.learnFact(st, q)) learned++; save(); }
      paint(ok ? 'right' : 'wrong'); RA.beep(ok ? 'right' : 'wrong');
      const fb = el('div', { class: 'ra-feedback ' + (ok ? 'ra-feedback-good' : 'ra-feedback-bad') }, [
        el('p', { style: 'margin:0 0 .3rem' }, [el('strong', { text: ok ? 'Yes! ' : 'So close! ' }), ok ? '' : 'It’s ' + q.choices[q.answer] + '. ']),
        el('p', { style: 'margin:0', text: q.explain }), srcLink(q.source)]);
      const nx = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: () => { i++; if (i < qs.length) ask(); else done(); } }, i + 1 < qs.length ? ['Next'] : ['All done!']);
      area.append(fb, el('div', { class: 'ra-row' }, [nx]));
      RA.say((ok ? 'Yes! ' : 'So close! It’s ' + q.choices[q.answer] + '. ') + q.explain);
      nx.focus();
    }
    function done() {
      area.replaceChildren();
      finishGame(box, { game: 'facts', score: right }, [right + ' of ' + qs.length + ' right!',
        learned ? (learned === 1 ? '1 new fact' : learned + ' new facts') + ' learned. ' + st.facts.length + ' in all!' : st.facts.length + (st.facts.length === 1 ? ' fact' : ' facts') + ' learned together so far.'], factTime, false);
    }
    ask();
  }

  /* ── Fetch (dogs) and Wand Chase (cats): stop the power meter in the pet's zone ── */
  function fetchGame() {
    const dog = VP.isDog(pet), toy = dog ? 'ball' : 'feather', ROUNDS = 5;
    const box = openGame(dog ? 'Fetch' : 'Wand Chase', dog ? 'baseball' : 'feather');
    box.append(el('p', { class: 'vp-lede', text: 'Stop the meter in the green zone!' }));
    const cv = el('canvas', { width: '160', height: '96', role: 'img', 'aria-label': 'The backyard' });
    box.append(el('div', { class: 'vp-stage-box' }, [cv]));
    let mode = motionOff() ? 'pick' : 'move', pace = 'calm', round = 0, catches = 0, zone = [4, 6], power = 1, dir = 1, meterT = 0, busy = false;
    const px = p => 14 + p * 13;
    let petX = 40, ballX = null, ballY = null, mood = '';
    const paint = () => ST.drawScene(cv, 'yard', { species: pet.species, coat: RA.petCoat(pet), zone, petX, ballX, ballY, toy, mood, time: dayPart(hour()), img: portrait }, 0);
    const status = el('p', { id: 'vp-fstatus', style: 'font-weight:700;text-align:center' });
    const meter = el('div', { class: 'vp-power', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => el('span', { text: String(i + 1) })));
    const ptext = el('p', { style: 'text-align:center;margin:.2rem 0', 'aria-hidden': 'true' });
    const range = el('input', { type: 'range', id: 'vp-range', min: '1', max: '10', step: '1', value: '5', style: 'width:min(100%,420px)' });
    const pickRow = el('div', { class: 'ra-row', style: 'justify-content:center' }, [el('label', { for: 'vp-range', text: 'Throw power' }), range]);
    const throwBtn = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', style: 'min-width:12rem;font-size:1.2rem' }, lbl(toy === 'ball' ? 'baseball' : 'feather', dog ? 'Throw!' : 'Toss!'));
    const modes = el('fieldset', { style: 'border:0;padding:0;margin:.8rem 0' }, [el('legend', { style: 'font-weight:700', text: 'Power meter' }),
      el('div', { class: 'ra-row' }, [['move', 'Moving'], ['pick', 'I pick']].map(([v, t]) => el('label', {}, [el('input', { type: 'radio', name: 'vp-fmode', value: v, checked: mode === v, onchange: () => { mode = v; setup(); } }), ' ' + t])))]);
    const paces = el('fieldset', { style: 'border:0;padding:0;margin:0 0 .8rem' }, [el('legend', { style: 'font-weight:700', text: 'Speed' }),
      el('div', { class: 'ra-row' }, [['calm', 'Calm'], ['normal', 'Normal'], ['fast', 'Fast']].map(([v, t]) => el('label', {}, [el('input', { type: 'radio', name: 'vp-fpace', value: v, checked: pace === v, onchange: () => { pace = v; setup(); } }), ' ' + t])))]);
    box.append(status, meter, ptext, pickRow, el('div', { class: 'ra-row', style: 'justify-content:center;margin:.6rem 0' }, [throwBtn]), modes, paces, el('div', { class: 'ra-row' }, [backButton('Stop')]));
    function showMeter(p) {
      meter.querySelectorAll('span').forEach((s, i) => { s.classList.toggle('zone', i + 1 >= zone[0] && i + 1 <= zone[1]); s.classList.toggle('on', p != null && i + 1 <= p); });
      ptext.textContent = p == null ? '' : 'Power ' + p;
    }
    function setup() {
      clearInterval(meterT);
      pickRow.hidden = mode !== 'pick'; paces.hidden = mode !== 'move';
      if (mode === 'move' && !busy) {
        meterT = setInterval(() => { power += dir; if (power >= 10) { power = 10; dir = -1; } if (power <= 1) { power = 1; dir = 1; } showMeter(power); }, { calm: 650, normal: 380, fast: 220 }[pace]);
      }
      showMeter(mode === 'move' ? power : +range.value);
    }
    range.addEventListener('input', () => showMeter(+range.value));
    function next() {
      zone = VP.fetchZone(); petX = (px(zone[0]) + px(zone[1])) / 2; ballX = null; mood = ''; busy = false;
      const t = 'Throw ' + (round + 1) + ' of ' + ROUNDS + '. ' + N() + ' waits at ' + zone[0] + ' to ' + zone[1] + '.';
      status.textContent = t; RA.say(t); paint(); setup(); throwBtn.disabled = false;
    }
    async function toss() {
      if (busy) return; busy = true; throwBtn.disabled = true; clearInterval(meterT);
      const p = mode === 'pick' ? +range.value : power;
      showMeter(p);
      const res = VP.fetchResult(p, zone), x1 = px(p);
      RA.beep('toy');
      if (!motionOff()) {
        const t0 = performance.now();
        await new Promise(done => { const f = now => { const k = Math.min(1, (now - t0) / 650); ballX = 14 + (x1 - 14) * k; ballY = 64 - Math.sin(k * Math.PI) * 30 + k * 12; paint(); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); });
      }
      ballX = x1; ballY = 76;
      let msg;
      if (res === 'catch') { catches++; mood = 'catch'; petX = x1; msg = dog ? 'Caught it! Good dog!' : 'Pounce! Got it!'; RA.beep('right'); }
      else { mood = ''; msg = (res === 'short' ? 'Too short! ' : 'Too far! ') + 'It landed at ' + p + '.'; RA.beep('wrong'); }
      paint(); status.textContent = msg; RA.say(msg);
      await wait(1300);
      round++;
      if (round < ROUNDS) { next(); throwBtn.focus(); }
      else { throwBtn.disabled = true; clearInterval(meterT); [meter, ptext, pickRow, modes, paces].forEach(n => { n.hidden = true; }); throwBtn.parentNode.hidden = true;
        finishGame(box, { game: 'fetch', score: catches, rounds: ROUNDS }, [catches + ' of ' + ROUNDS + ' catches!', (st.best.fetch || 0) <= catches && catches ? 'Your best yet!' : null], fetchGame, /exercise|walk|play|run|energy/i); }
    }
    throwBtn.addEventListener('click', toss);
    next();
    $('vp-game-h').focus();
  }


  /* ── Toy Search: say a toy's name, the pet sniffs for it, and you help it learn the word ── */
  function toySearch() {
    const box = openGame('Toy Search', 'magnifying-glass'), ROUNDS = 4;
    box.append(el('p', { class: 'vp-lede', text: 'Name a toy and help ' + N() + ' sniff it out!' }));
    const vocab = el('p', { class: 'ra-muted' });
    const status = el('p', { id: 'vp-tstatus', tabindex: '-1', style: 'font-weight:700' });
    const ul = el('ul', { class: 'vp-cushions', 'aria-label': 'Cushions' });
    const controls = el('div', { class: 'vp-say' });
    box.append(vocab, status, ul, controls, el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [backButton('Stop')]));
    let round = 0, score = 0, spots = [], open = [], phase = 'look', want = null, sniff = -1;
    const learnedNow = [];
    const toy = id => VP.TOYS.find(t => t.id === id);
    function words() { const k = VP.knownWords(st).map(id => toy(id).label); vocab.textContent = k.length ? 'Toy words ' + N() + ' knows: ' + k.join(', ') + '.' : 'No toy words yet. Let’s teach some!'; }
    function draw() {
      ul.replaceChildren(...spots.map((id, i) => {
        const t = toy(id), shown = open[i];
        const clickable = phase === 'help' && !shown;
        const b = el('button', { class: 'ra-btn vp-cushion' + (shown ? ' open' : '') + (sniff === i ? ' sniff' : ''), type: 'button', 'aria-disabled': clickable ? 'false' : 'true', 'aria-label': 'Cushion ' + (i + 1) + ', ' + (shown ? t.label : 'covered') + (sniff === i ? ', ' + N() + ' is sniffing here' : '') },
          shown ? [ic(t.icon), el('span', { text: t.label })] : [ic('paw'), el('span', { text: 'Cushion ' + (i + 1) })]);
        b.addEventListener('click', () => { if (clickable) help(i); });
        return el('li', {}, [b]);
      }));
    }
    function say(t) { status.textContent = t; RA.say(t); }
    function next() {
      const n = VP.knownWords(st).length >= 3 ? 4 : 3;
      spots = RA.shuffle(VP.toysFor(pet)).slice(0, n).map(t => t.id); open = spots.map(() => true); phase = 'look'; sniff = -1; want = null;
      words(); draw();
      say('Round ' + (round + 1) + ' of ' + ROUNDS + '. Remember the toys! ' + spots.map((id, i) => (i + 1) + ': ' + toy(id).label).join(', ') + '.');
      controls.replaceChildren(el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-hide', onclick: hide }, lbl('hand', 'Hide them!')));
      $('vp-hide').focus();
    }
    function hide() {
      open = spots.map(() => false); phase = 'say'; draw();
      say('Which toy should ' + N() + ' find?');
      controls.replaceChildren(...RA.shuffle(spots).map(id => el('button', { class: 'ra-btn', type: 'button', onclick: () => ask(id) },
        [ic(toy(id).icon), ' Find the ' + toy(id).label + '!', VP.knowsWord(st, id) ? el('span', { class: 'vp-know', text: ' (knows it)' }) : null])));
      controls.querySelector('button').focus();
    }
    async function ask(id) {
      if (phase !== 'say') return;
      want = id; phase = 'sniff'; controls.replaceChildren();
      const g = VP.guess(st, id, spots);
      sniff = g; draw();
      say('Sniff, sniff… ' + N() + ' checks cushion ' + (g + 1) + '…');
      RA.beep('flip');
      await wait(1100);
      open[g] = true; sniff = -1;
      if (spots[g] === id) {
        score += 2; const learned = VP.learnWord(st, id, 1); if (learned) learnedNow.push(toy(id).label); save();
        phase = 'done'; draw(); RA.beep('right');
        say('Found it! Good nose!' + (learned ? ' New word: “' + toy(id).label + '”!' : ''));
        nextButton();
      } else {
        phase = 'help'; draw(); RA.beep('wrong');
        say('Oops, that’s the ' + toy(spots[g]).label + '. Where’s the ' + toy(id).label + '?');
        ul.querySelector('[aria-disabled="false"]').focus();
      }
    }
    function help(i) {
      open[i] = true; phase = 'done';
      if (spots[i] === want) {
        score += 1; const learned = VP.learnWord(st, want, 1); if (learned) learnedNow.push(toy(want).label); save();
        draw(); RA.beep('right');
        say('That’s it! ' + (learned ? 'New word: “' + toy(want).label + '”!' : N() + ' is learning “' + toy(want).label + '”.'));
      } else {
        const c = spots.indexOf(want); open[c] = true; draw(); RA.beep('wrong');
        say('That’s the ' + toy(spots[i]).label + '. The ' + toy(want).label + ' was under ' + (c + 1) + '.');
      }
      nextButton();
    }
    function nextButton() {
      round++;
      const last = round >= ROUNDS;
      controls.replaceChildren(el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-tnext', onclick: () => {
        if (!last) return next();
        controls.replaceChildren(); ul.hidden = true; status.hidden = true; words();
        finishGame(box, { game: 'toys', score: Math.round(score / 2) }, [score + ' points!', learnedNow.length ? 'New words: ' + VP.list(learnedNow.map(w => '“' + w + '”')) + '!' : null, vocab.textContent], toySearch, /toy|play|bored|smell|nose|scent/i);
      } }, [last ? 'All done!' : 'Next round']));
      $('vp-tnext').focus();
    }
    next();
  }


  /* ── Trick Training: watch the routine, then give the cues in the same order ── */
  function trickTraining() {
    const box = openGame('Trick Training', 'wand-magic-sparkles');
    const pool = VP.trickPool(st, pet), MAX = 6;
    box.append(el('p', { class: 'vp-lede', text: 'Watch the routine, then repeat it!' }));
    const petBox = el('div', { class: 'vp-trickpet' });
    const pc = SP.canvas(pet.species === 'cat' ? 'cat' : 'dog', 8, { coat: RA.petCoat(pet) }); pc.setAttribute('role', 'img'); pc.setAttribute('aria-label', N());
    petBox.append(pc);
    const status = el('p', { id: 'vp-kstatus', tabindex: '-1', style: 'font-weight:700;text-align:center' });
    const routine = el('ol', { class: 'vp-routine', 'aria-label': 'The routine' });
    const cues = el('ul', { class: 'vp-cues', 'aria-label': 'Cues' });
    const controls = el('div', { class: 'ra-row', style: 'justify-content:center;margin:.8rem 0' });
    box.append(petBox, status, routine, controls, cues, el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [backButton('Stop')]));
    let seq = [], pos = 0, len = 2, done = 0, phase = 'watch';
    const learnedNow = [];
    const trick = id => pool.find(t => t.id === id);
    function perform(id) { pc.className = ''; void pc.offsetWidth; pc.className = 't-' + id; pc.setAttribute('aria-label', N() + ' does ' + trick(id).label.toLowerCase()); }
    function say(t) { status.textContent = t; RA.say(t); }
    function drawCues() {
      cues.replaceChildren(...pool.map(t => el('li', {}, [el('button', { class: 'ra-btn', type: 'button', 'aria-disabled': phase === 'cue' ? 'false' : 'true', onclick: () => cue(t.id) },
        [ic(t.icon), el('span', { text: t.label }), VP.knowsTrick(st, t.id) ? el('span', { class: 'vp-know', text: 'knows it' }) : el('span', { class: 'vp-know', text: (st.tricks[t.id] || 0) + ' of ' + VP.TRICK_KNOWN + ' practices' })])])));
    }
    async function start() {
      seq = Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)].id); pos = 0; phase = 'watch';
      routine.hidden = false;
      routine.replaceChildren(...seq.map(id => el('li', {}, lbl(trick(id).icon, trick(id).label))));
      drawCues(); controls.replaceChildren();
      say('Routine ' + (done + 1) + ': ' + seq.map(id => trick(id).label).join(', ') + '. Watch!');
      for (const id of seq) { perform(id); await wait(850); }
      const go = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-kgo', onclick: begin }, lbl('play', 'Ready!'));
      controls.replaceChildren(go); go.focus();
    }
    function begin() {
      phase = 'cue'; controls.replaceChildren();
      routine.replaceChildren(...seq.map((_, i) => el('li', { text: 'Cue ' + (i + 1) })));
      drawCues(); say('Your turn! ' + seq.length + ' cues.');
      cues.querySelector('button').focus();
    }
    async function cue(id) {
      if (phase !== 'cue') return;
      perform(id);
      if (id === seq[pos]) {
        const li = routine.children[pos]; li.classList.add('done'); li.replaceChildren(...lbl(trick(id).icon, trick(id).label));
        pos++; RA.beep('flip');
        if (pos < seq.length) { RA.say(trick(id).label + '!'); return; }
        phase = 'praise'; done++;
        const learned = VP.practice(st, seq).filter((v, i, a) => a.indexOf(v) === i); save();
        learned.forEach(x => learnedNow.push(trick(x).label));
        RA.beep('right');
        say('Perfect! Good ' + (VP.isDog(pet) ? 'dog' : 'cat') + '!' + (learned.length ? ' New trick: ' + VP.list(learned.map(x => trick(x).label)) + '!' : ''));
        drawCues();
        if (len >= MAX) return end();
        len++;
        const nx = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: start }, ['Next (' + len + ' cues)']);
        controls.replaceChildren(nx, el('button', { class: 'ra-btn', type: 'button', onclick: end }, ['Finish']));
        nx.focus();
      } else {
        phase = 'over'; RA.beep('wrong');
        say('Oops! Next was ' + trick(seq[pos]).label + '.');
        routine.replaceChildren(...seq.map(x => el('li', {}, lbl(trick(x).icon, trick(x).label))));
        await wait(600);
        end();
      }
    }
    function end() {
      controls.replaceChildren(); cues.hidden = true; routine.hidden = true;
      const known = VP.knownTricks(st).map(id => (VP.tricksFor(pet).find(t => t.id === id) || {}).label).filter(Boolean);
      finishGame(box, { game: 'tricks', score: done, rounds: done + 1 }, [done ? 'You nailed ' + (done === 1 ? '1 routine' : done + ' routines') + '!' : 'Practice makes perfect. Try again!',
        learnedNow.length ? 'New tricks: ' + learnedNow.join(', ') + '!' : null, known.length ? N() + ' knows: ' + known.join(', ') + '.' : null], trickTraining, /train|reward|treat|play/i);
    }
    start();
    $('vp-game-h').focus();
  }


  /* ── Grooming: pick a tool, then tap a spot that needs it ── */
  function groomGame() {
    const dog = VP.isDog(pet), tools = VP.groomTools(pet);
    const box = openGame(dog ? 'Bath Time' : 'Brushing', dog ? 'shower' : 'brush');
    box.append(el('p', { class: 'vp-lede', text: 'Pick a tool, then tap a spot!' }));
    let spots = VP.groomRound(pet), tool = tools[0].id, oops = 0, done = 0;
    const need = id => VP.GROOM_NEEDS[id];
    const toolRow = el('div', { class: 'vp-tools', role: 'group', 'aria-label': 'Tools' }, tools.map(t => {
      const b = el('button', { class: 'ra-btn', type: 'button', 'data-tool': t.id, 'aria-pressed': t.id === tool ? 'true' : 'false' }, lbl(t.icon, t.label));
      b.addEventListener('click', () => { tool = t.id; toolRow.querySelectorAll('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); RA.say(t.label + '!'); });
      return b;
    }));
    const pic = petPic(pet, 6); pic.style.width = '112px'; pic.style.height = '112px'; pic.style.imageRendering = 'pixelated'; pic.style.objectFit = 'contain';
    const grid = el('ul', { class: 'vp-spots', 'aria-label': 'Spots to groom' });
    const status = el('p', { style: 'font-weight:700;text-align:center;min-height:1.5em', 'aria-hidden': 'true' });
    box.append(el('div', { class: 'vp-trickpet' }, [pic]), el('h3', { text: 'Tools' }), toolRow, el('h3', { text: 'Spots' }), grid, status, el('div', { class: 'ra-row' }, [backButton('Stop')]));
    function paint() {
      grid.replaceChildren(...spots.map((s, k) => {
        const n = s.need ? need(s.need) : null;
        const b = el('button', { class: 'ra-btn vp-spot' + (n ? '' : ' done'), type: 'button', 'data-spot': String(k), 'aria-disabled': n ? 'false' : 'true' },
          [ic(n ? n.icon : 'circle-check'), el('span', { text: s.zone }), el('small', { text: n ? n.label : 'Sparkly!' })]);
        b.addEventListener('click', () => use(k));
        return el('li', {}, [b]);
      }));
    }
    function say(t) { status.textContent = t; RA.say(t); }
    function use(k) {
      const s = spots[k];
      if (!s.need) { say(s.zone + ' is already sparkly!'); return; }
      const was = s.need, r = VP.groomStep(s, tool);
      if (!r.ok) {
        oops++; RA.beep('wrong');
        const want = tools.find(t => t.id === r.want);
        say('Hmm, ' + s.zone.toLowerCase() + ' needs the ' + (want ? want.label.toLowerCase() : 'other tool') + '.');
        return;
      }
      s.need = r.next; RA.beep(r.next ? 'flip' : 'right');
      const word = { tangle: 'Tangles gone!', mud: 'Sudsy!', suds: 'Rinsed clean!', teeth: 'Fresh breath!', fuss: 'Calm and happy!' };
      const left = spots.filter(x => x.need).length;
      say(r.next ? 'Sudsy! Now rinse the ' + s.zone.toLowerCase() + '.' : (word[was] || 'Nice!') + (left ? ' ' + left + ' to go.' : ''));
      const focusK = k; paint();
      const nb = grid.querySelector('[data-spot="' + focusK + '"]'); if (nb) nb.focus();
      if (!left) { done++; finish(); }
    }
    function finish() {
      const score = Math.max(1, 5 - Math.floor(oops / 2));
      [toolRow, grid].forEach(n => { n.hidden = true; });
      box.querySelectorAll('h3:not(#vp-done-h)').forEach(h => { if (h.textContent === 'Tools' || h.textContent === 'Spots') h.hidden = true; });
      finishGame(box, { game: 'groom', score }, [N() + ' is sparkling clean!', oops ? null : 'Perfect, no mix-ups!'], groomGame, dog ? /groom|brush|bath|teeth|dental|coat|nail/i : /groom|brush|hair|teeth|dental|coat|nail/i);
    }
    paint();
    $('vp-game-h').focus();
  }

  /* ── Puzzle Feeder: find the kibble under the lids. The pet's nose says hot, warm or cold. ── */
  function puzzleGame() {
    const SIZE = 4, PIECES = 3, TRIES = 12;
    const box = openGame('Puzzle Feeder', 'puzzle-piece');
    box.append(el('p', { class: 'vp-lede', text: 'Find ' + PIECES + ' kibbles! ' + N() + '’s nose says hot, warm or cold.' }));
    let hidden = VP.feederRound(SIZE, PIECES), found = 0, tries = TRIES;
    const opened = {};
    const status = el('p', { style: 'font-weight:700;text-align:center;min-height:1.5em', 'aria-hidden': 'true' });
    const count = el('p', { style: 'text-align:center;margin:.2rem 0', 'aria-hidden': 'true' });
    const grid = el('ul', { class: 'vp-lids', 'aria-label': 'Puzzle feeder lids, ' + SIZE + ' by ' + SIZE });
    const WORD = { hot: ['fire', 'Hot! Kibble is right next door.'], warm: ['temperature-high', 'Warm. Getting close!'], cold: ['snowflake', 'Cold. Try somewhere else.'] };
    box.append(count, grid, status, el('div', { class: 'ra-row' }, [backButton('Stop')]));
    function lidLabel(c) {
      const r = Math.floor(c / SIZE) + 1, col = c % SIZE + 1, o = opened[c];
      return 'Row ' + r + ', lid ' + col + (o ? ': ' + (o === 'found' ? 'kibble found' : o) : '');
    }
    function paint() {
      count.textContent = found + ' of ' + PIECES + ' found · ' + tries + ' sniffs left';
      grid.replaceChildren(...Array.from({ length: SIZE * SIZE }, (_, c) => {
        const o = opened[c];
        const b = el('button', { class: 'vp-lid' + (o ? ' open ' + o : ''), type: 'button', 'data-cell': String(c), 'aria-label': lidLabel(c), 'aria-disabled': o ? 'true' : 'false' },
          [o ? ic(o === 'found' ? (FA.has('bone') ? 'bone' : 'cookie-bite') : WORD[o][0]) : ic('circle')]);
        b.addEventListener('click', () => lift(c));
        return el('li', {}, [b]);
      }));
    }
    function say(t) { status.textContent = t; RA.say(t); }
    function lift(c) {
      if (opened[c] || !tries || found >= PIECES) return;
      tries--;
      const s = VP.sniff(SIZE, c, hidden.filter(h => opened[h] !== 'found'));
      opened[c] = s === 'found' ? 'found' : s;
      if (s === 'found') { found++; RA.beep('right'); say('Crunch! Kibble found! ' + (PIECES - found ? (PIECES - found) + ' to go.' : '')); }
      else { RA.beep('flip'); say(WORD[s][1]); }
      paint();
      const nb = grid.querySelector('[data-cell="' + c + '"]'); if (nb) nb.focus();
      if (found >= PIECES || !tries) finish();
    }
    function finish() {
      grid.querySelectorAll('.vp-lid').forEach(b => b.setAttribute('aria-disabled', 'true'));
      finishGame(box, { game: 'puzzle', score: found }, [found === PIECES ? 'All ' + PIECES + ' kibbles found, with ' + tries + ' sniffs to spare!' : found + ' of ' + PIECES + ' kibbles found. Good sniffing!'], puzzleGame,
        /puzzle|food|feed|meal|eat|bored|mind/i);
    }
    paint();
    $('vp-game-h').focus();
  }

  /* ── Agility: give the right cue at each obstacle ── */
  function agilityGame() {
    const dog = VP.isDog(pet), LEN = 6, all = VP.agilityFor(pet);
    const box = openGame(dog ? 'Agility' : 'Cat Agility', 'flag-checkered');
    box.append(el('p', { class: 'vp-lede', text: 'Give the right cue at each obstacle!' }));
    const course = VP.agilityCourse(pet, LEN);
    let pos = 0, faults = 0;
    const t0 = Date.now();
    const pic = petPic(pet, 4); pic.style.width = '48px'; pic.style.height = '48px'; pic.style.imageRendering = 'pixelated'; pic.style.objectFit = 'contain';
    const strip = el('ol', { class: 'vp-course', 'aria-label': 'The course' });
    const status = el('p', { style: 'font-weight:700;text-align:center;min-height:1.5em', 'aria-hidden': 'true' });
    const cues = el('ul', { class: 'vp-cues', 'aria-label': 'Cues' }, all.map(o => {
      const b = el('button', { class: 'ra-btn', type: 'button', 'data-cue': o.id }, [ic(o.icon), el('span', { text: o.label })]);
      b.addEventListener('click', () => cue(o.id));
      return el('li', {}, [b]);
    }));
    const FUN = { jump: 'Boing! Over the jump!', tunnel: 'Whoosh! Through the tunnel!', weave: 'Zig, zag, zoom!', climb: 'Up and over the A-frame!', tire: 'Right through the tire!', hop: 'Hop! Up on the box!', beam: 'Steady paws on the beam!', hoop: 'Leap! Through the hoop!' };
    box.append(strip, status, el('h3', { text: 'Cues' }), cues, el('div', { class: 'ra-row', style: 'margin-top:.8rem' }, [backButton('Stop')]));
    function paint() {
      strip.replaceChildren(...course.map((o, k) => el('li', { class: k < pos ? 'done' : k === pos ? 'now' : '', 'aria-current': k === pos ? 'step' : null },
        [k === pos ? pic : '', ic(k < pos ? 'circle-check' : o.icon), el('span', { text: (k + 1) + '. ' + o.label + (k < pos ? ' (done)' : '') })])));
    }
    function say(t) { status.textContent = t; RA.say(t); }
    function next() { if (pos < course.length) say('Next up: ' + course[pos].label + '!'); }
    function cue(id) {
      if (pos >= course.length) return;
      const o = course[pos];
      if (id !== o.id) { faults++; RA.beep('wrong'); say('Oops! That’s the ' + o.label.toLowerCase() + '. Try again!'); return; }
      RA.beep('right'); pos++;
      paint();
      if (pos >= course.length) { finish(); return; }
      say(FUN[o.id] + ' Next: ' + course[pos].label + '!');
    }
    function finish() {
      const secs = Math.round((Date.now() - t0) / 1000), score = Math.max(1, LEN - faults);
      cues.hidden = true; box.querySelectorAll('h3').forEach(h => { if (h.textContent === 'Cues') h.hidden = true; });
      finishGame(box, { game: 'agility', score, rounds: LEN }, [(faults ? 'Finished with ' + (faults === 1 ? '1 oops' : faults + ' oopses') : 'Clean run, zero oopses') + '! Time: ' + secs + ' seconds.'], agilityGame,
        dog ? /exercise|walk|run|energy|active|weight/i : /play|exercise|climb|active|energy|weight/i);
    }
    paint(); next();
    $('vp-game-h').focus();
  }

  /* ── The vet clinic ── */
  function srcOf(id) { const s = VP.VET[id].source; return FACTS.SOURCES[typeof s === 'function' ? s(pet) : s]; }
  function vetClinic() {
    stopTimer(); cancelAnimationFrame(anim); catchUp();
    show('vp-vet');
    const box = $('vp-vet'), due = VP.vetDue(st);
    const young = /Kitten|Puppy|Baby/.test(RA.ageGroup(pet.age, pet.species) || '');
    box.replaceChildren(el('h2', { id: 'vp-vet2-h', tabindex: '-1' }, lbl('house-chimney-medical', 'Vet clinic')),
      el('p', { class: 'vp-lede', text: due.length ? N() + ' needs: ' + VP.list(due.map(id => VP.VET[id].title.toLowerCase())) + '.' : N() + ' is all caught up. Great job!' }));
    VP.VET_ORDER.forEach(id => {
      const v = VP.VET[id], left = VP.vetLeft(st, id);
      box.append(el('div', { class: 'vp-panel vp-vetcard' }, [ic(v.icon), el('div', {}, [
        el('h3', { text: v.title }),
        el('p', {}, [el('strong', { text: left <= 0 ? 'Due now! ' : 'Next ' + VP.when(left) + '. ' }), 'Every ' + (v.every >= VP.YEAR ? 'year' : 'month') + '.']),
        el('p', { text: v.what(pet, young) }), el('p', { text: v.why }), srcLink(srcOf(id))])]));
    });
    const area = el('div'); box.append(area);
    const row = el('div', { class: 'ra-row' });
    if (due.length) row.append(el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-givecare', onclick: give }, lbl('syringe', 'Give ' + N() + ' this care')));
    row.append(backButton());
    box.append(row);
    $('vp-vet2-h').focus();
    function give() {
      const r = VP.vetVisit(st, pet); save();
      $('vp-givecare').remove();
      RA.beep('power');
      area.replaceChildren(el('div', { class: 'ra-feedback ra-feedback-good' }, [el('p', { style: 'margin:0', text: r.text })]));
      const srcs = r.done.map(srcOf);
      const pool = petFacts().filter(q => srcs.includes(q.source));
      const fresh = pool.filter(q => !st.facts.includes(VP.fid(q)));
      const q = (fresh.length ? fresh : pool)[Math.floor(Math.random() * Math.max(1, (fresh.length ? fresh : pool).length))];
      if (q) {
        const order = RA.shuffle(q.choices.map((c, k) => k));
        area.append(el('h3', { id: 'vp-vq', tabindex: '-1' }, lbl('circle-question', 'Pop quiz from the vet!')), el('p', { style: 'font-weight:700', text: q.q }),
          el('ul', { style: 'list-style:none;padding:0;display:grid;gap:.5rem' }, order.map(k => el('li', {}, [el('button', { class: 'ra-btn', type: 'button', 'data-k': k, onclick: () => {
            area.querySelectorAll('[data-k]').forEach(b => { b.disabled = true; if (+b.dataset.k === q.answer) b.prepend(ic('check'), ' '); });
            const ok = k === q.answer; if (ok) { VP.learnFact(st, q); save(); }
            RA.beep(ok ? 'right' : 'wrong');
            area.append(el('div', { class: 'ra-feedback ' + (ok ? 'ra-feedback-good' : 'ra-feedback-bad') }, [el('p', { style: 'margin:0 0 .3rem' }, [el('strong', { text: ok ? 'Yes! ' : 'So close! ' }), ok ? '' : 'It’s ' + q.choices[q.answer] + '. ']), el('p', { style: 'margin:0', text: q.explain }), srcLink(q.source)]));
            RA.say((ok ? 'Yes! ' : 'So close! It’s ' + q.choices[q.answer] + '. ') + q.explain);
          } }, [q.choices[k]])]))));
        $('vp-vq').focus();
      }
      RA.say(r.text);
    }
  }

  /* ── Adoption day and the Memory Book ── */
  function adoption(how) {
    stopTimer(); cancelAnimationFrame(anim);
    const pix = RA.petPixel(pet);
    const entry = VP.memory(st, pet, how, Date.now(), pix && /^data:image\//.test(pix.src) && pix.src.length < 60000 ? pix.src : null);
    entry.coat = RA.petCoat(pet);
    setBook([entry].concat(book().filter(e => !(e.petId === entry.petId && e.started === entry.started))));
    drop(pet.id); RA.collect && RA.collect(pet.id);
    if (who) sendBook([entry]);
    show('vp-adopt');
    const box = $('vp-adopt'), real = (RA.pets || []).find(p => p.id === pet.id);
    box.replaceChildren(el('h2', { id: 'vp-adopt2-h', tabindex: '-1' }, lbl('gift', how === 'real' ? 'Hooray! ' + N() + ' was adopted for real!' : 'Adoption day! ' + N() + ' is going home!')),
      el('p', { class: 'vp-lede', text: how === 'real' ? N() + ' found a forever family! Thanks for fostering for ' + VP.monthsLabel(entry.months) + '.' : 'You fostered ' + N() + ' for ' + VP.monthsLabel(entry.months) + '. Your care helped ' + N() + ' trust people and find a loving family!' }),
      el('p', { text: N() + ' has a new page in your Memory Book.' }),
      el('ul', { class: 'vp-book', style: 'max-width:360px' }, [bookPage(entry)]));
    if (real && how !== 'real') {
      box.append(el('p', { text: real.status === 'adopted' ? 'In real life, ' + real.name + ' already has a family!' : 'In real life, ' + real.name + ' is still waiting for a home. Maybe yours?' }));
      const L = (RA.rescue && RA.rescue.links) || {};
      box.append(el('div', { class: 'ra-row' }, [
        real.profileUrl ? el('a', { class: 'ra-btn ra-btn-accent', href: real.profileUrl }, lbl('paw', 'Meet ' + real.name)) : null,
        real.status !== 'adopted' && L.apply ? el('a', { class: 'ra-btn', href: L.apply }, lbl('house', 'Apply to adopt')) : null,
        L.foster ? el('a', { class: 'ra-btn', href: L.foster }, lbl('hand-holding-heart', 'Foster for real')) : null]));
    }
    const score = entry.score;
    let list = RA.scoreList(GAME);
    box.append(el('p', { style: 'font-size:1.2rem;font-weight:800', text: 'Foster score: ' + score }), RA.earn(50) || '');
    if (RA.isHighScore(GAME, score)) {
      const ini = el('input', { type: 'text', id: 'vp-ini', maxlength: '3', autocomplete: 'off', style: 'width:6em;text-transform:uppercase' });
      const sv = el('button', { class: 'ra-btn ra-btn-accent', type: 'button', text: 'Save score' });
      sv.addEventListener('click', () => { RA.addScore(GAME, ini.value, score, { pet: entry.name }); sv.disabled = true; const n = RA.scoreList(GAME); list.replaceWith(n); list = n; RA.say('Score saved!'); });
      box.append(el('p', { text: 'New high score!' }), el('div', { class: 'ra-row' }, [el('label', { for: 'vp-ini', text: 'Your initials' }), ini, sv]));
    }
    box.append(el('h3', { text: 'High scores on this device' }), list, el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [
      el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: () => { pet = null; st = null; try { history.replaceState(null, '', RA.link('foster.html')); } catch (e) { /* */ } buildStart(); $('vp-h').focus(); } }, lbl('paw', 'Foster another pet')),
      el('button', { class: 'ra-btn', type: 'button', onclick: () => openBook('vp-start') }, lbl('book-open', 'Memory Book')),
      el('a', { class: 'ra-btn', href: RA.link('index.html') }, lbl('house', 'Back to the street'))]));
    pet = null; st = null;
    RA.beep('win');
    $('vp-adopt2-h').focus();
  }

  function bookPage(e, opts) {
    const species = e.species === 'cat' ? 'cat' : 'dog';
    let pic;
    if (e.portrait) pic = el('img', { src: e.portrait, alt: 'Pixel portrait of ' + e.name });
    else { pic = SP.canvas(species, 7, { coat: e.coat }); pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', 'Pixel drawing of ' + e.name); }
    const tricks = (e.tricks || []).map(id => (VP.TRICKS[species].find(t => t.id === id) || {}).label).filter(Boolean);
    const words = (e.words || []).map(id => (VP.TOYS.find(t => t.id === id) || {}).label).filter(Boolean);
    const games = Object.values(e.played || {}).reduce((a, b) => a + b, 0);
    const li = el('li', { class: 'vp-page' }, [
      el('div', { class: 'pic' }, [pic]),
      el('h3', { text: e.name }),
      el('span', { class: 'vp-stamp' }, lbl(e.how === 'real' ? 'house' : 'gift', e.how === 'real' ? 'Adopted for real!' : 'Adopted!')),
      el('dl', {}, [
        el('dt', { text: 'Fostered' }), el('dd', { text: VP.monthsLabel(e.months) + ', ' + fmtDate(e.started) + ' to ' + fmtDate(e.adopted) }),
        el('dt', { text: 'Trust' }), el('dd', { text: e.bond + ' of ' + VP.MAX_BOND + ' hearts' }),
        el('dt', { text: 'Vet visits' }), el('dd', { text: String(e.vetVisits) }),
        el('dt', { text: 'Facts learned' }), el('dd', { text: String(e.facts) }),
        el('dt', { text: 'Toy words' }), el('dd', { text: words.length ? words.join(', ') : 'None yet' }),
        el('dt', { text: 'Tricks' }), el('dd', { text: tricks.length ? tricks.join(', ') : 'None yet' }),
        el('dt', { text: 'Games played' }), el('dd', { text: String(games) })])]);
    if (opts && opts.remove) li.append(el('button', { class: 'ra-btn ra-btn-sm', type: 'button', onclick: () => {
      if (!confirm('Remove ' + e.name + '’s page? This can’t be undone.')) return;
      setBook(book().filter(x => !(x.petId === e.petId && x.adopted === e.adopted)));
      const c = cl(); c.bookRemove = c.bookRemove.concat(pageKey(e)).slice(-300); setCl(c); bookSoon();
      openBook(bookBack); RA.say(e.name + '’s page was removed.');
    } }, lbl('trash', 'Remove page')));
    return li;
  }
  function openBook(back) {
    stopTimer(); cancelAnimationFrame(anim);
    bookBack = back || 'vp-start';
    show('vp-book');
    const box = $('vp-book'), pages = book();
    box.replaceChildren(el('h2', { id: 'vp-book-h', tabindex: '-1' }, lbl('book-open', 'Memory Book')),
      el('p', { class: 'vp-lede', text: pages.length ? 'Every pet you helped find a home lives here!' : 'No pages yet. Help a pet get adopted to add one!' }),
      pages.length ? el('ul', { class: 'vp-book', 'aria-label': 'Memory Book pages' }, pages.map(e => bookPage(e, { remove: true }))) : '',
      el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: () => { if (bookBack === 'vp-play' && st) backToPet(); else { buildStart(); $('vp-h').focus(); } } }, lbl('arrow-left', bookBack === 'vp-play' && st ? 'Back to ' + N() : 'Back'))]));
    $('vp-book-h').focus();
  }

  /* ── A moving link brings a pet over from another device ── */
  function importFromHash() {
    const m = /^#vp=(.+)$/.exec(location.hash || '');
    if (!m) return null;
    try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) { /* */ }
    const s = VP.unpack(m[1]);
    if (!s) { RA.say('Hmm, that moving link didn’t work. It may be cut short.', true); return null; }
    const have = mine()[s.petId];
    if (!confirm('Bring ' + s.name + ' here?' + (have ? ' This replaces the ' + s.name + ' saved on this device.' : ''))) return null;
    st = s; save(); st = null;
    const c = cl(); delete c.base[s.petId]; setCl(c);   // the moved pet is the newest: it wins over the account's copy
    return s;
  }

  RA.start(function () {
    $('vp-go').addEventListener('click', () => { if (pick) { full(); begin(pick); } });
    $('vp-panel1').append(RA.playButton({ title: 'Virtual Foster Pet', focus: 'vp-name-h' }));
    $('vp-book-open').addEventListener('click', () => openBook('vp-start'));
    $('vp-back').addEventListener('click', goAll);
    $('vp-ka').addEventListener('click', keyA);
    $('vp-kb').addEventListener('click', keyB);
    $('vp-kc').addEventListener('click', back);
    $('vp-device').addEventListener('keydown', e => { if (e.key === 'Escape' && (sub || sel >= 0)) { e.preventDefault(); back(); } });
    $('vp-copy').addEventListener('click', () => copy(petUrl(), 'Link copied! Bookmark it to visit ' + N() + '.'));
    $('vp-move').addEventListener('click', () => { catchUp(); copy(petUrl() + '#vp=' + VP.pack(st), 'Moving link copied! Open it on your other device.'); });
    document.querySelectorAll('input[name="vp-pace"]').forEach(r => r.addEventListener('change', () => { catchUp(); st.pace = r.value; save(); RA.say(r.value === 'relaxed' ? 'Relaxed pace: half as needy.' : 'Normal pace.'); }));
    $('vp-pause').addEventListener('change', e => setPaused(e.target.checked));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (st) save(true); flush(); return; }
      if (st && !$('vp-play').hidden) { catchUp(); refresh(true); loop(); }
      if (who && Date.now() - lastPull > 10000) cloudPull().then(ch => { if (ch.length) reloadOpen(ch, 'Updated from your other device!'); });
    });
    window.addEventListener('pagehide', () => { flush(); });
    window.addEventListener('ra-settings', () => { if (st && !$('vp-play').hidden) loop(); });
    const moved = importFromHash();
    const open = () => {
      const want = moved ? moved.petId : RA.params.get('pet');
      const saved = want && mine()[want];
      if (saved && VP.valid(saved)) begin(petFor(want, saved));
      else { buildStart(); if (want) $('vp-go').focus(); }
    };
    if (!cloudOk()) { open(); return; }
    // wait a moment for the arcade account, so the newest copy of the pet opens; then carry on without it
    let opened = false;
    const t = setTimeout(() => { if (!opened) { opened = true; open(); } }, 2500);
    cloudStart().then(ch => {
      clearTimeout(t);
      if (!opened) { opened = true; open(); } else if (ch.length) reloadOpen(ch, 'Updated from your other device!');
      paintCloud(); paintHome();
    }, () => { clearTimeout(t); if (!opened) { opened = true; open(); } });
  });
})();
