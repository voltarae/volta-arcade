/* Virtual Foster Pet: the page. The rules are in vpet-core.js (VP), icons in icons.js (FA). */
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
  const motionOff = () => RA.settings.motionOff;
  const wait = ms => new Promise(r => setTimeout(r, motionOff() ? Math.min(ms, 150) : ms));
  const hour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  const N = () => pet.name;
  const fmtDate = ms => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  /* ── Saving ── */
  function store() { return RA.LS.get(KEY, {}) || {}; }
  function mine() { const r = store()[RA.rescueId] || {}; return r.pets || {}; }
  function save() {
    if (!st) return;
    const a = store(), r = a[RA.rescueId] || {};
    r.pets = r.pets || {}; r.pets[st.petId] = st; r.active = st.petId; a[RA.rescueId] = r;
    RA.LS.set(KEY, a);
  }
  function drop(id) { const a = store(), r = a[RA.rescueId]; if (r && r.pets) { delete r.pets[id]; if (r.active === id) r.active = null; RA.LS.set(KEY, a); } }
  function book() { return (RA.LS.get(BOOK, {}) || {})[RA.rescueId] || []; }
  function setBook(list) { const a = RA.LS.get(BOOK, {}) || {}; a[RA.rescueId] = list; RA.LS.set(BOOK, a); }

  /* ── Pets ── */
  const FALLBACK = [{ id: 'vp-cat', name: 'Pixel', species: 'cat', status: 'adoptable', tagline: 'A playful, curious kitten' }, { id: 'vp-dog', name: 'Byte', species: 'dog', status: 'adoptable', tagline: 'A loving, energetic pup' }];
  function choices() { const l = RA.adoptable(); return l.length ? l : FALLBACK; }
  function petFor(id, s) {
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
    stopTimer(); cancelAnimationFrame(anim);
    document.title = 'Virtual Foster Pet · ' + (RA.arcadeTitle || 'Rescue Arcade');
    show('vp-start');
    $('vp-h').replaceChildren(...lbl('paw', 'Virtual Foster Pet'));
    const saved = mine(), ids = Object.keys(saved).filter(id => VP.valid(saved[id]));
    $('vp-mine-box').hidden = !ids.length;
    $('vp-mine').replaceChildren(...ids.map(id => {
      const s = saved[id], p = petFor(id, s), real = (RA.pets || []).find(x => x.id === id);
      const pic = petPic(p, 4);
      const note = real && real.status === 'adopted' ? 'Adopted in real life! Open to celebrate.' : VP.stage(s).label + ' · month ' + (VP.month(s) + 1) + (s.paused ? ' · paused' : '');
      return el('li', {}, [el('button', { class: 'ra-btn', type: 'button', onclick: () => begin(p) }, [pic, el('span', {}, [el('b', { text: p.name }), el('br'), el('small', { text: note })])])]);
    }));
    const list = choices().filter(p => !saved[p.id]);
    const want = RA.params.get('pet');
    pick = list.find(p => p.id === want) || list.find(p => p.id === (pick && pick.id)) || list[0] || null;
    const ul = $('vp-pets'); ul.replaceChildren();
    $('vp-pick-h').textContent = list.length ? 'Choose a new foster pet' : 'Every pet here is already in your care';
    list.forEach(p => {
      const c = petPic(p, 6); c.style.width = '96px'; c.style.height = '96px'; c.style.imageRendering = 'pixelated'; c.style.objectFit = 'contain';
      const b = el('button', { class: 'ra-btn ra-pet-pick', type: 'button', 'aria-pressed': p === pick ? 'true' : 'false' }, [c, el('span', { text: p.name })]);
      b.addEventListener('click', () => { pick = p; ul.querySelectorAll('.ra-pet-pick').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); goLabel(); RA.say('You picked ' + p.name + '.'); });
      ul.append(el('li', {}, [b]));
    });
    goLabel();
    const n = book().length;
    $('vp-book-open').replaceChildren(...lbl('book-open', 'Memory Book' + (n ? ' (' + n + ')' : '')));
  }
  function goLabel() {
    $('vp-go').hidden = !pick;
    if (pick) $('vp-go').replaceChildren(...lbl('play', 'Start fostering ' + pick.name));
  }

  /* ── Time ── */
  function catchUp(first) {
    const now = Date.now(), had = st.messes, wasBond = st.bond;
    const r = VP.tick(st, now - st.last, hour(), SPEED);
    st.last = now;
    if (first && r.hours >= 1) {
      const lo = VP.alerts(st, pet, hour()).map(a => a.text.toLowerCase());
      const text = 'While you were away (' + VP.when(r.hours).replace('in ', '') + '), ' + (lo.length ? VP.list(lo) + '.' : N() + ' did fine.') + (st.bond < wasBond - 0.05 ? ' ' + N() + ' missed you, and trust dropped a little.' : '');
      VP.addLog(st, text.charAt(0).toUpperCase() + text.slice(1));
    } else if (st.messes > had) VP.addLog(st, N() + ' made a mess.');
    save();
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
    if (fresh) VP.addLog(st, p.name + ' came home with you. Welcome! New foster pets should see a vet within a few days to a week.');
    catchUp(!fresh);
    portrait = null;
    const pix = RA.petPixel(p);
    if (pix) { const im = new Image(); im.onload = () => { portrait = im; draw(0); }; im.src = pix.src; }
    try { history.replaceState(null, '', petUrl(p)); } catch (e) { /* file: pages */ }
    lastAlerts = null; adoptKey = '';
    const real = (RA.pets || []).find(x => x.id === p.id);
    if (real && real.status === 'adopted') { adoption('real'); return; }
    show('vp-play');
    buildPlay();
    refresh();
    loop(); startTimer();
    $('vp-name-h').focus();
    if (fresh) RA.say(p.name + ' is home with you. Their first vet visit is due.');
  }

  function buildPlay() {
    const dog = VP.isDog(pet);
    $('vp-device').classList.toggle('cat', !dog);
    $('vp-acts').replaceChildren(...VP.actions(pet).map(a => {
      const b = el('button', { class: 'ra-btn vp-btn', type: 'button', 'data-act': a.id, 'aria-describedby': 'vp-d-' + a.id }, [ic(a.icon), el('span', { text: a.label }), el('small', { id: 'vp-d-' + a.id, text: a.hint })]);
      b.addEventListener('click', () => act(a.id));
      return el('li', {}, [b]);
    }));
    const games = [
      { id: 'facts', icon: 'graduation-cap', label: 'Fact Time', run: factTime },
      { id: 'fetch', icon: dog ? 'baseball' : 'feather', label: dog ? 'Fetch' : 'Wand Chase', run: fetchGame },
      { id: 'toys', icon: 'magnifying-glass', label: 'Toy Search', run: toySearch },
      { id: 'tricks', icon: 'wand-magic-sparkles', label: 'Tricks', run: trickTraining }
    ];
    const gl = games.map(g => {
      const b = el('button', { class: 'ra-btn vp-btn', type: 'button', 'data-game': g.id }, [ic(g.icon), el('span', { text: g.label })]);
      b.addEventListener('click', () => { catchUp(); const why = VP.canPlay(st, pet, hour()); if (why) { RA.say(why); RA.beep('wrong'); return; } g.run(); });
      return el('li', {}, [b]);
    });
    const vb = el('button', { class: 'ra-btn vp-btn vet', type: 'button', id: 'vp-vetbtn', style: 'grid-template-columns:auto auto;justify-content:center;align-items:center;min-height:52px' }, [ic('stethoscope'), el('span', { text: 'Visit the vet' })]);
    vb.addEventListener('click', vetClinic);
    $('vp-games').replaceChildren(...gl, el('li', { style: 'grid-column:1/-1' }, [vb]));
    $('vp-link-h').replaceChildren(...lbl('link', N() + '’s link'));
    $('vp-copy').replaceChildren(...lbl('copy', 'Copy link'));
    $('vp-move').replaceChildren(...lbl('share-nodes', 'Copy a moving link'));
    $('vp-set-h').replaceChildren(...lbl('clock', 'Time and pace'));
    $('vp-back').replaceChildren(...lbl('arrow-left', 'All my foster pets'));
    $('vp-vet-h').replaceChildren(...lbl('stethoscope', 'Vet care'));
    $('vp-adopt-h').replaceChildren(...lbl('house', 'Adoption day'));
    document.querySelectorAll('input[name="vp-pace"]').forEach(r => { r.checked = r.value === st.pace; });
    $('vp-pause').checked = !!st.paused;
    $('vp-url').value = petUrl();
  }

  function refresh(fromTimer) {
    const h = hour(), night = VP.isNight(h);
    $('vp-name-h').textContent = N() + ' · ' + (VP.isDog(pet) ? 'dog' : 'cat') + ' · month ' + (VP.month(st) + 1) + ' of foster care';
    const stage = VP.stage(st);
    $('vp-stage').replaceChildren(ic(VP.face(st)), stage.label + ': ' + stage.text);
    $('vp-mood').textContent = VP.mood(st, pet, h) + (st.paused ? ' Time is paused.' : '');
    const full = Math.floor(st.bond);
    $('vp-hearts').replaceChildren(el('span', { role: 'img', 'aria-label': 'Trust: ' + full + ' of ' + VP.MAX_BOND + ' hearts', style: 'display:flex;gap:.15rem;flex-wrap:wrap' },
      Array.from({ length: VP.MAX_BOND }, (_, i) => ic(i < full ? 'heart' : 'heart-o'))));
    $('vp-meters').replaceChildren(...VP.NEEDS.map(n => {
      const v = Math.round(st.m[n.id]);
      return el('li', { class: v < 25 ? 'low' : '' }, [
        el('span', {}, lbl(n.icon, n.label)),
        el('span', { class: 'vp-meter', role: 'progressbar', 'aria-label': n.label, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-valuetext': v + '%' + (v < 25 ? ', low' : '') }, [el('span', { style: '--c:' + n.color + ';width:' + v + '%' })]),
        el('span', { class: 'pct', text: v + '%' })]);
    }), (() => {
      const v = VP.health(st);
      return el('li', { class: v < 70 ? 'low' : '' }, [el('span', {}, lbl('heart-pulse' in FA.ICONS ? 'heart-pulse' : 'stethoscope', 'Health')),
        el('span', { class: 'vp-meter', role: 'progressbar', 'aria-label': 'Health', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(v), 'aria-valuetext': v + '%' + (v < 70 ? ', vet care is due' : '') }, [el('span', { style: '--c:#e0453a;width:' + v + '%' })]),
        el('span', { class: 'pct', text: v + '%' })]);
    })());
    // vet care list
    $('vp-vetlist').replaceChildren(...VP.VET_ORDER.map(id => {
      const left = VP.vetLeft(st, id), late = VP.vetLate(st, id);
      return el('li', {}, [ic(VP.VET[id].icon), el('span', {}, [VP.VET[id].title + ': ', el('span', { class: left <= 0 ? 'due' : '', text: left <= 0 ? (late ? 'overdue by ' + (late === 1 ? '1 month' : late + ' months') : 'due now') : 'next ' + VP.when(left) })])]);
    }));
    // adoption
    const ready = VP.readiness(st), key = ready.map(r => r.id).join(',') + '|' + Math.floor(st.bond) + '|' + VP.month(st);
    if (key !== adoptKey) {
      adoptKey = key;
      const body = $('vp-adoptbody'); body.replaceChildren();
      $('vp-adoptbox').classList.toggle('vp-ready', !ready.length);
      if (!ready.length) {
        const b = el('button', { class: 'ra-btn ra-btn-primary', type: 'button' }, lbl('gift', 'Hold adoption day'));
        b.addEventListener('click', () => { if (confirm('Hold adoption day for ' + N() + '? ' + N() + ' goes home with a family and gets a page in your Memory Book.')) adoption('game'); });
        body.append(el('p', { style: 'margin:0 0 .6rem', text: N() + ' is ready for a forever home! Hold adoption day whenever you’re ready to say goodbye. You can keep caring for them as long as you like.' }), b);
      } else {
        body.append(el('p', { style: 'margin:0 0 .4rem', text: 'Before ' + N() + ' is ready for adoption day:' }),
          el('ul', { style: 'margin:0;padding-left:1.2rem' }, ready.map(r => el('li', { text: r.text }))));
      }
      if (RA.pets && RA.pets.find(x => x.id === pet.id)) body.append(el('p', { class: 'ra-muted', style: 'margin:.6rem 0 0', text: 'If ' + N() + ' is adopted in real life, they’ll get a page in your Memory Book the next time you visit.' }));
    }
    // buttons
    document.querySelectorAll('#vp-acts [data-act]').forEach(b => {
      const id = b.getAttribute('data-act'), why = VP.blocked(st, id, pet, h);
      b.setAttribute('aria-disabled', why ? 'true' : 'false');
      const a = VP.actions(pet).find(x => x.id === id);
      let hint = a.hint;
      if (id === 'lights') hint = st.lights ? (night ? 'Bedtime: turn off' : 'On') : 'Off';
      if (id === 'clean' && st.messes) hint = st.messes === 1 ? '1 mess' : st.messes + ' messes';
      b.querySelector('small').textContent = why ? 'Not now' : hint;
      b.setAttribute('title', why || a.hint);
    });
    // the handheld screen
    const alerts = VP.alerts(st, pet, h);
    $('vp-icons').replaceChildren(...alerts.slice(0, 5).map(a => el('span', {}, [ic(a.icon)])));
    $('vp-screen').classList.toggle('dark', !st.lights);
    $('vp-screen').querySelectorAll('.vp-bubble,.vp-mess').forEach(n => n.remove());
    if (alerts.length && !(night && !st.lights)) $('vp-screen').append(el('span', { class: 'vp-bubble', 'aria-hidden': 'true' }, [ic(alerts[0].icon)]));
    for (let i = 0; i < st.messes; i++) $('vp-screen').append(el('span', { class: 'vp-mess', 'aria-hidden': 'true', style: 'left:' + (14 + i * 9) + '%' }, [ic('poop')]));
    $('vp-log').replaceChildren(...st.log.slice(0, 6).map(l => el('li', { text: 'Month ' + (l.m + 1) + ': ' + l.text })));
    document.title = (alerts.length ? '(' + alerts.length + ') ' : '') + N() + ' · Virtual Foster Pet';
    // say new needs out loud, once
    const ids = alerts.map(a => a.id);
    if (lastAlerts && fromTimer) {
      const fresh = alerts.filter(a => !lastAlerts.includes(a.id));
      if (fresh.length) RA.say(VP.list(fresh.map(a => a.text)) + '.');
    }
    lastAlerts = ids;
    draw(0);
  }

  function dayPart(h) { return VP.isNight(h) ? 'night' : h < 12 ? 'morning' : 'afternoon'; }
  function draw(t) {
    const cv = $('vp-scene'), h = hour(), sleep = VP.isNight(h) && !st.lights;
    ST.drawScene(cv, 'foster', { species: pet.species, coat: RA.petCoat(pet), time: dayPart(h), sleep: sleep || (VP.isNight(h)), still: motionOff() }, t);
    if (portrait) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(portrait, 50, 46, 26, 26); }
    const where = sleep ? ' The lights are off.' : '';
    cv.setAttribute('aria-label', N() + ' at home, ' + ({ morning: 'in the morning', afternoon: 'in the afternoon', night: 'at night' })[dayPart(h)] + '.' + where + ' ' + VP.mood(st, pet, h) + (st.messes ? ' There ' + (st.messes === 1 ? 'is a mess' : 'are ' + st.messes + ' messes') + ' on the floor.' : ''));
  }
  function loop() {
    cancelAnimationFrame(anim);
    const tick = t => { if ($('vp-play').hidden) return; draw(t); if (!motionOff() && !document.hidden) anim = requestAnimationFrame(tick); };
    tick(0);
  }
  function pop(icon) {
    if (motionOff()) return;
    const p = el('span', { class: 'vp-pop', 'aria-hidden': 'true' }, [ic(icon)]);
    $('vp-screen').append(p); setTimeout(() => p.remove(), 1300);
  }
  function act(id) {
    catchUp();
    const why = VP.blocked(st, id, pet, hour());
    if (why) { RA.say(why); RA.beep('wrong'); return; }
    const r = VP.act(st, id, pet, hour());
    RA.beep(r.sound); pop(r.icon); save(); refresh(); RA.say(r.text);
  }
  function backToPet() {
    show('vp-play'); catchUp(); adoptKey = ''; refresh(); loop(); startTimer(); $('vp-name-h').focus();
  }

  /* ── Links ── */
  function copy(text, ok) {
    const done = () => RA.say(ok);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => fallback(text, ok));
    else fallback(text, ok);
  }
  function fallback(text, ok) { const i = $('vp-url'); i.value = text; i.focus(); i.select(); RA.say('Select and copy the link in the box. ' + ok); }

  /* ── Games: shared bits ── */
  function openGame(title, icon) {
    stopTimer(); cancelAnimationFrame(anim); catchUp();
    show('vp-game');
    const box = $('vp-game');
    box.replaceChildren(el('h2', { id: 'vp-game-h', tabindex: '-1' }, lbl(icon, title + ' with ' + N())));
    return box;
  }
  function backButton(text) { return el('button', { class: 'ra-btn', type: 'button', onclick: backToPet }, lbl('arrow-left', text || 'Back to ' + N())); }
  function finishGame(box, res, lines, again) {
    const before = Object.assign({}, st.m), bond = st.bond;
    VP.played(st, res); save();
    const up = VP.NEEDS.filter(n => Math.round(st.m[n.id]) > Math.round(before[n.id])).map(n => n.label);
    const gained = Math.floor(st.bond) > Math.floor(bond);
    const end = el('div', { class: 'ra-feedback ra-feedback-good' }, [
      el('h3', { id: 'vp-done-h', tabindex: '-1', style: 'margin:0 0 .4rem' }, lbl('trophy', 'Nice playing!')),
      ...lines.filter(Boolean).map(t => el('p', { style: 'margin:.2rem 0', text: t })),
      up.length ? el('p', { style: 'margin:.2rem 0', text: 'It helped ' + N() + '’s ' + VP.list(up.map(x => x.toLowerCase())) + '.' }) : null,
      gained ? el('p', { style: 'margin:.2rem 0', text: N() + ' earned a new heart of trust!' }) : null]);
    box.append(end, el('div', { class: 'ra-row' }, [el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: again }, lbl('rotate', 'Play again')), backButton()]));
    RA.beep('win');
    $('vp-done-h').focus();
  }
  function srcLink(s) { return s ? el('p', { class: 'ra-muted', style: 'margin:.4rem 0 0' }, ['Source: ', el('a', { href: s.url, text: s.name })]) : null; }

  /* ── Fact Time: questions about this kind of pet, picked for what it needs most ── */
  function factTime() {
    const box = openGame('Fact Time', 'graduation-cap');
    const al = VP.alerts(st, pet, hour());
    const care = al.length ? VP.careFor(al[0].id) : null;
    const qs = VP.pickFacts(st, FACTS.QUESTIONS, pet, care, 5);
    let i = 0, right = 0, learned = 0;
    box.append(el('p', { text: 'Learn with ' + N() + '. Every right answer cheers ' + N() + ' up and builds trust.' + (care ? ' Some questions are about ' + FACTS.CARE[care].text + ', because that’s what ' + N() + ' needs most right now.' : '') }));
    const cv = el('canvas', { width: '160', height: '96', role: 'img', 'aria-label': N() + ' hosts Fact Time from behind a podium.' });
    box.append(el('div', { class: 'vp-stage-box' }, [cv]));
    const area = el('div'); box.append(area);
    const paint = mood => ST.drawScene(cv, 'facts', { species: pet.species, coat: RA.petCoat(pet), lights: right * 2, mood, still: true }, 0);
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
        el('p', { style: 'margin:0 0 .3rem' }, [el('strong', { text: ok ? 'Right! ' : 'Not quite. ' }), ok ? '' : 'The answer is: ' + q.choices[q.answer] + '. ']),
        el('p', { style: 'margin:0', text: q.explain }), srcLink(q.source)]);
      const nx = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: () => { i++; if (i < qs.length) ask(); else done(); } }, i + 1 < qs.length ? ['Next question'] : ['See how you did']);
      area.append(fb, el('div', { class: 'ra-row' }, [nx]));
      RA.say((ok ? 'Right! ' : 'Not quite. The answer is ' + q.choices[q.answer] + '. ') + q.explain);
      nx.focus();
    }
    function done() {
      area.replaceChildren();
      finishGame(box, { game: 'facts', score: right }, ['You got ' + right + ' of ' + qs.length + ' right.',
        learned ? N() + ' learned ' + (learned === 1 ? 'a new fact' : learned + ' new facts') + ' with you. That’s ' + st.facts.length + (st.facts.length === 1 ? ' fact' : ' facts') + ' in all.' : 'You’ve learned ' + st.facts.length + (st.facts.length === 1 ? ' fact' : ' facts') + ' together so far.'], factTime);
    }
    ask();
  }

  /* ── Fetch (dogs) and Wand Chase (cats): stop the power meter in the pet's zone ── */
  function fetchGame() {
    const dog = VP.isDog(pet), toy = dog ? 'ball' : 'feather', ROUNDS = 5;
    const box = openGame(dog ? 'Fetch' : 'Wand Chase', dog ? 'baseball' : 'feather');
    box.append(el('p', { text: dog ? 'Throw the ball to where ' + N() + ' is waiting. Stop the power meter in the green zone, and ' + N() + ' catches it and brings it back.' : 'Toss the feather wand to where ' + N() + ' is crouching. Stop the power meter in the green zone, and ' + N() + ' pounces on it.' }));
    const cv = el('canvas', { width: '160', height: '96', role: 'img', 'aria-label': 'The backyard' });
    box.append(el('div', { class: 'vp-stage-box' }, [cv]));
    let mode = motionOff() ? 'pick' : 'move', pace = 'calm', round = 0, catches = 0, zone = [4, 6], power = 1, dir = 1, meterT = 0, busy = false;
    const px = p => 14 + p * 13;
    let petX = 40, ballX = null, ballY = null, mood = '';
    const paint = () => ST.drawScene(cv, 'yard', { species: pet.species, coat: RA.petCoat(pet), zone, petX, ballX, ballY, toy, mood, time: dayPart(hour()) }, 0);
    const status = el('p', { id: 'vp-fstatus', style: 'font-weight:700;text-align:center' });
    const meter = el('div', { class: 'vp-power', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => el('span', { text: String(i + 1) })));
    const ptext = el('p', { style: 'text-align:center;margin:.2rem 0', 'aria-hidden': 'true' });
    const range = el('input', { type: 'range', id: 'vp-range', min: '1', max: '10', step: '1', value: '5', style: 'width:min(100%,420px)' });
    const pickRow = el('div', { class: 'ra-row', style: 'justify-content:center' }, [el('label', { for: 'vp-range', text: 'Throw power' }), range]);
    const throwBtn = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', style: 'min-width:12rem;font-size:1.2rem' }, lbl(toy === 'ball' ? 'baseball' : 'feather', dog ? 'Throw!' : 'Toss!'));
    const modes = el('fieldset', { style: 'border:0;padding:0;margin:.8rem 0' }, [el('legend', { style: 'font-weight:700', text: 'How to choose the power' }),
      el('div', { class: 'ra-row' }, [['move', 'Moving meter'], ['pick', 'Pick the power myself']].map(([v, t]) => el('label', {}, [el('input', { type: 'radio', name: 'vp-fmode', value: v, checked: mode === v, onchange: () => { mode = v; setup(); } }), ' ' + t])))]);
    const paces = el('fieldset', { style: 'border:0;padding:0;margin:0 0 .8rem' }, [el('legend', { style: 'font-weight:700', text: 'Meter speed' }),
      el('div', { class: 'ra-row' }, [['calm', 'Calm'], ['normal', 'Normal'], ['fast', 'Fast']].map(([v, t]) => el('label', {}, [el('input', { type: 'radio', name: 'vp-fpace', value: v, checked: pace === v, onchange: () => { pace = v; setup(); } }), ' ' + t])))]);
    box.append(status, meter, ptext, pickRow, el('div', { class: 'ra-row', style: 'justify-content:center;margin:.6rem 0' }, [throwBtn]), modes, paces, el('div', { class: 'ra-row' }, [backButton('Stop and go back')]));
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
      const t = 'Throw ' + (round + 1) + ' of ' + ROUNDS + '. ' + N() + ' is waiting between ' + zone[0] + ' and ' + zone[1] + '.';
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
      if (res === 'catch') { catches++; mood = 'catch'; petX = x1; msg = dog ? 'Caught it! ' + N() + ' brings the ball back, tail wagging.' : 'Pounce! ' + N() + ' caught the feather.'; RA.beep('right'); }
      else { mood = ''; msg = (res === 'short' ? 'A little short: it landed at ' + p + '.' : 'Too far: it landed at ' + p + '.') + ' ' + N() + ' was waiting between ' + zone[0] + ' and ' + zone[1] + '.'; RA.beep('wrong'); }
      paint(); status.textContent = msg; RA.say(msg);
      await wait(1300);
      round++;
      if (round < ROUNDS) { next(); throwBtn.focus(); }
      else { throwBtn.disabled = true; clearInterval(meterT); [meter, ptext, pickRow, modes, paces].forEach(n => { n.hidden = true; }); throwBtn.parentNode.hidden = true;
        finishGame(box, { game: 'fetch', score: catches, rounds: ROUNDS }, ['You and ' + N() + ' made ' + catches + ' of ' + ROUNDS + ' catches.', (st.best.fetch || 0) <= catches && catches ? 'That’s your best yet!' : null], fetchGame); }
    }
    throwBtn.addEventListener('click', toss);
    next();
    $('vp-game-h').focus();
  }

  /* ── Toy Search: say a toy's name, the pet sniffs for it, and you help it learn the word ── */
  function toySearch() {
    const box = openGame('Toy Search', 'magnifying-glass'), ROUNDS = 4;
    box.append(el('p', { text: 'Hide toys under the cushions, then say a toy’s name. ' + N() + ' sniffs for it. If ' + N() + ' picks the wrong cushion, help them find the right one. Every find teaches ' + N() + ' more toy words.' }));
    const vocab = el('p', { class: 'ra-muted' });
    const status = el('p', { id: 'vp-tstatus', tabindex: '-1', style: 'font-weight:700' });
    const ul = el('ul', { class: 'vp-cushions', 'aria-label': 'Cushions' });
    const controls = el('div', { class: 'vp-say' });
    box.append(vocab, status, ul, controls, el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [backButton('Stop and go back')]));
    let round = 0, score = 0, spots = [], open = [], phase = 'look', want = null, sniff = -1;
    const learnedNow = [];
    const toy = id => VP.TOYS.find(t => t.id === id);
    function words() { const k = VP.knownWords(st).map(id => toy(id).label); vocab.textContent = k.length ? N() + ' knows these toy words: ' + k.join(', ') + '.' : N() + ' doesn’t know any toy words yet.'; }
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
      say('Round ' + (round + 1) + ' of ' + ROUNDS + '. Remember where each toy is: ' + spots.map((id, i) => 'cushion ' + (i + 1) + ', ' + toy(id).label).join('; ') + '.');
      controls.replaceChildren(el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-hide', onclick: hide }, lbl('hand', 'Hide the toys')));
      $('vp-hide').focus();
    }
    function hide() {
      open = spots.map(() => false); phase = 'say'; draw();
      say('Say a toy’s name for ' + N() + ' to find.');
      controls.replaceChildren(...RA.shuffle(spots).map(id => el('button', { class: 'ra-btn', type: 'button', onclick: () => ask(id) },
        [ic(toy(id).icon), ' Find the ' + toy(id).label + '!', VP.knowsWord(st, id) ? el('span', { class: 'vp-know', text: ' (knows this word)' }) : null])));
      controls.querySelector('button').focus();
    }
    async function ask(id) {
      if (phase !== 'say') return;
      want = id; phase = 'sniff'; controls.replaceChildren();
      const g = VP.guess(st, id, spots);
      sniff = g; draw();
      say('“Find the ' + toy(id).label + '!” ' + N() + ' sniffs at cushion ' + (g + 1) + '…');
      RA.beep('flip');
      await wait(1100);
      open[g] = true; sniff = -1;
      if (spots[g] === id) {
        score += 2; const learned = VP.learnWord(st, id, 1); if (learned) learnedNow.push(toy(id).label); save();
        phase = 'done'; draw(); RA.beep('right');
        say(N() + ' found the ' + toy(id).label + '! Good find.' + (learned ? ' ' + N() + ' learned the word “' + toy(id).label + '”!' : ''));
        nextButton();
      } else {
        phase = 'help'; draw(); RA.beep('wrong');
        say(N() + ' found the ' + toy(spots[g]).label + ' instead. Help ' + N() + ': which cushion has the ' + toy(id).label + '?');
        ul.querySelector('[aria-disabled="false"]').focus();
      }
    }
    function help(i) {
      open[i] = true; phase = 'done';
      if (spots[i] === want) {
        score += 1; const learned = VP.learnWord(st, want, 1); if (learned) learnedNow.push(toy(want).label); save();
        draw(); RA.beep('right');
        say('You showed ' + N() + ' the ' + toy(want).label + '. ' + (learned ? N() + ' learned the word “' + toy(want).label + '”!' : N() + ' is learning that word.'));
      } else {
        const c = spots.indexOf(want); open[c] = true; draw(); RA.beep('wrong');
        say('That was the ' + toy(spots[i]).label + '. The ' + toy(want).label + ' was under cushion ' + (c + 1) + '.');
      }
      nextButton();
    }
    function nextButton() {
      round++;
      const last = round >= ROUNDS;
      controls.replaceChildren(el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-tnext', onclick: () => {
        if (!last) return next();
        controls.replaceChildren(); ul.hidden = true; status.hidden = true; words();
        finishGame(box, { game: 'toys', score: Math.round(score / 2) }, ['You scored ' + score + ' points.', learnedNow.length ? N() + ' learned ' + VP.list(learnedNow.map(w => '“' + w + '”')) + '!' : null, vocab.textContent], toySearch);
      } }, [last ? 'See how you did' : 'Next round']));
      $('vp-tnext').focus();
    }
    next();
  }

  /* ── Trick Training: watch the routine, then give the cues in the same order ── */
  function trickTraining() {
    const box = openGame('Trick Training', 'wand-magic-sparkles');
    const pool = VP.trickPool(st, pet), MAX = 6;
    box.append(el('p', { text: 'Watch the routine, then give ' + N() + ' the cues in the same order. Each routine you get right is a practice for every trick in it. After ' + VP.TRICK_KNOWN + ' good practices, ' + N() + ' knows a trick, and new tricks open up.' }));
    const petBox = el('div', { class: 'vp-trickpet' });
    const pc = SP.canvas(pet.species === 'cat' ? 'cat' : 'dog', 8, { coat: RA.petCoat(pet) }); pc.setAttribute('role', 'img'); pc.setAttribute('aria-label', N());
    petBox.append(pc);
    const status = el('p', { id: 'vp-kstatus', tabindex: '-1', style: 'font-weight:700;text-align:center' });
    const routine = el('ol', { class: 'vp-routine', 'aria-label': 'The routine' });
    const cues = el('ul', { class: 'vp-cues', 'aria-label': 'Cues' });
    const controls = el('div', { class: 'ra-row', style: 'justify-content:center;margin:.8rem 0' });
    box.append(petBox, status, routine, controls, cues, el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [backButton('Stop and go back')]));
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
      say('Routine ' + (done + 1) + ': ' + seq.map(id => trick(id).label).join(', then ') + '. Watch ' + N() + '.');
      for (const id of seq) { perform(id); await wait(850); }
      const go = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', id: 'vp-kgo', onclick: begin }, lbl('play', 'I’m ready, hide the routine'));
      controls.replaceChildren(go); go.focus();
    }
    function begin() {
      phase = 'cue'; controls.replaceChildren();
      routine.replaceChildren(...seq.map((_, i) => el('li', { text: 'Cue ' + (i + 1) })));
      drawCues(); say('Give the ' + seq.length + ' cues in order.');
      cues.querySelector('button').focus();
    }
    async function cue(id) {
      if (phase !== 'cue') return;
      perform(id);
      if (id === seq[pos]) {
        const li = routine.children[pos]; li.classList.add('done'); li.replaceChildren(...lbl(trick(id).icon, trick(id).label));
        pos++; RA.beep('flip');
        if (pos < seq.length) { RA.say(trick(id).label + '. Good.'); return; }
        phase = 'praise'; done++;
        const learned = VP.practice(st, seq).filter((v, i, a) => a.indexOf(v) === i); save();
        learned.forEach(x => learnedNow.push(trick(x).label));
        RA.beep('right');
        say('Perfect routine! Good ' + (VP.isDog(pet) ? 'dog' : 'cat') + ', and a treat.' + (learned.length ? ' ' + N() + ' learned ' + VP.list(learned.map(x => trick(x).label.toLowerCase())) + '!' : ''));
        drawCues();
        if (len >= MAX) return end();
        len++;
        const nx = el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: start }, ['Next routine (' + len + ' cues)']);
        controls.replaceChildren(nx, el('button', { class: 'ra-btn', type: 'button', onclick: end }, ['Finish training']));
        nx.focus();
      } else {
        phase = 'over'; RA.beep('wrong');
        say(N() + ' looks confused. The next cue was ' + trick(seq[pos]).label.toLowerCase() + '.');
        routine.replaceChildren(...seq.map(x => el('li', {}, lbl(trick(x).icon, trick(x).label))));
        await wait(600);
        end();
      }
    }
    function end() {
      controls.replaceChildren(); cues.hidden = true; routine.hidden = true;
      const known = VP.knownTricks(st).map(id => (VP.tricksFor(pet).find(t => t.id === id) || {}).label).filter(Boolean);
      finishGame(box, { game: 'tricks', score: done, rounds: done + 1 }, [done ? 'You and ' + N() + ' nailed ' + (done === 1 ? '1 routine' : done + ' routines') + '.' : 'Training takes patience. Try again!',
        learnedNow.length ? 'New tricks: ' + learnedNow.join(', ') + '.' : null, known.length ? N() + ' knows: ' + known.join(', ') + '.' : null], trickTraining);
    }
    start();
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
      el('p', { text: due.length ? N() + ' is due for ' + VP.list(due.map(id => VP.VET[id].title.toLowerCase())) + '.' : N() + ' is all caught up on vet care. Nice work!' }));
    VP.VET_ORDER.forEach(id => {
      const v = VP.VET[id], left = VP.vetLeft(st, id);
      box.append(el('div', { class: 'vp-panel vp-vetcard' }, [ic(v.icon), el('div', {}, [
        el('h3', { text: v.title }),
        el('p', {}, [el('strong', { text: left <= 0 ? 'Due now. ' : 'Next ' + VP.when(left) + '. ' }), 'Every ' + (v.every >= VP.YEAR ? 'year' : 'month') + ' of foster care.']),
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
      const pool = FACTS.QUESTIONS.filter(q => srcs.includes(q.source) && (q.topic === 'pets' || q.topic === (VP.isDog(pet) ? 'dog' : 'cat')));
      const fresh = pool.filter(q => !st.facts.includes(VP.fid(q)));
      const q = (fresh.length ? fresh : pool)[Math.floor(Math.random() * Math.max(1, (fresh.length ? fresh : pool).length))];
      if (q) {
        const order = RA.shuffle(q.choices.map((c, k) => k));
        area.append(el('h3', { id: 'vp-vq', tabindex: '-1' }, lbl('circle-question', 'A question from the vet')), el('p', { style: 'font-weight:700', text: q.q }),
          el('ul', { style: 'list-style:none;padding:0;display:grid;gap:.5rem' }, order.map(k => el('li', {}, [el('button', { class: 'ra-btn', type: 'button', 'data-k': k, onclick: () => {
            area.querySelectorAll('[data-k]').forEach(b => { b.disabled = true; if (+b.dataset.k === q.answer) b.prepend(ic('check'), ' '); });
            const ok = k === q.answer; if (ok) { VP.learnFact(st, q); save(); }
            RA.beep(ok ? 'right' : 'wrong');
            area.append(el('div', { class: 'ra-feedback ' + (ok ? 'ra-feedback-good' : 'ra-feedback-bad') }, [el('p', { style: 'margin:0 0 .3rem' }, [el('strong', { text: ok ? 'Right! ' : 'Not quite. ' }), ok ? '' : 'The answer is: ' + q.choices[q.answer] + '. ']), el('p', { style: 'margin:0', text: q.explain }), srcLink(q.source)]));
            RA.say((ok ? 'Right! ' : 'The answer is ' + q.choices[q.answer] + '. ') + q.explain);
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
    show('vp-adopt');
    const box = $('vp-adopt'), real = (RA.pets || []).find(p => p.id === pet.id);
    box.replaceChildren(el('h2', { id: 'vp-adopt2-h', tabindex: '-1' }, lbl('gift', how === 'real' ? 'Great news: ' + N() + ' was adopted in real life!' : 'Adoption day: ' + N() + ' is going home!')),
      el('p', { text: how === 'real' ? 'The rescue says ' + N() + ' found a forever family. Thank you for fostering ' + N() + ' for ' + VP.monthsLabel(entry.months) + '.' : 'You fostered ' + N() + ' for ' + VP.monthsLabel(entry.months) + '. Because of your care, ' + N() + ' learned to trust people and went home with a family who loves them.' }),
      el('p', { text: N() + ' now has a page in your Memory Book.' }),
      el('ul', { class: 'vp-book', style: 'max-width:360px' }, [bookPage(entry)]));
    if (real && how !== 'real') {
      box.append(el('p', { text: real.status === 'adopted' ? 'In real life, ' + real.name + ' already found a family!' : 'In real life, ' + real.name + ' is still waiting for a family, or a foster home like yours.' }));
      const L = (RA.rescue && RA.rescue.links) || {};
      box.append(el('div', { class: 'ra-row' }, [
        real.profileUrl ? el('a', { class: 'ra-btn ra-btn-accent', href: real.profileUrl }, lbl('paw', 'Meet ' + real.name)) : null,
        real.status !== 'adopted' && L.apply ? el('a', { class: 'ra-btn', href: L.apply }, lbl('house', 'Apply to adopt')) : null,
        L.foster ? el('a', { class: 'ra-btn', href: L.foster }, lbl('hand-holding-heart', 'Foster for real')) : null]));
    }
    const score = entry.score;
    let list = RA.scoreList(GAME);
    box.append(el('p', { style: 'font-size:1.2rem;font-weight:800', text: 'Foster score: ' + score }));
    if (RA.isHighScore(GAME, score)) {
      const ini = el('input', { type: 'text', id: 'vp-ini', maxlength: '3', autocomplete: 'off', style: 'width:6em;text-transform:uppercase' });
      const sv = el('button', { class: 'ra-btn ra-btn-accent', type: 'button', text: 'Save score' });
      sv.addEventListener('click', () => { RA.addScore(GAME, ini.value, score, { pet: entry.name }); sv.disabled = true; const n = RA.scoreList(GAME); list.replaceWith(n); list = n; RA.say('Score saved.'); });
      box.append(el('p', { text: 'New high score on this device!' }), el('div', { class: 'ra-row' }, [el('label', { for: 'vp-ini', text: 'Your initials' }), ini, sv]));
    }
    box.append(el('h3', { text: 'High scores on this device' }), list, el('div', { class: 'ra-row', style: 'margin-top:1rem' }, [
      el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: () => { pet = null; st = null; try { history.replaceState(null, '', RA.link('foster.html')); } catch (e) { /* */ } buildStart(); $('vp-h').focus(); } }, lbl('paw', 'Foster another pet')),
      el('button', { class: 'ra-btn', type: 'button', onclick: () => openBook('vp-start') }, lbl('book-open', 'Open the Memory Book')),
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
      el('span', { class: 'vp-stamp' }, lbl(e.how === 'real' ? 'house' : 'gift', e.how === 'real' ? 'Adopted in real life' : 'Went home on adoption day')),
      el('dl', {}, [
        el('dt', { text: 'Fostered' }), el('dd', { text: VP.monthsLabel(e.months) + ', ' + fmtDate(e.started) + ' to ' + fmtDate(e.adopted) }),
        el('dt', { text: 'Trust' }), el('dd', { text: e.bond + ' of ' + VP.MAX_BOND + ' hearts' }),
        el('dt', { text: 'Vet visits' }), el('dd', { text: String(e.vetVisits) }),
        el('dt', { text: 'Facts learned' }), el('dd', { text: String(e.facts) }),
        el('dt', { text: 'Toy words' }), el('dd', { text: words.length ? words.join(', ') : 'None yet' }),
        el('dt', { text: 'Tricks' }), el('dd', { text: tricks.length ? tricks.join(', ') : 'None yet' }),
        el('dt', { text: 'Games played' }), el('dd', { text: String(games) })])]);
    if (opts && opts.remove) li.append(el('button', { class: 'ra-btn ra-btn-sm', type: 'button', onclick: () => {
      if (!confirm('Take ' + e.name + '’s page out of the Memory Book? This can’t be undone.')) return;
      setBook(book().filter(x => !(x.petId === e.petId && x.adopted === e.adopted))); openBook(bookBack); RA.say(e.name + '’s page was removed.');
    } }, lbl('trash', 'Remove this page')));
    return li;
  }
  function openBook(back) {
    stopTimer(); cancelAnimationFrame(anim);
    bookBack = back || 'vp-start';
    show('vp-book');
    const box = $('vp-book'), pages = book();
    box.replaceChildren(el('h2', { id: 'vp-book-h', tabindex: '-1' }, lbl('book-open', 'Virtual Foster Pet Memory Book')),
      el('p', { text: pages.length ? 'Every pet you fostered until adoption day has a page here. They’re kept on this device.' : 'No pages yet. When a pet you foster is adopted, in the game or in real life, it gets a page here.' }),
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
    if (!s) { RA.say('That moving link didn’t work. It may have been cut short.', true); return null; }
    const have = mine()[s.petId];
    if (!confirm('Bring ' + s.name + ' to this device?' + (have ? ' This replaces the ' + s.name + ' already saved here.' : '') + ' Keep caring for ' + s.name + ' here from now on.')) return null;
    st = s; save(); st = null;
    return s;
  }

  RA.start(function () {
    $('vp-go').addEventListener('click', () => { if (pick) begin(pick); });
    $('vp-book-open').addEventListener('click', () => openBook('vp-start'));
    $('vp-back').addEventListener('click', () => { save(); try { history.replaceState(null, '', RA.link('foster.html')); } catch (e) { /* */ } buildStart(); $('vp-h').focus(); RA.say('Saved. ' + (pet ? pet.name : 'Your pet') + ' will be here when you come back.'); });
    $('vp-copy').addEventListener('click', () => copy(location.href.split('#')[0], 'Link copied. Bookmark it to come back to ' + N() + '.'));
    $('vp-move').addEventListener('click', () => { catchUp(); copy(petUrl() + '#vp=' + VP.pack(st), 'Moving link copied. Open it on your other device to bring ' + N() + ' there.'); });
    document.querySelectorAll('input[name="vp-pace"]').forEach(r => r.addEventListener('change', () => { catchUp(); st.pace = r.value; save(); RA.say(r.value === 'relaxed' ? 'Relaxed pace: needs drop half as fast.' : 'Normal pace.'); }));
    $('vp-pause').addEventListener('change', e => { catchUp(); st.paused = e.target.checked; VP.addLog(st, st.paused ? 'A pet sitter is looking after ' + N() + '. Time is paused.' : 'You’re back. Time is running again.'); save(); refresh(); RA.say(st.paused ? 'Time is paused for ' + N() + '.' : 'Time is running again.'); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && st && !$('vp-play').hidden) { catchUp(); refresh(true); loop(); } });
    window.addEventListener('ra-settings', () => { if (st && !$('vp-play').hidden) loop(); });
    const moved = importFromHash();
    const want = moved ? moved.petId : RA.params.get('pet');
    const saved = want && mine()[want];
    if (saved && VP.valid(saved)) begin(petFor(want, saved));
    else { buildStart(); if (want) $('vp-go').focus(); }
  });
})();
