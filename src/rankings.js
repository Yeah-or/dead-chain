import { categories, createRecords } from './records.js';
import { formatTime } from './survival.js';

// The same engine works without a connection. Contact the shared service
// only to read the board or after the player explicitly joins.
const SERVICE = import.meta.env?.VITE_RANKINGS_API || '';
const OPT = 'dead-chain:rank-share-v1', TOKEN = 'dead-chain:runner-v1', ID = 'dead-chain:number-v1';
const display = (k, v) => !v ? '—' : k === 'combo' ? '×' + v : k === 'distance' ? v.toLocaleString('en-US') + ' m' : formatTime(v);
const runner = id => {
  const names = ['Clover', 'Ginkgo', 'Sage', 'Lotus', 'Juniper', 'Sprout', 'Willow', 'Iris', 'Moss', 'Maple', 'Dahlia', 'Fern'];
  return names[(id * 7) % names.length] + ' #' + String(id).padStart(4, '0');
};
const valid = n => Number.isSafeInteger(n) && n > 0;
const $ = id => document.getElementById(id);

export function createRankings({filmOnly, offline}) {
  const dialog = $('ranks');
  let storage;
  try { storage = window.localStorage; } catch { /* memory only */ }
  const get = k => { try { return storage?.getItem(k); } catch { return null; } };
  const put = (k,v) => { try { storage?.setItem(k,v); } catch { /* memory only */ } };
  const url = offline ? '' : SERVICE;
  let joined = !!url && get(OPT) === 'yes', secret = get(TOKEN), id = Number(get(ID));
  let journey, selected = categories[0], queue = Promise.resolve(), timer, pending, issue = false;
  const run = createRecords(storage, publish);
  if (filmOnly) return Object.assign(run, { open: false });
  const status = $('board-status'), list = $('rank-rows'), blank = $('rank-empty');
  const buttons = [];
  const isOpen = () => dialog.open === true;
  let connected = false, serial = 0;
  async function request(suffix, body) {
    const response = await fetch(url + suffix, {
      method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error('Leaderboard unavailable');
    return response.json();
  }
  function publish({ event, elapsed, score }) {
    if (!joined || !url || !globalThis.crypto?.randomUUID) return;
    if (event === 'start') {
      journey = crypto.randomUUID();
      if (!secret) { secret = crypto.randomUUID(); put(TOKEN, secret); }
      issue = false;
    }
    if (!journey) return;
    const payload = { event, elapsed, score, credential: secret, journey };
    queue = queue.then(async () => {
      if (!joined || payload.journey !== journey) return;
      const result = await request('', payload);
      if (valid(result.id)) {
        id = result.id;
        put(ID, String(id));
        issue = false;
        if (isOpen()) { describe(); refresh(); }
      }
    }).catch(() => { issue = true; if (isOpen()) describe(); });
  }

  function describe() {
    $('share-choices').hidden = !url || (!joined && (!connected || !globalThis.crypto?.randomUUID));
    $('runner-name').textContent = joined ? (valid(id) ? runner(id) : 'Ready for a fresh run') : 'Play under a game nickname';
    $('rank-note').textContent = joined
      ? (issue ? 'Sync unavailable. Personal bests stay on this device.' : 'New runs share scores automatically. Leaving stops updates and keeps past records.')
      : 'Join before a fresh run to share your nickname and scores publicly.';
    $('rank-join').textContent = joined ? 'Stop sharing' : 'Join rankings';
  }
  function show(rows, local = false) {
    const nodes = [];
    for (const [i, row] of rows.entries()) {
      const li = document.createElement('li');
      const label = document.createElement('span'), value = document.createElement('b'), number = document.createElement('i');
      const mine = !local && row.id === id;
      if (mine) li.className = 'mine';
      number.textContent = String(i+1).padStart(2, '0');
      label.textContent = local ? 'Life #' + row.id : runner(row.id) + (mine ? '   ·  You' : '');
      value.textContent = display(selected[0], row.value);
      li.append(number, label, value);
      nodes.push(li);
    }
    list.replaceChildren(...nodes);
    blank.hidden = !!rows.length;
    blank.textContent = local ? 'Complete a life to set a record on this device.' : 'No shared records yet. Set the first one.';
  }
  function badge(content, online = false) {
    status.textContent = content;
    status.classList.toggle('live', online);
  }
  async function refresh() {
    const key = selected[0];
    $('my-value').textContent = display(key, Math.max(run.personal[key] || 0, selected[3] ? 0 : run.score[key] || 0));
    if (!connected) {
      show(run.rows(key), true);
      badge('On this device');
      if (!url) return;
    }
    if (pending === key || document.hidden) return;
    pending = key;
    const version = ++serial;
    try {
      const result = await request('?board=' + key);
      if (!isOpen() || selected[0] !== key || version !== serial) return;
      if (result.board !== key || !Array.isArray(result.rows)) throw Error('Invalid board');
      connected = true;
      describe();
      show(result.rows.filter(r => valid(r.id) && valid(r.value)).slice(0, 25));
      badge('Live  ·  Top 25', true);
    } catch {
      if (!isOpen() || selected[0] !== key || version !== serial) return;
      connected = false;
      describe();
      show(run.rows(key), true);
      badge('On this device');
    } finally { if (version === serial) pending = null; }
  }
  function choose(category) {
    serial++;
    pending = null;
    selected = category;
    for (let i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(categories[i] === category));
    $('rank-rules').textContent = category[2];
    list.replaceChildren();
    $('rank-list').scrollTop = 0;
    badge('Connecting');
    blank.hidden = false;
    blank.textContent = 'Loading records…';
    refresh();
  }
  function open() {
    if (isOpen()) return;
    dialog.showModal();
    describe();
    choose(selected);
    if (url) timer = setInterval(refresh, 5000);
  }
  for (const category of categories) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = category[1];
    b.onclick = () => choose(category);
    buttons.push(b);
    $('rank-choices').appendChild(b);
  }
  for (const el of document.querySelectorAll('[data-rankings]')) el.addEventListener('click', open);
  $('rank-join').onclick = () => {
    joined = !joined;
    put(OPT, joined ? 'yes' : 'no');
    journey = null;
    issue = false;
    describe();
  };
  $('ranks-close').onclick = () => dialog.close();
  window.addEventListener('storage', e => {
    if (isOpen() && !connected && e.key === 'dead-chain:device-boards-v1') refresh();
  });
  dialog.addEventListener('close', () => { clearInterval(timer); });
  dialog.addEventListener('keydown', e => e.stopPropagation());
  run.show = open;
  Object.defineProperty(run, 'open', {get: isOpen});
  return run;
}
