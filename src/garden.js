// Proofs buy something that survives the night. SEED never changes the
// final story seed, checkpoint progress, the horde or a player's score.
import { R, anyTangent, walk, flattenGround } from './sphere.js';
import { location } from './locations.js';
import { clues } from './route.js';

const heart = location('sprout').dir;
export const GREENHOUSE = {
  id: 'greenhouse', name: "Pip’s Greenhouse", radius: 9,
  dir: walk(heart, anyTangent(heart).applyAxisAngle(heart, 1.99), 23),
};
flattenGround(GREENHOUSE.dir, GREENHOUSE.radius, 5);
const close = Math.cos(7.6 / R);

export const PLANTS = [
  { id: 'piplet', name: 'Piplet', price: 3, color: '#c4f870', light: '#f4ffac' },
  { id: 'sun', name: 'Sundial', price: 4, color: '#ffac39', light: '#ffe985' },
  { id: 'bells', name: 'Tide Bells', price: 5, color: '#2ac7d5', light: '#a5fffc' },
  { id: 'rose', name: 'Ember Rose', price: 7, color: '#f03960', light: '#ff9a87' },
  { id: 'fern', name: 'Frost Fern', price: 8, color: '#9269ec', light: '#ecd4ff' },
  { id: 'lily', name: 'Lunar Lily', price: 9, color: '#88aeff', light: '#fcffff' },
];

const KEY = 'dead-chain:greenhouse:v1';
const limit = 999999;
function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
export function createCollection(storage = browserStorage()) {
  const proofs = new Set(), courses = new Set(), observers = new Set();
  let balance = 0, planted = new Set();
  function load() {
    let record;
    try { record = storage?.getItem(KEY); } catch { storage = null; return; }
    if (!record) return;
    let data;
    try { data = JSON.parse(record); } catch { return; }
    balance = Number.isSafeInteger(data?.balance) ? Math.min(limit, Math.max(0, data.balance)) : 0;
    const ids = Array.isArray(data?.plants) ? data.plants : [];
    planted = new Set(PLANTS.filter(p => ids.includes(p.id)).map(p => p.id));
  }
  function save() {
    try { storage?.setItem(KEY, JSON.stringify({ balance, plants: [...planted] })); }
    catch { storage = null; } // Keep this tab playable with storage disabled or full.
    for (const fn of observers) fn();
  }
  function earn(set, id, value) {
    if (!id || set.has(id)) return false;
    load();
    set.add(id);
    balance = Math.min(limit, balance + value);
    save();
    return true;
  }
  load();
  return {
    get balance() { return balance; },
    get count() { return planted.size; },
    get persistent() { return !!storage; },
    has(id) { return planted.has(id); },
    reward(id) { return Object.hasOwn(clues, id) && earn(proofs, id, 3); },
    rewardActivity(id) { return earn(courses, id, 1); },
    retry() { courses.clear(); }, // Replaying a lost proof does not pay twice.
    plant(id) {
      const plant = PLANTS.find(p => p.id === id);
      load();
      if (!plant || planted.has(id) || balance < plant.price) return false;
      balance -= plant.price; planted.add(id); save();
      return true;
    },
    subscribe(fn) { observers.add(fn); fn(); return () => observers.delete(fn); },
    refresh() { load(); for (const fn of observers) fn(); },
  };
}
export const collection = createCollection();

// Small botanical illustrations share the colours and shapes of the 3D beds.
// They need neither another WebGL context nor a frame loop in the shop.
function illustration({ id, color, light }) {
  const ring = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
  const leaf = '<path fill="#52cca0" d="M50 87Q22 90 17 63Q40 62 50 87M50 78Q51 52 84 53Q80 76 50 78"/>';
  const stem = '<path d="M50 98Q43 72 50 37" fill="none" stroke="#6cce8d" stroke-width="4"/>' + leaf;
  const rotations = (n, path) => ring(n, i => `<path transform="rotate(${360*i/n} 50 36)" d="${path}"/>`);
  const flower = {
    piplet: '<path d="M50 43Q11 44 11 12Q40 9 50 43M50 43Q60 7 89 13Q87 44 50 43"/><ellipse cx="50" cy="68" rx="24" ry="29"/><g fill="#173b31"><circle cx="40" cy="65" r="3"/><circle cx="60" cy="65" r="3"/></g><path stroke="#173b31" fill="none" stroke-width="2" d="M46 72Q50 77 54 72"/>',
    sun: stem + rotations(14, 'M50 36Q39 20 50 3Q61 22 50 36') + '<circle cx="50" cy="36" r="14" fill="#774025"/><circle cx="50" cy="36" r="9" stroke="#ffbb47" stroke-dasharray="2 3" stroke-width="5" fill="none"/>',
    bells: leaf + '<path stroke="#84dba5" stroke-width="4" fill="none" d="M50 98Q37 -14 76 18M47 42Q24 17 21 33"/>' +
      [[74, 16], [22, 31], [51, 39]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M-13 24Q-10 -19 1 0Q8 1 13 24Z"/><circle cy="27" r="4" fill="#ffef99"/></g>`).join(''),
    rose: stem + rotations(7, 'M50 51C-3 10 68 -9 70 37Q59 58 50 51') + '<path d="M52 35Q61 26 44 25Q25 32 43 47Q67 58 73 25" fill="none" stroke="#bc3159" stroke-width="5"/>',
    fern: ring(3, j => `<g transform="rotate(${(j-1)*31} 50 94)"><path d="M50 94V16" stroke="#cebcff" stroke-width="3"/>${ring(6, i => `<path transform="translate(50 ${20+i*10}) scale(${.65+i*.05})" d="M0 0Q-24 -4 -13 -14L0 -3L13 -14Q24 -4 0 0"/>`)}</g>`),
    lily: stem + rotations(6, 'M50 38Q31 27 50 1Q69 27 50 38') + '<circle cx="50" cy="36" r="8" fill="#ffe18d"/>',
  }[id];
  return `<svg aria-hidden="true" viewBox="0 0 100 119"><defs><linearGradient id="bud-${id}" x2="0" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${color}"/></linearGradient></defs><g fill="url(#bud-${id})">${flower}</g><path fill="#ba7361" d="M27 92H73L67 117H33Z"/><path fill="#f5c583" d="M24 88H76V96H24ZM36 102H64V105H36Z"/></svg>`;
}

export function createGarden({ state, setPaused, sound }) {
  const book = collection;
  const after = document.getElementById('garden-dead');
  const nearby = document.createElement('button');
  nearby.id = 'garden-near'; nearby.type = 'button'; nearby.hidden = true;
  const dialog = document.createElement('dialog');
  dialog.id = 'garden'; dialog.setAttribute('aria-labelledby', 'garden-title');
  document.body.append?.(nearby, dialog);
  let open = false, resume = false, ready = false;
  const buttons = [];
  let status, balance;
  function draw() {
    const message = 'Greenhouse · ' + book.balance + ' SEED';
    after.textContent = message;
    nearby.textContent = 'G  ·  ' + message;
    if (!open) return;
    balance.textContent = book.balance + ' SEED  ·  ' + book.count + ' / ' + PLANTS.length + ' planted';
    for (const [i, p] of PLANTS.entries()) {
      const button = buttons[i], grown = book.has(p.id);
      button.disabled = grown || book.balance < p.price;
      button.classList.toggle('grown', grown);
      button.querySelector('small').textContent = grown ? 'Planted' : 'Plant · ' + p.price + ' SEED';
    }
    dialog.querySelector('footer').hidden = book.persistent;
  }
  function hide() {
    if (!open) return;
    open = false;
    dialog.close();
    document.body.classList.remove('gardening');
    if (resume && state.mode === 'run') setPaused(false);
    else after.focus();
  }
  function setup() {
    dialog.innerHTML = `<header><div><p>Sprout Grove</p><h2 id="garden-title">Pip’s Greenhouse</h2></div>
      <button type="button" class="garden-close" aria-label="Close greenhouse">×</button></header>
      <strong></strong><p>Earn 3 SEED per new proof and 1 per bonus course. Keep your plants after a loss.</p>
      <div class="garden-beds"></div><p role="status"></p>
      <footer>Saving is unavailable. Your plants will last for this session.</footer>`;
    status = dialog.querySelector('[role="status"]');
    balance = dialog.querySelector('strong');
    dialog.querySelector('.garden-close').onclick = hide;
    for (const plant of PLANTS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.setProperty('--petal', plant.color);
      button.innerHTML = illustration(plant) + '<span>' + plant.name + '</span><small></small>';
      button.onclick = () => {
        if (!book.plant(plant.id)) { draw(); return; }
        sound.play('notes', { gain: .7, rate: 1 + book.count * .05 });
        status.textContent = book.count === PLANTS.length ? 'Every pot in the grove is blooming.' : plant.name + ' planted in Sprout Grove.';
        (buttons.find(b => !b.disabled) || dialog.querySelector('.garden-close')).focus({ preventScroll: true });
      };
      buttons.push(button); dialog.querySelector('.garden-beds').append(button);
    }
  }
  function show() {
    if (open || (!ready && state.mode !== 'dead')) return;
    if (!status) setup();
    resume = state.mode === 'run';
    if (resume) setPaused(true);
    open = true;
    document.body.classList.add('gardening');
    status.textContent = 'Your plants grow in the glasshouse, even between runs.';
    book.refresh();
    dialog.showModal();
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); hide(); });
  nearby.onclick = after.onclick = show;
  addEventListener('keydown', e => {
    if (!open && !(ready && e.code === 'KeyG' && !state.paused && state.mode === 'run')) return;
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'KeyG' || e.code === 'KeyP' || e.code === 'Escape') {
      e.preventDefault();
      if (open) hide(); else show();
    }
  }, true);
  addEventListener('storage', e => { if (e.key === KEY) book.refresh(); });
  book.subscribe(draw);
  return {
    get open() { return open; },
    get balance() { return book.balance; },
    get count() { return book.count; },
    reward: book.reward, rewardActivity: book.rewardActivity, retry: book.retry,
    update(up, available) {
      const canShop = !!(available && state.mode === 'run' && !state.paused && up.dot(GREENHOUSE.dir) >= close);
      if (ready !== canShop) { ready = canShop; nearby.hidden = !ready; }
    },
  };
}
