/* Volta's Arcade — the games on the floor.
   To add a game, add an entry to GAMES. Each cabinet takes its colours from `theme`;
   the tests check that every text colour stays readable on its background (WCAG AA, 4.5:1).
   `sprite` is a name from sprites.js, shown on the cabinet's screen. */
(function (root, factory) {
  const D = factory();
  if (typeof module === 'object' && module.exports) module.exports = D;
  else root.VA_DATA = D;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FBG = 'https://arcade.flannelbushgardens.com/';

  // Where the Pet Game (the Rescue Arcade) lives on this site (the site's front page, one folder up), and the rescues it can show.
  // A rescue's id is its folder name in the Rescue Arcade (arcade/rescues/<id>/).
  const PET_ARCADE = 'pets/';
  const RESCUES = [
    { id: 'sandy-and-the-crew', name: 'Sandy & the Crew Animal Rescue', place: 'Pomona, CA' }
  ];

  const SECTIONS = [
    {
      id: 'volta',
      title: "Volta's games",
      blurb: 'Light up a sky of skills, or play with the animals of a real rescue.'
    },
    {
      id: 'flannelbush',
      title: 'FlannelBush Native Plant Arcade',
      blurb: 'Learn California native plants and the pollinators they feed. These cabinets open the games at the FlannelBush Native Plant Arcade, where you can also load your own plant decks.',
      more: { href: FBG, text: 'Open the whole FlannelBush Native Plant Arcade' }
    }
  ];

  const GAMES = [
    {
      id: 'starmatic', section: 'volta', title: 'Starmatic', sprite: 'star',
      tag: 'Learning RPG',
      blurb: 'Set a goal and every skill on the way becomes a galaxy. Your classes and study hours light up its stars.',
      href: 'https://voltarae.github.io/starmatic/', where: 'voltarae.github.io',
      theme: { body: '#0b2725', trim: '#139a93', ink: '#f4f4f2', marquee: '#f5c842', marqueeInk: '#0b2725',
        screen1: '#050f24', screen2: '#0b5d59', btn: '#f5c842', btnInk: '#14101c' }
    },
    {
      id: 'pets', section: 'volta', title: 'The Pet Game', sprite: 'dog',
      tag: 'Rescue Arcade',
      blurb: "Flash cards of a rescue's adoptable dogs, the Rescue Run maze, a pet facts quiz and a pixel pet portrait maker.",
      href: PET_ARCADE, where: 'this site', rescuePicker: true,
      theme: { body: '#1d5f7a', trim: '#f2b134', ink: '#ffffff', marquee: '#f2b134', marqueeInk: '#1a1630',
        screen1: '#1a1630', screen2: '#3a2e6a', btn: '#f2b134', btnInk: '#1a1630' }
    },
    {
      id: 'pollinator-maze', section: 'flannelbush', title: 'Pollinator Maze', sprite: 'hummingbird',
      tag: 'Maze',
      blurb: 'Guide a pollinator through a hedge maze, visiting every wildflower while you dodge The Fogger.',
      href: FBG + 'pollinator-maze/', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#1f4d2b', trim: '#8fd16a', ink: '#ffffff', marquee: '#ff9db8', marqueeInk: '#2a0f1a',
        screen1: '#173d22', screen2: '#3f8f4a', btn: '#ff9db8', btnInk: '#2a0f1a' }
    },
    {
      id: 'right-plant', section: 'flannelbush', title: 'Right Plant, Right Place', sprite: 'house',
      tag: 'Garden quiz',
      blurb: "Read a spot's sun, water and soil, then pick the native that will thrive there.",
      href: FBG + '#play=right-plant', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#3b2a1a', trim: '#e8a623', ink: '#fff6e6', marquee: '#e8a623', marqueeInk: '#1e1208',
        screen1: '#4f8fc9', screen2: '#b8e3a0', btn: '#e8a623', btnInk: '#1e1208' }
    },
    {
      id: 'guess-the-guests', section: 'flannelbush', title: 'Guess the Guests!', sprite: 'ladybug',
      tag: 'Wildlife quiz',
      blurb: 'See a native plant and choose the bee, hummingbird, butterfly or bird it feeds.',
      href: FBG + '#play=guess-the-guests', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#5a1620', trim: '#f6efd9', ink: '#ffffff', marquee: '#f6efd9', marqueeInk: '#5a1620',
        screen1: '#2b5d2f', screen2: '#8fd16a', btn: '#f6efd9', btnInk: '#5a1620' }
    },
    {
      id: 'study-flip', section: 'flannelbush', title: 'Study Flip', sprite: 'card',
      tag: 'Flash cards',
      blurb: 'Flip each plant card, then sort it into Know it or Still learning until you know them all.',
      href: FBG + '#play=study-flip', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#16332f', trim: '#22ac9c', ink: '#ffffff', marquee: '#22ac9c', marqueeInk: '#0b1f1c',
        screen1: '#0f2a27', screen2: '#22ac9c', btn: '#22ac9c', btnInk: '#0b1f1c' }
    },
    {
      id: 'name-that-plant', section: 'flannelbush', title: 'Name That Plant', sprite: 'poppy',
      tag: 'Photo quiz',
      blurb: "See a plant's photo and choose its name from four answers.",
      href: FBG + '#play=name-that-plant', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#2a1a4a', trim: '#f08a24', ink: '#ffffff', marquee: '#f08a24', marqueeInk: '#1a0d05',
        screen1: '#3d2a6e', screen2: '#8a6ad6', btn: '#f08a24', btnInk: '#1a0d05' }
    },
    {
      id: 'sci-name-match', section: 'flannelbush', title: 'Sci-Name Match', sprite: 'lupine',
      tag: 'Matching',
      blurb: 'Match each common name to its scientific name, six pairs at a time.',
      href: FBG + '#play=sci-name-match', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#1e2a28', trim: '#769c5b', ink: '#ffffff', marquee: '#9cc77f', marqueeInk: '#0d140b',
        screen1: '#1e2a28', screen2: '#5b3a8f', btn: '#9cc77f', btnInk: '#0d140b' }
    },
    {
      id: 'feature-quiz', section: 'flannelbush', title: 'Feature Quiz', sprite: 'sun',
      tag: 'Plant facts',
      blurb: "Answer questions about each plant's sun, water, bloom, soil and habitat.",
      href: FBG + '#play=feature-quiz', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#1b3a5c', trim: '#f5c842', ink: '#ffffff', marquee: '#f5c842', marqueeInk: '#1b3a5c',
        screen1: '#2b6fb0', screen2: '#9fd3f5', btn: '#f5c842', btnInk: '#14101c' }
    },
    {
      id: 'what-blooms-next', section: 'flannelbush', title: 'What Blooms Next?', sprite: 'sprouts',
      tag: 'Bloom order',
      blurb: 'Put plants in bloom order, earliest to latest, to plan color all year.',
      href: FBG + '#play=what-blooms-next', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#4a1a3a', trim: '#da5f79', ink: '#ffffff', marquee: '#f08ca6', marqueeInk: '#1a0510',
        screen1: '#7fc4e8', screen2: '#d9f0c8', btn: '#f08ca6', btnInk: '#1a0510' }
    },
    {
      id: 'odd-one-out', section: 'flannelbush', title: 'Odd One Out', sprite: 'question',
      tag: 'Puzzle',
      blurb: "Three plants share a trait and one doesn't. Spot the odd plant out.",
      href: FBG + '#play=odd-one-out', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#222222', trim: '#8fd16a', ink: '#ffffff', marquee: '#8fd16a', marqueeInk: '#10200a',
        screen1: '#2b3f7a', screen2: '#4a7fd4', btn: '#8fd16a', btnInk: '#10200a' }
    },
    {
      id: 'pollinator-cards', section: 'flannelbush', title: 'Pollinator Flash Cards', sprite: 'caterpillar',
      tag: 'Flash cards',
      blurb: "Flip-card flash cards for Wrightwood's bees, butterflies, moths and hover flies.",
      href: FBG + '#play=pollinator-cards', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#0e3b3a', trim: '#a8dcd8', ink: '#ffffff', marquee: '#a8dcd8', marqueeInk: '#0e3b3a',
        screen1: '#f6efd9', screen2: '#a8dcd8', btn: '#a8dcd8', btnInk: '#0e3b3a' }
    },
    {
      id: 'name-that-pollinator', section: 'flannelbush', title: 'Name That Pollinator!', sprite: 'moth',
      tag: 'Photo quiz',
      blurb: 'See a native pollinator and pick its name, like Name That Plant for the garden’s guests.',
      href: FBG + '#play=name-that-pollinator', where: 'arcade.flannelbushgardens.com',
      theme: { body: '#2b1d3d', trim: '#c2562d', ink: '#ffffff', marquee: '#f6efd9', marqueeInk: '#2b1d3d',
        screen1: '#14223a', screen2: '#2b5d6e', btn: '#f6efd9', btnInk: '#2b1d3d' }
    }
  ];

  function petHref(rescueId) {
    return PET_ARCADE + '?rescue=' + encodeURIComponent(rescueId);
  }

  return { GAMES, SECTIONS, RESCUES, PET_ARCADE, petHref };
});
