/* Foster Home rules: needs, actions, days and trust. No page code here, so the tests can run it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FC = {};
  FC.TURNS = 4;          // care turns in a day
  FC.DAYS = 7;           // a foster week
  FC.MAX_TRUST = 10;     // hearts
  FC.ADOPT_TRUST = 8;    // hearts needed on adoption day
  FC.EXTRA = 3;          // most extra days before adoption day comes anyway
  FC.NEEDS = [
    { id: 'food', label: 'Food', icon: '🍖', color: '#f2a33a', decay: 45 },
    { id: 'water', label: 'Water', icon: '💧', color: '#5ab8e6', decay: 50 },
    { id: 'fun', label: 'Fun', icon: '🎾', color: '#b48cf0', decay: 30 },
    { id: 'rest', label: 'Rest', icon: '💤', color: '#6fd08c', decay: 35 },
    { id: 'clean', label: 'Clean', icon: '🫧', color: '#f08cae', decay: 15 }
  ];
  const clamp = v => Math.max(0, Math.min(100, v));
  const name = p => (p && p.name) || 'your foster pet';

  function kindOf(pet) {
    const t = ((pet && pet.tagline) || '') + ' ' + ((pet && pet.story) || '');
    return {
      playful: /playful|energetic|goofy|\bfun\b|zoomies/i.test(t),
      cuddly: /cuddl|snuggl|affectionate|loving|lap/i.test(t),
      shy: /\bshy\b|timid|nervous|scared/i.test(t)
    };
  }

  FC.newState = function (pet) {
    const kind = kindOf(pet);
    return { petId: pet && pet.id, day: 1, days: FC.DAYS, turn: 0, m: { food: 60, water: 60, fun: 50, rest: 70, clean: 70 },
      trust: kind.shy ? 0 : 1, log: [], last: '', vet: false, cuddled: false, daily: [], kind };
  };

  FC.timeOf = st => (st.turn < 2 ? 'morning' : st.turn < FC.TURNS ? 'afternoon' : 'night');
  FC.timeLabel = st => ({ morning: 'Morning', afternoon: 'Afternoon', night: 'Evening' })[FC.timeOf(st)];
  FC.avg = st => FC.NEEDS.reduce((a, n) => a + st.m[n.id], 0) / FC.NEEDS.length;
  FC.lowest = st => FC.NEEDS.reduce((lo, n) => (st.m[n.id] < st.m[lo.id] ? n : lo), FC.NEEDS[0]);

  FC.moodLine = function (st, nm) {
    const lo = FC.lowest(st), v = st.m[lo.id];
    if (v < 30) return ({ food: nm + ' is hungry.', water: nm + ' is thirsty.', fun: nm + ' is bored.', rest: nm + ' is sleepy.', clean: nm + ' needs a bath.' })[lo.id];
    const a = FC.avg(st);
    return a >= 75 ? nm + ' looks happy and relaxed.' : a >= 50 ? nm + ' is settling in.' : nm + ' is a little unsure about the new place.';
  };

  FC.traitNote = function (st) {
    const k = st.kind || {}, out = [];
    if (k.shy) out.push('Shy pets take longer to trust, so be patient.');
    if (k.playful) out.push('Playful pets get bored faster, so plan extra play.');
    if (k.cuddly) out.push('Cuddly pets get extra fun from cuddles.');
    return out.join(' ');
  };

  FC.event = function (st, pet) {
    const n = name(pet), dog = pet && pet.species !== 'cat';
    if (st.day > st.days) return { title: 'Extra day.', text: n + ' needs a little more time' + (st.vet ? ' to trust people. Cuddles and good care help.' : ' and a vet checkup before adoption day.') };
    return [
      { title: 'Welcome home!', text: n + ' just arrived and is a little nervous. A cuddle and quiet time help new pets settle in.' },
      { title: dog ? 'Walk day.' : 'Play day.', text: n + ' has energy to burn today. Play is how pets learn they’re safe with you.' },
      { title: 'Vet day!', text: 'Rescues take foster pets for checkups and shots. Take ' + n + ' to the vet today.' },
      { title: 'Bath day.', text: n + ' rolled in something muddy! Time to get clean.' },
      { title: 'Big news.', text: 'A family is coming to meet ' + n + ' soon. A happy, rested pet makes the best first impression.' },
      { title: 'Meet and greet!', text: 'The family met ' + n + ' and loved them. Keep up the good care.' },
      { title: 'Last day together.', text: 'Tomorrow is adoption day. Make today a good one.' }
    ][st.day - 1];
  };

  FC.actions = function (pet) {
    const dog = pet && pet.species !== 'cat';
    return [
      { id: 'feed', icon: '🍖', label: 'Feed', hint: 'Fills Food a lot' },
      { id: 'water', icon: '💧', label: 'Fresh water', hint: 'Fills Water a lot' },
      { id: 'play', icon: dog ? '🦮' : '🪶', label: dog ? 'Walk' : 'Wand toy', hint: 'Fills Fun. Uses some Rest and Water' },
      { id: 'brush', icon: dog ? '🛁' : '🪮', label: dog ? 'Bath and brush' : 'Brush', hint: 'Fills Clean' },
      { id: 'nap', icon: '💤', label: 'Nap time', hint: 'Fills Rest' },
      { id: 'cuddle', icon: '💛', label: 'Cuddle', hint: 'Adds a little Fun. The first cuddle each day adds trust' },
      { id: 'vet', icon: '🩺', label: 'Vet visit', hint: 'Checkup and shots, once a week, from day 3' }
    ];
  };

  FC.blocked = function (st, id, pet) {
    const n = name(pet);
    if (st.turn >= FC.TURNS) return 'No turns left today. End the day to rest.';
    if (id === 'vet') return st.vet ? 'Checkup done. ' + n + ' is healthy!' : st.day < 3 ? 'The vet visit is on day 3.' : null;
    if (id === 'play' && st.m.rest < 20) return 'Too tired to play. Try a nap first.';
    if (id === 'feed' && st.m.food >= 95) return n + ' is already full.';
    if (id === 'water' && st.m.water >= 95) return 'The water bowl is already full.';
    if (id === 'nap' && st.m.rest >= 95) return n + ' isn’t sleepy right now.';
    if (id === 'brush' && st.m.clean >= 95) return n + ' is already clean and shiny.';
    return null;
  };

  FC.doAction = function (st, id, pet) {
    const n = name(pet), m = st.m, dog = pet && pet.species !== 'cat';
    let text = '', sound = 'treat', icon = '⭐';
    if (id === 'feed') { m.food = clamp(m.food + 50); m.water = clamp(m.water - 5); text = n + ' ate every bite.'; icon = '🍖'; }
    else if (id === 'water') { m.water = clamp(m.water + 60); text = n + ' had a long drink of fresh water.'; icon = '💧'; }
    else if (id === 'play') { m.fun = clamp(m.fun + (st.day === 2 ? 55 : 45)); m.rest = clamp(m.rest - 15); m.water = clamp(m.water - 10); m.clean = clamp(m.clean - 10); m.food = clamp(m.food - 5); sound = 'toy'; icon = '🎾'; text = dog ? n + ' loved the walk and sniffed every tree.' : n + ' pounced on the wand toy again and again.'; }
    else if (id === 'brush') { m.clean = clamp(m.clean + 50); m.fun = clamp(m.fun - 5); sound = 'power'; icon = '🫧'; text = n + ' is clean and fluffy.'; }
    else if (id === 'nap') { m.rest = clamp(m.rest + 55); sound = 'flip'; icon = '💤'; text = n + ' curled up and took a good nap.'; }
    else if (id === 'cuddle') {
      m.fun = clamp(m.fun + (st.kind && st.kind.cuddly ? 25 : 10)); m.rest = clamp(m.rest + 5); sound = 'right'; icon = '💛';
      if (!st.cuddled) {
        st.trust = Math.min(FC.MAX_TRUST, st.trust + 1); st.cuddled = true;
        text = n + ' leaned in for the cuddle. Trust went up by 1 heart.';
      } else text = n + ' enjoyed another cuddle.';
    } else if (id === 'vet') { st.vet = true; st.trust = Math.min(FC.MAX_TRUST, st.trust + 1); m.fun = clamp(m.fun - 10); sound = 'power'; icon = '🩺'; text = 'The vet gave ' + n + ' a checkup and shots. All healthy! ' + n + ' was brave, and trust went up by 1 heart.'; }
    st.turn++; st.last = id;
    st.log.unshift('Day ' + st.day + ': ' + text);
    st.log = st.log.slice(0, 12);
    return { text, sound, icon };
  };

  /* End the day: trust from how well the needs were kept, then the needs go down overnight. */
  FC.endDay = function (st, pet) {
    const n = name(pet), a = FC.avg(st), low = FC.lowest(st).id, day = st.day;
    const gain = a >= 70 ? 1 : a < 35 ? -1 : 0;
    st.trust = Math.max(0, Math.min(FC.MAX_TRUST, st.trust + gain));
    st.daily.push(Math.round(a));
    FC.NEEDS.forEach(x => { st.m[x.id] = clamp(st.m[x.id] - (x.id === 'fun' && st.kind && st.kind.playful ? 40 : x.decay)); });
    st.day++; st.turn = 0; st.cuddled = false; st.last = '';
    if (st.day === 4) st.m.clean = Math.min(st.m.clean, 25);   // bath day
    const done = day >= st.days, ready = st.trust >= FC.ADOPT_TRUST && st.vet;
    const adopt = done && (ready || day >= st.days + FC.EXTRA);
    let text = n + (a >= 70 ? ' had a great day, and good care added a heart of trust.' : a >= 35 ? ' had a good day. Keep the meters a little higher to earn an extra heart.' : ' had a hard day, and lost a heart of trust. Low meters make pets worry.');
    if (!st.vet && day >= 3) text += ' ' + n + ' still needs a vet visit.';
    if (done && !adopt) text += ' ' + n + ' needs a little more time before adoption day, so you get an extra day together.';
    return { day, avg: a, gain, low, adopt, text };
  };

  FC.tip = function (low, facts, rnd) {
    const care = { food: 'food', water: 'food', fun: 'play', rest: 'home', clean: 'home' }[low] || 'home';
    const list = ((facts && facts.QUESTIONS) || []).filter(q => q.care === care && q.explain && q.source);
    return list.length ? list[Math.floor((rnd || Math.random)() * list.length)] : null;
  };

  FC.score = st => Math.max(0, st.daily.reduce((s, v) => s + v, 0) * 10 + Math.round(st.trust) * 100 + (st.vet ? 200 : 0) - Math.max(0, st.daily.length - st.days) * 50);

  return FC;
});
