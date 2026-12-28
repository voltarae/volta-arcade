/* Rescue Arcade — the animals and things to wear that Pixel Studio starts from. Made by the site's art scripts.
   Each animal is starters/<id>-<64|128>.webp: its picture on the left, and on the right which part every
   pixel belongs to (red ÷ 25 = position in `parts`, 0 = none; a part with no name hardly shows). top, eye and neck say where things to wear sit. */
(function (root) {
  const v = typeof document !== 'undefined' && document.currentScript ? (document.currentScript.src.split('?')[1] || '') : '';
  root.STARTERS = {
  url: (id, size) => 'shared/starters/' + id + '-' + size + '.webp' + (v ? '?' + v : ''),
  looks: [
    {"id": "cat-orange", "name": "Orange tabby", "species": "cat", "parts": [["fur", "#e08a35"], ["markings", "#a8501c"], ["light", "#f8d9a8"], ["eyes", "#8fc24a"], ["nose", "#e88a86"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-black", "name": "Black cat", "species": "cat", "parts": [["fur", "#352c48"], ["", "#1b1230"], ["light", "#40365a"], ["eyes", "#f2c230"], ["nose", "#4a3550"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-grey", "name": "Grey tabby", "species": "cat", "parts": [["fur", "#8c93a8"], ["markings", "#4c5370"], ["light", "#c4cad8"], ["eyes", "#e6b93c"], ["nose", "#c98390"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-brown", "name": "Brown tabby", "species": "cat", "parts": [["fur", "#a07650"], ["markings", "#49301f"], ["light", "#e0c199"], ["eyes", "#a9c94c"], ["nose", "#c4736a"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-calico", "name": "Calico", "species": "cat", "parts": [["fur", "#f6ebdc"], ["markings", "#d97a2b"], ["markings2", "#3a2c3c"], ["light", "#fff8ec"], ["eyes", "#7fb65a"], ["nose", "#ef9a97"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-tuxedo", "name": "Tuxedo", "species": "cat", "parts": [["fur", "#38304c"], ["", "#1d1432"], ["light", "#fbf6ee"], ["eyes", "#86cf6a"], ["nose", "#e88a92"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-siamese", "name": "Siamese", "species": "cat", "parts": [["fur", "#efdcc0"], ["markings", "#5a3d38"], ["light", "#f9edd8"], ["eyes", "#4fb1e8"], ["nose", "#6d4a48"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-white", "name": "White cat", "species": "cat", "parts": [["fur", "#f2eef4"], ["", "#b7abc8"], ["light", "#ffffff"], ["eyes", "#63bfe0"], ["nose", "#f2a0a5"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-whiteorange", "name": "White with orange", "species": "cat", "parts": [["fur", "#f7f1ee"], ["markings", "#e08a35"], ["light", "#ffffff"], ["eyes", "#8fc24a"], ["nose", "#f0989a"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "cat-whitegrey", "name": "White with grey", "species": "cat", "parts": [["fur", "#f1f1f7"], ["markings", "#7f87a0"], ["light", "#ffffff"], ["eyes", "#e6b93c"], ["nose", "#eb9aa6"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.47, "neck": 0.44},
    {"id": "dog-pit", "name": "Grey pit bull", "species": "dog", "parts": [["fur", "#8a93a6"], ["", "#4e566c"], ["light", "#fbf6ee"], ["eyes", "#9a6630"], ["nose", "#3a3448"], ["collar", "#c2255c"]], "top": 0.257, "eye": 0.42, "neck": 0.41},
    {"id": "dog-pitbrown", "name": "Brown pit bull", "species": "dog", "parts": [["fur", "#a9653a"], ["", "#5e3018"], ["light", "#fdf3e4"], ["eyes", "#a8792f"], ["nose", "#6b3a34"], ["collar", "#c2255c"]], "top": 0.257, "eye": 0.42, "neck": 0.41},
    {"id": "dog-bullterrier", "name": "Bull terrier", "species": "dog", "parts": [["fur", "#f4eeec"], ["markings", "#3a3040"], ["", "#ffffff"], ["eyes", "#3b2618"], ["nose", "#221a28"], ["collar", "#c2255c"]], "top": 0.222, "eye": 0.402, "neck": 0.41},
    {"id": "dog-bulldog", "name": "Bulldog", "species": "dog", "parts": [["fur", "#c98f58"], ["markings", "#7d4d2c"], ["light", "#fdf6ec"], ["eyes", "#5c3418"], ["nose", "#241c2c"], ["collar", "#c2255c"]], "top": 0.275, "eye": 0.435, "neck": 0.41},
    {"id": "dog-shep", "name": "German shepherd", "species": "dog", "parts": [["fur", "#c98440"], ["markings", "#2a2130"], ["", "#dba05a"], ["", "#8a5524"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.269, "eye": 0.441, "neck": 0.41},
    {"id": "dog-mal", "name": "Belgian Malinois", "species": "dog", "parts": [["fur", "#cd8f4e"], ["markings", "#231b28"], ["", "#e0b27a"], ["", "#8a5524"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.275, "eye": 0.442, "neck": 0.41},
    {"id": "dog-dutch", "name": "Dutch shepherd", "species": "dog", "parts": [["fur", "#a87840"], ["markings", "#251c26"], ["", "#c39455"], ["", "#8f5a26"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.442, "neck": 0.41},
    {"id": "dog-husky", "name": "Husky", "species": "dog", "parts": [["fur", "#6b7388"], ["markings", "#343647"], ["light", "#fbf8f8"], ["eyes", "#4fb4ea"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.263, "eye": 0.435, "neck": 0.41},
    {"id": "dog-shiba", "name": "Shiba Inu", "species": "dog", "parts": [["fur", "#d9813c"], ["", "#9a4c1e"], ["light", "#fdf0dc"], ["eyes", "#4a2814"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.275, "eye": 0.448, "neck": 0.41},
    {"id": "dog-fluffy", "name": "Fluffy white dog", "species": "dog", "parts": [["fur", "#f8f3f0"], ["markings", "#cbbccb"], ["light", "#ffffff"], ["eyes", "#3a2418"], ["nose", "#1f1826"], ["collar", "#c2255c"]], "top": 0.248, "eye": 0.442, "neck": 0.41},
    {"id": "dog-dalmatian", "name": "Dalmatian", "species": "dog", "parts": [["fur", "#f6f3f5"], ["markings", "#2a2432"], ["light", "#ffffff"], ["eyes", "#7a4a24"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.248, "eye": 0.428, "neck": 0.41},
    {"id": "dog-doberman", "name": "Doberman", "species": "dog", "parts": [["fur", "#2f2836"], ["", "#17111d"], ["tan", "#b8652c"], ["", "#3a3242"], ["eyes", "#8a5020"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.269, "eye": 0.446, "neck": 0.41},
    {"id": "dog-cattle", "name": "Cattle dog", "species": "dog", "parts": [["fur", "#8c97ab"], ["markings", "#2f2c3c"], ["tan", "#b9743c"], ["light", "#c9cfda"], ["eyes", "#7a4a24"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.267, "eye": 0.435, "neck": 0.41},
    {"id": "dog-rottie", "name": "Rottweiler", "species": "dog", "parts": [["fur", "#2f2733"], ["", "#17111d"], ["tan", "#b9642c"], ["", "#3a303c"], ["eyes", "#6a3c1a"], ["nose", "#120c16"], ["collar", "#c2255c"]], "top": 0.261, "eye": 0.433, "neck": 0.41},
    {"id": "dog-corgi", "name": "Corgi", "species": "dog", "parts": [["fur", "#d6853f"], ["", "#97501f"], ["light", "#fdf7ee"], ["eyes", "#5a3018"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.277, "eye": 0.442, "neck": 0.41},
    {"id": "dog-aussie", "name": "Australian shepherd", "species": "dog", "parts": [["fur", "#8e9ab2"], ["markings", "#39374a"], ["tan", "#b56a35"], ["light", "#fbf8f8"], ["eyes", "#58b2e4"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.254, "eye": 0.431, "neck": 0.41},
    {"id": "dog-lab", "name": "Yellow Lab", "species": "dog", "parts": [["fur", "#dcb471"], ["", "#94652f"], ["light", "#f3dcae"], ["eyes", "#6a401f"], ["nose", "#3b2a33"], ["collar", "#c2255c"]], "top": 0.246, "eye": 0.428, "neck": 0.41},
    {"id": "dog-golden", "name": "Golden retriever", "species": "dog", "parts": [["fur", "#dc9f4e"], ["", "#a5662a"], ["light", "#f6d9a4"], ["eyes", "#5a3418"], ["nose", "#2b1f2c"], ["collar", "#c2255c"]], "top": 0.246, "eye": 0.428, "neck": 0.41},
    {"id": "dog-frenchie", "name": "French bulldog", "species": "dog", "parts": [["fur", "#dcb07c"], ["", "#8a5a34"], ["light", "#fbf0dd"], ["eyes", "#4a2c18"], ["nose", "#2a2028"], ["collar", "#c2255c"]], "top": 0.292, "eye": 0.448, "neck": 0.41},
    {"id": "dog-boston", "name": "Boston terrier", "species": "dog", "parts": [["fur", "#332b3c"], ["", "#191220"], ["light", "#fbf7f5"], ["eyes", "#5a3418"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.287, "eye": 0.45, "neck": 0.41},
    {"id": "dog-pug", "name": "Pug", "species": "dog", "parts": [["fur", "#dcb888"], ["markings", "#2b222e"], ["", "#efd6ae"], ["eyes", "#4a2c18"], ["nose", "#120c16"], ["collar", "#c2255c"]], "top": 0.275, "eye": 0.452, "neck": 0.41},
    {"id": "dog-dachshund", "name": "Dachshund", "species": "dog", "parts": [["fur", "#a65a2e"], ["", "#5e2c18"], ["light", "#d18f58"], ["eyes", "#4a2814"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.271, "eye": 0.44, "neck": 0.41},
    {"id": "dog-terrier", "name": "Scruffy terrier", "species": "dog", "parts": [["fur", "#b98d5c"], ["markings", "#6b4a34"], ["light", "#ecd5ae"], ["eyes", "#3f2616"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.267, "eye": 0.441, "neck": 0.41},
    {"id": "dog-beagle", "name": "Beagle", "species": "dog", "parts": [["fur", "#b9683a"], ["", "#4a2a22"], ["light", "#fffaf0"], ["eyes", "#5a3420"], ["nose", "#221a28"], ["collar", "#c2255c"]], "top": 0.246, "eye": 0.428, "neck": 0.41},
    {"id": "dog-chi", "name": "Chihuahua", "species": "dog", "parts": [["fur", "#d9995a"], ["", "#95592a"], ["light", "#fbe8cc"], ["eyes", "#5a3018"], ["nose", "#2b1f2c"], ["collar", "#c2255c"]], "top": 0.257, "eye": 0.463, "neck": 0.41},
    {"id": "dog-poodle", "name": "Poodle", "species": "dog", "parts": [["fur", "#d98f58"], ["", "#8a4a28"], ["light", "#eab482"], ["eyes", "#4a2814"], ["nose", "#241a26"], ["collar", "#c2255c"]], "top": 0.175, "eye": 0.462, "neck": 0.41}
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
