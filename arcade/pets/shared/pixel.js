/* Rescue Arcade — pixel tools: turn a photo into a 16-bit style sprite.
   Works on plain image data ({width, height, data: RGBA bytes}) so it runs in the
   browser and in the Node tests. Used by the Pet Pixel Builder. */
(function (root, factory) {
  const PX = factory();
  if (typeof module === 'object' && module.exports) module.exports = PX;
  else root.PX = PX;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const PX = {};
  PX.make = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
  PX.clone = img => ({ width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) });

  /* ── Area-average downscale of a square region into size × size ──
     Transparent pixels don't bleed their color into the result. */
  PX.downscale = function (src, size, crop) {
    crop = crop || { sx: 0, sy: 0, sw: src.width, sh: src.height };
    const out = PX.make(size, size), d = src.data, o = out.data;
    const stepX = crop.sw / size, stepY = crop.sh / size;
    const sub = Math.max(1, Math.min(8, Math.ceil(Math.max(stepX, stepY))));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let j = 0; j < sub; j++) for (let i = 0; i < sub; i++) {
        const sx = Math.floor(crop.sx + (x + (i + 0.5) / sub) * stepX);
        const sy = Math.floor(crop.sy + (y + (j + 0.5) / sub) * stepY);
        n++;
        if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
        const k = (sy * src.width + sx) * 4, al = d[k + 3];
        r += d[k] * al; g += d[k + 1] * al; b += d[k + 2] * al; a += al;
      }
      const k = (y * size + x) * 4;
      if (a > 0) { o[k] = r / a; o[k + 1] = g / a; o[k + 2] = b / a; }
      o[k + 3] = a / n;
    }
    return out;
  };

  /* ── Color adjustments (in place). brightness/contrast/saturation: -100..100, hue: -180..180 ── */
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) {
      const dd = mx - mn; s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
      h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h /= 6;
    }
    return [h, s, l];
  }
  function hsl2rgb(h, s, l) {
    if (s === 0) return [l * 255, l * 255, l * 255];
    const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
  }
  PX.rgb2hsl = rgb2hsl; PX.hsl2rgb = hsl2rgb;
  PX.adjust = function (img, o) {
    o = o || {};
    const br = (o.brightness || 0) * 1.28, ct = (o.contrast || 0) / 100, sat = (o.saturation || 0) / 100, hue = (o.hue || 0) / 360;
    const cf = ct >= 0 ? 1 + ct * 2 : 1 + ct;
    const d = img.data;
    if (!br && !ct && !sat && !hue) return img;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      let r = d[i], g = d[i + 1], b = d[i + 2];
      r = (r - 128) * cf + 128 + br; g = (g - 128) * cf + 128 + br; b = (b - 128) * cf + 128 + br;
      if (sat || hue) {
        let [h, s, l] = rgb2hsl(Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b)));
        h = (h + hue + 1) % 1; s = Math.max(0, Math.min(1, s * (1 + sat)));
        [r, g, b] = hsl2rgb(h, s, l);
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    return img;
  };

  const dist2 = (d, k, c) => { const r = d[k] - c[0], g = d[k + 1] - c[1], b = d[k + 2] - c[2]; return r * r * 0.3 + g * g * 0.59 + b * b * 0.11; };

  /* ── Background finder ──
     Floods inward from the chosen seeds (default: every edge pixel). A pixel joins the
     background if its color is within `tolerance` (0..100) of the seed color it was reached
     from. Returns a mask: 1 = background. */
  PX.floodMask = function (img, tolerance, seeds) {
    const w = img.width, h = img.height, d = img.data;
    const mask = new Uint8Array(w * h), ref = new Int32Array(w * h).fill(-1);
    const t = Math.pow((tolerance == null ? 20 : tolerance) * 2.55, 2) * 0.9;
    const q = new Int32Array(w * h); let qh = 0, qt = 0;
    const seed = p => { if (mask[p]) return; mask[p] = 1; ref[p] = p; q[qt++] = p; };
    if (seeds && seeds.length) seeds.forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < w && y < h) seed(y * w + x); });
    else {
      for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    }
    while (qh < qt) {
      const p = q[qh++], x = p % w, y = (p / w) | 0, rp = ref[p] * 4;
      const c = [d[rp], d[rp + 1], d[rp + 2]];
      const tryN = n => { if (mask[n]) return; if (d[n * 4 + 3] === 0 || dist2(d, n * 4, c) <= t) { mask[n] = 1; ref[n] = ref[p]; q[qt++] = n; } };
      if (x > 0) tryN(p - 1); if (x < w - 1) tryN(p + 1); if (y > 0) tryN(p - w); if (y < h - 1) tryN(p + w);
    }
    return mask;
  };

  /* Make masked pixels transparent. manual: 0 = leave, 1 = erase, 2 = keep */
  PX.applyMask = function (img, mask, manual) {
    const d = img.data;
    for (let p = 0; p < img.width * img.height; p++) {
      const m = manual ? manual[p] : 0;
      if (m === 2) continue;
      if (m === 1 || (mask && mask[p])) d[p * 4 + 3] = 0;
    }
    return img;
  };

  /* ── Median cut palette from opaque pixels ── */
  PX.medianCut = function (img, maxColors) {
    const d = img.data, px = [];
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128) px.push([d[i], d[i + 1], d[i + 2]]);
    if (!px.length) return [];
    let boxes = [px];
    while (boxes.length < maxColors) {
      let bi = -1, bestRange = -1, bestCh = 0;
      boxes.forEach((b, i) => {
        if (b.length < 2) return;
        for (let ch = 0; ch < 3; ch++) {
          let mn = 255, mx = 0; for (const p of b) { if (p[ch] < mn) mn = p[ch]; if (p[ch] > mx) mx = p[ch]; }
          if (mx - mn > bestRange) { bestRange = mx - mn; bi = i; bestCh = ch; }
        }
      });
      if (bi < 0 || bestRange <= 0) break;
      const b = boxes[bi].sort((x, y) => x[bestCh] - y[bestCh]), mid = b.length >> 1;
      boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
    }
    return boxes.map(b => { const s = [0, 0, 0]; b.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return s.map(v => Math.round(v / b.length)); });
  };

  const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  /* Map every pixel to its nearest palette color. Returns indices (-1 = clear). */
  PX.mapToPalette = function (img, palette, dither) {
    const w = img.width, h = img.height, d = img.data, idx = new Int16Array(w * h).fill(-1);
    const spread = dither ? 28 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x, k = p * 4;
      if (d[k + 3] < 128) continue;
      const off = spread ? (BAYER4[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * spread : 0;
      const c = [d[k] + off, d[k + 1] + off, d[k + 2] + off];
      let best = 0, bd = Infinity;
      for (let i = 0; i < palette.length; i++) {
        const q = palette[i], r = c[0] - q[0], g = c[1] - q[1], b = c[2] - q[2];
        const dd = r * r * 0.3 + g * g * 0.59 + b * b * 0.11;
        if (dd < bd) { bd = dd; best = i; }
      }
      idx[p] = best;
    }
    return idx;
  };

  /* Add a 1-pixel outline around the sprite (into clear pixels next to it). */
  PX.outline = function (idx, w, h, colorIndex) {
    const out = Int16Array.from(idx);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y * w + x; if (idx[p] !== -1) continue;
      if ((x > 0 && idx[p - 1] >= 0) || (x < w - 1 && idx[p + 1] >= 0) || (y > 0 && idx[p - w] >= 0) || (y < h - 1 && idx[p + w] >= 0)) out[p] = colorIndex;
    }
    return out;
  };
  /* Remove lone pixels (a pixel unlike all 4 neighbors takes the most common neighbor). */
  PX.cleanup = function (idx, w, h) {
    const out = Int16Array.from(idx);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const p = y * w + x, n = [idx[p - 1], idx[p + 1], idx[p - w], idx[p + w]];
      if (n.includes(idx[p])) continue;
      const count = {}; n.forEach(v => { count[v] = (count[v] || 0) + 1; });
      const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (count[top] >= 3) out[p] = +top;
    }
    return out;
  };

  PX.render = function (idx, palette, w, h) {
    const img = PX.make(w, h), d = img.data;
    for (let p = 0; p < w * h; p++) {
      const i = idx[p]; if (i < 0 || !palette[i]) continue;
      d[p * 4] = palette[i][0]; d[p * 4 + 1] = palette[i][1]; d[p * 4 + 2] = palette[i][2]; d[p * 4 + 3] = 255;
    }
    return img;
  };
  PX.counts = function (idx, n) { const c = new Array(n).fill(0); idx.forEach(i => { if (i >= 0) c[i]++; }); return c; };

  /* Fixed palettes (original sets made for the arcade) */
  PX.PALETTES = {
    auto: null,
    arcade16: ['#000000', '#2b2b3a', '#5a5a6e', '#a3a3b5', '#ffffff', '#6b3a1e', '#a8673a', '#e0a46a', '#f6d7a7', '#c23b22', '#f0803c', '#f5d04a', '#3c8d2f', '#2f5fa8', '#7ec8e3', '#e889b1'],
    handheld: ['#0f2410', '#2f5a28', '#7a9a3a', '#c9dc8a'],
    warm8: ['#1c1410', '#4a2c1c', '#8a5232', '#c98a52', '#ecc58f', '#fff3dc', '#7a3030', '#d4a0a0'],
    cool8: ['#10141c', '#2a3446', '#4f6078', '#8aa0b8', '#cdd8e4', '#ffffff', '#6a5a4a', '#c8b49a'],
    mono: ['#000000', '#555555', '#aaaaaa', '#ffffff']
  };
  PX.hexToRgb = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  PX.rgbToHex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

  /* Rough everyday color names, for the screen-reader description of a portrait */
  PX.colorName = function (c) {
    const [h, s, l] = rgb2hsl(c[0], c[1], c[2]);
    if (l < 0.12) return 'black';
    if (l > 0.92) return 'white';
    if (s < 0.15) return l < 0.45 ? 'dark gray' : 'gray';
    const deg = h * 360;
    if ((deg < 45 || deg > 330) && l < 0.45 && s < 0.7) return 'brown';
    if (deg < 15 || deg >= 345) return 'red';
    if (deg < 45) return l > 0.65 ? 'tan' : 'orange';
    if (deg < 70) return l > 0.75 ? 'cream' : 'yellow';
    if (deg < 165) return 'green';
    if (deg < 255) return 'blue';
    if (deg < 290) return 'purple';
    return 'pink';
  };
  PX.describe = function (idx, palette, w, h) {
    const counts = PX.counts(idx, palette.length), byName = {};
    counts.forEach((n, i) => { if (n) { const nm = PX.colorName(palette[i]); byName[nm] = (byName[nm] || 0) + n; } });
    const names = Object.keys(byName).sort((a, b) => byName[b] - byName[a]).slice(0, 3);
    return w + ' by ' + h + ' pixel portrait in ' + counts.filter(Boolean).length + ' colors, mostly ' +
      (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || 'clear');
  };

  /* ── Changing the color of one part ──
     The shading stays: a pixel darker or lighter than the part's own color ends up the same
     amount darker or lighter than the new one. from and to are [r, g, b]. */
  const lum = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  PX.shift = function (px, from, to) {
    const a = Math.max(1, lum(from)), l = lum(px);
    if (l <= a) return to.map(v => v * l / a);
    const t = (l - a) / Math.max(1, 255 - a);
    return to.map(v => v + (255 - v) * t);
  };
  /* parts: one number per pixel (0 = never changes). from, to: colors by part number; missing = leave. */
  PX.recolor = function (img, parts, from, to) {
    const out = PX.clone(img), d = out.data;
    for (let p = 0; p < parts.length; p++) {
      const n = parts[p], k = p * 4; if (!n || !to[n] || !d[k + 3]) continue;
      const c = PX.shift([d[k], d[k + 1], d[k + 2]], from[n], to[n]); d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2];
    }
    return out;
  };
  /* Recolor only the pixels that share a color's hue (or its whiteness), such as the cloth of a bandana but not its dots. */
  PX.tint = function (img, from, to) {
    const out = PX.clone(img), d = out.data, f = rgb2hsl(from[0], from[1], from[2]), pale = f[1] < 0.15;
    for (let k = 0; k < d.length; k += 4) {
      if (!d[k + 3]) continue;
      const h = rgb2hsl(d[k], d[k + 1], d[k + 2]), gap = Math.abs(h[0] - f[0]);
      if (pale ? h[1] > 0.4 || h[2] < 0.5 : h[1] < 0.22 || h[2] < 0.1 || Math.min(gap, 1 - gap) > 0.07) continue;
      const c = PX.shift([d[k], d[k + 1], d[k + 2]], from, to); d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2];
    }
    return out;
  };
  /* Pixels touching (x, y) that have about the same color, for the paint bucket. Clear pixels only join clear ones. */
  PX.area = function (img, x, y, tolerance) {
    const w = img.width, h = img.height, d = img.data, seen = new Uint8Array(w * h), start = y * w + x, list = [start], c = [d[start * 4], d[start * 4 + 1], d[start * 4 + 2]], clear = !d[start * 4 + 3];
    const t = Math.pow((tolerance == null ? 12 : tolerance) * 2.55, 2); seen[start] = 1;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], px = p % w, py = (p / w) | 0;
      [px > 0 && p - 1, px < w - 1 && p + 1, py > 0 && p - w, py < h - 1 && p + w].forEach(n => {
        if (n === false || seen[n]) return; const k = n * 4;
        if (clear ? d[k + 3] : (!d[k + 3] || dist2(d, k, c) > t)) return;
        seen[n] = 1; list.push(n);
      });
    }
    return list;
  };
  /* Resize one layer of a drawing (one number per pixel) without blurring it */
  PX.scaleLayer = function (layer, from, to) {
    const out = new layer.constructor(to * to);
    for (let y = 0; y < to; y++) for (let x = 0; x < to; x++) out[y * to + x] = layer[Math.floor(y * from / to) * from + Math.floor(x * from / to)];
    return out;
  };

  /* The whole pipeline in one call (the builder calls the steps itself so it can show them) */
  PX.pixelate = function (img, o) {
    o = Object.assign({ size: 32, colors: 12, palette: 'auto', dither: false, outline: true, cleanup: true }, o || {});
    let small = PX.downscale(img, o.size, o.crop);
    PX.adjust(small, o);
    let palette = o.customPalette || (o.palette !== 'auto' && PX.PALETTES[o.palette] ? PX.PALETTES[o.palette].map(PX.hexToRgb) : PX.medianCut(small, o.colors));
    if (!palette.length) palette = [[0, 0, 0]];
    let idx = PX.mapToPalette(small, palette, o.dither);
    if (o.cleanup) idx = PX.cleanup(idx, o.size, o.size);
    if (o.outline) {
      let dark = 0, dl = Infinity; palette.forEach((c, i) => { const l = c[0] + c[1] + c[2]; if (l < dl) { dl = l; dark = i; } });
      if (dl > 150) { palette = palette.concat([[24, 20, 28]]); dark = palette.length - 1; }
      idx = PX.outline(idx, o.size, o.size, dark);
    }
    return { idx, palette, size: o.size };
  };
  return PX;
});
