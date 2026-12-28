/* Rescue Arcade — shared code for every page.
   • Loads the chosen rescue (rescues/<id>/rescue.json + its pets) and applies its brand.
   • Settings (reduced motion, high contrast, easy-read text, bigger text, sound, game speed).
   • Screen-reader announcements, high scores, saved pixel portraits.
   Pure helpers (CSV, pet cleanup, color contrast) also run in Node for the tests. */
(function (root, factory) {
  const RA = factory();
  if (typeof module === 'object' && module.exports) module.exports = RA;
  else root.RA = RA;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RA = {};
  RA.DEFAULT_RESCUE = 'sandy-and-the-crew';
  RA.VERSION = '1.0.0';

  /* ════════ Small helpers ════════ */
  RA.esc = s => String(s == null ? '' : s);
  RA.slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  RA.shuffle = (arr, rnd = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* Only http(s), mailto, tel and same-site paths become links; anything else is dropped. */
  RA.safeUrl = function (u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|tel:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';   // javascript:, data:, etc.
    return u;                                         // relative path
  };
  RA.safeImg = function (u) {
    u = String(u || '').trim();
    if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(u)) return u;
    return RA.safeUrl(u).replace(/^(mailto|tel):.*/i, '');
  };

  /* ════════ CSV ════════ */
  RA.parseCSV = function (text) {
    const rows = []; let row = [], f = '', q = false;
    text = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); f = ''; if (row.some(v => v !== '')) rows.push(row); row = [];
      } else f += c;
    }
    row.push(f); if (row.some(v => v !== '')) rows.push(row);
    if (!rows.length) return [];
    const head = rows[0].map(h => h.trim());
    return rows.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = (r[i] || '').trim(); }); return o; });
  };
  RA.toCSV = function (list, cols) {
    const cell = v => {
      v = v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v);
      if (/^[=+\-@]/.test(v)) v = "'" + v;                 // keep spreadsheets from running it as a formula
      return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return [cols.join(',')].concat(list.map(o => cols.map(c => cell(o[c])).join(','))).join('\n') + '\n';
  };

  /* ════════ Pets ════════
     Pet lists can come from rescue software exports (Wagtopia, Petstablished, Petfinder
     and the like), a spreadsheet, or pets.json. Column names vary, so each field accepts
     several names. Anything not understood is ignored. */
  const FIELD_NAMES = {
    id: ['id', 'animal id', 'pet id', 'animalid', 'slug'],
    name: ['name', 'animal name', 'pet name', 'animalname', 'title'],
    species: ['species', 'type', 'animal type', 'kind', 'animal'],
    breed: ['breed', 'primary breed', 'breeds', 'breed name'],
    sex: ['sex', 'gender'],
    age: ['age', 'age group', 'age text', 'birthday', 'dob', 'date of birth'],
    size: ['size', 'size group'],
    status: ['status', 'adoption status', 'availability', 'state'],
    tagline: ['tagline', 'personality', 'traits', 'short description', 'summary'],
    story: ['story', 'description', 'bio', 'about', 'notes', 'happy tail'],
    photo: ['photo', 'photo url', 'image', 'image url', 'picture', 'primary photo', 'photo 1', 'photourl'],
    profileUrl: ['profileurl', 'profile url', 'profile', 'url', 'link', 'page'],
    coat: ['coat', 'coat color', 'color', 'colour', 'sprite color'],
    sprite: ['sprite', 'pixel', 'pixel portrait', 'portrait'],
    bondedWith: ['bondedwith', 'bonded with', 'bonded', 'bonded pair'],
    health: ['health', 'medical', 'fixed', 'vaccinated'],
    goodWith: ['goodwith', 'good with', 'compatibility']
  };
  function pick(raw, key) {
    if (raw[key] != null && raw[key] !== '') return raw[key];
    const names = FIELD_NAMES[key] || [];
    for (const k of Object.keys(raw)) {
      const lk = k.toLowerCase().replace(/[_]+/g, ' ').trim();
      if (names.includes(lk) || names.includes(lk.replace(/\s+/g, ''))) {
        if (raw[k] != null && raw[k] !== '') return raw[k];
      }
    }
    return '';
  }
  RA.normalizeStatus = function (s) {
    s = String(s || '').toLowerCase();
    if (/adopted|happy ?tail|placed|forever home|went home/.test(s)) return 'adopted';
    if (/pending|on hold|hold|reserved|application/.test(s)) return 'pending';
    return 'adoptable';
  };
  RA.normalizeSpecies = function (s, breed) {
    const t = (String(s || '') + ' ' + String(breed || '')).toLowerCase();
    if (/\b(cat|kitten|feline|kitty|tabby|siamese|calico)\b/.test(t)) return 'cat';
    if (/\b(dog|puppy|pup|canine|terrier|retriever|shepherd|chihuahua|pit|poodle|labrador|husky|beagle)\b/.test(t)) return 'dog';
    return String(s || '').trim() ? 'other' : '';
  };
  RA.normalizePet = function (raw, i, defaults) {
    raw = raw || {}; defaults = defaults || {};
    const name = String(pick(raw, 'name') || '').trim() || 'Pet ' + ((i || 0) + 1);
    const species = RA.normalizeSpecies(pick(raw, 'species'), pick(raw, 'breed')) || defaults.species || 'dog';
    const coat = String(pick(raw, 'coat') || '');
    return {
      id: RA.slug(pick(raw, 'id') || name) || 'pet-' + ((i || 0) + 1),
      name,
      species,
      breed: String(pick(raw, 'breed') || ''),
      sex: String(pick(raw, 'sex') || ''),
      age: String(pick(raw, 'age') || ''),
      size: String(pick(raw, 'size') || ''),
      status: RA.normalizeStatus(pick(raw, 'status') || defaults.status),
      tagline: String(pick(raw, 'tagline') || ''),
      story: String(pick(raw, 'story') || ''),
      photo: RA.safeImg(pick(raw, 'photo')),
      photoAlt: String(raw.photoAlt || ''),
      profileUrl: RA.safeUrl(pick(raw, 'profileUrl')),
      coat: /^#[0-9a-f]{6}$/i.test(coat) ? coat : '',
      sprite: RA.safeImg(pick(raw, 'sprite')),
      bondedWith: String(pick(raw, 'bondedWith') || ''),
      health: String(pick(raw, 'health') || ''),
      goodWith: String(pick(raw, 'goodWith') || '')
    };
  };
  RA.normalizePets = function (list, defaults) {
    if (list && !Array.isArray(list)) list = list.pets || list.animals || list.data || [];
    const seen = {};
    return (list || []).map((p, i) => {
      const pet = RA.normalizePet(p, i, defaults);
      while (seen[pet.id]) pet.id += '-' + (i + 1);
      seen[pet.id] = 1;
      return pet;
    });
  };
  RA.petsFromText = function (text, filename) {
    text = String(text || '');
    if (/\.json$/i.test(filename || '') || /^\s*[\[{]/.test(text)) return RA.normalizePets(JSON.parse(text));
    return RA.normalizePets(RA.parseCSV(text));
  };

  /* A pet's sprite color: its own coat color, or a natural coat color picked from its name */
  RA.COATS = ['#e08a3c', '#a86b3c', '#6b4a33', '#3b3436', '#c8b8a2', '#d9b27a', '#8a8a94', '#efe6d6', '#b07a46', '#5a4636'];
  RA.petCoat = function (pet) {
    if (pet && /^#[0-9a-f]{6}$/i.test(pet.coat || '')) return pet.coat;
    let h = 0; String((pet && (pet.id || pet.name)) || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    return RA.COATS[h % RA.COATS.length];
  };

  /* ════════ Color and contrast (WCAG) ════════ */
  RA.hexToRgb = function (h) {
    h = String(h || '').trim().replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  };
  RA.rgbToHex = rgb => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  RA.luminance = function (hex) {
    const c = RA.hexToRgb(hex); if (!c) return 0;
    const l = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  };
  RA.contrast = function (a, b) {
    const x = RA.luminance(a), y = RA.luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  /* Black or white, whichever reads better on bg */
  RA.textOn = bg => {
    if (RA.contrast('#000000', bg) < RA.contrast('#ffffff', bg)) return '#ffffff';
    return RA.contrast('#111111', bg) >= 4.5 ? '#111111' : '#000000';
  };
  /* Nudge fg darker or lighter until it reaches the ratio against bg */
  RA.ensureContrast = function (fg, bg, ratio) {
    if (!RA.hexToRgb(fg)) return RA.textOn(bg);
    if (RA.contrast(fg, bg) >= ratio) return fg.toLowerCase();
    const towardDark = RA.luminance(bg) > 0.18;
    let c = RA.hexToRgb(fg);
    for (let i = 0; i < 40; i++) {
      c = c.map(v => towardDark ? v * 0.9 : v + (255 - v) * 0.12);
      const h = RA.rgbToHex(c);
      if (RA.contrast(h, bg) >= ratio) return h;
    }
    return RA.contrast('#000000', bg) >= RA.contrast('#ffffff', bg) ? '#000000' : '#ffffff';   // the most a color can do
  };
  /* Brand colors → a full, readable set of CSS variables */
  RA.brandVars = function (colors) {
    colors = colors || {};
    const ok = h => RA.hexToRgb(h) ? h : null;
    const primary = ok(colors.primary) || '#2f6fb3';
    const accent = ok(colors.accent) || '#f2b134';
    const bg = ok(colors.background) || '#14122b';
    const surface = ok(colors.surface) || '#fbf7ee';
    const text = RA.ensureContrast(ok(colors.text) || '#1b1b1b', surface, 7);
    return {
      '--ra-primary': primary,
      '--ra-on-primary': RA.textOn(primary),
      '--ra-accent': accent,
      '--ra-on-accent': RA.textOn(accent),
      '--ra-bg': bg,
      '--ra-on-bg': RA.textOn(bg),
      '--ra-surface': surface,
      '--ra-text': text,
      '--ra-muted': RA.ensureContrast('#55525f', surface, 4.5)
    };
  };
  /* A contrast report for the setup page */
  RA.brandReport = function (colors) {
    const v = RA.brandVars(colors), r = [];
    const pair = (label, fg, bg, need) => { const c = RA.contrast(fg, bg); r.push({ label, ratio: Math.round(c * 10) / 10, pass: c >= need, need }); };
    pair('Text on screens', v['--ra-text'], v['--ra-surface'], 4.5);
    pair('Text on the header bar', v['--ra-on-primary'], v['--ra-primary'], 4.5);
    pair('Text on highlight buttons', v['--ra-on-accent'], v['--ra-accent'], 4.5);
    pair('Text on the background', v['--ra-on-bg'], v['--ra-bg'], 4.5);
    pair('Focus ring on the background', v['--ra-accent'], v['--ra-bg'], 3);
    return r;
  };

  /* ════════ Seeded random (games and tests) ════════ */
  RA.rng = function (seed) {
    let s = (seed >>> 0) || 1;
    return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };

  /* Trait badges come only from words the rescue wrote in the pet's tagline or story, never guessed. */
  RA.TRAITS = [
    ['playful', '🎾', 'Playful'], ['cuddly', '🧸', 'Cuddly'], ['snuggly', '🧸', 'Snuggly'], ['loving', '💛', 'Loving'],
    ['gentle', '🕊', 'Gentle'], ['friendly', '👋', 'Friendly'], ['fun', '🎉', 'Fun'], ['quiet', '🤫', 'Quiet'],
    ['calm', '🌙', 'Calm'], ['smart', '💡', 'Smart'], ['sweet', '🍯', 'Sweet'], ['affectionate', '💞', 'Affectionate'],
    ['happy', '😊', 'Happy'], ['curious', '🔍', 'Curious'], ['shy', '🌱', 'Shy'], ['energetic', '⚡', 'Energetic'],
    ['goofy', '🤪', 'Goofy'], ['social', '🐾', 'Social'], ['independent', '🧭', 'Independent'], ['loyal', '🛡', 'Loyal']
  ];
  RA.traits = function (pet, max) {
    const t = ' ' + String(((pet && pet.tagline) || '') + ' ' + ((pet && pet.story) || '')).toLowerCase().replace(/[^a-z]+/g, ' ') + ' ';
    const out = [], seen = {};
    RA.TRAITS.forEach(([w, icon, label]) => {
      if (t.indexOf(' ' + w + ' ') < 0) return;
      const key = label === 'Snuggly' ? 'Cuddly' : label;          // cuddly and snuggly are one badge
      if (seen[key]) return; seen[key] = 1; out.push({ icon, label: key });
    });
    return out.slice(0, max || 4);
  };
  /* "1 month", "About 1½ years", "2 to 3 years", "Adult" → a life stage, or '' when the text doesn't say */
  RA.ageGroup = function (age, species) {
    const a = String(age || '').toLowerCase();
    const baby = species === 'cat' ? 'Kitten' : species === 'dog' ? 'Puppy' : 'Baby';
    if (/kitten|puppy|baby/.test(a)) return baby;
    if (/senior/.test(a)) return 'Senior';
    if (/adult/.test(a)) return 'Adult';
    if (/young/.test(a)) return 'Young';
    const m = a.replace('½', '.5').match(/(\d+(?:\.\d+)?)\s*(?:to\s*\d+(?:\.\d+)?\s*)?(week|month|year|yr|mo)/);
    if (!m) return '';
    let yrs = parseFloat(m[1]);
    if (/week/.test(m[2])) yrs /= 52; else if (/^mo/.test(m[2])) yrs /= 12;
    return yrs < 1 ? baby : yrs < 2 ? 'Young' : yrs >= 8 ? 'Senior' : 'Adult';
  };

  /* ── Sharing a pixel pet with Volta's Arcade ──
     Only where the rescue turned it on (its settings hold `share`, the arcade's address). What goes is the
     picture and the name of the look it started from: never the pet's name, the written description or anything
     else typed here. Volta approves each picture before anyone can see it (wp/mu-plugins/arcade-accounts/shared-pets.php).
     RA.shareActions(pet, portrait) returns a box with a Share button, or null where sharing is off. */
  RA.shareSite = function () {
    const u = RA.safeUrl(RA.rescue && RA.rescue.share);
    return /^https?:\/\//i.test(u || '') ? u.replace(/\/+$/, '') : '';
  };
  RA.sharePayload = portrait => {
    const out = { png: portrait.png };
    if (/^[a-z0-9-]{1,40}$/.test(portrait.starter || '')) out.starter = portrait.starter;
    return out;
  };
  RA.shareActions = function (pet, portrait) {
    const site = RA.shareSite();
    if (!site || !portrait || !/^data:image\/png;base64,/.test(portrait.png || '')) return null;
    const el = RA.el, box = el('div', { class: 'ra-share' });
    const open = el('button', { class: 'ra-btn', type: 'button', text: 'Share to Volta’s Arcade' });
    /* A panel under the button, not a dialog: in a tall frame on a rescue's page a dialog can open off the screen. */
    open.addEventListener('click', () => {
      const msg = el('div', { role: 'status' });
      const send = el('button', { class: 'ra-btn ra-btn-accent', type: 'button', text: 'Send my picture' });
      const close = el('button', { class: 'ra-btn', type: 'button', text: 'Not now' });
      const head = el('h4', { text: 'Share to Volta’s Arcade', tabindex: '-1', style: 'margin-top:0' });
      const panel = el('div', { class: 'ra-feedback', role: 'group', 'aria-label': 'Share to Volta’s Arcade' }, [
        head,
        el('p', { text: 'Your pixel pet can join the pets in Volta’s Arcade, where everyone can see it.' }),
        el('ul', {}, [
          el('li', { text: 'Only the pixel picture is sent. Your name isn’t, and neither is the pet’s.' }),
          el('li', { text: 'A person checks it first, so it won’t show right away.' }),
          portrait.starter ? null : el('li', { text: 'Share only pictures of pets, with no people in them.' })
        ]),
        msg, el('div', { class: 'ra-row' }, [send, close])
      ]);
      close.addEventListener('click', () => { panel.replaceWith(open); open.focus(); });
      send.addEventListener('click', async () => {
        send.disabled = true; msg.replaceChildren(el('p', { text: 'Sending…' }));
        let ok = false, why = 'That didn’t go through. Check your connection and try again.', page = '';
        try {
          const r = await fetch(site + '/index.php?rest_route=/arcade/v1/shared-pets', {
            method: 'POST', credentials: 'omit', referrerPolicy: 'origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(RA.sharePayload(portrait))
          });
          const j = await r.json();
          ok = r.ok && !!j.ok; page = j.page || '';
          if (!ok && j.message) why = j.message;
        } catch (e) { /* offline, or the arcade is down: the message above */ }
        if (!ok) { send.disabled = false; msg.replaceChildren(el('p', { text: '✗ ' + why })); send.focus(); return; }
        const done = el('p', { class: 'ra-feedback ra-feedback-good', role: 'status', tabindex: '-1' }, [el('strong', { text: '✓ Sent! ' }), 'It will show in Volta’s Arcade once it’s been checked. ',
          el('a', { href: page || site, target: '_blank', rel: 'noopener', text: 'See the shared pets (opens a new tab)' })]);
        panel.replaceWith(done); done.focus();
      });
      open.replaceWith(panel); head.focus();
    });
    box.append(open);
    return box;
  };

  /* Saved settings, scores and pets on this device */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  RA.LS = LS;

  /* ── Paw points: won by playing, kept on this device, traded for pictures of prizes on the site's own prize page.
     Off unless the rescue's links name that page (links.prizes). Nothing here can be bought or cashed in. ── */
  RA.points = () => Math.max(0, Math.floor(Number(LS.get('ra-points-v1', 0)) || 0));
  RA.earn = function (n, quiet) {
    const url = RA.rescue && RA.rescue.links && RA.rescue.links.prizes; n = Math.round(n);
    if (!url || !(n > 0)) return null;
    const all = RA.points() + n; if (!LS.set('ra-points-v1', all)) return null;
    if (quiet) { setTimeout(() => { RA.toast('★ +' + n + ' paw points'); RA.say('You won ' + n + ' paw points.'); }, 2300); return null; }   // after the game's own message
    return RA.el('p', { class: 'ra-points' }, [RA.el('strong', { text: 'You won ' + n + ' paw points!' }), ' You have ' + all + ' to spend. ', RA.el('a', { href: url, target: '_top', text: 'Pick a prize' })]);
  };

  /* ── Pixel portraits made in the Pet Pixel Builder (kept on this device) ── */
  RA.portraitKey = petId => (RA.isMine(petId) ? petId : RA.rescueId + ':' + petId);
  RA.getPortrait = petId => (LS.get('ra-portraits-v1', {}) || {})[RA.portraitKey(petId)] || null;
  RA.savePortrait = function (petId, data) {
    const all = LS.get('ra-portraits-v1', {}) || {};
    all[RA.portraitKey(petId)] = data;
    return LS.set('ra-portraits-v1', all);
  };
  /* ── A visitor's own pets ──
     Made in Pixel Studio and kept only on this device. They are never in RA.pets, so no list of adoptable
     animals can show them, and their ids (mine:…) are ones the arcade account doesn't take. */
  const MINE = 'ra-my-pets-v1';
  RA.isMine = id => /^mine:/.test(id || '');
  RA.myPets = function () {
    const l = LS.get(MINE, []);
    return (Array.isArray(l) ? l : []).filter(p => p && RA.isMine(p.id) && typeof p.name === 'string' && p.name).map(p => ({ id: p.id, name: p.name.slice(0, 24), species: p.species === 'cat' ? 'cat' : 'dog', status: 'mine', mine: true }));
  };
  /* Add one (no id) or change one. Sends back the pet, or null if there is no room or no name. */
  RA.saveMyPet = function (pet) {
    const name = String(pet.name || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (!name) return null;
    const list = RA.myPets().map(p => ({ id: p.id, name: p.name, species: p.species })), old = list.find(p => p.id === pet.id);
    const rec = old || { id: 'mine:' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36) };
    rec.name = name; rec.species = pet.species === 'cat' ? 'cat' : 'dog'; if (!old) list.push(rec);
    return LS.set(MINE, list) === false ? null : RA.myPets().find(p => p.id === rec.id) || null;
  };
  RA.removeMyPet = function (id) {
    LS.set(MINE, RA.myPets().filter(p => p.id !== id).map(p => ({ id: p.id, name: p.name, species: p.species })));
    const all = LS.get('ra-portraits-v1', {}) || {}; delete all[id]; LS.set('ra-portraits-v1', all);
  };

  if (typeof window === 'undefined' || typeof document === 'undefined') return RA;

  /* ════════════════ Browser only below ════════════════ */
  RA.$ = id => document.getElementById(id);
  /* Build elements without innerHTML, so pet text can never become code */
  RA.el = function (tag, attrs, kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v;
      else if (k === 'class') e.className = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'href') { const u = RA.safeUrl(v); if (u) e.setAttribute('href', u); }
      else if (k === 'src') { const u = RA.safeImg(v); if (u) e.setAttribute('src', u); }
      else e.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  };

  /* ── Which rescue ── */
  const params = new URLSearchParams(location.search);
  RA.params = params;
  RA.rescueId = (params.get('rescue') || LS.get('ra-rescue', '') || RA.DEFAULT_RESCUE).replace(/[^a-z0-9-]/gi, '').toLowerCase() || RA.DEFAULT_RESCUE;
  /* Inside the WordPress plugin, the rescue's settings and animals come from the site's own
     REST API: ?api=/wp-json/rescue-arcade/v1/ . Only a path on this same site is accepted. */
  RA.siteApi = (function () {
    const a = params.get('api');
    if (!a) return '';
    try {
      const u = new URL(a, location.href);
      if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return '';
      let p = u.pathname + u.search;          // keeps ?rest_route=… on sites without pretty permalinks
      if (!p.endsWith('/')) p += '/';
      return p;
    } catch (e) { return ''; }
  })();
  if (RA.siteApi && !params.get('rescue')) RA.rescueId = 'site';
  RA.link = function (page, extra) {
    const q = new URLSearchParams(extra || {}); q.set('rescue', RA.rescueId);
    if (RA.siteApi) q.set('api', RA.siteApi);
    if (params.get('embed')) q.set('embed', '1');
    return page + '?' + q.toString();
  };
  RA.rescueBase = () => 'rescues/' + RA.rescueId + '/';
  function resolveAsset(u) {
    u = RA.safeImg(u);
    if (!u || /^(https?:|data:)/i.test(u) || u.startsWith('/')) return u;
    return RA.rescueBase() + u;
  }
  RA.resolveAsset = resolveAsset;

  /* Shown when a rescue's files can't be read (for example when a page is opened
     straight from a folder instead of a web address). */
  RA.FALLBACK_RESCUE = {
    id: 'demo', name: 'Your Rescue', shortName: 'Rescue', arcadeTitle: 'Rescue Arcade',
    tagline: 'Play games, meet our animals, learn to care for pets.',
    colors: { primary: '#2f6fb3', accent: '#f2b134', background: '#14122b', surface: '#fbf7ee', text: '#1b1b1b' },
    links: {}, species: ['cat', 'dog']
  };
  RA.FALLBACK_PETS = [
    { id: 'pixel', name: 'Pixel', species: 'cat', sex: 'Female', age: '2 years', size: 'Small', status: 'adoptable', tagline: 'Curious, chatty and loves a sunny window.', coat: '#e08a3c' },
    { id: 'byte', name: 'Byte', species: 'dog', sex: 'Male', age: '4 years', size: 'Medium', status: 'adoptable', tagline: 'Gentle walker who leans in for ear scratches.', coat: '#8a5a33' },
    { id: 'chip', name: 'Chip', species: 'cat', sex: 'Male', age: '9 years', size: 'Medium', status: 'adopted', tagline: 'Senior gentleman who found his lap.', coat: '#6d6d74' }
  ];

  async function fetchText(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ' → ' + r.status);
    return r.text();
  }
  RA.loadRescue = async function () {
    if (RA._loaded) return RA._loaded;
    let cfg, pets, problem = '';
    if (RA.rescueId === 'local') {
      const local = LS.get('ra-local-rescue', null);
      cfg = (local && local.config) || RA.FALLBACK_RESCUE;
      pets = RA.normalizePets((local && local.pets) || []);
    } else {
      try {
        if (RA.siteApi) {
          cfg = JSON.parse(await fetchText(RA.siteApi + 'rescue'));
        } else {
          cfg = JSON.parse(await fetchText(RA.rescueBase() + 'rescue.json'));
          LS.set('ra-rescue', RA.rescueId);   // remember a rescue that loaded (never a setup preview or a site's own)
        }
      } catch (e) {
        problem = 'This rescue’s settings could not be loaded, so a sample rescue is showing.';
        cfg = RA.FALLBACK_RESCUE;
      }
      try {
        const src = cfg.pets || { source: 'json', url: 'pets.json' };
        if (cfg === RA.FALLBACK_RESCUE) pets = RA.normalizePets(RA.FALLBACK_PETS);
        else if (Array.isArray(src)) pets = RA.normalizePets(src);
        else {
          const text = await fetchText(resolveAsset(src.url || 'pets.json'));
          pets = src.source === 'csv' ? RA.normalizePets(RA.parseCSV(text)) : RA.normalizePets(JSON.parse(text));
        }
      } catch (e) {
        problem = problem || 'This rescue’s animal list could not be loaded, so sample animals are showing.';
        pets = RA.normalizePets(RA.FALLBACK_PETS);
      }
    }
    pets.forEach(p => { p.photo = resolveAsset(p.photo); p.sprite = resolveAsset(p.sprite); });
    RA.rescue = cfg; RA.pets = pets; RA.loadProblem = problem;
    RA._loaded = { rescue: cfg, pets, problem };
    return RA._loaded;
  };
  RA.adoptable = () => (RA.pets || []).filter(p => p.status !== 'adopted');
  RA.adopted = () => (RA.pets || []).filter(p => p.status === 'adopted');
  RA.statusLabel = s => s === 'adopted' ? 'Adopted' : s === 'pending' ? 'Adoption pending' : 'Adoptable';

  /* ── Brand: header, footer, colors, page title ── */
  RA.applyBrand = function (cfg) {
    const vars = RA.brandVars(cfg.colors);
    for (const k of Object.keys(vars)) document.documentElement.style.setProperty(k, vars[k]);
    const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.setAttribute('content', vars['--ra-primary']);
    const title = cfg.arcadeTitle || ((cfg.shortName || cfg.name || 'Rescue') + ' Arcade');
    RA.arcadeTitle = title;
    const pageTitle = document.body.getAttribute('data-page-title');
    const icon = RA.siteApi && RA.safeImg(cfg.icon), tab = document.querySelector('link[rel=icon]');   // the site's own icon on the tab
    if (icon && tab) { tab.href = icon; tab.removeAttribute('type'); }
    document.title = pageTitle ? pageTitle + ' · ' + title : title;
    const L = cfg.links || {};
    const head = RA.$('ra-head');
    if (head) {
      head.replaceChildren();
      head.className = 'ra-head';
      const initials = (cfg.shortName || cfg.name || 'R').split(/\s+/).filter(w => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'R';
      const logo = cfg.logo ? RA.el('img', { class: 'ra-logo', src: resolveAsset(cfg.logo), alt: cfg.logoAlt || ((cfg.name || 'Rescue') + ' logo') })
        : RA.el('span', { class: 'ra-badge', 'aria-hidden': 'true', text: initials });
      const acts = RA.el('nav', { class: 'ra-head-acts', 'aria-label': 'Rescue links' });
      if (L.adopt) acts.append(RA.el('a', { class: 'ra-btn ra-btn-accent ra-btn-sm', href: L.adopt, text: '🐾 Adopt' }));
      if (L.donate) acts.append(RA.el('a', { class: 'ra-btn ra-btn-sm', href: L.donate, text: '💛 Donate' }));
      acts.append(RA.el('button', { class: 'ra-btn ra-btn-sm', type: 'button', 'aria-haspopup': 'dialog', onclick: RA.openSettings, text: '⚙ Settings' }));
      head.append(RA.el('div', { class: 'ra-head-in' }, [
        RA.el('a', { class: 'ra-brand', href: RA.link('index.html') }, [
          logo,
          RA.el('span', { class: 'ra-brand-txt' }, [
            RA.el('span', { class: 'ra-sr', text: 'Arcade home: ' }),
            RA.el('h1', { text: title }),
            RA.el('span', { class: 'ra-rescue', text: [cfg.name, cfg.location].filter(Boolean).join(' · ') })
          ])
        ]),
        acts
      ]));
    }
    const foot = RA.$('ra-foot');
    if (foot) {
      foot.replaceChildren();
      foot.className = 'ra-foot';
      const links = RA.el('nav', { class: 'ra-foot-links', 'aria-label': 'More from the rescue' });
      [['website', 'Website'], ['adopt', 'Adopt'], ['apply', 'Adoption application'], ['foster', 'Foster'], ['donate', 'Donate'], ['petfinder', 'Petfinder'], ['wagtopia', 'Wagtopia']]
        .forEach(([k, label]) => { if (L[k]) links.append(RA.el('a', { href: L[k], text: label })); });
      if (L.email) links.append(RA.el('a', { href: 'mailto:' + L.email, text: L.email }));
      if (L.phone) links.append(RA.el('a', { href: 'tel:' + String(L.phone).replace(/[^0-9+]/g, ''), text: L.phone }));
      foot.append(
        RA.el('div', { text: (cfg.name || '') + (cfg.location ? ' · ' + cfg.location : '') }),
        links,
        RA.el('div', { class: 'ra-foot-small' }, (() => {
          const bits = [[RA.el('a', { href: RA.link('index.html'), text: 'Arcade home' })]];
          if (!RA.siteApi) bits.push([RA.el('a', { href: RA.link('setup.html'), text: 'Rescue setup' })]);
          // on Volta's own arcade, rescues can ask to be added (a WordPress page beside the games)
          if (!RA.siteApi && location.hostname === 'arcade.voltarae.com') bits.push([RA.el('a', { href: '/index.php?arcade=rescue', text: 'Add your rescue' })]);
          if (cfg.photoCredit) bits.push([String(cfg.photoCredit)]);
          if (cfg.credit !== false) bits.push(['Arcade by ', RA.el('a', { href: 'https://voltarae.com', text: 'Volta Rae' })]);
          return bits.flatMap((b, i) => i ? [' · '].concat(b) : b);
        })())
      );
    }
  };

  /* ── Settings ── */
  const SETTINGS_KEY = 'ra-settings-v1';
  const reduceDefault = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const moreContrast = !!(window.matchMedia && matchMedia('(prefers-contrast: more)').matches);
  RA.settings = Object.assign({
    motionOff: reduceDefault, highContrast: moreContrast, easyRead: false, bigText: false,
    sound: true, speed: 'normal', turnBased: false, narrate: false, showGrid: false
  }, LS.get(SETTINGS_KEY, {}));
  RA.applySettings = function () {
    const s = RA.settings, h = document.documentElement.classList;
    h.toggle('ra-motion-off', !!s.motionOff);
    h.toggle('ra-hc', !!s.highContrast);
    h.toggle('ra-easyread', !!s.easyRead);
    h.toggle('ra-big', !!s.bigText);
    document.dispatchEvent(new CustomEvent('ra-settings'));
  };
  RA.saveSettings = function () { LS.set(SETTINGS_KEY, RA.settings); RA.applySettings(); };
  RA.openSettings = function () {
    let d = RA.$('ra-settings');
    if (!d) {
      const s = RA.settings;
      const box = (key, label, hint) => RA.el('label', { class: 'ra-check' }, [
        RA.el('input', { type: 'checkbox', checked: !!s[key], onchange: e => { s[key] = e.target.checked; RA.saveSettings(); } }),
        RA.el('span', {}, [label, hint ? RA.el('span', { class: 'ra-muted', text: ' ' + hint }) : ''])
      ]);
      const speed = RA.el('select', { id: 'ra-set-speed', onchange: e => { s.speed = e.target.value; RA.saveSettings(); } },
        [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']].map(([v, t]) => RA.el('option', { value: v, selected: s.speed === v, text: t })));
      d = RA.el('dialog', { id: 'ra-settings', class: 'ra-dialog', 'aria-labelledby': 'ra-settings-h' }, [
        RA.el('div', { class: 'ra-dialog-head' }, [
          RA.el('h2', { id: 'ra-settings-h', text: 'Settings' }),
          RA.el('button', { class: 'ra-btn ra-btn-sm', type: 'button', onclick: () => d.close(), text: 'Close' })
        ]),
        RA.el('div', { class: 'ra-dialog-body' }, [
          RA.el('p', { class: 'ra-muted', text: 'These are saved on this device and work in every game.' }),
          box('motionOff', 'Reduce motion', '(no flashing, sliding or shaking)'),
          box('highContrast', 'High contrast colors'),
          box('easyRead', 'Easy-read headings', '(plain letters instead of the pixel font)'),
          box('bigText', 'Bigger text'),
          box('sound', 'Sound effects', '(every sound also shows on screen)'),
          RA.el('div', { class: 'ra-field' }, [RA.el('label', { for: 'ra-set-speed', text: 'Game speed' }), speed]),
          box('turnBased', 'Turn-by-turn maze', '(nothing moves until you move: play at your own pace)'),
          box('narrate', 'Describe each maze move out loud', '(for screen readers)'),
          box('showGrid', 'Letters on maze characters', '(Y for you, A for animal control, T for thief)')
        ])
      ]);
      d.addEventListener('close', () => { if (RA._settingsOpener) RA._settingsOpener.focus(); });
      document.body.append(d);
    }
    RA._settingsOpener = document.activeElement;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  };

  /* ── Announcements ── */
  RA.say = function (msg, assertive) {
    let l = RA.$(assertive ? 'ra-alert' : 'ra-live');
    if (!l) {
      l = RA.el('div', { id: assertive ? 'ra-alert' : 'ra-live', class: 'ra-sr', role: assertive ? 'alert' : 'status', 'aria-live': assertive ? 'assertive' : 'polite', 'aria-atomic': 'true' });
      document.body.append(l);
    }
    l.textContent = '';
    setTimeout(() => { l.textContent = msg; }, 60);
  };
  RA.toast = function (msg, ms) {
    let t = RA.$('ra-toast');
    if (!t) { t = RA.el('div', { id: 'ra-toast', class: 'ra-toast', 'aria-hidden': 'true' }); document.body.append(t); }
    t.textContent = msg; t.hidden = false;
    clearTimeout(RA._toastT); RA._toastT = setTimeout(() => { t.hidden = true; }, ms || 2200);
  };

  /* ── Sound: tiny chip-tune beeps ── */
  let actx = null;
  RA.beep = function (kind) {
    if (!RA.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = { treat: [880, .05], toy: [660, .08, 990, .08], hurt: [220, .18, 160, .22], steal: [520, .08, 390, .08, 260, .14], power: [523, .07, 659, .07, 784, .1], win: [523, .1, 659, .1, 784, .1, 1046, .2], right: [784, .08, 1046, .12], wrong: [300, .2], flip: [600, .04] }[kind] || [440, .06];
      let t = actx.currentTime;
      for (let i = 0; i < notes.length; i += 2) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.value = notes[i];
        g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + notes[i + 1]);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + notes[i + 1]);
        t += notes[i + 1];
      }
    } catch (e) { /* no audio: fine */ }
  };

  /* ── High scores (per rescue, per game, on this device) ── */
  RA.scores = function (game) { return LS.get('ra-scores-' + RA.rescueId + '-' + game, []); };
  RA.addScore = function (game, initials, score, extra) {
    const list = RA.scores(game);
    list.push(Object.assign({ ini: String(initials || '???').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || '???', score: Math.round(score) || 0, at: Date.now() }, extra || {}));
    list.sort((a, b) => b.score - a.score);
    LS.set('ra-scores-' + RA.rescueId + '-' + game, list.slice(0, 10));
    return list.slice(0, 10);
  };
  RA.isHighScore = (game, score) => { const l = RA.scores(game); return score > 0 && (l.length < 10 || score > l[l.length - 1].score); };
  RA.scoreList = function (game) {
    const l = RA.scores(game);
    if (!l.length) return RA.el('p', { class: 'ra-muted', text: 'No high scores yet on this device.' });
    return RA.el('ol', { class: 'ra-scores' }, l.map(s => RA.el('li', { text: s.ini + ' · ' + s.score + (s.pet ? ' · as ' + s.pet : '') })));
  };

  /* ── Arcade accounts (arcade.voltarae.com): save the score to the player's account and show the arcade board.
     Needs ../shared/player.js; without it (GitHub Pages, the rescue plugin) this gives null and nothing changes. ── */
  RA.online = function (game, score, extra) {
    const AP = typeof self !== 'undefined' && self.ArcadePlayer;
    if (!AP || RA.rescueId === 'local' || RA.rescueId === 'site') return null;
    const m = /^(quiz|whoswho)-(.+)$/.exec(game);
    const id = game === 'rescue-run' ? 'pets-rescue-run' : m ? 'pets-' + m[1] : null;
    if (!id) return null;
    return AP.scoreBox(id, RA.rescueId + (m ? ':' + m[2] : ''), Math.round(score) || 0, extra);
  };

  /* The "Your own pets" part of a game's pet list: their buttons, and a way to make one */
  RA.myPetsBox = function (buttons) {
    const el = RA.el;
    return el('section', { class: 'ra-mine', 'aria-labelledby': 'ra-mine-h' }, [
      el('h4', { id: 'ra-mine-h', text: 'Your own pets' }),
      buttons.length ? el('ul', { class: 'ra-pets' }, buttons.map(b => el('li', {}, [b]))) : el('p', { text: 'Make a pixel portrait of your own pet, then play as them here.' }),
      el('p', {}, [el('a', { class: 'ra-btn', href: RA.link('builder.html', { pet: 'mine' }), text: buttons.length ? 'Make another portrait' : 'Make my pet' })])
    ]);
  };
  /* Best picture for a pet: saved portrait > sprite file from the rescue > nothing */
  RA.petPixel = function (pet) {
    const p = RA.getPortrait(pet.id);
    if (p && p.png) return { src: p.png, alt: p.alt || ('Pixel portrait of ' + pet.name) };
    if (pet.sprite) return { src: pet.sprite, alt: 'Pixel portrait of ' + pet.name };
    return null;
  };
  /* The same picture as a loaded image, for drawing on a canvas. Calls back only if there is one. */
  RA.portrait = function (pet, done) {
    const pix = pet && pet.id && RA.petPixel(pet); if (!pix) return;
    const im = new Image(); im.onload = () => done(im); im.src = pix.src;
  };

  /* ════════ Playing full size ════════
     While a game is being played it fills the window and nothing around it can move: no page scroll, no
     text highlighting, no double-tap zoom. In a frame on a rescue's page, frame.js there makes the frame
     fill the window too. The bar on top always has the way out: a button for touch, and the same button
     (or Escape) for the keyboard.
       RA.play.enter({ title, ask, leave })
         ask    called when the player wants out. Return true if the game is showing its own question.
         leave  called once the game is no longer full size, to put the start screen back. */
  RA.play = (function () {
    const play = { on: false };
    let opts = {}, bar = null, state = false;
    const framed = !!params.get('embed') && window.parent !== window;
    const tell = on => { if (framed) try { window.parent.postMessage({ type: 'volta-arcade-play', on }, location.origin); } catch (e) { /* not our site */ } };
    function build() {
      bar = RA.el('div', { id: 'ra-bar', class: 'ra-bar-top', role: 'region', 'aria-label': 'Game controls' }, [
        RA.el('button', { class: 'ra-btn ra-btn-sm ra-exit', type: 'button', id: 'ra-exit', onclick: () => play.ask() }, [RA.el('span', { 'aria-hidden': 'true', text: '✕ ' }), 'Exit game']),
        RA.el('span', { class: 'ra-bar-title', id: 'ra-bar-title', 'aria-hidden': 'true' }),
        RA.el('button', { class: 'ra-btn ra-btn-sm', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'Settings', onclick: RA.openSettings }, [RA.el('span', { 'aria-hidden': 'true', text: '⚙' })])
      ]);
      document.body.prepend(bar);
    }
    play.enter = function (o) {
      opts = o || {};
      if (!bar) build();
      RA.$('ra-bar-title').textContent = opts.title || document.body.getAttribute('data-page-title') || '';
      if (play.on) return;
      play.on = true; bar.hidden = false;
      document.documentElement.classList.add('ra-playing');
      const m = RA.$('main'); if (m) m.scrollTop = 0;
      tell(true);
      // the phone's Back button leaves the game, not the site (in a frame, the page around it does this)
      if (!framed) try { history.pushState({ raPlay: 1 }, ''); state = true; } catch (e) { /* file: pages */ }
    };
    play.exit = function () {
      if (!play.on) return;
      play.on = false; bar.hidden = true;
      document.documentElement.classList.remove('ra-playing');
      tell(false);
      if (state) { state = false; if (history.state && history.state.raPlay) history.back(); }
      if (RA._sendHeight) RA._sendHeight(true);
      const done = opts.leave; opts = {};
      if (done) done();
    };
    play.ask = function () { if (play.on && !(opts.ask && opts.ask())) play.exit(); };
    window.addEventListener('popstate', () => { if (play.on && state) { state = false; play.exit(); } });
    window.addEventListener('message', e => {
      if (!framed || e.source !== window.parent || e.origin !== location.origin || !e.data) return;
      if (e.data.type === 'volta-arcade-exit') play.exit();
      // filling the window can drop the keyboard focus: put it back where the game had it
      if (e.data.type === 'volta-arcade-locked' && play.on) { window.focus(); if (focus && focus.isConnected && document.activeElement !== focus) focus.focus({ preventScroll: true }); }
    });
    let focus = null;
    document.addEventListener('focusin', e => { focus = e.target; });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !play.on || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      e.preventDefault(); play.ask();
    });
    return play;
  })();
  /* "Leave this game?" for games that would lose a score. */
  RA.askLeave = function (text) {
    const back = document.activeElement;
    const d = RA.el('dialog', { class: 'ra-dialog', 'aria-labelledby': 'ra-leave-h' }, [
      RA.el('div', { class: 'ra-dialog-head' }, [RA.el('h2', { id: 'ra-leave-h', text: 'Leave this game?' })]),
      RA.el('div', { class: 'ra-dialog-body' }, [RA.el('p', { text }), RA.el('div', { class: 'ra-row' }, [
        RA.el('button', { class: 'ra-btn ra-btn-primary', type: 'button', onclick: () => d.close(), text: '▶ Keep playing' }),
        RA.el('button', { class: 'ra-btn', type: 'button', onclick: () => { d.returnValue = 'leave'; d.close('leave'); }, text: '✕ Leave' })])])
    ]);
    d.addEventListener('close', () => { const go = d.returnValue === 'leave'; d.remove(); if (go) RA.play.exit(); else if (back && back.focus) back.focus({ preventScroll: true }); });
    document.body.append(d); d.showModal();
    return true;
  };
  /* A button that opens a page full size, for games that start as soon as the page opens */
  RA.playButton = o => RA.el('button', { class: 'ra-btn ra-btn-accent ra-fullsize', type: 'button', onclick: e => {
    const b = e.currentTarget; RA.play.enter(Object.assign({}, o, { leave: () => { if (o && o.leave) o.leave(); b.focus({ preventScroll: true }); } }));
    const f = o && o.focus && RA.$(o.focus); (f || RA.$('ra-exit')).focus({ preventScroll: true });
  } }, [RA.el('span', { 'aria-hidden': 'true', text: '⛶ ' }), 'Play full size']);

  /* ════════ Pet cards (collectible trading cards) ════════ */
  /* Cards the player has collected, per rescue, on this device */
  RA.collected = () => (LS.get('ra-collected-v1', {}) || {})[RA.rescueId] || [];
  RA.collect = function (petId) {
    const all = LS.get('ra-collected-v1', {}) || {}, list = all[RA.rescueId] || [];
    if (list.includes(petId)) return false;
    list.push(petId); all[RA.rescueId] = list; LS.set('ra-collected-v1', all);
    RA.earn(10, true);
    return true;
  };

  /* A pet's picture for a card: the real photo, or its pixel portrait, or a drawn sprite */
  RA.petArt = function (pet, opts) {
    opts = opts || {};
    const pix = RA.petPixel(pet);
    if (opts.pixel && pix) return RA.el('img', { class: 'ra-pcard-pixel', src: pix.src, alt: pix.alt });
    if (!opts.pixel && pet.photo) return RA.el('img', { class: 'ra-pcard-photo', src: pet.photo, alt: pet.photoAlt || ('Photo of ' + pet.name), loading: 'lazy' });
    if (pix) return RA.el('img', { class: 'ra-pcard-pixel', src: pix.src, alt: pix.alt });
    if (typeof SP !== 'undefined') {
      const c = SP.canvas(pet.species === 'cat' ? 'cat' : 'dog', 8, { coat: RA.petCoat(pet) });
      c.className = 'ra-pcard-pixel'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Pixel drawing of ' + pet.name);
      return c;
    }
    return RA.el('span', { class: 'ra-pcard-pixel', text: '🐾' });
  };

  /* The trading card. opts: { pixel, number, total, heading ('h2'|'h3'), hidden (a face-down card) } */
  RA.petCard = function (pet, opts) {
    opts = opts || {};
    const el = RA.el, shiny = pet.status === 'adopted';
    const card = el('article', { class: 'ra-pcard' + (shiny ? ' ra-pcard-shiny' : '') + (pet.species === 'cat' ? ' ra-pcard-cat' : ''), 'aria-label': pet.name + (shiny ? ', Happy Tails card' : ', pet card') });
    const stage = RA.ageGroup(pet.age, pet.species);
    const type = [pet.species === 'cat' ? 'Cat' : pet.species === 'dog' ? 'Dog' : '', pet.sex, stage].filter(Boolean).join(' · ');
    const facts = [['Age', pet.age], ['Size', pet.size], ['Breed', pet.breed], ['Good with', pet.goodWith], ['Bonded with', pet.bondedWith], ['Health', pet.health]].filter(f => f[1]);
    const tr = RA.traits(pet);
    card.append(
      el('div', { class: 'ra-pcard-top' }, [
        el(opts.heading || 'h3', { class: 'ra-pcard-name', text: pet.name }),
        el('span', { class: 'ra-tag ra-tag-' + pet.status, text: shiny ? '★ Happy Tail' : RA.statusLabel(pet.status) })
      ]),
      el('div', { class: 'ra-pcard-art' }, [RA.petArt(pet, opts)]),
      type ? el('p', { class: 'ra-pcard-type', text: type }) : null,
      tr.length ? el('ul', { class: 'ra-pcard-traits', 'aria-label': 'Traits' }, tr.map(t => el('li', {}, [el('span', { 'aria-hidden': 'true', text: t.icon + ' ' }), t.label]))) : null,
      pet.tagline ? el('p', { class: 'ra-pcard-line', text: pet.tagline }) : null,
      facts.length ? el('dl', { class: 'ra-pcard-facts' }, facts.flatMap(f => [el('dt', { text: f[0] }), el('dd', { text: f[1] })])) : null,
      opts.number ? el('p', { class: 'ra-pcard-no', text: 'No. ' + opts.number + (opts.total ? ' of ' + opts.total : '') }) : null
    );
    return card;
  };

  /* "Meet" dialog: the card plus ways to help this pet. Returns focus to the opener when closed. */
  RA.meet = function (pet) {
    const el = RA.el, L = (RA.rescue && RA.rescue.links) || {}, opener = document.activeElement;
    let d = RA.$('ra-meet'); if (d) d.remove();
    const adoptable = pet.status !== 'adopted';
    const acts = el('div', { class: 'ra-row ra-meet-acts' }, [
      pet.profileUrl ? el('a', { class: 'ra-btn ra-btn-accent', href: pet.profileUrl, text: (adoptable ? 'Meet ' : 'Read about ') + pet.name }) : null,
      adoptable && L.apply ? el('a', { class: 'ra-btn', href: L.apply, text: 'Apply to adopt' }) : null,
      adoptable ? el('a', { class: 'ra-btn', href: RA.link('maze.html', { pet: pet.id }), text: '🏃 Play as ' + pet.name }) : null,
      adoptable ? el('a', { class: 'ra-btn', href: RA.link('foster.html', { pet: pet.id }), text: '🏠 Foster ' + pet.name }) : null
    ]);
    d = el('dialog', { id: 'ra-meet', class: 'ra-dialog ra-meet', 'aria-labelledby': 'ra-meet-h' }, [
      el('div', { class: 'ra-dialog-head' }, [
        el('h2', { id: 'ra-meet-h', text: 'Meet ' + pet.name }),
        el('button', { class: 'ra-btn ra-btn-sm', type: 'button', onclick: () => d.close(), text: 'Close' })
      ]),
      el('div', { class: 'ra-dialog-body' }, [RA.petCard(pet, {}), acts])
    ]);
    d.addEventListener('close', () => { d.remove(); if (opener && opener.focus) opener.focus(); });
    document.body.append(d);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return d;
  };

  /* ── Start a page: settings, brand, then the page's own code ── */
  RA.start = async function (pageMain) {
    RA.applySettings();
    if (!RA.$('ra-skip')) document.body.prepend(RA.el('a', { id: 'ra-skip', class: 'ra-skip', href: '#main', text: 'Skip to game' }));
    const data = await RA.loadRescue();
    RA.applyBrand(data.rescue);
    if (RA.rescueId === 'local') {
      const m = RA.$('main');
      if (m) m.prepend(RA.el('p', { class: 'ra-screen', role: 'note' }, [RA.el('strong', { text: 'Preview: ' }), 'these are unsaved settings from Rescue Setup on this device. ', RA.el('a', { href: 'setup.html?rescue=local', text: 'Back to setup' })]));
    }
    if (data.problem) {
      const m = RA.$('main');
      if (m) m.prepend(RA.el('p', { class: 'ra-screen', role: 'note', text: data.problem }));
    }
    if (pageMain) await pageMain(data);
    RA.reportHeight();
  };

  /* Inside the WordPress plugin the arcade sits in a frame on the rescue's page.
     Tell that page how tall the arcade is, so the frame grows with it (same site only). */
  RA.reportHeight = function () {
    if (!params.get('embed') || window.parent === window || RA._heightOn) return;
    RA._heightOn = true;
    document.documentElement.classList.add('ra-embed');   // no full-window height, so the frame can't keep growing
    // Links that leave the arcade (the rescue's own pages, sources, donate) open in the whole window, not the frame.
    const appDir = location.pathname.replace(/[^/]*$/, '');
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target || a.hasAttribute('download')) return;
      let u; try { u = new URL(a.href, location.href); } catch (err) { return; }
      if (!/^https?:$/.test(u.protocol)) return;
      if (u.origin !== location.origin || !u.pathname.startsWith(appDir)) a.target = '_top';
    }, true);
    let last = 0;
    const send = force => {
      if (RA.play.on) return;                          // the frame fills the window while a game is on
      if (force === true) last = 0;
      const h = Math.ceil(document.documentElement.scrollHeight);
      if (Math.abs(h - last) < 2) return;
      last = h;
      try { window.parent.postMessage({ type: 'volta-arcade-height', height: h }, location.origin); } catch (e) { /* not our site */ }
    };
    send();
    RA._sendHeight = send;
    if (window.ResizeObserver) new ResizeObserver(() => send()).observe(document.body);
    else window.addEventListener('resize', send);
  };
  return RA;
});
