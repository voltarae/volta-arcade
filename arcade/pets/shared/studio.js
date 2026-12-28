/* Rescue Arcade — the "Make it yours" editor of Pixel Studio: start from a ready-made animal, a photo that
   was turned into pixels, or a saved portrait, then change the colors, dress them up and draw.
   Studio.model holds the picture and has no page parts, so it also runs in the tests (node). */
(function (root) {
  const PX = root.PX || (typeof require === 'function' ? require('./pixel.js') : null);
  const ERASED = 1;   // a painted pixel is 0xAARRGGBB with full alpha, 0 = nothing painted, 1 = erased
  const pack = c => ((255 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]) >>> 0;
  const unpack = v => [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

  /* ── The picture ── */
  const model = {
    /* base: image. parts: part number per pixel (0 = never recolored). names, from: by part number - 1 */
    make: o => ({ size: o.base.width, base: o.base, parts: o.parts, names: o.names, from: [null].concat(o.from), to: {}, extras: {}, paint: new Uint32Array(o.base.width * o.base.width), starter: o.starter || '', species: o.species || '', label: o.label || '', spots: o.spots || { top: 0.28, eye: 0.49, neck: 0.49 } }),
    /* A picture with no known parts: group its colors, so that each group can be recolored */
    grouped: function (img, extra) {
      const colors = PX.medianCut(img, 8), idx = PX.mapToPalette(img, colors, false), n = PX.counts(idx, colors.length);
      const keep = colors.map((c, i) => i).filter(i => n[i]).sort((a, b) => n[b] - n[a]), at = {};
      keep.forEach((i, k) => { at[i] = k + 1; });
      return model.make(Object.assign({ base: img, parts: Uint8Array.from(idx, i => (i < 0 ? 0 : at[i])), names: keep.map((i, k) => 'Color ' + (k + 1)), from: keep.map(i => colors[i].map(Math.round)) }, extra || {}));
    },
    /* wear: { id: { img, at, color } }, the pictures of the things to wear at this size */
    flatten: function (doc, wear) {
      const s = doc.size, out = PX.recolor(doc.base, doc.parts, doc.from, doc.to), d = out.data;
      Object.keys(doc.extras).forEach(id => {
        const w = wear && wear[id], e = doc.extras[id]; if (!w) return;
        const o = model.place(doc, w.at, e), t = e.color ? PX.tint(w.img, w.color, e.color) : w.img;
        for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
          const k = (y * s + x) * 4; if (t.data[k + 3] < 128) continue;
          const X = x + o[0], Y = y + o[1]; if (X < 0 || Y < 0 || X >= s || Y >= s) continue;
          const j = (Y * s + X) * 4; d[j] = t.data[k]; d[j + 1] = t.data[k + 1]; d[j + 2] = t.data[k + 2]; d[j + 3] = 255;
        }
      });
      for (let p = 0; p < doc.paint.length; p++) {
        const v = doc.paint[p]; if (!v) continue; const k = p * 4;
        if (v === ERASED) { d[k] = d[k + 1] = d[k + 2] = d[k + 3] = 0; continue; }
        const c = unpack(v); d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
      }
      return out;
    },
    /* Things to wear are painted for a head in the middle of the square; move them to where this head is */
    place: function (doc, at, e) {
      const home = { top: 0.28, eye: 0.49, neck: 0.49 }[at];
      return [Math.round(e.dx * doc.size), Math.round((doc.spots[at] - home + e.dy) * doc.size)];
    },
    /* Paint a square brush. color: [r, g, b], or null to erase. mirror: the other side too */
    dab: function (doc, x, y, brush, color, mirror) {
      const s = doc.size, v = color ? pack(color) : ERASED, off = Math.floor((brush - 1) / 2);
      for (let j = 0; j < brush; j++) for (let i = 0; i < brush; i++) {
        const X = x - off + i, Y = y - off + j; if (X < 0 || Y < 0 || X >= s || Y >= s) continue;
        doc.paint[Y * s + X] = v; if (mirror) doc.paint[Y * s + s - 1 - X] = v;
      }
    },
    line: function (doc, x0, y0, x1, y1, brush, color, mirror) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) model.dab(doc, Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), brush, color, mirror);
    },
    fill: function (doc, flat, x, y, color, mirror) {
      const s = doc.size, v = pack(color);
      PX.area(flat, x, y).forEach(p => { doc.paint[p] = v; });
      if (mirror) PX.area(flat, s - 1 - x, y).forEach(p => { doc.paint[p] = v; });
    },
    snap: doc => ({ size: doc.size, to: Object.assign({}, doc.to), extras: JSON.parse(JSON.stringify(doc.extras)), paint: doc.paint.slice() }),
    restore: function (doc, s) { doc.to = Object.assign({}, s.to); doc.extras = JSON.parse(JSON.stringify(s.extras)); doc.paint = s.paint.slice(); },
    /* Carry the changes over to the same animal at another size */
    carry: function (from, to) {
      model.restore(to, model.snap(from)); to.paint = PX.scaleLayer(from.paint, from.size, to.size); return to;
    },
    describe: function (doc, extras, name) {
      const list = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
      const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
      const small = w => (/^(German|Dalmatian|Chihuahua|Doberman)/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1));
      const changed = Object.keys(doc.to).map(n => PX.colorName(doc.to[n]) + ' ' + String(doc.names[n - 1]).replace(/\s*\d+$/, '').toLowerCase());
      let t;
      if (doc.label) {
        const coat = Object.keys(doc.to).some(n => /^(fur|markings|light|tan)/i.test(doc.names[n - 1]));
        t = coat ? 'a ' + doc.species : an(small(doc.label));
        if (changed.length) t += ' with ' + list(changed);
      } else { const c = PX.mapToPalette(doc.base, PX.medianCut(doc.base, 8), false); t = PX.describe(c, PX.medianCut(doc.base, 8), doc.size, doc.size); t = t.replace(/ in \d+ colors/, '').replace(/^\d+ by \d+ pixel portrait, /, 'a pet, '); }
      const on = extras.filter(e => doc.extras[e.id]).map(e => {
        const w = (doc.extras[e.id].color ? PX.colorName(doc.extras[e.id].color) + ' ' : '') + e.name.toLowerCase(); return /glasses$/.test(w) ? w : an(w);
      });
      if (on.length) t += ', wearing ' + list(on);
      if (doc.paint.some(v => v)) t += ', with hand-drawn touches';
      return 'Pixel portrait of ' + (name ? name + ': ' : '') + t + '.';
    }
  };

  /* ── The page ── */
  function Studio(page) {
    const RA = root.RA, S = root.STARTERS, el = RA.el, $ = RA.$;
    const FUR = ['#f7f2ea', '#e8d3ae', '#d9a566', '#e08a35', '#a8501c', '#7a4a2a', '#4a2c1c', '#c4cad8', '#8c93a8', '#565d75', '#352c48', '#1b1230'];
    const BRIGHT = ['#d8323c', '#ff7a3c', '#ffc83a', '#8fc24a', '#1f8a5b', '#5fd0ff', '#2f6fd0', '#1f3a8a', '#7a4fe0', '#c062f0', '#ff5fa2', '#ffb3d1'];
    const PART = { fur: 'Fur', markings: 'Markings', markings2: 'More markings', tan: 'Tan patches', light: 'Light fur', eyes: 'Eyes', nose: 'Nose', collar: 'Collar' };
    const TOOLS = { pencil: 'Pencil', fill: 'Fill', erase: 'Eraser', pick: 'Copy a color', pan: 'Move the view' };
    const art = $('pb-art'), aim = $('pb-aim'), pixels = document.createElement('canvas');
    let doc = null, wear = {}, flat = null, undo = [], redo = [], tab = 'color', part = 1, worn = '', pen = 'pencil', ink = [216, 50, 60];
    let zoom = 1, view = [0, 0], cur = [0, 0], showCur = false, altEdited = false, res = 128, job = 0;

    /* ── Loading pictures ── */
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('picture')); i.src = src; });
    function read(img, w, h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
      x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h);
    }
    const crop = (img, x0, w) => { const o = PX.make(w, img.height); for (let y = 0; y < img.height; y++) o.data.set(img.data.subarray((y * img.width + x0) * 4, (y * img.width + x0 + w) * 4), y * w * 4); return o; };
    async function starterDoc(look, size) {
      const both = read(await load(S.url(look.id, size)), size * 2, size), map = crop(both, size, size), parts = new Uint8Array(size * size);
      for (let p = 0; p < parts.length; p++) parts[p] = Math.round(map.data[p * 4] / 25);
      return model.make({ base: crop(both, 0, size), parts, names: look.parts.map(p => PART[p[0]] || p[0]), from: look.parts.map(p => PX.hexToRgb(p[1])), starter: look.id, species: look.species, label: look.name, spots: { top: look.top, eye: look.eye, neck: look.neck } });
    }
    async function loadWear(id, size) {   // only the two sizes are painted; smaller pictures shrink the 64 one
      const e = S.extras.find(x => x.id === id), from = size > 64 ? 128 : 64;
      return { img: read(await load(S.url('x-' + id, from)), size, size), at: e.at, color: PX.hexToRgb(e.color) };
    }
    async function wearAll(d) { const w = {}; await Promise.all(Object.keys(d.extras).map(async id => { w[id] = await loadWear(id, d.size); })); return w; }

    function open(d, w) { doc = d; wear = w || {}; undo = []; redo = []; part = 1 + d.names.findIndex(n => n); worn = ''; tab = 'color'; altEdited = false; zoom = 1; view = [0, 0]; cur = [d.size >> 1, d.size >> 1]; showCur = false; $('pb-saved').replaceChildren(); }
    async function begin(look) {
      const mine = ++job;
      try { const d = await starterDoc(look, res); if (mine !== job) return; open(d); if (own()) $('pb-kind').value = doc.species; page.go(3, look.name + ' is ready. Change the colors, dress them up, or draw.'); }
      catch (e) { if (mine === job) RA.say('That picture didn’t load. Check your connection and try again.', true); }
    }
    async function reopen(pet, rec) {
      const mine = ++job;
      try {
        const img = await load(rec.png), size = Math.min(128, img.naturalWidth), look = S.looks.find(l => l.id === rec.starter);
        if (mine !== job) return;
        open(model.grouped(read(img, size, size), { starter: rec.starter || '', spots: look ? { top: look.top, eye: look.eye, neck: look.neck } : null }));
        petList(pet.id); setPet(); $('pb-alt').value = rec.alt || autoAlt(); altEdited = !!rec.alt;
        page.go(3, 'Here is ' + pet.name + ' again. Keep changing the picture.');
      } catch (e) { if (mine === job) RA.say('That picture didn’t load.', true); }
    }

    /* ── Drawing the picture on the page ── */
    const span = () => doc.size / zoom;
    function clampView() { const m = doc.size - span(); view = view.map(v => Math.max(0, Math.min(m, Math.round(v)))); }
    function draw() {
      flat = model.flatten(doc, wear);
      pixels.width = pixels.height = doc.size; pixels.getContext('2d').putImageData(new ImageData(flat.data, doc.size, doc.size), 0, 0);
      paintView();
      $('pb-back1').disabled = !undo.length; $('pb-fwd1').disabled = !redo.length;
      if (!altEdited) $('pb-alt').value = autoAlt();
      art.setAttribute('aria-label', (tab === 'draw' ? 'Drawing area. ' : tab === 'wear' ? 'Dress up area. ' : '') + $('pb-alt').value);
    }
    function paintView() {
      clampView(); const x = art.getContext('2d'); x.clearRect(0, 0, 512, 512); x.imageSmoothingEnabled = false;
      x.drawImage(pixels, view[0], view[1], span(), span(), 0, 0, 512, 512);
      $('pb-zoomed').textContent = zoom + '×'; $('pb-out1').disabled = zoom === 1; $('pb-in1').disabled = zoom === 8;
      paintAim();
    }
    function paintAim() {
      const x = aim.getContext('2d'), k = 512 / span(); x.clearRect(0, 0, 512, 512); if (!doc) return;
      const box = (px, py, n) => { x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeRect((px - view[0]) * k, (py - view[1]) * k, n * k, n * k); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.strokeRect((px - view[0]) * k, (py - view[1]) * k, n * k, n * k); };
      if (tab === 'draw' && $('pb-mirror').checked) { x.setLineDash([10, 8]); x.lineWidth = 3; x.strokeStyle = '#c2255c'; x.beginPath(); const m = (doc.size / 2 - view[0]) * k; x.moveTo(m, 0); x.lineTo(m, 512); x.stroke(); x.setLineDash([]); }
      if (tab === 'draw' && showCur && pen !== 'pan') { const n = pen === 'pencil' || pen === 'erase' ? size() : 1, off = Math.floor((n - 1) / 2); box(cur[0] - off, cur[1] - off, n); }
    }
    function setZoom(z, at) {
      z = Math.max(1, Math.min(8, z)); if (z === zoom) return;
      const c = at || (showCur ? cur : [view[0] + span() / 2, view[1] + span() / 2]); zoom = z; view = [c[0] - span() / 2, c[1] - span() / 2]; paintView(); RA.say('Zoom ' + zoom + ' times.');
    }
    const size = () => +$('pb-pen-size').value;

    /* ── Undo ── */
    function keep() { undo.push(model.snap(doc)); if (undo.length > 40) undo.shift(); redo = []; $('pb-saved').replaceChildren(); }
    async function step(from, to, word) {
      if (!from.length) return RA.say('Nothing to ' + word + '.');
      to.push(model.snap(doc)); model.restore(doc, from.pop());
      const missing = Object.keys(doc.extras).filter(id => !wear[id]); for (const id of missing) wear[id] = await loadWear(id, doc.size);
      if (worn && !doc.extras[worn]) worn = '';
      draw(); panel(); RA.say(word === 'undo' ? 'Undone.' : 'Done again.');
    }

    /* ── Radio groups move with the arrow keys ── */
    function radios(box, sel, pick) {
      const all = () => [...box.querySelectorAll(sel)];
      box.addEventListener('click', e => { const b = e.target.closest(sel); if (b && box.contains(b)) pick(b); });
      box.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], l = all(), i = l.indexOf(document.activeElement); if (!d || i < 0) return;
        e.preventDefault(); const b = l[(i + d + l.length) % l.length]; b.focus(); pick(b);
      });
    }
    function check(box, sel, on) {   // one tab stop per group
      const l = [...box.querySelectorAll(sel)], hit = l.find(on);
      l.forEach((b, i) => { b.setAttribute('aria-checked', b === hit ? 'true' : 'false'); b.tabIndex = b === hit || (!hit && !i) ? 0 : -1; });
    }

    /* ── A grid of colors, and any color at all ── */
    function colorBox(box, title, set) {
      const id = box.id + '-h', any = el('input', { type: 'color', id: box.id + '-any' }), grid = el('div', { class: 'pb-colors', role: 'radiogroup', 'aria-labelledby': id });
      const names = {};
      FUR.concat(BRIGHT).forEach(h => {
        let n = PX.colorName(PX.hexToRgb(h)); names[n] = (names[n] || 0) + 1; if (names[n] > 1) n += ' ' + names[n];
        grid.append(el('button', { type: 'button', role: 'radio', 'data-c': h, 'aria-label': n, title: n, style: 'background:' + h }));
      });
      const head = el('h4', { class: 'pb-h', id, text: title });
      box.append(head, grid, el('div', { class: 'ra-field' }, [el('label', { class: 'pb-any', for: any.id }, [any, 'Any other color'])]));
      const api = { title: t => { head.textContent = t; }, show: c => { any.value = PX.rgbToHex(c); check(grid, 'button', b => same(PX.hexToRgb(b.dataset.c), c)); } };
      radios(grid, 'button', b => { const c = PX.hexToRgb(b.dataset.c); set(c, true); api.show(c); });
      let first = true;
      any.addEventListener('input', () => { set(PX.hexToRgb(any.value), first); first = false; check(grid, 'button', b => b.dataset.c === any.value); });
      any.addEventListener('change', () => { first = true; });
      return api;
    }
    const partColor = colorBox($('pb-c-color'), 'New color', (c, fresh) => { if (fresh) keep(); doc.to[part] = c; draw(); partChips(); RA.say(doc.names[part - 1] + ' is now ' + PX.colorName(c) + '.'); });
    const wearColor = colorBox($('pb-c-wear'), 'Its color', (c, fresh) => { if (!worn) return; if (fresh) keep(); doc.extras[worn].color = c; draw(); });
    const penColor = colorBox($('pb-c-draw'), 'Drawing color', c => { ink = c; if (pen !== 'pencil' && pen !== 'fill') setPen('pencil'); });

    /* ── The four panels ── */
    function partChips() {
      const box = $('pb-parts'), had = box.contains(document.activeElement);
      box.replaceChildren(...doc.names.map((n, i) => n && el('button', { class: 'ra-btn ra-btn-sm', type: 'button', role: 'radio', 'data-n': i + 1 }, [el('span', { class: 'pb-dot', style: 'background:' + PX.rgbToHex(doc.to[i + 1] || doc.from[i + 1]) }), /^Color \d/.test(n) ? n + ': ' + PX.colorName(doc.to[i + 1] || doc.from[i + 1]) : n])).filter(Boolean));
      check(box, '[data-n]', b => +b.dataset.n === part);
      if (had) { const b = box.querySelector('[data-n="' + part + '"]'); if (b) b.focus(); }
      $('pb-part-reset').disabled = !doc.to[part];
    }
    function setPart(n, say) { part = n; partChips(); partColor.title('New color for ' + doc.names[n - 1].toLowerCase()); partColor.show(doc.to[n] || doc.from[n]); if (say) RA.say(doc.names[n - 1] + '. Pick a color.'); }
    function wearPanel() {
      $('pb-extras').querySelectorAll('[data-x]').forEach(b => b.setAttribute('aria-pressed', doc.extras[b.dataset.x] ? 'true' : 'false'));
      const e = worn && S.extras.find(x => x.id === worn); $('pb-wear-more').hidden = !e;
      if (e) { $('pb-move-h').textContent = 'Move the ' + e.name.toLowerCase(); wearColor.title('Color of the ' + e.name.toLowerCase()); wearColor.show(doc.extras[worn].color || PX.hexToRgb(e.color)); }
    }
    function setPen(p, say) {
      pen = p; check($('pb-pens'), '[data-pen]', b => b.dataset.pen === p); paintAim(); if (say) RA.say(TOOLS[p] + '.');
    }
    function panel() {
      setPart(Math.min(part, doc.names.length) || 1); wearPanel(); penColor.show(ink); setPen(pen);
      const both = $('pb-res2'); both.hidden = !doc.starter || !doc.label; check(both, '[data-res]', b => +b.dataset.res === doc.size);
    }
    function setTab(t, focus) {
      tab = t;
      document.querySelectorAll('#pb-tabs [role=tab]').forEach(b => { const on = b.id === 'pb-t-' + t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; if (on && focus) b.focus(); });
      const live = t === 'draw' || t === 'wear';
      art.classList.toggle('pb-drawing', live); art.setAttribute('role', live ? 'application' : 'img'); art.tabIndex = live ? 0 : -1;
      if (live) art.setAttribute('aria-describedby', t === 'draw' ? 'pb-art-help' : 'pb-wear-help'); else art.removeAttribute('aria-describedby');
      if (doc) draw();
    }
    async function resize(to) {   // the same animal and the same changes, with more or fewer pixels
      if (to === doc.size) return; const mine = ++job;
      try {
        const old = doc, d = model.carry(old, await starterDoc(S.looks.find(l => l.id === old.starter), to)), w = await wearAll(d); if (mine !== job || doc !== old) return;
        const p = part, x = worn, a = altEdited; open(d, w); part = p; worn = x; altEdited = a; draw(); panel(); RA.say('Now ' + to + ' by ' + to + ' pixels.');
      } catch (e) { RA.say('That picture didn’t load. Check your connection and try again.', true); }
    }

    /* ── Dress up ── */
    async function toggle(id) {
      const d = doc, e = S.extras.find(x => x.id === id);
      if (d.extras[id]) { keep(); delete d.extras[id]; if (worn === id) worn = Object.keys(d.extras).pop() || ''; RA.say(e.name + ' off.'); }
      else {
        try { if (!wear[id]) { const w = await loadWear(id, d.size); if (doc !== d) return; wear[id] = w; } } catch (x) { return RA.say('That picture didn’t load. Check your connection and try again.', true); }
        if (d.extras[id]) return; keep(); d.extras[id] = { dx: 0, dy: 0 }; worn = id; RA.say(e.name + ' on. Move it or change its color.'); RA.beep('treat');
      }
      draw(); wearPanel();
    }
    function nudge(dx, dy) {
      const e = doc.extras[worn], u = 1 / doc.size; if (!e) return RA.say('Put something on first.');
      e.dx = Math.max(-0.6, Math.min(0.6, e.dx + dx * u)); e.dy = Math.max(-0.8, Math.min(0.8, e.dy + dy * u)); draw();
    }

    /* ── Draw ── */
    function use(x, y, last) {
      if (pen === 'pencil' || pen === 'erase') { if (last) model.line(doc, last[0], last[1], x, y, size(), pen === 'erase' ? null : ink, $('pb-mirror').checked); else model.dab(doc, x, y, size(), pen === 'erase' ? null : ink, $('pb-mirror').checked); draw(); }
      else if (pen === 'fill') { model.fill(doc, flat, x, y, ink, $('pb-mirror').checked); draw(); }
      else if (pen === 'pick') { const k = (y * doc.size + x) * 4; if (!flat.data[k + 3]) return RA.say('Nothing there to copy.'); ink = [flat.data[k], flat.data[k + 1], flat.data[k + 2]]; penColor.show(ink); setPen('pencil'); RA.say('Copied ' + PX.colorName(ink) + '. Pencil.'); }
    }
    const spot = e => { const r = art.getBoundingClientRect(); return [Math.floor(view[0] + (e.clientX - r.left) / r.width * span()), Math.floor(view[1] + (e.clientY - r.top) / r.height * span())]; };
    const inside = p => p[0] >= 0 && p[1] >= 0 && p[0] < doc.size && p[1] < doc.size;
    let drag = null;
    art.addEventListener('pointerdown', e => {
      if (!doc || e.button || drag) return; const p = spot(e);
      if (tab === 'color') { const n = inside(p) && doc.parts[p[1] * doc.size + p[0]]; if (n && doc.names[n - 1]) setPart(n, true); return; }
      if (tab !== 'draw' && tab !== 'wear') return;
      e.preventDefault(); art.focus({ preventScroll: true }); art.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, last: p, x: e.clientX, y: e.clientY, view: view.slice(), began: false };
      if (tab === 'wear') {   // take hold of what is under the finger, else of what was used last
        const hit = Object.keys(doc.extras).reverse().find(id => { const o = model.place(doc, wear[id].at, doc.extras[id]), x = p[0] - o[0], y = p[1] - o[1]; return x >= 0 && y >= 0 && x < doc.size && y < doc.size && wear[id].img.data[(y * doc.size + x) * 4 + 3]; });
        if (hit) { worn = hit; wearPanel(); } if (!worn) drag = null; return;
      }
      if (pen === 'pan') return; if (pen !== 'pick') keep(); cur = [Math.max(0, Math.min(doc.size - 1, p[0])), Math.max(0, Math.min(doc.size - 1, p[1]))]; showCur = e.pointerType === 'mouse'; use(cur[0], cur[1]);
    });
    art.addEventListener('pointermove', e => {
      if (!doc) return; const p = spot(e);
      if (!drag) { if (tab === 'draw' && e.pointerType === 'mouse' && inside(p)) { cur = p; showCur = true; paintAim(); } return; }
      if (e.pointerId !== drag.id) return;
      if (tab === 'wear') { const d = [p[0] - drag.last[0], p[1] - drag.last[1]]; if (!d[0] && !d[1]) return; if (!drag.began) { keep(); drag.began = true; } drag.last = p; nudge(d[0], d[1]); return; }
      if (pen === 'pan') { const k = span() / art.getBoundingClientRect().width; view = [drag.view[0] - (e.clientX - drag.x) * k, drag.view[1] - (e.clientY - drag.y) * k]; paintView(); return; }
      if ((pen === 'pencil' || pen === 'erase') && (p[0] !== drag.last[0] || p[1] !== drag.last[1])) { cur = p; use(p[0], p[1], drag.last); drag.last = p; }
    });
    ['pointerup', 'pointercancel'].forEach(t => art.addEventListener(t, e => { if (drag && e.pointerId === drag.id) drag = null; }));
    art.addEventListener('pointerleave', () => { if (!drag && showCur && document.activeElement !== art) { showCur = false; paintAim(); } });
    art.addEventListener('blur', () => { showCur = false; if (doc) paintAim(); });
    art.addEventListener('keydown', e => {
      if (!doc || e.altKey) return; const d = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1] }[e.key], n = e.shiftKey ? 8 : 1;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) step(redo, undo, 'redo'); else step(undo, redo, 'undo'); return; }
      if (e.ctrlKey || e.metaKey) return;
      if (tab === 'wear') { if (d) { e.preventDefault(); if (!e.repeat && worn) keep(); nudge(d[0] * n, d[1] * n); } return; }
      if (tab !== 'draw') return;
      if (e.key === '+' || e.key === '=') { e.preventDefault(); return setZoom(zoom * 2); } if (e.key === '-') { e.preventDefault(); return setZoom(zoom / 2); }
      if (d) {
        e.preventDefault(); showCur = true; cur = [0, 1].map(i => Math.max(0, Math.min(doc.size - 1, cur[i] + d[i] * n)));
        [0, 1].forEach(i => { if (cur[i] < view[i]) view[i] = cur[i]; if (cur[i] >= view[i] + span()) view[i] = cur[i] - span() + 1; }); paintView();
        const k = (cur[1] * doc.size + cur[0]) * 4; RA.say('Across ' + (cur[0] + 1) + ', down ' + (cur[1] + 1) + ', ' + (flat.data[k + 3] ? PX.colorName([flat.data[k], flat.data[k + 1], flat.data[k + 2]]) : 'clear')); return;
      }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; showCur = true; if (pen === 'pan') return; const p = pen; if (p !== 'pick') keep(); use(cur[0], cur[1]); if (p !== 'pick') RA.say({ pencil: 'Painted ' + PX.colorName(ink), erase: 'Erased', fill: 'Filled with ' + PX.colorName(ink) }[p] + '.'); }
    });

    /* ── Save and download ── */
    const NEW = 'mine';   // the choice "My own pet": it gets an id of its own when it is saved
    const own = () => RA.isMine($('pb-pet').value) || $('pb-pet').value === NEW;
    const pet = () => {
      const id = $('pb-pet').value; if (!own()) return RA.pets.find(p => p.id === id);
      return { id: id === NEW ? '' : id, name: $('pb-name').value.trim(), species: $('pb-kind').value, status: 'mine', mine: true };
    };
    function petList(pick) {
      const sel = $('pb-pet'), opt = (v, t) => el('option', { value: v, text: t });
      const group = (label, kids) => el('optgroup', { label }, kids);
      sel.replaceChildren(group('Your own pets', RA.myPets().map(p => opt(p.id, p.name)).concat(opt(NEW, 'My own pet (new)'))));
      if (RA.pets.length) sel.append(group('Pets at ' + (RA.rescue.shortName || RA.rescue.name || 'the rescue'), RA.pets.map(p => opt(p.id, p.name + ' (' + RA.statusLabel(p.status) + ')'))));
      sel.append(opt('', 'Nobody, just download it')); sel.value = pick; if (sel.selectedIndex < 0) sel.value = NEW;
      ownFields();
    }
    function ownFields() {   // the name and kind of the chosen own pet
      const p = RA.myPets().find(x => x.id === $('pb-pet').value);
      $('pb-name').value = p ? p.name : ''; if (p) $('pb-kind').value = p.species; else if (doc && doc.species) $('pb-kind').value = doc.species;
      $('pb-forget-box').hidden = !p; if (p) $('pb-forget').textContent = 'Remove ' + p.name + ' from this device';
    }
    const autoAlt = () => model.describe(doc, S.extras, pet() ? pet().name : '');
    function setPet() { const p = pet(); $('pb-own').hidden = !own(); $('pb-save').disabled = !p; $('pb-save').textContent = !p ? 'Save to a pet (pick one above)' : p.mine ? 'Save ' + (p.name || 'my pet') : 'Save to ' + p.name; if (doc) draw(); }
    function png(scale) { const c = document.createElement('canvas'); c.width = c.height = doc.size * scale; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(pixels, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
    function download(scale) {
      const p = pet(), a = el('a', { download: RA.slug(p ? p.name : 'rescue-pet') + '-pixel' + (scale > 1 ? '-' + scale + 'x' : '') + '.png' });
      a.href = png(scale);   // a picture made right here, not a link from anywhere else
      document.body.append(a); a.click(); a.remove(); RA.say('Download started.');
    }
    function save() {
      let p = pet(); const box = $('pb-saved'); if (!p) return RA.say('Pick which pet this is first.', true);
      const full = () => box.replaceChildren(el('p', { class: 'ra-feedback ra-feedback-bad', text: '✗ This device is out of room for saved portraits. Download it instead.' }));
      if (p.mine) {
        if (!p.name) { $('pb-name').focus(); box.replaceChildren(el('p', { class: 'ra-feedback ra-feedback-bad', text: '✗ Type your pet’s name first.' })); return; }
        const fresh = !p.id; p = RA.saveMyPet(p); if (!p) return full();
        if (fresh) RA.earn(15, true);
        if (fresh && !altEdited) $('pb-alt').value = autoAlt();
        petList(p.id); setPet();
      }
      const rec = { png: png(1), alt: $('pb-alt').value.trim() || autoAlt(), size: doc.size, saved: new Date().toISOString() }; if (doc.starter) rec.starter = doc.starter;
      const ok = RA.savePortrait(p.id, rec); box.replaceChildren();
      if (ok === false) return full();
      if (p.mine) box.append(el('p', { class: 'ra-feedback ra-feedback-good' }, [el('strong', { text: '✓ ' + p.name + ' is saved on this device. ' }), 'Play as ' + p.name + ' in ', el('a', { href: RA.link('maze.html', { pet: p.id }), text: 'Rescue Run' }), ', look after ' + p.name + ' in ', el('a', { href: RA.link('foster.html', { pet: p.id }), text: 'Virtual Foster Pet' }), ', or make ' + p.name + ' the host of ', el('a', { href: RA.link('quiz.html', { pet: p.id }), text: 'Paws & Facts' }), '.']));
      else box.append(el('p', { class: 'ra-feedback ra-feedback-good' }, [el('strong', { text: '✓ Saved to ' + p.name + '. ' }), 'You’ll see it on the street and the pet cards. Play as ' + p.name + ' in ', el('a', { href: RA.link('maze.html', { pet: p.id }), text: 'Rescue Run' }), (p.status === 'adoptable' ? el('span', {}, [' or ', el('a', { href: RA.link('foster.html', { pet: p.id }), text: 'Foster Home' })]) : ''), '.']));
      const share = RA.shareActions && RA.shareActions(p, rec); if (share) box.append(share);
      RA.beep('win'); mineList();
    }

    /* ── The start screen ── */
    const tile = (src, name, one, act) => { const b = el('button', { class: 'ra-btn pb-animal', type: 'button' }, [el('span', { class: 'pb-pic' }, [el('img', { alt: '', loading: 'lazy', class: one ? 'pb-one' : '' })]), el('span', { text: name })]); b.querySelector('img').src = src; b.addEventListener('click', act); return el('li', {}, [b]); };
    function tiles() { ['cat', 'dog'].forEach(k => $('pb-' + k + 's').replaceChildren(...S.looks.filter(l => l.species === k).map(l => tile(S.url(l.id, res), l.name, false, () => begin(l))))); }
    function mineList() {
      const got = RA.myPets().concat(RA.pets).map(p => [p, RA.getPortrait(p.id)]).filter(x => x[1] && /^data:image\//.test(x[1].png || ''));
      $('pb-mine').hidden = !got.length; $('pb-mine-list').replaceChildren(...got.map(x => tile(x[1].png, x[0].name, true, () => reopen(x[0], x[1]))));
    }

    return {
      ready: () => !!doc,
      show: () => { setTab(tab); panel(); },
      /* An image from the photo steps */
      fromPhoto: img => { job++; const p = $('pb-pet').value; open(model.grouped(img)); $('pb-pet').value = p; },
      start: function () {
        petList(RA.params.get('pet') || NEW); setPet();
        $('pb-pet').addEventListener('change', () => { ownFields(); setPet(); });
        $('pb-name').addEventListener('input', setPet);
        $('pb-forget').addEventListener('click', () => {
          const p = pet(); if (!p || !p.id) return;
          if ($('pb-forget').dataset.sure !== p.id) { $('pb-forget').dataset.sure = p.id; $('pb-forget').textContent = 'Really remove ' + p.name + '? Press again'; RA.say('Press again to remove ' + p.name + ' and the portrait.'); return; }
          $('pb-forget').dataset.sure = ''; RA.removeMyPet(p.id); $('pb-saved').replaceChildren(); petList(NEW); setPet(); mineList(); $('pb-pet').focus(); RA.say(p.name + ' is removed from this device.');
        });
        radios($('pb-res'), '[data-res]', b => { res = +b.dataset.res; check($('pb-res'), '[data-res]', x => x === b); tiles(); });
        radios($('pb-res2'), '[data-res]', b => { check($('pb-res2'), '[data-res]', x => x === b); resize(+b.dataset.res); });
        check($('pb-res'), '[data-res]', b => +b.dataset.res === res); tiles(); mineList();
        const tabs = $('pb-tabs'); radios(tabs, '[role=tab]', b => setTab(b.id.slice(5), true));
        radios($('pb-parts'), '[data-n]', b => setPart(+b.dataset.n, true));
        $('pb-part-reset').addEventListener('click', () => { if (!doc.to[part]) return; keep(); delete doc.to[part]; draw(); setPart(part); $('pb-parts').querySelector('[aria-checked=true]').focus(); RA.say('Color put back.'); });
        $('pb-lucky').addEventListener('click', () => {
          keep(); const any = a => PX.hexToRgb(a[Math.floor(Math.random() * a.length)]), wild = Math.random() < 0.4;
          doc.names.forEach((n, i) => { if (!n || /^(Nose|Light fur)$/.test(n)) return; doc.to[i + 1] = any(/^(Eyes|Collar)$/.test(n) ? BRIGHT : wild ? BRIGHT.concat(FUR) : FUR); });
          draw(); setPart(part); RA.say('New colors: ' + doc.names.map((n, i) => doc.to[i + 1] && PX.colorName(doc.to[i + 1]) + ' ' + n.toLowerCase()).filter(Boolean).join(', ') + '.');
        });
        $('pb-extras').replaceChildren(...S.extras.map(e => el('button', { class: 'ra-btn ra-btn-sm', type: 'button', 'data-x': e.id, 'aria-pressed': 'false', text: e.name })));
        $('pb-extras').addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) toggle(b.dataset.x); });
        $('pb-wear-more').addEventListener('click', e => { const b = e.target.closest('[data-move]'); if (b) { keep(); const m = b.dataset.move.split(','), n = doc.size / 64; nudge(m[0] * n, m[1] * n); } });
        radios($('pb-pens'), '[data-pen]', b => setPen(b.dataset.pen, true));
        $('pb-pen-size').addEventListener('input', () => { $('pb-pen-size-o').textContent = size(); paintAim(); });
        $('pb-mirror').addEventListener('change', paintAim);
        $('pb-wipe').addEventListener('click', () => { if (!doc.paint.some(v => v)) return RA.say('You haven’t drawn anything yet.'); keep(); doc.paint.fill(0); draw(); RA.say('Your drawing is gone. Undo brings it back.'); });
        $('pb-back1').addEventListener('click', () => step(undo, redo, 'undo')); $('pb-fwd1').addEventListener('click', () => step(redo, undo, 'redo'));
        $('pb-in1').addEventListener('click', () => setZoom(zoom * 2)); $('pb-out1').addEventListener('click', () => setZoom(zoom / 2));
        $('pb-alt').addEventListener('input', () => { altEdited = true; art.setAttribute('aria-label', $('pb-alt').value); });
        $('pb-save').addEventListener('click', save); $('pb-dl1').addEventListener('click', () => download(1)); $('pb-dl8').addEventListener('click', () => download(Math.max(1, Math.round(1024 / doc.size))));
      }
    };
  }
  Studio.model = model;
  root.Studio = Studio;
  if (typeof module === 'object' && module.exports) module.exports = Studio;
})(typeof self !== 'undefined' ? self : this);
