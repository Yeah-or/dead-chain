// SEED pays for plants and revives. The final story seed is a separate quest item.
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

// Keep v1 identifiers so an existing specimen grows into its new form.
export const PLANTS = [
  { id: 'piplet', name: 'Pip Seedling', price: 5, color: '#b5eb53', light: '#edffad' },
  { id: 'sun', name: 'INJ Helix', price: 8, color: '#198bff', light: '#65fff3' },
  { id: 'bells', name: 'Oracle Bells', price: 11, color: '#00c59c', light: '#adefff' },
  { id: 'rose', name: 'RWA Rose', price: 14, color: '#db345a', light: '#ffc86a' },
  { id: 'fern', name: 'Validator Fern', price: 18, color: '#8656e7', light: '#dfbcff' },
  { id: 'lily', name: 'Genesis Lotus', price: 24, color: '#497afb', light: '#ffefbf' },
];

export const RUN_SEED = 10;
const REVIVE = [3, 4, 6, 8, 10, 13, 17, 21, 26, 32, 40, 50, 60];
export function revivePrice(proofs) {
  return Number.isInteger(proofs) && proofs >= 0 && proofs < REVIVE.length ? REVIVE[proofs] : Infinity;
}

const KEY = 'dead-chain:greenhouse:v1';
const limit = 999999;
function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}
export function createCollection(storage = browserStorage()) {
  const proofs = new Set(), courses = new Set(), bonuses = new Set(), observers = new Set();
  let balance = 0, planted = new Set(), earned = 0, settled = false;
  let active = 0, chase = 0, clear = 0, sample = 0;
  function endChase() { chase = clear = sample = 0; }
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
    if (settled || earned >= RUN_SEED || !id || set.has(id)) return 0;
    load();
    set.add(id);
    const credited = Math.min(RUN_SEED - earned, value, limit - balance);
    balance += credited; earned += credited;
    save();
    return credited;
  }
  // Use the distances already computed by pursuit. A genuine escape needs
  // a tight pack, then a sustained gap on foot, all within twelve seconds.
  function escaped(dt, moving, pool) {
    if (bonuses.has('escape')) return false;
    sample += dt;
    if (sample < .1) return false;
    const elapsed = sample;
    sample = 0;
    let close = 0, nearest = Infinity;
    for (const enemy of pool) {
      if (enemy.mode !== 'run' || enemy.daze > 0) continue;
      nearest = Math.min(nearest, enemy.away);
      if (enemy.away <= 12) close++;
    }
    if (close >= 6) { chase = 12; clear = 0; return false; }
    if (chase <= 0 || (chase -= elapsed) < 0) return false;
    clear = moving && nearest > 10 ? clear + elapsed : 0;
    return clear >= 1.5;
  }
  function track(dt, safe, speed, pool) {
    if (settled || earned >= RUN_SEED || !Number.isFinite(dt) || dt <= 0) return '';
    if (safe) { endChase(); return ''; }
    const moving = speed > 1;
    if (moving) active += dt;
    const minute = active >= 60 - 1e-7 && earn(bonuses, 'minute', 1);
    const escape = escaped(dt, moving, pool) && earn(bonuses, 'escape', 1);
    if (minute && escape) return 'A minute on the run and a clean escape · +2 SEED';
    if (minute) return 'A minute on the run · +1 SEED';
    return escape ? 'Escaped the pack · +1 SEED' : '';
  }
  load();
  return {
    get balance() { return balance; },
    get count() { return planted.size; },
    get persistent() { return !!storage; },
    has(id) { return planted.has(id); },
    get earned() { return earned; },
    track,
    reward(id) { return Object.hasOwn(clues, id) ? earn(proofs, id, 2) : 0; },
    rewardActivity(id) { return !!(id !== 'sprout' && location(id)?.built && earn(courses, id, 1)); },
    rewardCombo() { return !!earn(bonuses, 'combo', 1); },
    // Every credit was banked at the moment of achievement. A loss or
    // victory never tops up a short run. Only a fresh run resets the cap.
    settle() { settled = true; endChase(); return 0; },
    retry() {
      courses.clear(); proofs.clear(); bonuses.clear(); endChase();
      earned = active = 0; settled = false;
    },
    payRevive(n) {
      const price = revivePrice(n);
      load();
      if (!settled || balance < price) return false;
      balance -= price;
      settled = false;
      save();
      return true;
    },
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

// A botanist's plate for each bed. Draw once, when the shop first opens.
// Local SVG ids let every plate reuse petals without extra image requests.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const plates = {
  piplet: ({ fill }) => `
    <path fill="#619f38" d="M64 52Q68 41 64 31H71L72 52Z"/>
    <path fill="${fill('foliage')}" d="M68 36Q35 44 25 10Q55 3 68 36Q78 5 112 9Q105 43 68 36"/>
    <path fill="none" stroke="#c5f985" stroke-width="1.8" d="M36 15Q54 22 68 36Q85 21 101 14"/>
    <path fill="${fill('fruit')}" d="M68 42C104 42 115 118 68 118S32 42 68 42"/>
    ${[-1, 1].map(k => `<g transform="translate(${68 + k * 12} 78)">
      <ellipse rx="5" ry="6.5" fill="#102126"/><circle cx="-1.5" cy="-2.4" r="1.8" fill="white"/>
      <ellipse cx="${k * 7}" cy="10" rx="5" ry="3.4" fill="#ffa3aa"/>
    </g>`).join('')}
    <path stroke="#183230" stroke-width="2.6" stroke-linecap="round" fill="none" d="M63 87Q68 94 73 87"/>`,
  sun: ({ fill }) => `
    <path d="M72 115C107 89 28 81 68 49" stroke="#207edb" fill="none" stroke-width="6"/>
    <path d="M64 115C22 89 108 81 68 49" stroke="#7cfcea" fill="none" stroke-width="6"/>
    ${repeat(6,i=>`<path d="M${68-15*Math.sin(i*.63)} ${64+i*8}h${30*Math.sin(i*.63)}" stroke="#dcfcff" stroke-width="1.6"/>`)}
    <circle cx="68" cy="34" r="29" fill="${fill('bloom')}" stroke="#79fff9" stroke-width="2"/>
    <g fill="#e2ffff"><path d="M46 40C36 17 62 3 76 17C90 34 55 31 57 47Q44 38 65 27C72 22 56 10 46 40Z"/>
    <path d="M90 27C100 50 74 65 60 50C46 34 81 36 79 20Q92 29 71 40C64 45 80 57 90 27Z"/></g>`,
  bells: ({ uid, use, fill }) => `
    <path d="M68 116C58 42 44 4 83 13M57 45Q34 15 30 34M62 74Q84 25 107 45M66 94Q34 53 26 68M64 86Q61 51 74 61"
      fill="none" stroke="#79be6f" stroke-width="4" stroke-linecap="round"/>
    <defs><g id="${uid('bell')}">
      <path fill="${fill('bloom')}" d="M-18 29C-8 21-16 1 0 0C15 0 9 21 18 29Z"/>
      <path fill="#ecfffc" opacity=".65" d="M-12 26Q-9 2-2 4Q-7 13-7 24Z"/>
      <ellipse cy="28" rx="18" ry="4" fill="#216675" stroke="#bcffff" stroke-width="2"/>
      <path stroke="#fcd998" stroke-width="2" d="M0 26V36"/><circle cy="36" r="3.6" fill="#ffeb9a"/>
      <path fill="#6fcb87" d="M0-3L10 4L2 3L0 9L-3 3L-10 4Z"/>
    </g></defs>
    ${use('bell', 'translate(83 13) rotate(-18)')}
    ${use('bell', 'translate(30 32) rotate(12) scale(.81)')}
    ${use('bell', 'translate(107 45) rotate(-16) scale(.72)')}
    ${use('bell', 'translate(26 68) rotate(10) scale(.78)')}
    ${use('bell', 'translate(74 60) rotate(-5)')}`,
  rose: ({ stem, fill }) => `${stem}
    <path d="M39 43V10H57V25H66V4H80V18H94V44" fill="#ffce64" stroke="#ffebac" stroke-width="2"/>
    <g stroke="#ce3555" stroke-linejoin="round" stroke-width="1.5" fill="${fill('bloom')}">
      <path d="M34 38C26 26 38 11 51 15Q74-1 92 22C116 23 116 55 92 66L64 82L26 52Z"/>
      <path d="M42 41C35 10 76 10 85 30Q74 60 42 41"/>
      <path d="M94 51C104 9 65 20 54 32Q74 59 94 51"/>
      <path fill="#9d1a46" d="M45 32Q68 14 88 34Q71 54 45 32"/>
      <path d="M51 44C52 20 87 23 76 35Q57 30 64 45Z"/>
      <path d="M66 64C36 49 71 25 93 32Q75 39 79 55Z"/>
      <path d="M54 66C33 56 30 25 49 31C55 46 75 43 82 65Z"/>
      <path d="M22 39Q24 29 39 35C54 64 86 49 92 70C63 95 20 66 22 39"/>
      <path d="M114 35C112 66 94 83 60 80Q47 77 49 69C57 58 82 65 94 40Q101 30 114 35"/>
      <path d="M31 65Q41 53 66 67Q83 77 95 70Q62 103 31 65"/>
    </g><path d="M51 69L68 57L85 69M56 70V79H80V70M63 69V77M73 69V77" fill="none" stroke="#ffe09b" stroke-width="2.3"/>`,
  fern: ({ uid, use, fill }) => `
    <defs>
      <g id="${uid('pinna')}">
        <path fill="${fill('bloom')}" d="M0 0Q-17 0-21-17L-13-13L-13-17Q-4-12 0 0"/>
        <path fill="#573cb1" d="M0 0L-15-12L-4-5Z"/>
      </g>
      <g id="${uid('frond')}">
        <path stroke="#ebd4ff" stroke-width="2" fill="none" d="M0 0V-95"/>
        ${repeat(7, i => `<g transform="translate(0 ${-24-i*10}) scale(${(1.05 - i*i*.017).toFixed(2)})">
          ${use('pinna', 'translate(0 1)')}${use('pinna', 'translate(0 -3) scale(-1 1)')}
        </g>`)}
        <path fill="${fill('bloom')}" d="M0-88Q-10-95 0-108Q10-95 0-88"/>
      </g>
    </defs>
    ${[-54, 54, -27, 27, 0].map(a => use('frond', `translate(68 114) rotate(${a}) scale(${a === 0 ? 1 : Math.abs(a) === 27 ? .83 : .62})`)).join('')}`,
  lily: ({ stem, uid, use, fill }) => `${stem}
    <defs><g id="${uid('lobe')}">
      <path fill="${fill('bloom')}" stroke="#cfecff" d="M0 0Q-26-15-3-49Q23-26 0 0"/>
      <path fill="#4b76df" opacity=".6" d="M0 0Q3-28-3-43Q9-25 0 0"/>
      <path fill="#c4dfff" d="M0 0Q-14-24-6-35Q-7-24 0 0"/>
    </g></defs>
    <g transform="translate(68 54)">
      ${repeat(10,i=>use('lobe', `rotate(${i*36}) scale(.9 .98)`))}
      ${[0, 120, 240, 60, 300].map(a => use('lobe', `rotate(${a})`)).join('')}
      ${repeat(7, i => `<g transform="rotate(${(i-3)*22})">
        <path stroke="#fbf1af" stroke-width="1.65" d="M0 0V${-22+i%2*6}"/>
        <ellipse cy="${-22+i%2*6}" rx="2.5" ry="4" fill="#ffb944" stroke="#ffe989"/>
      </g>`)}
      ${use('lobe', 'rotate(180) scale(1 .67)')}
      <circle r="14" fill="#122466" stroke="#ffdf88" stroke-width="2"/>
      <path d="M-9 6Q-14-10 3-10Q12-7 0 0Q-9 5-2 10Q14 10 9-6" stroke="#a9eeff" fill="none" stroke-width="3"/>
    </g>`,
};

function illustration({ id, color, light }) {
  const uid = part => `plate-${id}-${part}`;
  const fill = part => `url(#${uid(part)})`;
  const use = (part, move) => `<use href="#${uid(part)}" transform="${move}"/>`;
  const gradient = (name, stops, axis = 'x2="0" y2="1"') =>
    `<linearGradient id="${uid(name)}" ${axis}>${stops.map((c,i) => `<stop offset="${i/(stops.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const stem = `<path d="M68 116Q57 82 69 47" stroke="#6dbd62" fill="none" stroke-width="5"/>
    ${use('leaf', 'translate(64 100) rotate(11)')}${use('leaf', 'translate(65 94) scale(-1 1)')}`;
  return `<svg viewBox="0 0 136 156" aria-hidden="true" focusable="false">
    <defs>
      ${gradient('bloom', [light, color, '#47264d'])}
      ${gradient('foliage', ['#bcf275', '#3eba78', '#155049'])}
      ${gradient('clay', ['#743848', '#ea9760', '#ba5448', '#65314b'], 'x2="1" y2="0"')}
      ${gradient('gold', ['#ad6c31', '#fff0a2', '#e5a74a', '#ffdb8b', '#a36336'], 'x2="1" y2="0"')}
      <radialGradient id="${uid('fruit')}" cx=".35" cy=".25" r=".78">
        <stop stop-color="${light}"/><stop offset=".53" stop-color="${color}"/><stop offset="1" stop-color="#57b458"/>
      </radialGradient>
      <g id="${uid('leaf')}">
        <path fill="${fill('foliage')}" d="M0 0Q-37 4-42-23Q-13-27 0 0"/>
        <path fill="none" stroke="#a5f096" stroke-width="1.5" d="M0 0L-34-19M-17-10L-23-19M-24-14L-33-13"/>
      </g>
    </defs>
    <ellipse cx="68" cy="147" rx="47" ry="8" fill="#030e18" opacity=".6"/>
    <ellipse cx="68" cy="112" rx="34" ry="7" fill="#452727" stroke="${fill('gold')}" stroke-width="3"/>
    ${plates[id]({ stem, uid, use, fill })}
    ${use('leaf', 'translate(70 116) scale(.72 .7)')}${use('leaf', 'translate(66 115) scale(-.82 .7)')}
    <path d="M36 116H100L92 145Q68 153 44 145Z" fill="${fill('clay')}"/>
    <path fill="none" stroke="#67344b" stroke-width="2" opacity=".62" d="M44 119L50 146M52 120L56 147M84 120L80 147M92 119L86 146"/>
    <path fill="${fill('gold')}" d="M33 111Q68 122 103 111L102 120Q68 132 34 120ZM43 141Q68 150 93 141L92 146Q68 154 44 146Z"/>
    <path fill="none" stroke="${color}" stroke-width="2.4" d="M35 116Q68 127 101 116"/>
    <path fill="#ffdf95" d="M67 137Q58 137 58 129Q67 129 68 135Q70 129 78 129Q78 137 69 137V141H67Z"/>
  </svg>`;
}

// A separate monochrome stamp keeps even affordable, unpurchased
// specimens secret. Locked cards have no petals, gradients or face art.
export function silhouette(id) {
  const outline = {
    piplet: '<path d="M65 48V36Q38 42 24 11Q52 5 68 32Q86 5 112 11Q99 42 71 36V48C103 50 112 118 68 118S33 50 65 48Z"/>',
    sun: '<circle cx="68" cy="35" r="29"/><path d="M62 55C23 79 105 92 64 117M74 55C113 79 31 92 72 117" fill="none" stroke="currentColor" stroke-width="7"/>',
    bells: repeat(5, i => {
      const x = [76, 28, 109, 31, 77][i], y = [9, 29, 40, 63, 68][i];
      return `<path d="M68 119Q60 26 ${x} ${y+5}" stroke="currentColor" fill="none" stroke-width="4"/><path transform="translate(${x} ${y})" d="M-17 28C-8 19-12 1 0 1S8 19 17 28H4V34H-4V28Z"/>`;
    }),
    rose: '<path d="M66 119L63 81Q25 78 21 30L31 34L35 17L50 21L60 9H77L86 22L103 18L106 39L117 33Q110 78 72 81V119Z"/>',
    fern: repeat(7,i=>`<path transform="translate(68 114) rotate(${i*19-57}) scale(${1-Math.abs(3-i)*.13})" d="M-3 0L-3-14${repeat(5,j=>`L-19 ${-30-j*15}L-3 ${-23-j*15}`)}L0-106L3-83${repeat(5,j=>`L19 ${-90+j*15}L3 ${-74+j*15}`)}L3 0Z"/>`),
    lily: repeat(11,i=>`<path transform="translate(68 83) rotate(${i*20-100})" d="M0 0Q-28-26 0-56Q28-26 0 0Z"/>`) + '<circle cx="68" cy="15" r="10"/><path d="M64 74V118H72V74"/>',
  };
  return `<svg viewBox="0 0 136 156" aria-hidden="true" focusable="false"><g fill="currentColor">
    ${outline[id]}<path d="M68 116Q44 118 27 88Q61 87 68 111Q83 86 110 91Q96 118 68 116Z"/>
    <path d="M33 111H103V122H98L92 145Q68 152 44 145L38 122H33Z"/></g></svg>`;
}

export function createGarden({ state, setPaused, sound, proofs }) {
  const book = collection;
  const after = document.getElementById('garden-dead');
  const nearby = document.createElement('button');
  nearby.id = 'garden-near'; nearby.type = 'button'; nearby.hidden = true;
  nearby.innerHTML = '<kbd class="desktop">G</kbd>Greenhouse<span></span>';
  const availableSeed = nearby.querySelector('span');
  const dialog = document.createElement('dialog');
  dialog.id = 'garden'; dialog.setAttribute('aria-labelledby', 'garden-title');
  document.body.append?.(nearby, dialog);
  let open = false, resume = false, ready = false;
  const buttons = [];
  let status, balance, progress;
  function draw() {
    const seed = book.balance + ' SEED';
    after.textContent = 'Greenhouse · ' + seed;
    const button = document.getElementById('revive'), cost = revivePrice(proofs());
    button.disabled = book.balance < cost;
    button.textContent = 'Revive here · ' + cost + ' SEED';
    button.title = button.disabled ? 'Save ' + (cost - book.balance) + ' more SEED' :
      'Keep all proofs and return to this spot. The survival clock restarts.';
    availableSeed.textContent = seed;
    if (!open) return;
    balance.textContent = seed;
    progress.textContent = book.count + ' / ' + PLANTS.length + ' planted';
    for (const [i, p] of PLANTS.entries()) {
      const button = buttons[i], grown = book.has(p.id);
      button.disabled = grown || book.balance < p.price;
      button.classList.toggle('grown', grown);
      button.style.setProperty('--petal', grown ? p.color : '#609da1');
      // Never place full artwork in the shop before the seed is planted.
      if (button.dataset.specimen !== String(grown)) {
        button.innerHTML = (grown ? illustration(p) : silhouette(p.id)) + '<span>' + p.name + '</span><small></small>';
        button.dataset.specimen = String(grown);
      }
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
    dialog.innerHTML = `<header><p>Sprout Grove</p><h2 id="garden-title">Pip’s Greenhouse</h2>
      <button type="button" class="garden-close" aria-label="Close greenhouse">×</button></header>
      <div class="garden-ledger">
        <svg aria-hidden="true" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="14.5" fill="#975639" stroke="#f8d48a" stroke-width="2"/>
          <circle cx="16" cy="16" r="11.5" fill="#623737" stroke="#deb271"/>
          <path fill="#ffdf8c" d="M15 19Q7 19 7 12Q14 12 16 17Q17 10 25 9Q25 18 17 19V24H15Z"/>
        </svg>
        <strong></strong><span></span>
      </div>
      <p>Up to 10 SEED per run. Earn 2 per new proof and 1 per new stunt.
        Get 1 each for a ×3 combo, a minute on the run and escaping six zombies.</p>
      <div class="garden-beds"></div><p role="status"></p>
      <footer>Saving is unavailable. Your plants will last for this session.</footer>`;
    status = dialog.querySelector('[role="status"]');
    balance = dialog.querySelector('strong');
    progress = dialog.querySelector('.garden-ledger span');
    dialog.querySelector('.garden-close').onclick = hide;
    for (const plant of PLANTS) {
      const button = document.createElement('button');
      button.type = 'button';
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
    status.textContent = 'Plant a silhouette to reveal it. Your collection stays here after each run.';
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
    get earned() { return book.earned; },
    get count() { return book.count; },
    reward: book.reward, rewardActivity: book.rewardActivity, rewardCombo: book.rewardCombo,
    track: book.track, retry: book.retry,
    settle() { const credit = book.settle(); draw(); return credit; },
    payRevive: book.payRevive, has: book.has,
    update(up, available) {
      const canShop = !!(available && state.mode === 'run' && !state.paused && up.dot(GREENHOUSE.dir) >= close);
      if (ready !== canShop) { ready = canShop; nearby.hidden = !ready; }
    },
  };
}
