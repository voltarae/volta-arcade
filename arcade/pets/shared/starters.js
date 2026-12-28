/* Rescue Arcade — the animals and things to wear that Pixel Studio starts from. Made by the site's art scripts.
   Each animal is starters/<id>-<64|128>.webp: its picture on the left, and on the right which part every
   pixel belongs to (red ÷ 25 = position in `parts`, 0 = none; a part with no name hardly shows). top, eye and neck say where things to wear sit. */
(function (root) {
  const v = typeof document !== 'undefined' && document.currentScript ? (document.currentScript.src.split('?')[1] || '') : '';
  root.STARTERS = {
  url: (id, size) => 'shared/starters/' + id + '-' + size + '.webp' + (v ? '?' + v : ''),
  looks: [
    {"id": "cat-orange", "name": "Orange tabby", "species": "cat", "parts": [["fur", "#e08a35"], ["markings", "#a8501c"], ["light", "#f8d9a8"], ["eyes", "#8fc24a"], ["nose", "#e88a86"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-black", "name": "Black cat", "species": "cat", "parts": [["fur", "#352c48"], ["", "#1b1230"], ["light", "#40365a"], ["eyes", "#f2c230"], ["nose", "#4a3550"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-grey", "name": "Grey tabby", "species": "cat", "parts": [["fur", "#8c93a8"], ["markings", "#4c5370"], ["light", "#c4cad8"], ["eyes", "#e6b93c"], ["nose", "#c98390"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-brown", "name": "Brown tabby", "species": "cat", "parts": [["fur", "#a07650"], ["markings", "#49301f"], ["light", "#e0c199"], ["eyes", "#a9c94c"], ["nose", "#c4736a"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-calico", "name": "Calico", "species": "cat", "parts": [["fur", "#f6ebdc"], ["markings", "#d97a2b"], ["markings2", "#3a2c3c"], ["light", "#fff8ec"], ["eyes", "#7fb65a"], ["nose", "#ef9a97"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-tuxedo", "name": "Tuxedo", "species": "cat", "parts": [["fur", "#38304c"], ["", "#1d1432"], ["light", "#fbf6ee"], ["eyes", "#86cf6a"], ["nose", "#e88a92"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-siamese", "name": "Siamese", "species": "cat", "parts": [["fur", "#efdcc0"], ["markings", "#5a3d38"], ["light", "#f9edd8"], ["eyes", "#4fb1e8"], ["nose", "#6d4a48"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-white", "name": "White cat", "species": "cat", "parts": [["fur", "#f2eef4"], ["", "#b7abc8"], ["light", "#ffffff"], ["eyes", "#63bfe0"], ["nose", "#f2a0a5"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-whiteorange", "name": "White with orange", "species": "cat", "parts": [["fur", "#f7f1ee"], ["markings", "#e08a35"], ["light", "#ffffff"], ["eyes", "#8fc24a"], ["nose", "#f0989a"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "cat-whitegrey", "name": "White with grey", "species": "cat", "parts": [["fur", "#f1f1f7"], ["markings", "#7f87a0"], ["light", "#ffffff"], ["eyes", "#e6b93c"], ["nose", "#eb9aa6"], ["collar", "#c2255c"]], "top": 0.28, "eye": 0.49, "neck": 0.49},
    {"id": "dog-pit", "name": "Grey pit bull", "species": "dog", "parts": [["fur", "#8a93a6"], ["", "#4e566c"], ["light", "#fbf6ee"], ["eyes", "#9a6630"], ["nose", "#3a3448"], ["collar", "#c2255c"]], "top": 0.275, "eye": 0.465, "neck": 0.485},
    {"id": "dog-pitbrown", "name": "Brown pit bull", "species": "dog", "parts": [["fur", "#a9653a"], ["", "#5e3018"], ["light", "#fdf3e4"], ["eyes", "#a8792f"], ["nose", "#6b3a34"], ["collar", "#c2255c"]], "top": 0.275, "eye": 0.465, "neck": 0.485},
    {"id": "dog-bullterrier", "name": "Bull terrier", "species": "dog", "parts": [["fur", "#f4eeec"], ["markings", "#3a3040"], ["", "#ffffff"], ["eyes", "#3b2618"], ["nose", "#221a28"], ["collar", "#c2255c"]], "top": 0.235, "eye": 0.444, "neck": 0.485},
    {"id": "dog-bulldog", "name": "Bulldog", "species": "dog", "parts": [["fur", "#c98f58"], ["markings", "#7d4d2c"], ["light", "#fdf6ec"], ["eyes", "#5c3418"], ["nose", "#241c2c"], ["collar", "#c2255c"]], "top": 0.297, "eye": 0.483, "neck": 0.485},
    {"id": "dog-shep", "name": "German shepherd", "species": "dog", "parts": [["fur", "#c98d4a"], ["markings", "#2a2130"], ["", "#dba762"], ["eyes", "#8a5524"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.29, "eye": 0.49, "neck": 0.485},
    {"id": "dog-fluffy", "name": "Fluffy white dog", "species": "dog", "parts": [["fur", "#f8f3f0"], ["markings", "#cbbccb"], ["light", "#ffffff"], ["eyes", "#3a2418"], ["nose", "#1f1826"], ["collar", "#c2255c"]], "top": 0.265, "eye": 0.491, "neck": 0.485},
    {"id": "dog-dalmatian", "name": "Dalmatian", "species": "dog", "parts": [["fur", "#f6f3f5"], ["markings", "#2a2432"], ["light", "#ffffff"], ["eyes", "#7a4a24"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.265, "eye": 0.475, "neck": 0.485},
    {"id": "dog-doberman", "name": "Doberman", "species": "dog", "parts": [["fur", "#2f2836"], ["", "#17111d"], ["tan", "#b8652c"], ["", "#3a3242"], ["eyes", "#8a5020"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.29, "eye": 0.495, "neck": 0.485},
    {"id": "dog-cattle", "name": "Cattle dog", "species": "dog", "parts": [["fur", "#8c97ab"], ["markings", "#2f2c3c"], ["tan", "#b9743c"], ["light", "#c9cfda"], ["eyes", "#7a4a24"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.287, "eye": 0.482, "neck": 0.485},
    {"id": "dog-lab", "name": "Yellow Lab", "species": "dog", "parts": [["fur", "#e3bd7c"], ["", "#b9853f"], ["light", "#f6e3ba"], ["eyes", "#6a401f"], ["nose", "#3b2a33"], ["collar", "#c2255c"]], "top": 0.263, "eye": 0.475, "neck": 0.485},
    {"id": "dog-beagle", "name": "Beagle", "species": "dog", "parts": [["fur", "#b9683a"], ["markings", "#30232c"], ["light", "#fffaf0"], ["eyes", "#5a3420"], ["nose", "#221a28"], ["collar", "#c2255c"]], "top": 0.263, "eye": 0.475, "neck": 0.485},
    {"id": "dog-chi", "name": "Chihuahua", "species": "dog", "parts": [["fur", "#d99a5c"], ["markings", "#a5662f"], ["light", "#f8e0bd"], ["eyes", "#4d2b18"], ["nose", "#2b1f2c"], ["collar", "#c2255c"]], "top": 0.237, "eye": 0.475, "neck": 0.485},
    {"id": "dog-poodle", "name": "Poodle", "species": "dog", "parts": [["fur", "#f1e4d6"], ["markings", "#c7ab90"], ["light", "#fff6ea"], ["eyes", "#4d3020"], ["nose", "#2b1f2c"], ["collar", "#c2255c"]], "top": 0.16, "eye": 0.475, "neck": 0.485}
  ],
  extras: [
    {"id": "bow", "name": "Bow", "at": "top", "color": "#e0457b"},
    {"id": "hat", "name": "Party hat", "at": "top", "color": "#5b3fd0"},
    {"id": "crown", "name": "Crown", "at": "top", "color": "#ffc83a"},
    {"id": "glasses", "name": "Sunglasses", "at": "eye", "color": "#e0457b"},
    {"id": "round", "name": "Round glasses", "at": "eye", "color": "#c98a2a"},
    {"id": "bandana", "name": "Bandana", "at": "neck", "color": "#d8323c"},
    {"id": "flower", "name": "Flower", "at": "top", "color": "#ffffff"},
    {"id": "scarf", "name": "Scarf", "at": "neck", "color": "#2f8f9c"}
  ]
  };
  if (typeof module === 'object' && module.exports) module.exports = root.STARTERS;
})(typeof self !== 'undefined' ? self : this);
