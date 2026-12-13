/* Virtual Foster Pet rules: needs that change in real time, vet care on a schedule, games, learning and adoption.
   No page code here, so the tests can run it in Node.
   Time: one real hour is one pet hour, and one real day is one "month" of foster care. So monthly heartworm and
   flea prevention comes due once a day, and the yearly check-up with shots comes due every 12 days. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VP = {};
  VP.VERSION = 1;
  VP.MONTH = 24;          // pet hours in one foster month (one real day)
  VP.YEAR = VP.MONTH * 12;
  VP.MAX_BOND = 10;       // hearts
  VP.ADOPT_BOND = 8;
  VP.ADOPT_MONTHS = 2;    // foster months before adoption day can come
  VP.AWAY_CAP = 24;       // most pet hours counted while the page is closed
  VP.MAX_MESS = 3;
  VP.WORD_KNOWN = 3;      // finds before a toy word is learned
  VP.TRICK_KNOWN = 3;     // good practices before a trick is learned
  VP.NIGHT = [21, 7];     // bedtime and wake-up, local clock

  VP.NEEDS = [
    { id: 'food', label: 'Food', icon: 'bowl-food', color: '#f2a33a', awake: 9, asleep: 3 },
    { id: 'water', label: 'Water', icon: 'droplet', color: '#5ab8e6', awake: 11, asleep: 3 },
    { id: 'fun', label: 'Fun', icon: 'baseball', color: '#b48cf0', awake: 8, asleep: 0 },
    { id: 'rest', label: 'Rest', icon: 'bed', color: '#6fd08c', awake: 5, asleep: -12 },
    { id: 'clean', label: 'Clean', icon: 'soap', color: '#f08cae', awake: 3, asleep: 1 }
  ];

  const clamp = v => Math.max(0, Math.min(100, v));
  const nm = p => (p && p.name) || 'your foster pet';
  const isDog = p => !p || p.species !== 'cat';
  VP.isDog = isDog;

  function kindOf(pet) {
    const t = ((pet && pet.tagline) || '') + ' ' + ((pet && pet.story) || '');
    return {
      playful: /playful|energetic|goofy|\bfun\b|zoomies/i.test(t),
      cuddly: /cuddl|snuggl|affectionate|loving|lap/i.test(t),
      shy: /\bshy\b|timid|nervous|scared/i.test(t)
    };
  }

  VP.newState = function (pet, now) {
    const kind = kindOf(pet);
    return {
      v: VP.VERSION, petId: pet && pet.id, name: nm(pet), species: isDog(pet) ? 'dog' : 'cat',
      started: now, last: now, clock: 0, pace: 'normal', paused: false,
      m: { food: 70, water: 70, fun: 60, rest: 80, clean: 80 },
      bond: kind.shy ? 0 : 1, kind, lights: true, messes: 0, nextMess: 5,
      vet: { checkup: null, heartworm: null, fleas: null }, vetVisits: 0,
      lastCuddle: -99, treats: { month: 0, n: 0 },
      played: { facts: 0, fetch: 0, toys: 0, tricks: 0 },
      facts: [], toyWords: {}, tricks: {}, best: {}, log: []
    };
  };

  /* An old or broken save is replaced by a fresh one rather than crashing the page */
  VP.valid = st => !!(st && st.v === VP.VERSION && st.m && typeof st.clock === 'number' && st.vet && st.played);

  VP.month = st => Math.floor(st.clock / VP.MONTH);
  VP.isNight = h => h >= VP.NIGHT[0] || h < VP.NIGHT[1];
  VP.asleep = (st, hour) => VP.isNight(hour);

  function addLog(st, text) { st.log.unshift({ m: VP.month(st), text }); st.log = st.log.slice(0, 15); }
  VP.addLog = addLog;

  /* Let time pass. ms: real time since the last tick. hourNow: the local clock hour now (0–23, may have a fraction).
     speed: pet hours per real hour (1, except in the preview's fast mode). Returns what changed while away. */
  VP.tick = function (st, ms, hourNow, speed) {
    const out = { hours: 0, mess: 0, bond: 0 };
    if (st.paused || !(ms > 0)) return out;
    let hours = Math.min(VP.AWAY_CAP, (ms / 3600000) * (speed || 1));
    const slow = st.pace === 'relaxed' ? 0.5 : 1;
    const startBond = st.bond;
    let left = hours;
    while (left > 1e-9) {
      const dt = Math.min(0.25, left);
      const h = (((hourNow - (left - dt)) % 24) + 24) % 24;
      const night = VP.isNight(h);
      if (!night && !st.lights) st.lights = true;          // morning: the lights come on
      VP.NEEDS.forEach(n => {
        let d = night ? n.asleep : n.awake;
        if (n.id === 'fun' && st.kind && st.kind.playful && !night) d += 3;
        if (n.id === 'rest' && night && st.lights) d = -5;   // lights left on at night: lighter sleep
        st.m[n.id] = clamp(st.m[n.id] - d * dt * (d > 0 ? slow : 1));
      });
      st.clock += dt;
      if (!night && st.clock >= st.nextMess) {
        if (st.messes < VP.MAX_MESS) { st.messes++; st.m.clean = clamp(st.m.clean - 12); out.mess++; }
        st.nextMess = st.clock + 5;
      }
      // every pet hour: good care builds trust, a need at zero worries the pet
      const before = Math.floor((st.clock - dt) + 1e-9), after = Math.floor(st.clock + 1e-9);
      if (after > before) {
        const lo = Math.min(...VP.NEEDS.map(n => st.m[n.id]));
        if (lo >= 50 && VP.health(st) >= 70) st.bond = Math.min(VP.MAX_BOND, st.bond + 0.05);
        else if (lo <= 0) st.bond = Math.max(0, st.bond - 0.1);
      }
      left -= dt;
    }
    // While the page was closed, a pet never loses more than one heart
    if (st.bond < startBond - 1) st.bond = Math.max(0, startBond - 1);
    out.hours = hours; out.bond = st.bond - startBond;
    return out;
  };

  /* ── Vet care ── */
  VP.VET = {
    checkup: { title: 'Yearly check-up and shots', every: VP.YEAR, icon: 'stethoscope', source: 'avmaVaccines',
      what: (p, young) => 'A full exam, a teeth check, and core vaccines like rabies and distemper' + (isDog(p) ? ', plus a heartworm test' : '') + '.' + (young ? ' Young ' + (isDog(p) ? 'puppies' : 'kittens') + ' get a series of shots that starts at 6 to 8 weeks old, with the last dose at 16 weeks or older.' : ''),
      why: 'Vaccines guard against life-threatening diseases found in wildlife, like rabies and distemper. A vet should also check a pet’s teeth at least once a year.' },
    heartworm: { title: 'Monthly heartworm prevention', every: VP.MONTH, icon: 'mosquito', source: 'fdaHeartworm',
      what: p => 'A prescription medicine from the vet' + (isDog(p) ? ', given once a month (some dogs get a shot that lasts 6 or 12 months instead).' : ', given once a month.'),
      why: 'Heartworms spread only through mosquito bites. Year-round prevention is best: the American Heartworm Society says “Think 12.”' },
    fleas: { title: 'Flea and tick prevention', every: VP.MONTH, icon: 'bug', source: (p) => isDog(p) ? 'cdcDogs' : 'cdcCats',
      what: p => 'A monthly flea and tick preventive your vet recommends' + (isDog(p) ? ', and a daily check for fleas and ticks in warm weather.' : '. Cats are very sensitive to some chemicals, so only use one made for cats.'),
      why: 'The CDC says to ask your vet about medicine that keeps fleas, ticks and heartworms away.' }
  };
  VP.VET_ORDER = ['checkup', 'heartworm', 'fleas'];

  /* Hours until each vet item is due (0 or less means due now) */
  VP.vetLeft = function (st, id) {
    const last = st.vet[id];
    return last == null ? 0 : last + VP.VET[id].every - st.clock;
  };
  VP.vetDue = st => VP.VET_ORDER.filter(id => VP.vetLeft(st, id) <= 0);
  /* How many months late an item is (0 when due this month) */
  VP.vetLate = (st, id) => Math.max(0, Math.floor(-VP.vetLeft(st, id) / VP.MONTH));
  VP.health = function (st) {
    let h = 100;
    VP.vetDue(st).forEach(id => { h -= (id === 'checkup' ? 20 : 12) + VP.vetLate(st, id) * 8; });
    return Math.max(10, h);
  };
  VP.vetCurrent = st => VP.vetDue(st).length === 0;
  VP.vetVisit = function (st, pet) {
    const due = VP.vetDue(st);
    if (!due.length) return { done: [], text: nm(pet) + ' is all caught up. Nothing is due at the vet yet.' };
    due.forEach(id => { st.vet[id] = st.clock; });
    st.vetVisits++;
    const brave = due.includes('checkup') ? 0.6 : 0.3;
    st.bond = Math.min(VP.MAX_BOND, st.bond + brave);
    st.m.fun = clamp(st.m.fun - 8);
    const names = due.map(id => VP.VET[id].title.toLowerCase());
    const text = nm(pet) + ' got ' + list(names) + '. Brave pet! Trust went up.';
    addLog(st, text);
    return { done: due, text };
  };
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  VP.list = list;

  /* "in 5 hours", "in 3 days" */
  VP.when = function (hours) {
    if (hours <= 0) return 'due now';
    if (hours < 1) return 'in less than an hour';
    if (hours < 36) { const h = Math.round(hours); return 'in ' + h + (h === 1 ? ' hour' : ' hours'); }
    const d = Math.round(hours / 24); return 'in ' + d + ' days';
  };

  /* ── Care actions ── */
  VP.actions = function (pet) {
    const dog = isDog(pet);
    return [
      { id: 'feed', icon: 'bowl-food', label: 'Feed', hint: 'A healthy meal' },
      { id: 'water', icon: 'droplet', label: 'Water', hint: 'Fresh, clean water' },
      { id: 'treat', icon: 'cookie-bite', label: 'Treat', hint: 'Up to 3 a month' },
      { id: 'clean', icon: dog ? 'person-walking' : 'broom', label: dog ? 'Potty walk' : 'Scoop litter', hint: 'Clears messes' },
      { id: 'groom', icon: dog ? 'shower' : 'brush', label: dog ? 'Bath and brush' : 'Brush', hint: 'Fills Clean' },
      { id: 'cuddle', icon: 'hand-holding-heart', label: 'Cuddle', hint: 'Builds trust' },
      { id: 'nap', icon: 'bed', label: 'Nap', hint: 'A daytime rest' },
      { id: 'lights', icon: 'lightbulb', label: 'Lights', hint: 'Off at bedtime' }
    ];
  };

  VP.blocked = function (st, id, pet, hour) {
    const n = nm(pet), m = st.m, night = VP.isNight(hour);
    if (night && !st.lights && !['lights', 'cuddle', 'feed', 'water', 'clean'].includes(id)) return n + ' is asleep. Let them rest until morning.';
    if (id === 'feed' && m.food >= 90) return n + ' is full.';
    if (id === 'water' && m.water >= 95) return 'The water bowl is already full.';
    if (id === 'treat' && st.treats.month === VP.month(st) && st.treats.n >= 3) return 'That’s 3 treats this month. Treats should stay a small part of the diet.';
    if (id === 'clean' && !st.messes && m.clean >= 90) return 'Nothing to clean up right now.';
    if (id === 'groom' && m.clean >= 95) return n + ' is already clean and shiny.';
    if (id === 'nap' && night) return 'It’s bedtime. Turn the lights off for a good night’s sleep.';
    if (id === 'nap' && m.rest >= 80) return n + ' isn’t sleepy.';
    return null;
  };

  VP.act = function (st, id, pet, hour) {
    const n = nm(pet), m = st.m, dog = isDog(pet);
    let text = '', sound = 'treat', icon = 'star';
    if (id === 'feed') { m.food = clamp(m.food + 45); m.water = clamp(m.water - 4); text = n + ' ate a healthy meal of ' + (dog ? 'dog' : 'cat') + ' food.'; icon = 'bowl-food'; }
    else if (id === 'water') { m.water = clamp(m.water + 60); text = n + ' had a long drink of fresh water.'; icon = 'droplet'; }
    else if (id === 'treat') {
      const mo = VP.month(st); if (st.treats.month !== mo) st.treats = { month: mo, n: 0 };
      st.treats.n++; m.fun = clamp(m.fun + 10); m.food = clamp(m.food + 5); st.bond = Math.min(VP.MAX_BOND, st.bond + 0.15);
      text = n + ' crunched a small treat.'; icon = 'cookie-bite'; sound = 'right';
    } else if (id === 'clean') {
      const had = st.messes; st.messes = 0;
      if (dog) { m.clean = clamp(m.clean + 20); m.fun = clamp(m.fun + 8); m.rest = clamp(m.rest - 4); text = had ? n + ' went potty outside, and you cleaned up.' : n + ' enjoyed a short walk.'; icon = 'person-walking'; }
      else { m.clean = clamp(m.clean + 25); text = had ? 'You scooped the litter box. ' + n + ' likes it clean.' : 'The litter box is fresh and clean.'; icon = 'broom'; }
      sound = 'power';
    } else if (id === 'groom') { m.clean = clamp(m.clean + 45); m.fun = clamp(m.fun - 3); text = dog ? n + ' had a bath and a good brushing.' : n + ' purred through a gentle brushing.'; icon = dog ? 'shower' : 'brush'; sound = 'power'; }
    else if (id === 'cuddle') {
      const warm = st.clock - st.lastCuddle >= 2;
      m.fun = clamp(m.fun + (st.kind && st.kind.cuddly ? 20 : 8));
      if (warm) { st.bond = Math.min(VP.MAX_BOND, st.bond + (st.kind && st.kind.shy && st.bond < 3 ? 0.3 : 0.5)); st.lastCuddle = st.clock; text = n + ' leaned in for a cuddle. Trust went up.'; }
      else text = n + ' enjoyed another cuddle.';
      icon = 'heart'; sound = 'right';
    } else if (id === 'nap') { m.rest = clamp(m.rest + 30); text = n + ' curled up for a nap.'; icon = 'bed'; sound = 'flip'; }
    else if (id === 'lights') {
      st.lights = !st.lights;
      const night = VP.isNight(hour);
      text = st.lights ? 'Lights on.' + (night ? ' ' + n + ' sleeps better in the dark.' : '') : 'Lights off.' + (night ? ' Good night, ' + n + '.' : ' ' + n + ' can rest.');
      icon = st.lights ? 'sun' : 'moon'; sound = 'flip';
    }
    if (id !== 'lights') addLog(st, text);
    return { text, sound, icon };
  };

  /* ── What the pet needs most right now ── */
  VP.alerts = function (st, pet, hour) {
    const n = nm(pet), out = [];
    const night = VP.isNight(hour);
    VP.NEEDS.forEach(x => { if (st.m[x.id] < 25) out.push({ id: x.id, icon: x.icon, text: ({ food: n + ' is hungry', water: n + ' is thirsty', fun: n + ' is bored', rest: n + ' is sleepy', clean: n + ' needs cleaning up' })[x.id] }); });
    if (st.messes) out.push({ id: 'mess', icon: 'poop', text: st.messes === 1 ? 'There’s a mess to clean up' : 'There are ' + st.messes + ' messes to clean up' });
    if (VP.vetDue(st).length) out.push({ id: 'vet', icon: 'stethoscope', text: 'Vet care is due' });
    if (night && st.lights) out.push({ id: 'lights', icon: 'lightbulb', text: 'It’s bedtime. Turn the lights off' });
    return out;
  };

  VP.mood = function (st, pet, hour) {
    const n = nm(pet);
    if (VP.isNight(hour)) return st.lights ? n + ' is yawning. It’s bedtime.' : n + ' is fast asleep.';
    const lo = Math.min(...VP.NEEDS.map(x => st.m[x.id]));
    const avg = VP.NEEDS.reduce((a, x) => a + st.m[x.id], 0) / VP.NEEDS.length;
    if (lo < 25) return n + ' needs you.';
    if (VP.health(st) < 70) return n + ' is due for vet care.';
    return avg >= 75 ? n + ' is happy and relaxed.' : avg >= 50 ? n + ' is doing OK.' : n + ' is a little grumpy.';
  };
  VP.face = function (st) {
    const avg = VP.NEEDS.reduce((a, x) => a + st.m[x.id], 0) / VP.NEEDS.length;
    return avg >= 70 && VP.health(st) >= 70 ? 'face-smile' : avg >= 40 ? 'face-meh' : 'face-frown';
  };

  VP.STAGES = [
    { min: 0, label: 'New arrival', text: 'Still getting used to your home.' },
    { min: 3, label: 'Settling in', text: 'Starting to trust you.' },
    { min: 6, label: 'Comfy', text: 'Feels safe and loved here.' },
    { min: VP.ADOPT_BOND, label: 'Ready for a family', text: 'Confident, healthy and ready for a forever home.' }
  ];
  VP.stage = st => VP.STAGES.filter(s => st.bond >= s.min).pop();

  /* What's still needed before adoption day can happen in the game */
  VP.readiness = function (st) {
    const left = [];
    if (st.bond < VP.ADOPT_BOND) left.push({ id: 'bond', text: 'Earn ' + VP.ADOPT_BOND + ' hearts of trust (now ' + Math.floor(st.bond) + ')' });
    if (!VP.vetCurrent(st)) left.push({ id: 'vet', text: 'Get vet care up to date' });
    if (VP.month(st) < VP.ADOPT_MONTHS) left.push({ id: 'months', text: 'Foster for ' + VP.ADOPT_MONTHS + ' months (' + VP.when(VP.ADOPT_MONTHS * VP.MONTH - st.clock).replace('in ', '') + ' to go)' });
    return left;
  };
  VP.ready = st => VP.readiness(st).length === 0;

  /* ── Games ── */
  VP.TOYS = [
    { id: 'ball', label: 'ball', icon: 'baseball' },
    { id: 'bone', label: 'chew bone', icon: 'bone', dog: true },
    { id: 'fish', label: 'fish plush', icon: 'fish' },
    { id: 'feather', label: 'feather wand', icon: 'feather', cat: true },
    { id: 'carrot', label: 'carrot plush', icon: 'carrot' },
    { id: 'frog', label: 'squeaky frog', icon: 'frog' },
    { id: 'hippo', label: 'hippo plush', icon: 'hippo' },
    { id: 'ring', label: 'ring toy', icon: 'ring' },
    { id: 'sock', label: 'sock toy', icon: 'socks' },
    { id: 'block', label: 'treat block', icon: 'cube' },
    { id: 'bird', label: 'chirpy bird', icon: 'kiwi-bird', cat: true }
  ];
  VP.toysFor = pet => VP.TOYS.filter(t => isDog(pet) ? !t.cat : !t.dog);
  VP.knowsWord = (st, id) => (st.toyWords[id] || 0) >= VP.WORD_KNOWN;
  VP.knownWords = st => Object.keys(st.toyWords).filter(id => VP.knowsWord(st, id));
  /* The pet's guess for a toy: known words are found almost every time, new words are a guess */
  VP.guess = function (st, toyId, spots, rnd) {
    const r = (rnd || Math.random)();
    const right = spots.indexOf(toyId);
    const know = st.toyWords[toyId] || 0;
    const chance = know >= VP.WORD_KNOWN ? 0.9 : 1 / spots.length + know * 0.15;
    if (r < chance) return right;
    const wrong = spots.map((_, i) => i).filter(i => i !== right);
    return wrong[Math.floor((rnd || Math.random)() * wrong.length)];
  };
  VP.learnWord = function (st, toyId, amount) {
    const was = VP.knowsWord(st, toyId);
    st.toyWords[toyId] = Math.min(9, (st.toyWords[toyId] || 0) + (amount || 1));
    return !was && VP.knowsWord(st, toyId);
  };

  VP.TRICKS = {
    dog: [
      { id: 'sit', label: 'Sit', icon: 'chair' }, { id: 'paw', label: 'Shake', icon: 'paw' }, { id: 'spin', label: 'Spin', icon: 'rotate' },
      { id: 'down', label: 'Down', icon: 'arrow-down' }, { id: 'five', label: 'High five', icon: 'hand' }, { id: 'bow', label: 'Bow', icon: 'star' }
    ],
    cat: [
      { id: 'sit', label: 'Sit', icon: 'chair' }, { id: 'touch', label: 'Nose touch', icon: 'hand-point-up' }, { id: 'spin', label: 'Spin', icon: 'rotate' },
      { id: 'five', label: 'High five', icon: 'hand' }, { id: 'come', label: 'Come', icon: 'paw' }, { id: 'perch', label: 'Hop up', icon: 'arrow-down' }
    ]
  };
  VP.tricksFor = pet => VP.TRICKS[isDog(pet) ? 'dog' : 'cat'];
  VP.knowsTrick = (st, id) => (st.tricks[id] || 0) >= VP.TRICK_KNOWN;
  VP.knownTricks = st => Object.keys(st.tricks).filter(id => VP.knowsTrick(st, id));
  /* Trick Training: the pet learns tricks in order. It starts with 3, and learning them opens the next ones. */
  VP.trickPool = function (st, pet) {
    const all = VP.tricksFor(pet);
    const known = all.filter(t => VP.knowsTrick(st, t.id)).length;
    return all.slice(0, Math.min(all.length, 3 + known));
  };
  VP.practice = function (st, ids) {
    const learned = [];
    ids.forEach(id => { const was = VP.knowsTrick(st, id); st.tricks[id] = Math.min(9, (st.tricks[id] || 0) + 1); if (!was && VP.knowsTrick(st, id)) learned.push(id); });
    return learned;
  };

  /* Fetch: a power meter steps from 1 to 10. A throw in the pet's zone is a catch. */
  VP.fetchZone = function (rnd) { const a = 2 + Math.floor((rnd || Math.random)() * 6); return [a, a + 2]; };
  VP.fetchResult = (power, zone) => (power >= zone[0] && power <= zone[1] ? 'catch' : power < zone[0] ? 'short' : 'long');

  /* After a game: fill meters and trust. res = { game, score, rounds } */
  VP.played = function (st, res) {
    const m = st.m, g = res.game, s = Math.max(0, res.score || 0);
    st.played[g] = (st.played[g] || 0) + 1;
    st.best[g] = Math.max(st.best[g] || 0, s);
    if (g === 'facts') { m.fun = clamp(m.fun + 4 * s); st.bond = Math.min(VP.MAX_BOND, st.bond + 0.1 * s); }
    else if (g === 'fetch') { m.fun = clamp(m.fun + 9 * s); m.rest = clamp(m.rest - 3 * (res.rounds || 5)); m.water = clamp(m.water - 2 * (res.rounds || 5)); st.bond = Math.min(VP.MAX_BOND, st.bond + 0.08 * s); }
    else if (g === 'toys') { m.fun = clamp(m.fun + 7 * s); st.bond = Math.min(VP.MAX_BOND, st.bond + 0.08 * s); }
    else if (g === 'tricks') { m.fun = clamp(m.fun + 5 * s); m.rest = clamp(m.rest - 2 * (res.rounds || 3)); st.bond = Math.min(VP.MAX_BOND, st.bond + 0.1 * s); }
  };
  VP.canPlay = function (st, pet, hour) {
    if (VP.isNight(hour) && !st.lights) return nm(pet) + ' is asleep. Games can wait until morning.';
    if (st.m.rest < 15) return nm(pet) + ' is too tired to play. Try a nap first.';
    return null;
  };

  /* Facts the pet learns with you. id is a short hash of the question. */
  VP.fid = function (q) { let h = 5381; const t = q.q || String(q); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) >>> 0; return h.toString(36); };
  VP.learnFact = function (st, q) { const id = VP.fid(q); if (st.facts.includes(id)) return false; st.facts.push(id); return true; };
  /* Fact Time questions: about this kind of pet, picked to match what the pet needs most */
  VP.careFor = needId => ({ food: 'food', water: 'food', fun: 'play', rest: 'home', clean: 'home', vet: 'vet', mess: 'home', lights: 'home' })[needId] || 'home';
  VP.factPool = function (questions, pet, care) {
    const sp = isDog(pet) ? 'dog' : 'cat';
    const fits = (questions || []).filter(q => q.topic === sp || q.topic === 'pets' || q.topic === 'rescue');
    const first = care ? fits.filter(q => q.care === care) : [];
    return { first, rest: fits.filter(q => !first.includes(q)) };
  };
  VP.pickFacts = function (st, questions, pet, care, n, rnd) {
    const r = rnd || Math.random;
    const pool = VP.factPool(questions, pet, care);
    const shuf = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    const newFirst = a => shuf(a).sort((x, y) => (st.facts.includes(VP.fid(x)) ? 1 : 0) - (st.facts.includes(VP.fid(y)) ? 1 : 0));
    return newFirst(pool.first).slice(0, Math.ceil(n / 2)).concat(newFirst(pool.rest)).slice(0, n);
  };

  /* ── Adoption and the Memory Book ── */
  VP.score = st => Math.round(VP.month(st) * 100 + st.facts.length * 20 + VP.knownWords(st).length * 50 + VP.knownTricks(st).length * 50 + st.bond * 100 + st.vetVisits * 30);
  VP.memory = function (st, pet, how, now, portrait) {
    return {
      petId: st.petId, name: st.name, species: st.species, coat: pet && pet.coat, portrait: portrait || null,
      started: st.started, adopted: now, how, months: VP.month(st), hours: Math.round(st.clock),
      facts: st.facts.length, words: VP.knownWords(st), tricks: VP.knownTricks(st), vetVisits: st.vetVisits,
      played: Object.assign({}, st.played), bond: Math.round(st.bond), score: VP.score(st)
    };
  };
  VP.monthsLabel = m => m < 1 ? 'less than a month' : m === 1 ? '1 month' : m + ' months';

  /* Moving a pet to another device: the save, packed into a link */
  VP.pack = function (st) {
    const json = JSON.stringify(st);
    const b = typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64');
    return b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  VP.unpack = function (s) {
    try {
      const b = String(s).replace(/-/g, '+').replace(/_/g, '/');
      const json = typeof atob === 'function' ? decodeURIComponent(escape(atob(b))) : Buffer.from(b, 'base64').toString('utf8');
      const st = JSON.parse(json);
      return VP.valid(st) ? st : null;
    } catch (e) { return null; }
  };

  return VP;
});
