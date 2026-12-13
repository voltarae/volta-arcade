/* Volta's Arcade — pixel-art sprites, drawn from letter grids (one letter = one pixel colour,
   "." = see-through). No image files.
   The moth sprites are the FlannelBush Native Plant Arcade's own (its moth ranks), and the dog is
   the Rescue Arcade's, so the cabinets look like the games they open. The rest are drawn here. */
(function (root, factory) {
  const S = factory();
  if (typeof module === 'object' && module.exports) module.exports = S;
  else root.VA_SPRITES = S;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const mirror = half => half.map(r => r + r.split('').reverse().join(''));

  // Shared colours for the sprites drawn here.
  const PAL = {
    k: '#14101c', w: '#ffffff', y: '#f5c842', o: '#f08a24', r: '#d8402e', p: '#f08cae',
    g: '#3f8f4a', G: '#24593a', l: '#8fd16a', b: '#4a7fd4', B: '#2b3f7a', v: '#9a6ad6',
    V: '#5b3a8f', s: '#e9b48a', n: '#7a4a2a', N: '#4a2e1a', c: '#f6efd9', e: '#14101c',
    q: '#ff9db8', m: '#c9c3e6', z: '#fff6b0'
  };
  // The FlannelBush arcade's moth palette.
  const MOTH = { k: '#0d0d0d', t: '#2b8f8a', d: '#1e5260', l: '#a8dcd8', c: '#f6efd9', r: '#c2562d', w: '#ffffff' };
  // The Rescue Arcade's dog, in Sandy & the Crew's gold.
  const DOG = Object.assign({}, PAL, { c: '#f2b134', d: '#9c6326', l: '#fff3d6', p: '#f08cae', e: '#14101c' });

  const S = {};

  // ---- Cabinet screens ----
  S.star = { pal: PAL, rows: [
    '......k......',
    '.....kyk.....',
    '.....kyk.....',
    'kkkkkyyykkkkk',
    'kyyyyyyyyyyyk',
    '.kyykyyykyyk.',
    '..kyyyyyyyk..',
    '..kyykkkyyk..',
    '.kyyyyyyyyyk.',
    '.kyyykkkyyyk.',
    'kyyk.....kyyk',
    'kkk.......kkk'
  ] };

  S.dog = { pal: DOG, rows: mirror([
    '........',
    '...kkkkk',
    '..kccccc',
    '.kdkcccc',
    'kddkcccc',
    'kddkcwec',
    'kddkcwec',
    'kddkcccc',
    '.kdkccll',
    '..kkclkk',
    '...kcllp',
    '..kccccc',
    '.kcccccc',
    '.kcclccc',
    '.kcdcccc',
    '..kkkkkk'
  ]) };

  S.hummingbird = { pal: PAL, rows: [
    '.......kk.....',
    '......kgGk....',
    '.....kgwkGk...',
    'kkkkkggggGGk..',
    '....krrrggGGk.',
    '.....krrgggGGk',
    '......kgggGGk.',
    '.......kGGGk..',
    '........kGk...',
    '........kk....'
  ] };

  S.house = { pal: PAL, rows: [
    '.....kk.....',
    '....krrk....',
    '...krrrrk...',
    '..krrrrrrk..',
    '.krrrrrrrrk.',
    'kkkkkkkkkkkk',
    '.kcyycccnck.',
    '.kcyycccnck.',
    '.kccccccnck.',
    '.kkkkkkkkkk.',
    'lglglglglglg'
  ] };

  S.ladybug = { pal: PAL, rows: mirror([
    '...k..',
    '....kk',
    '...kkk',
    '..krrk',
    '.krkrk',
    '.krrrk',
    'krkrrk',
    'krrrrk',
    '.krkrk',
    '..kkkk'
  ]) };

  S.card = { pal: PAL, rows: [
    'kkkkkkkkkk',
    'kcccccccck',
    'kccccglcck',
    'kcccgglcck',
    'kccgglccck',
    'kccGglccck',
    'kcccGcccck',
    'kcccGcccck',
    'kcccccccck',
    'kcBBBBBBck',
    'kcccccccck',
    'kcBBBBccck',
    'kcccccccck',
    'kkkkkkkkkk'
  ] };

  S.poppy = { pal: PAL, rows: [
    '.kk.....kk.',
    'kook...kook',
    'koook.koook',
    'kooookooook',
    '.kooooooook',
    '.koooyoooo.',
    '..kooyook..',
    '...kkgkk...',
    '.....g.....',
    '..lg.g.....',
    '...lgg.gl..',
    '.....ggl...',
    '.....g.....'
  ] };

  S.lupine = { pal: PAL, rows: [
    '...v...',
    '..vVv..',
    '.vvVvv.',
    '..vVv..',
    '.vvVvv.',
    '..vVv..',
    '.vvVvv.',
    '..vVv..',
    '...g...',
    '.l.g.l.',
    'llggglg',
    '.lgggl.'
  ] };

  S.sun = { pal: PAL, rows: [
    '.....y.....',
    '.y...y...y.',
    '..y.kkk.y..',
    '...kyyyk...',
    '..kyyyyyk..',
    'yykykyykyyy',
    '..kyyyyyk..',
    '...kykyk...',
    '..y.kkk.y..',
    '.y...y...y.',
    '.....b.....',
    '....bbb....',
    '....bbb....'
  ] };

  S.sprouts = { pal: PAL, rows: [
    '.........p.p.',
    '....v...ppqpp',
    '...vVv...pqp.',
    '....v...p.g.p',
    '.y..g.....g..',
    'yzy.g....lg..',
    '.yl.g.l...g..',
    '.lg.gl....gl.',
    '..g.g.....g..',
    'NNNNNNNNNNNNN',
    'nnnnnnnnnnnnn'
  ] };

  // A question badge: a white question mark on a rounded violet tile (drawn the right way round;
  // the marquees never mirror it).
  S.question = { pal: PAL, rows: [
    '..kkkkkkkk..',
    '.kvvvvvvvvk.',
    'kvvvwwwwvvvk',
    'kvvwwvvwwvvk',
    'kvvvvvvwwvvk',
    'kvvvvvwwvvvk',
    'kvvvvwwvvvvk',
    'kvvvvwwvvvvk',
    'kvvvvvvvvvvk',
    'kvvvvwwvvvvk',
    '.kvvvvvvvvk.',
    '..kkkkkkkk..'
  ] };

  S.caterpillar = { pal: MOTH, rows: [
    '............kk..',
    '...........kddk.',
    '..........kdddk.',
    '.kk.kk.kk.kdkddk',
    'klltlltlltkdddk.',
    'kttlttlttltdddk.',
    'kdtkdtkdtkdtdk..',
    '.kk.kk.kk.kkk...'
  ] };

  S.moth = { pal: MOTH, rows: [
    '...k.........k...',
    '....k.......k....',
    '.kk..kkkkkkk..kk.',
    'kllkkkdddddkkkllk',
    'kllltkkdddkktlllk',
    'klrrtlkdddkltrrlk',
    'klrcrtkdddktrcrlk',
    'klrrttkdddkttrrlk',
    '.klttdkkdkkdttlk.',
    '..kkkkkdddkkkkk..',
    '..ktdlkdddkldtk..',
    '..ktddkkdkkddtk..',
    '...kkk.kkk.kkk...'
  ] };

  S.silkmoth = { pal: MOTH, rows: [
    '..k...........k..',
    '...k.........k...',
    'kkk.k.kkkkk.k.kkk',
    'krrkkkkdddkkkkrrk',
    'krccrrkdddkrrccrk',
    'kcrkcrkdddkrckrck',
    'kccrrrkdddkrrrcck',
    'kdccccckdkcccccdk',
    '.kkkkkkdddkkkkkk.',
    '.krrcckdddkccrrk.',
    '.kcrkckdddkckrck.',
    '.kcrrckkdkkcrrck.',
    '..kkkk.kkk.kkkk..'
  ] };

  // ---- The town in the footer ----
  // People (side view, facing right). h = hair, a = top, j = trousers, s = skin; set per walker.
  S.walker = [
    [
      '..hhh..',
      '.hhhhh.',
      '.hhsss.',
      '.hhsks.',
      '..sss..',
      '.aaaa..',
      'aaaaas.',
      '.aaaa..',
      '.aaaa..',
      '.jjjj..',
      '.jj.jj.',
      'jj...jj',
      'kk...kk'
    ],
    [
      '..hhh..',
      '.hhhhh.',
      '.hhsss.',
      '.hhsks.',
      '..sss..',
      '.aaaa..',
      'aaaaas.',
      '.aaaa..',
      '.aaaa..',
      '.jjjj..',
      '..jjj..',
      '..jj...',
      '..kkk..'
    ]
  ];
  // Pets (side view, facing right). c = coat, d = darker coat, e = eye.
  S.dogSide = [
    [
      '........kk.',
      'k......kcck',
      'kk....kccek',
      '.kcccccccck',
      '.kccccccck.',
      '.kc.kc.kc..',
      '.k...k..k..'
    ],
    [
      '........kk.',
      '.k.....kcck',
      '.kk...kccek',
      '.kcccccccck',
      '.kccccccck.',
      '..kc.kc.kc.',
      '..k...k..k.'
    ]
  ];
  S.catSide = [
    [
      '.......k.k.',
      'k......kcck',
      'k......kcek',
      '.k.....kcck',
      '.kcccccccck',
      '.kcccccck..',
      '.kc.kc.kc..',
      '.k...k..k..'
    ],
    [
      '.......k.k.',
      '.k.....kcck',
      '.k.....kcek',
      '.k.....kcck',
      '.kcccccccck',
      '.kcccccck..',
      '..kc.kc.kc.',
      '..k...k..k.'
    ]
  ];
  // Native plants along the path (Wrightwood montane: lupine, scarlet penstemon,
  // sulphur buckwheat, Indian paintbrush, manzanita).
  S.plants = {
    lupine: { pal: PAL, rows: [
      '..v..',
      '.vVv.',
      '..v..',
      '.vVv.',
      '..v..',
      '.vVv.',
      '..g..',
      'l.g.l',
      'lgggl'
    ] },
    penstemon: { pal: PAL, rows: [
      '..r..',
      '.r.r.',
      '..g.r',
      'r.g..',
      '.rg..',
      '..g.r',
      '.lgg.',
      'lgg.l'
    ] },
    buckwheat: { pal: PAL, rows: [
      '.yy.yy.',
      'yyyyyyy',
      '.y.g.y.',
      '..lgl..',
      '.lgggl.',
      'lgg.ggl'
    ] },
    paintbrush: { pal: PAL, rows: [
      '.o.',
      'ror',
      '.r.',
      'rgr',
      '.g.',
      'lgl',
      '.g.'
    ] },
    manzanita: { pal: PAL, rows: [
      '..lgggl..',
      '.lggGggl.',
      'lgggGgggl',
      '.lgNgNgl.',
      '...NnN...',
      '...N.N...',
      '...n.n...'
    ] }
  };

  S.PAL = PAL;
  S.MOTH = MOTH;

  // Picture of a sprite as SVG markup (crisp pixels). Hidden from screen readers: the words carry the meaning.
  S.svg = function (name, cls) {
    const sp = S[name];
    if (!sp || !sp.rows) return '';
    const rows = sp.rows, w = rows[0].length, h = rows.length;
    let r = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        let n = 1;
        while (row[x + n] === ch) n++;
        if (sp.pal[ch]) r += '<rect x="' + x + '" y="' + y + '" width="' + n + '" height="1" fill="' + sp.pal[ch] + '"/>';
        x += n;
      }
    });
    return '<svg class="' + (cls || 'sprite') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h +
      '" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' + r + '</svg>';
  };

  // Draw a grid onto a canvas, flipped when facing left.
  S.draw = function (ctx, rows, pal, x, y, flip) {
    const w = rows[0].length;
    for (let j = 0; j < rows.length; j++) {
      const row = rows[j];
      for (let i = 0; i < w; i++) {
        const col = pal[row[i]];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x + (flip ? w - 1 - i : i), y + j, 1, 1);
      }
    }
  };

  return S;
});
