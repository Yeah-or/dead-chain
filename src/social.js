import { canShareOrder, cardAlt, cardImage, createPost } from './post-copy.js';

const $ = id => document.getElementById(id);
const names = { game: 'The game', run: 'My run', win: 'Victory', order: 'Killer order', first: 'Best · #1', podium: 'Best · Top 3' };
const medal = mine => Number.isSafeInteger(mine?.value) && mine.value > 0 && mine.value < 1e10 && (mine.rank === 1 ? 'first' : [2,3].includes(mine.rank) && 'podium');
const avatar = /^https:\/\/pbs\.twimg\.com\/profile_images\//;

// Only decode the requested artwork. The thumbnail's layout dimensions
// and the WebGL canvas resolution must not affect the clipboard image.
async function cardPNG(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG unavailable')), 'image/png');
  });
}

function shareCard(prefix, onCopy) {
  const button = $(prefix + '-copy'), status = $(prefix + '-copy-status');
  const download = $(prefix + '-card'), preview = $(prefix + '-image');
  let current, version = 0;
  button.onclick = async () => {
    if (!current || button.disabled) return;
    onCopy?.(current);
    const ticket = ++version;
    button.disabled = true;
    status.textContent = 'Copying…';
    try {
      if (!navigator.clipboard?.write || !globalThis.ClipboardItem) throw Error('Clipboard unavailable');
      // Start writing in the click handler while browser activation is live.
      // Safari accepts a promise for the PNG even if the JPEG is still loading.
      const png = cardPNG('./' + cardImage(current));
      png.catch(() => {}); // A rejected write may never consume the image promise.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      if (version === ticket) status.textContent = 'Copied! Paste the image into your post on X.';
    } catch {
      if (version === ticket) status.textContent = 'Could not copy. Tap the thumbnail to download the image.';
    } finally {
      if (version === ticket) button.disabled = false;
    }
  };
  return kind => {
    if (kind === current) return;
    current = kind;
    version++;
    status.textContent = '';
    button.disabled = false;
    button.hidden = download.hidden = !kind;
    if (!kind) return;
    download.download = 'Dead-Chain-' + kind + '.jpg';
    preview.alt = cardAlt[kind];
    download.ariaLabel = 'Download card. ' + preview.alt;
    preview.src = download.href = './' + cardImage(kind);
  };
}

// Composer links never post on behalf of the player. X can load the artwork
// from the shared page even if the player has never linked an account.
export function createSocial() {
  const picker = $('post-kind'), post = $('post-x');
  const links = [...document.querySelectorAll('[data-x-profile]')];
  let result, place, chosen, choices;
  // Keep the copied template selected if the live leaderboard just caught up.
  const showResultCard = shareCard('post', kind => { chosen = kind; });
  const showRankCard = shareCard('rank');
  function draw() {
    if (!result) return;
    const { won, order, score } = result;
    const options = [won && 'win', !won && canShareOrder(order) && 'order', medal(place),
      (score.survival || score.distance) && 'run', 'game'].filter(Boolean);
    if (options.join() !== choices) {
      choices = options.join();
      picker.replaceChildren(...options.map(key => {
        const el = document.createElement('option');
        el.value = key;
        el.textContent = names[key];
        return el;
      }));
    }
    if (!options.includes(chosen)) chosen = null;
    const kind = chosen || options[0];
    picker.value = kind;
    const draft = createPost(kind, { ...result, ...place });
    post.href = draft.intent;
    post.title = draft.text;
    showResultCard(kind);
  }
  picker.onchange = () => { chosen = picker.value; draw(); };
  function board(key, mine) {
    const link = $('rank-post'), kind = medal(mine) || 'game';
    const draft = createPost(kind, { ...mine, board: key });
    showRankCard(kind);
    link.href = draft.intent;
    link.title = draft.text;
    link.textContent = kind === 'game' ? 'Share Dead Chain on X' : 'Share my #' + mine.rank + ' on X';
    link.hidden = false;
  }

  const title = $('x-title');
  // While the leaderboard is loading, keep Play and the optional account control in place.
  let api, profile = null, enabled, sharing = false, busy = false, loaded = false;
  function note(text = '') {
    for (const item of document.querySelectorAll('[data-x-note]')) {
      item.hidden = !text;
      item.textContent = text;
    }
  }
  function render() {
    for (const el of links) {
      el.hidden = el === title ? !api : !profile && (!enabled || !sharing);
      el.disabled = busy || enabled === undefined;
      el.textContent = profile ? '@' + profile.username : 'Connect X';
      if (el === title) {
        el.dataset.hint = busy || enabled === undefined ? 'Please wait…' : profile ? 'Linked' :
          !sharing ? 'Private runs' : enabled ? 'For rankings' : enabled === false ? 'Unavailable' : 'Retry';
        if (profile) el.dataset.linked = '';
        else delete el.dataset.linked;
      }
      el.title = profile ? 'Unlink X from your scores' : 'Show your X handle and photo on the leaderboard';
      if (profile && avatar.test(profile.avatar)) {
        const img = document.createElement('img');
        img.alt = ''; img.width = img.height = 21; img.referrerPolicy = 'no-referrer';
        img.onerror = () => { img.hidden = true; };
        img.src = profile.avatar;
        el.prepend(img);
      }
    }
  }
  const call = path => api.request('/x/' + path, { credential: api.credential() });
  async function lookup(path, userAction) {
    busy = true;
    render();
    try {
      const response = await call(path);
      profile = /^[A-Za-z0-9_]{1,15}$/.test(response.username || '') ? response : null;
      loaded = true;
      api.updated(response);
      if (userAction) note(profile ? 'X linked to your public scores.' :
        path === 'unlink' ? 'X removed. Your scores are unchanged.' : 'X was not linked.');
    } catch {
      loaded = false;
      note('Could not check your X profile. Try again later.');
    } finally {
      busy = false;
      render();
    }
  }
  async function connect() {
    if (!api || busy || enabled === undefined) return;
    if (profile) {
      if (window.confirm('Remove @' + profile.username + ' and your photo from all leaderboard entries on this runner?')) await lookup('unlink', true);
      return;
    }
    if (!sharing) return note('Choose Share scores in Rankings to connect X.');
    if (!enabled) {
      // A later retry can discover a newly configured service. Keep window.open
      // inside a fresh user gesture rather than trying it after a network wait.
      busy = true;
      render();
      note('Checking X sign-in…');
      await api.prepareProfile();
      busy = false;
      render();
      if (enabled && !loaded && api.hasCredential()) await lookup('profile', false);
      if (!profile) note(enabled ? 'X is ready. Select Connect X to sign in.' :
        enabled === false ? 'X sign-in is unavailable. You can play with a game nickname.' :
        'Could not reach the rankings. Try again later or play now.');
      else note();
      return;
    }
    if (!window.confirm('Show your X handle and avatar on your existing and future public scores? You can unlink later. Dead Chain cannot post for you.')) return;
    if (!api.canPersist()) return note('Allow browser storage to keep your X profile linked.');
    const popup = window.open('about:blank', '_blank', 'popup,width=560,height=720');
    if (!popup) { note('Allow pop-ups to link X.'); return; }
    busy = true;
    render();
    note('Finish connecting in X.');
    let interval, stopped = false;
    function finish() {
      if (stopped) return;
      stopped = true;
      clearInterval(interval);
      window.removeEventListener('message', receive);
      window.removeEventListener('focus', focus);
      lookup('profile', true);
    }
    function receive(e) {
      if (e.source === popup && e.origin === new URL(api.url).origin && e.data?.type === 'dead-chain-x') finish();
    }
    function focus() {
      if (popup.closed) finish();
    }
    try {
      const target = new URL((await call('start')).url);
      if (target.origin !== 'https://x.com' || target.pathname !== '/i/oauth2/authorize' || popup.closed) throw Error();
      const until = Date.now() + 600000;
      popup.location.replace(target.href);
      window.addEventListener('message', receive);
      window.addEventListener('focus', focus);
      interval = setInterval(() => {
        if (Date.now() >= until || (popup.closed && document.hasFocus())) finish();
      }, 1000);
    } catch {
      popup.close();
      busy = false;
      note('Could not start X sign-in. Try again later.');
      render();
    }
  }
  return {
    bind(service) { api = service; for (const link of links) link.onclick = connect; render(); },
    get profile() { return profile; },
    sharing(value) { if (sharing !== value) { sharing = value; note(); render(); } },
    features(on) {
      if (enabled !== on) { enabled = on; if (!busy) note(); render(); }
      if (enabled && !loaded && !busy && api.hasCredential()) lookup('profile', false);
    },
    presentResult(won, score, details) { result = { ...details, won, score }; draw(); },
    dismissResult() { result = place = chosen = choices = null; showResultCard(null); note(); },
    place(board, mine) { place = mine && { board, rank: mine.rank, value: mine.value }; draw(); },
    board,
  };
}
