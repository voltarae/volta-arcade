/* Builds arcade/pets/shared/icons.js from the Font Awesome Free packages.
   npm install @fortawesome/free-solid-svg-icons @fortawesome/free-regular-svg-icons, then:
   node tools/make_icons.js arcade/pets/shared/icons.js   (FA_DIR=/path/to/node_modules if they are elsewhere) */
const path = require('path');
const base = (process.env.FA_DIR || require('path').join(__dirname, '..', 'node_modules')) + '/@fortawesome/';
const solid = ['bowl-food','droplet','bone','cookie-bite','broom','poop','shower','soap','brush','hand-holding-heart','heart','lightbulb','moon','sun','bed','stethoscope','syringe','pills','tooth','shield-dog','shield-cat','bug','mosquito','house','paw','dog','cat','baseball','feather','fish','carrot','frog','hippo','ring','socks','cube','puzzle-piece','kiwi-bird','magnifying-glass','wand-magic-sparkles','graduation-cap','book','book-open','star','trophy','link','copy','play','pause','gamepad','circle-question','check','xmark','arrow-left','rotate','gift','arrow-down','hand','chair','hand-point-up','bell','clock','calendar-check','house-chimney-medical','face-smile','face-meh','face-frown','hourglass-half','arrows-rotate','bolt','circle-info','trash','share-nodes','door-open','person-walking','camera','music','umbrella-beach','tree','gauge-simple','heart-pulse','arrow-up','arrows-left-right','mountain','flag-checkered','stopwatch','scissors','spray-can-sparkles','hand-sparkles','utensils','chevron-left','chevron-right','circle','gear','box-open','medal','award','hand-pointer','face-grin-stars','face-laugh-beam','face-sad-tear','temperature-high','temperature-low','snowflake','fire','circle-check','list','road','dumbbell','sliders','palette','cloud','mobile-screen','right-to-bracket'];
const regular = ['heart','star','face-smile'];
const camel = n => 'fa' + n.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join('');
const out = {};
const miss = [];
for (const [pkg, list, suf] of [['free-solid-svg-icons', solid, ''], ['free-regular-svg-icons', regular, '-o']]) {
  for (const n of list) {
    try { const d = require(base + pkg + '/' + camel(n) + '.js').definition.icon; out[n + suf] = [d[0], d[1], Array.isArray(d[4]) ? d[4].join(' ') : d[4]]; }
    catch (e) { miss.push(n + suf); }
  }
}
const ver = require(base + 'free-solid-svg-icons/package.json').version;
const js = `/* Rescue Arcade icons: a small set of Font Awesome Free ${ver} icons, drawn as inline SVG so nothing loads from another site.
   Font Awesome Free icons by Fonticons, Inc. are licensed CC BY 4.0: https://fontawesome.com/license/free
   Made by tools/make_icons.js. FA.icon(name, label) gives an <svg>; without a label it is hidden from screen readers. */
(function (root, factory) {
  const FA = factory();
  if (typeof module === 'object' && module.exports) module.exports = FA;
  else root.FA = FA;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FA = { VERSION: '${ver}' };
  FA.ICONS = ${JSON.stringify(out, null, 0).replace(/\],"/g, '],\n    "')};
  FA.has = name => Object.prototype.hasOwnProperty.call(FA.ICONS, name);
  FA.svg = function (name, label) {
    const d = FA.ICONS[name] || FA.ICONS['circle-question'];
    const a = label ? 'role="img" aria-label="' + String(label).replace(/[&"<>]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c]) + '"' : 'aria-hidden="true" focusable="false"';
    return '<svg class="fa-i" ' + a + ' viewBox="0 0 ' + d[0] + ' ' + d[1] + '" width="1em" height="1em"><path fill="currentColor" d="' + d[2] + '"/></svg>';
  };
  FA.icon = function (name, label) {
    const t = document.createElement('template'); t.innerHTML = FA.svg(name, label); return t.content.firstChild;
  };
  return FA;
});
`;
require('fs').writeFileSync(process.argv[2], js);
console.log('icons', Object.keys(out).length, 'missing', miss.join(','), 'bytes', js.length);
