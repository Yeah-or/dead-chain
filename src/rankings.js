import { categories, createRecords } from './records.js';
import { formatTime } from './survival.js';

// Shared by default under a random nickname. Always respect an existing opt-out.
const SERVICE = import.meta.env?.VITE_RANKINGS_API || '';
const OPT = 'dead-chain:rank-share-v1', TOKEN = 'dead-chain:runner-v1', ID = 'dead-chain:number-v1';
const display = (k, v) => !v ? '—' : k === 'distance' ? v.toLocaleString('en-US') + ' m' : formatTime(v);
const runner = id => {
  const names = ['Clover', 'Ginkgo', 'Sage', 'Lotus', 'Juniper', 'Sprout', 'Willow', 'Iris', 'Moss', 'Maple', 'Dahlia', 'Fern'];
  return names[(id * 7) % names.length] + ' #' + String(id).padStart(4, '0');
};
const valid = n => Number.isSafeInteger(n) && n > 0;
const $ = id => document.getElementById(id);

export function createRankings({filmOnly, offline, service = SERVICE, social}) {
  const dialog = $('ranks');
  let storage;
  try { storage = window.localStorage; } catch { /* memory only */ }
  const get = k => { try { return storage?.getItem(k); } catch { return null; } };
  const put = (k,v) => { try { storage?.setItem(k,v); } catch { /* memory only */ } };
  const url = offline || filmOnly ? '' : service;
  let joined = !!url && !!globalThis.crypto?.randomUUID && get(OPT) !== 'no';
  let secret = get(TOKEN), id = secret ? Number(get(ID)) : 0;
  function credential() {
    if (!secret) { secret = crypto.randomUUID(); put(TOKEN, secret); }
    return secret;
  }
  let journey, selected = categories[0], queue = Promise.resolve(), timer, pending, issue = false;
  let sharingVersion = 0, failures = 0;
  const run = createRecords(storage, publish);
  if (filmOnly) return Object.assign(run, { open: false, presentResult() {}, dismissResult() {} });
  const status = $('board-status'), list = $('rank-rows'), blank = $('rank-empty');
  const buttons = [];
  const isOpen = () => dialog.open === true;
  let connected = false, serial = 0, result = null, resultPending, resultVersion = 0;
  const panel = $('result-board');
  panel.hidden = true;
  async function request(suffix, body) {
    const response = await fetch(url + suffix, {
      method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body && JSON.stringify(body), signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Object.assign(Error('Leaderboard unavailable'), { status: response.status });
    return response.json();
  }
  // Only the visible board polls. Schedule from completion so a slow response
  // still reaches the screen. Spread retries across players on a busy service.
  function refreshVisible() {
    if (isOpen()) refresh();
    else if (result) refreshResult();
  }
  function pollLater() {
    clearTimeout(timer);
    if (!url || document.hidden || !(result || isOpen())) return;
    failures = connected ? 0 : Math.min(3, failures + 1);
    timer = setTimeout(refreshVisible, (4500 + Math.random() * 1000) * 2 ** failures);
  }
  function publish({ event, elapsed, score }) {
    if (!joined || !url || !globalThis.crypto?.randomUUID) return;
    if (event === 'start') {
      journey = crypto.randomUUID();
      credential();
      issue = false;
    }
    if (!journey) return;
    const payload = { event, elapsed, score, credential: secret, journey };
    const consent = sharingVersion;
    queue = queue.then(async () => {
      if (!joined || consent !== sharingVersion) return;
      let saved;
      const sent = Date.now();
      try { saved = await request('', payload); }
      catch (error) {
        // The next progress snapshot supersedes a missed one. For important
        // events allow one retry with exactly the same journey and score.
        // The server measures elapsed time from start, so never restart late.
        if (event === 'progress' || (error.status && error.status < 500) ||
            payload.journey !== journey || (event === 'start' && Date.now() - sent > 2000)) throw error;
        await new Promise(resolve => setTimeout(resolve, 350 + Math.random() * 500));
        if (!joined || payload.journey !== journey || consent !== sharingVersion) return;
        saved = await request('', payload);
      }
      if (!joined || payload.journey !== journey) return;
      if (valid(saved.id)) {
        if (id !== saved.id) { id = saved.id; put(ID, String(id)); }
        issue = false;
        if (isOpen()) { describe(); refresh(); }
      }
    }).catch(() => {
      if (!joined || payload.journey !== journey) return;
      issue = true;
      if (isOpen()) describe();
    });
  }

  function describe() {
    const name = social?.profile?.username ? '@' + social.profile.username : valid(id) ? runner(id) : 'Random nickname';
    $('rank-disclosure').hidden = !url;
    $('rank-disclosure').textContent = joined ? (social?.profile?.username ? 'Public scores as ' + name : 'Scores shared under a game nickname') : 'Private runs · scores stay on this device';
    social?.sharing(joined);
    $('share-choices').hidden = !url || !globalThis.crypto?.randomUUID;
    $('runner-name').textContent = joined ? name : 'Only on this device';
    $('rank-note').textContent = joined
      ? (issue ? 'Sync unavailable. Personal bests stay on this device.' : 'Public scores are automatic. Turning them off keeps past records.')
      : 'Enable public results before a new run. No X account required.';
    $('rank-join').textContent = joined ? 'Stop sharing' : 'Share scores';
  }
  async function fetchBoard(key) {
    const data = await request('?board=' + key + (valid(id) ? '&id=' + id : ''));
    if (data.board !== key || !Array.isArray(data.rows)) throw Error('Invalid board');
    social?.features(data.xEnabled === true);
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
    const linked = !local && /^[A-Za-z0-9_]{1,15}$/.test(row.username || '');
    label.textContent = local ? (mine ? 'This run' : 'Life #' + row.id) :
      (linked ? '@' + row.username : runner(row.id)) + (mine ? '  ·  You' : '');
    value.textContent = display(key, row.value);
    li.append(number);
    if (linked && /^https:\/\/pbs\.twimg\.com\/profile_images\//.test(row.avatar || '')) {
      const photo = document.createElement('img');
      photo.alt = ''; photo.width = photo.height = 24; photo.referrerPolicy = 'no-referrer';
      photo.loading = 'lazy'; photo.onerror = () => { photo.hidden = true; };
      photo.src = row.avatar;
      li.append(photo);
    }
    li.append(label, value);
    return li;
  }
  function show(rows, local = false, mine = null) {
    const key = selected[0];
    list.replaceChildren(...rows.map((row, i) => entry(key, row, i, local)));
    blank.hidden = !!rows.length;
    blank.textContent = local ? 'Complete a life to set a record on this device.' : 'No shared records yet. Set the first one.';
    social?.board(key, local ? null : mine);
    $('rank-position').hidden = !mine;
    $('rank-position').textContent = mine ? 'Your place  #' + mine.rank + '   ·   ' + display(key, mine.value) : '';
  }

  // This card belongs to the results screen. It never takes focus or covers
  // the film, and using the full dialog suspends its requests.
  function paintResult(rows, local, mine = null) {
    const key = result[0];
    social?.place(key, local ? null : mine);
    $('result-source').textContent = local ? 'On this device' : 'Live · Global';
    $('result-source').classList.toggle('live', !local);
    const place = local ? rows.findIndex(r => r.id === run.completedLife) + 1 : mine?.rank;
    $('result-place').textContent = place ? (local ? 'This run #' : 'Your best #') + place : '';
    $('result-rows').replaceChildren(...rows.slice(0, 3).map((row, i) => entry(key, row, i, local)));
    $('result-empty').hidden = !!rows.length;
    $('result-empty').textContent = local ? 'No scores on this device yet.' : 'No shared scores yet. Set the first one.';
  }
  async function refreshResult() {
    if (!result || isOpen() || document.hidden || resultPending === resultVersion) return;
    clearTimeout(timer);
    const version = ++resultVersion, key = result[0];
    if (!url) { paintResult(run.rows(key), true); return; }
    resultPending = version;
    try {
      // The device podium is already visible. Read the global board once,
      // after the queued final write, including the first runner's new ID.
      if (joined) await queue;
      if (version !== resultVersion || isOpen() || document.hidden) return;
      const { rows, mine } = await fetchBoard(key);
      if (version !== resultVersion) return;
      connected = true;
      paintResult(rows, false, mine);
    } catch {
      if (version !== resultVersion) return;
      connected = false;
      paintResult(run.rows(key), true);
    } finally {
      if (version === resultVersion) { resultPending = null; pollLater(); }
    }
  }
  function dismissResult() {
    resultVersion++;
    result = null;
    if (!isOpen()) clearTimeout(timer);
    social?.dismissResult();
    panel.hidden = true;
  }
  function presentResult(won, details = {}) {
    dismissResult();
    const key = won && run.score.clean ? 'clean' : won && run.score.proofs ? 'proofs' : 'survival';
    selected = result = categories.find(c => c[0] === key);
    social?.presentResult(won, run.score, details);
    $('result-category').textContent = result[1];
    $('result-value').textContent = display(key, run.score[key]);
    $(won ? 'win-board-slot' : 'loss-board-slot').appendChild(panel);
    paintResult(run.rows(key), true);
    panel.hidden = false;
    if (url) refreshResult();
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
    clearTimeout(timer);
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
    } finally {
      if (version === serial) { pending = null; pollLater(); }
    }
  }
  function choose(category) {
    serial++;
    pending = null;
    selected = category;
    for (let i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-pressed', String(categories[i] === category));
    $('rank-rules').textContent = category[2];
    $('rank-position').hidden = true;
    social?.board(category[0], null);
    list.replaceChildren();
    $('rank-list').scrollTop = 0;
    badge('Connecting');
    blank.hidden = false;
    blank.textContent = 'Loading records…';
    refresh();
  }
  function open() {
    if (isOpen()) return;
    clearTimeout(timer);
    resultVersion++;
    dialog.showModal();
    describe();
    choose(selected);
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
    sharingVersion++;
    joined = !joined;
    put(OPT, joined ? 'yes' : 'no');
    journey = null;
    issue = false;
    describe();
  };
  $('ranks-close').onclick = () => dialog.close();
  window.addEventListener('storage', e => {
    if (e.key === OPT && url && globalThis.crypto?.randomUUID) {
      sharingVersion++;
      joined = e.newValue !== 'no';
      journey = null;
      describe();
      return;
    }
    if (connected || e.key !== 'dead-chain:device-boards-v1') return;
    if (isOpen()) refresh();
    else if (result) refreshResult();
  });
  dialog.addEventListener('close', () => { clearTimeout(timer); serial++; pending = null; refreshResult(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
    else refreshVisible();
  });
  dialog.addEventListener('keydown', e => e.stopPropagation());
  if (social && url) {
    run.prepareProfile = async () => {
      let available;
      try { available = (await request('?board=survival')).xEnabled === true; }
      catch { available = null; }
      social.features(available);
    };
    social.bind({
      url, request, credential, hasCredential: () => !!secret, prepareProfile: run.prepareProfile,
      canPersist() { const token = credential(); return get(TOKEN) === token; },
      updated(profile) {
        if (valid(profile?.id)) { id = profile.id; put(ID, String(id)); }
        describe();
        if (isOpen()) { pending = null; refresh(); }
        else { resultVersion++; refreshResult(); }
      }
    });
  }
  describe();
  run.show = open;
  run.presentResult = presentResult;
  run.dismissResult = dismissResult;
  Object.defineProperty(run, 'open', {get: isOpen});
  return run;
}
