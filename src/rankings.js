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

export function createRankings({filmOnly, offline, service = SERVICE}) {
  const dialog = $('ranks');
  let storage;
  try { storage = window.localStorage; } catch { /* memory only */ }
  const get = k => { try { return storage?.getItem(k); } catch { return null; } };
  const put = (k,v) => { try { storage?.setItem(k,v); } catch { /* memory only */ } };
  const url = offline ? '' : service;
  let joined = !!url && get(OPT) === 'yes', secret = get(TOKEN), id = Number(get(ID));
  let journey, selected = categories[0], queue = Promise.resolve(), timer, pending, issue = false;
  const run = createRecords(storage, publish);
  if (filmOnly) return Object.assign(run, { open: false, presentResult() {}, dismissResult() {} });
  const status = $('board-status'), list = $('rank-rows'), blank = $('rank-empty');
  const buttons = [];
  const isOpen = () => dialog.open === true;
  let connected = false, serial = 0, result = null, resultTimer, resultVersion = 0;
  const panel = $('result-board');
  panel.hidden = true;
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
      const saved = await request('', payload);
      if (valid(saved.id)) {
        id = saved.id;
        put(ID, String(id));
        issue = false;
        if (isOpen()) { describe(); refresh(); }
        else if (result && (event === 'win' || event === 'loss')) refreshResult();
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
  async function fetchBoard(key) {
    const data = await request('?board=' + key + (valid(id) ? '&id=' + id : ''));
    if (data.board !== key || !Array.isArray(data.rows)) throw Error('Invalid board');
    const rows = data.rows.filter(r => valid(r?.id) && valid(r?.value)).slice(0, 25);
    const at = rows.findIndex(r => r.id === id);
    const mine = at !== -1 ? { ...rows[at], rank: at + 1 } :
      (data.mine?.id === id && valid(data.mine?.rank) && valid(data.mine?.value) ? data.mine : null);
    return { rows, mine };
  }
  function entry(key, row, i, local) {
    const li = document.createElement('li');
    const label = document.createElement('span'), value = document.createElement('b'), number = document.createElement('i');
    const mine = row.id === (local ? run.completedLife : id);
    if (mine) li.className = 'mine';
    number.textContent = String(i + 1).padStart(2, '0');
    label.textContent = local ? (mine ? 'This run' : 'Life #' + row.id) : runner(row.id) + (mine ? '  ·  You' : '');
    value.textContent = display(key, row.value);
    li.append(number, label, value);
    return li;
  }
  function show(rows, local = false, mine = null) {
    const key = selected[0];
    list.replaceChildren(...rows.map((row, i) => entry(key, row, i, local)));
    blank.hidden = !!rows.length;
    blank.textContent = local ? 'Complete a life to set a record on this device.' : 'No shared records yet. Set the first one.';
    $('rank-position').hidden = !mine;
    $('rank-position').textContent = mine ? 'Your place  #' + mine.rank + '   ·   ' + display(key, mine.value) : '';
  }

  // This card belongs to the results screen. It never takes focus or covers
  // the film, and using the full dialog suspends its requests.
  function paintResult(rows, local, mine = null) {
    const key = result[0];
    $('result-source').textContent = local ? 'On this device' : 'Live · Global';
    $('result-source').classList.toggle('live', !local);
    const place = local ? rows.findIndex(r => r.id === run.completedLife) + 1 : mine?.rank;
    $('result-place').textContent = place ? (local ? 'This run #' : 'Your best #') + place : '';
    $('result-rows').replaceChildren(...rows.slice(0, 3).map((row, i) => entry(key, row, i, local)));
    $('result-empty').hidden = !!rows.length;
    $('result-empty').textContent = local ? 'No scores on this device yet.' : 'No shared scores yet. Join in All rankings.';
  }
  async function refreshResult() {
    if (!result || isOpen() || document.hidden) return;
    const version = ++resultVersion, key = result[0];
    if (!url) { paintResult(run.rows(key), true); return; }
    try {
      const { rows, mine } = await fetchBoard(key);
      if (version !== resultVersion) return;
      connected = true;
      paintResult(rows, false, mine);
    } catch {
      if (version !== resultVersion) return;
      connected = false;
      paintResult(run.rows(key), true);
    }
  }
  function dismissResult() {
    resultVersion++;
    result = null;
    clearInterval(resultTimer);
    panel.hidden = true;
  }
  function presentResult(won) {
    dismissResult();
    const key = won && run.score.clean ? 'clean' : won && run.score.proofs ? 'proofs' : 'survival';
    selected = result = categories.find(c => c[0] === key);
    $('result-category').textContent = result[1];
    $('result-value').textContent = display(key, run.score[key]);
    $(won ? 'win-board-slot' : 'loss-board-slot').appendChild(panel);
    paintResult(run.rows(key), true);
    panel.hidden = false;
    if (url) {
      refreshResult();
      resultTimer = setInterval(refreshResult, 5000);
    }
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
      const { rows, mine } = await fetchBoard(key);
      if (!isOpen() || selected[0] !== key || version !== serial) return;
      connected = true;
      describe();
      show(rows, false, mine);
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
    $('rank-position').hidden = true;
    list.replaceChildren();
    $('rank-list').scrollTop = 0;
    badge('Connecting');
    blank.hidden = false;
    blank.textContent = 'Loading records…';
    refresh();
  }
  function open() {
    if (isOpen()) return;
    resultVersion++;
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
    if (connected || e.key !== 'dead-chain:device-boards-v1') return;
    if (isOpen()) refresh();
    else if (result) refreshResult();
  });
  dialog.addEventListener('close', () => { clearInterval(timer); refreshResult(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) isOpen() ? refresh() : refreshResult();
  });
  dialog.addEventListener('keydown', e => e.stopPropagation());
  run.show = open;
  run.presentResult = presentResult;
  run.dismissResult = dismissResult;
  Object.defineProperty(run, 'open', {get: isOpen});
  return run;
}
