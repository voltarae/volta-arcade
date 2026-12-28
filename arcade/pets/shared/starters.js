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
    {"id": "dog-pit", "name": "Grey pit bull", "species": "dog", "parts": [["fur", "#7f8aa2"], ["", "#4e566c"], ["light", "#f6efe6"], ["eyes", "#b8772e"], ["nose", "#3a3240"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.433, "neck": 0.485},
    {"id": "dog-pitbrown", "name": "Brown pit bull", "species": "dog", "parts": [["fur", "#9c5c36"], ["", "#5e3018"], ["light", "#f8ecdc"], ["eyes", "#b8852f"], ["nose", "#6b3a34"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.433, "neck": 0.485},
    {"id": "dog-bullterrier", "name": "Bull terrier", "species": "dog", "parts": [["fur", "#f0e8e2"], ["markings", "#352c3a"], ["", "#ffffff"], ["eyes", "#4a2c1a"], ["nose", "#241a26"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.417, "neck": 0.497},
    {"id": "dog-bulldog", "name": "Bulldog", "species": "dog", "parts": [["fur", "#c08048"], ["", "#7d4d2c"], ["light", "#f8efe2"], ["eyes", "#5c3418"], ["nose", "#241c2c"], ["collar", "#c2255c"]], "top": 0.289, "eye": 0.426, "neck": 0.465},
    {"id": "dog-shep", "name": "German shepherd", "species": "dog", "parts": [["fur", "#bd7f3e"], ["markings", "#2c2230"], ["light", "#e0ae6c"], ["eyes", "#8a5524"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.281, "eye": 0.454, "neck": 0.509},
    {"id": "dog-fluffy", "name": "Fluffy white dog", "species": "dog", "parts": [["fur", "#f3eeea"], ["", "#cbbccb"], ["", "#ffffff"], ["eyes", "#3a2418"], ["nose", "#1f1826"], ["collar", "#c2255c"]], "top": 0.195, "eye": 0.451, "neck": 0.451},
    {"id": "dog-dalmatian", "name": "Dalmatian", "species": "dog", "parts": [["fur", "#f1edee"], ["markings", "#2a2432"], ["", "#ffffff"], ["eyes", "#8a5424"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.43, "neck": 0.479},
    {"id": "dog-doberman", "name": "Doberman", "species": "dog", "parts": [["fur", "#332b3a"], ["", "#17111d"], ["", "#3a3242"], ["tan", "#b8622a"], ["eyes", "#9a5a22"], ["nose", "#17111d"], ["collar", "#c2255c"]], "top": 0.289, "eye": 0.46, "neck": 0.511},
    {"id": "dog-cattle", "name": "Cattle dog", "species": "dog", "parts": [["fur", "#8893a8"], ["markings", "#3d394c"], ["light", "#b9c1d0"], ["tan", "#b06c38"], ["eyes", "#7a4a24"], ["nose", "#1c1622"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.433, "neck": 0.484},
    {"id": "dog-lab", "name": "Yellow Lab", "species": "dog", "parts": [["fur", "#d3a75e"], ["", "#a87a3a"], ["light", "#ecd09a"], ["eyes", "#6a3c1c"], ["nose", "#2b1f26"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.428, "neck": 0.483},
    {"id": "dog-beagle", "name": "Beagle", "species": "dog", "parts": [["fur", "#a8623a"], ["", "#33262e"], ["light", "#f8f0e4"], ["eyes", "#6a3c1c"], ["nose", "#241a26"], ["collar", "#c2255c"]], "top": 0.273, "eye": 0.437, "neck": 0.452},
    {"id": "dog-chi", "name": "Chihuahua", "species": "dog", "parts": [["fur", "#d08d4c"], ["", "#95592a"], ["light", "#f6dfbf"], ["eyes", "#5a3018"], ["", "#2b1f2c"], ["collar", "#c2255c"]], "top": 0.25, "eye": 0.449, "neck": 0.404},
    {"id": "dog-poodle", "name": "Poodle", "species": "dog", "parts": [["fur", "#cf9360"], ["", "#8a4a28"], ["light", "#e6b486"], ["eyes", "#4a2814"], ["nose", "#241a26"], ["collar", "#c2255c"]], "top": 0.156, "eye": 0.445, "neck": 0.498}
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
