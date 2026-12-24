import { canShareOrder, cardAlt, cardFacts, cardImage, createPost, scenes } from './post-copy.js';

const $ = id => document.getElementById(id);
const names = { game: 'The game', run: 'My run', win: 'Victory', order: 'Killer order', first: 'Best · #1', podium: 'Best · Top 3' };
const medal = mine => Number.isSafeInteger(mine?.value) && mine.value > 0 && mine.value < 1e10 && (mine.rank === 1 ? 'first' : [2,3].includes(mine.rank) && 'podium');
const avatar = /^https:\/\/pbs\.twimg\.com\/profile_images\//;
const signInErrors = {
  cancelled: 'X sign-in cancelled. Your scores are unchanged.',
  token: 'X could not verify this sign-in. Start a new one.',
  limited: 'X is busy. Try again in a few minutes.',
  credits: 'X profile access is unavailable. You can keep playing.',
  profile: 'Could not read your X profile. Please try again.',
  network: 'Could not reach X. Check your connection and try again.',
  storage: 'Could not save your X profile. Please try again.',
  expired: 'X sign-in expired. Select Connect X to start again.',
};

// Only decode the requested artwork. The thumbnail's layout dimensions
// and the WebGL canvas resolution must not affect the clipboard image.
function proofPrint(image, facts) {
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  if (facts.length && ctx.fillText) {
    // Keep faces and the original logo unobscured. Only local run facts and
    // the verified public rank go on the strip. No external avatars or IDs.
    ctx.scale(canvas.width / 1200, canvas.height / 630);
    const fade = ctx.createLinearGradient(0, 445, 0, 630);
    fade.addColorStop(0, 'rgba(2,7,21,0)');
    fade.addColorStop(.56, 'rgba(2,7,21,.87)');
    fade.addColorStop(1, 'rgba(2,7,21,.99)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 445, 1200, 185);
    const width = 1140 / facts.length;
    ctx.textAlign = 'center';
    facts.forEach(([title, value], i) => {
      const x = 30 + (i + .5) * width;
      ctx.fillStyle = '#c1e3fa';
      ctx.font = '500 24px "Barlow Condensed", sans-serif';
      ctx.fillText(title.toUpperCase(), x, 545, width - 26);
      ctx.fillStyle = i ? '#ffffff' : '#aeffbf';
      ctx.font = '700 50px "Barlow Condensed", sans-serif';
      ctx.fillText(value, x, 598, width - 28);
      ctx.fillStyle = '#8abbcd73';
      if (i) ctx.fillRect(30 + i * width, 531, 2, 64);
    });
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG unavailable')), 'image/png');
  });
}

async function cardPNG(src, facts) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return proofPrint(image, facts);
}

function shareCard(prefix, onCopy) {
  const button = $(prefix + '-copy'), status = $(prefix + '-copy-status');
  const download = $(prefix + '-card'), preview = $(prefix + '-image');
  let current, version = 0, facts, key, ready, objectURL;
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
      const png = ready || cardPNG('./' + cardImage(current), facts);
      png.catch(() => {}); // A rejected write may never consume the image promise.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      if (version === ticket) status.textContent = 'Copied! Paste the image into your post on X.';
    } catch {
      if (version === ticket) status.textContent = 'Could not copy. Tap the thumbnail to download the image.';
    } finally {
      if (version === ticket) button.disabled = false;
    }
  };
  return (kind, stats = []) => {
    const next = JSON.stringify([kind, stats]);
    if (key === next) return;
    key = next;
    facts = stats;
    ready = null;
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    preview.onload = null;
    current = kind;
    version++;
    status.textContent = '';
    button.disabled = false;
    button.hidden = download.hidden = !kind;
    if (!kind) return;
    download.download = 'Dead-Chain-' + kind + '.jpg';
    preview.alt = cardAlt[kind];
    download.ariaLabel = 'Download card. ' + preview.alt;
    if (stats.length) preview.onload = () => {
      preview.onload = null;
      // The thumbnail remains a working JPEG download on browsers without
      // canvas export. Replace it only once the full PNG is available.
      const job = ready = Promise.resolve().then(() => proofPrint(preview, stats));
      job.then(blob => {
        if (ready !== job) return;
        objectURL = URL.createObjectURL(blob);
        download.download = 'Dead-Chain-' + kind + '.png';
        preview.src = download.href = objectURL;
      }).catch(() => { if (ready === job) ready = null; });
    };
    preview.src = download.href = './' + cardImage(kind);
  };
}

// Composer links never post on behalf of the player. X can load the artwork
// from the shared page even if the player has never linked an account.
export function createSocial() {
  const picker = $('post-kind'), post = $('post-x');
  const links = [...document.querySelectorAll('[data-x-profile]')];
  let result, place, chosen, choices, shot = 0;
  const pictures = [null, ...Object.keys(scenes)];
  // Keep the copied template selected if the live leaderboard just caught up.
  const showResultCard = shareCard('post', () => { chosen = picker.value; });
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
    const scene = pictures[shot], data = { ...result, ...place, scene };
    const draft = createPost(kind, data);
    post.href = draft.intent;
    post.title = draft.text;
    $('post-text').textContent = draft.text;
    $('post-scene').textContent = (scene ? scenes[scene] : names[kind]) + '  ·  ' + (shot + 1) + '/' + pictures.length;
    showResultCard(scene || kind, cardFacts(kind, data));
  }
  function browse(delta) {
    chosen = picker.value;
    shot = (shot + delta + pictures.length) % pictures.length;
    draw();
  }
  $('post-prev').onclick = () => browse(-1);
  $('post-next').onclick = () => browse(1);
  picker.onchange = () => { chosen = picker.value; shot = 0; draw(); };
  function board(key, mine) {
    const link = $('rank-post'), kind = medal(mine) || 'game';
    const draft = createPost(kind, { ...mine, board: key });
    showRankCard(kind, cardFacts(kind, { ...mine, board: key }));
    link.href = draft.intent;
    link.title = draft.text;
    link.textContent = kind === 'game' ? 'Share Dead Chain on X' : 'Share my #' + mine.rank + ' on X';
    link.hidden = false;
  }

  const title = $('x-title');
  // While the leaderboard is loading, keep Play and the optional account control in place.
  let api, profile = null, enabled, sharing = false, busy = false, loaded = false, pending;
  function note(text = '', href) {
    for (const item of document.querySelectorAll('[data-x-note]')) {
      item.hidden = !text;
      item.textContent = text;
      if (href) {
        const link = document.createElement('a');
        link.href = href;
        link.rel = 'noopener noreferrer';
        link.target = '_blank';
        link.textContent = 'Open X in a new tab';
        // The title screen also uses Enter to start a run.
        link.onkeydown = event => event.stopPropagation();
        item.append(link);
      }
    }
  }
  function render() {
    for (const el of links) {
      el.hidden = el === title ? !api : !profile && (!enabled || !sharing);
      el.disabled = busy || enabled === undefined;
      el.textContent = profile ? '@' + profile.username : pending ? 'Retry X' : 'Connect X';
      if (el === title) {
        el.dataset.hint = busy || enabled === undefined ? 'Please wait…' : profile ? 'Linked' :
          pending ? 'Awaiting X' : !sharing ? 'Private runs' : enabled ? 'For rankings' : enabled === false ? 'Unavailable' : 'Retry';
        if (profile) el.dataset.linked = '';
        else delete el.dataset.linked;
      }
      el.title = profile ? 'Unlink X from your scores' : pending ? 'Restart X sign-in' : 'Show your X handle and photo on the leaderboard';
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
  const hasHandle = response => /^[A-Za-z0-9_]{1,15}$/.test(response.username || '');
  function applyProfile(response) {
    profile = hasHandle(response) ? response : null;
    loaded = true;
    api.updated(response);
  }
  // Opening X can sever window.opener and make popup.closed true immediately.
  // Use the runner's server-side profile as the source of truth in every case.
  function watchSignIn(popup, fallback, until) {
    let timer, checking = false, checkAgain = false, tries = 0;
    const expiry = setTimeout(expire, Math.max(0, until - Date.now()));
    const attempt = pending = { stop, check };
    function stop() {
      pending = null;
      clearTimeout(timer);
      clearTimeout(expiry);
      window.removeEventListener('message', receive);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    }
    function expire() {
      stop();
      note(signInErrors.expired);
      render();
    }
    function receive(e) {
      if (popup && e.source === popup && e.origin === new URL(api.url).origin && e.data?.type === 'dead-chain-x') check();
    }
    function schedule() {
      // Visits back to the game also wake the check after these bounded retries.
      if (tries < 8) timer = setTimeout(check, Math.min(2000 * 2 ** tries++, 30000));
    }
    async function check() {
      if (pending !== attempt) return;
      if (Date.now() >= until) return expire();
      if (document.hidden || (document.body?.classList.contains('running') && !result && !$('ranks').open)) return;
      if (checking) { checkAgain = true; return; }
      clearTimeout(timer);
      checking = true;
      let response;
      try { response = await call('profile'); }
      catch { /* A transient outage must not invalidate the authorization. */ }
      checking = false;
      if (pending !== attempt) return;
      if (response && hasHandle(response)) {
        stop();
        applyProfile(response);
        note('X linked to your public scores.');
        render();
      } else if (response && Object.hasOwn(signInErrors, response.link)) {
        stop();
        note(signInErrors[response.link]);
        render();
      } else if (checkAgain) {
        checkAgain = false;
        check();
      } else schedule();
    }
    window.addEventListener('message', receive);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    note(fallback ? 'Popup blocked. ' : 'Finish connecting in X.', fallback);
    schedule();
  }
  async function lookup(path, userAction) {
    busy = true;
    render();
    try {
      const response = await call(path);
      applyProfile(response);
      if (!profile && sharing && response.link === 'pending') watchSignIn(null, null, Date.now() + 600000);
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
    const retry = pending ? 'Restart X sign-in? Your previous link will expire. ' : '';
    if (!window.confirm(retry + 'Show your X handle and avatar on your existing and future public scores? You can unlink later. Dead Chain cannot post for you.')) return;
    if (!api.canPersist()) return note('Allow browser storage to keep your X profile linked.');
    pending?.stop();
    const until = Date.now() + 600000;
    let popup;
    try { popup = window.open('about:blank', '_blank', 'popup,width=560,height=720'); }
    catch { /* Some webviews forbid popups. Offer a normal link below. */ }
    busy = true;
    render();
    note('Opening X…');
    try {
      const target = new URL((await call('start')).url);
      if (!sharing || !enabled || target.origin !== 'https://x.com' || target.username || target.password ||
          target.pathname !== '/i/oauth2/authorize') throw Error();
      let fallback = target.href;
      try {
        if (popup && !popup.closed) {
          popup.location.replace(target.href);
          fallback = null;
        }
      } catch { /* The user can still continue from the menu or result panel. */ }
      watchSignIn(popup, fallback, until);
    } catch {
      popup?.close();
      if (sharing) note('Could not start X sign-in. Try again later.');
    } finally {
      busy = false;
      render();
    }
  }
  return {
    bind(service) { api = service; for (const link of links) link.onclick = connect; render(); },
    get profile() { return profile; },
    sharing(value) {
      if (sharing === value) return;
      sharing = value;
      if (!sharing) pending?.stop();
      note();
      render();
    },
    features(on) {
      if (on === false) pending?.stop();
      if (enabled !== on) { enabled = on; if (!busy) note(); render(); }
      if (enabled && !pending && !loaded && !busy && api.hasCredential()) lookup('profile', false);
    },
    presentResult(won, score, details) { result = { ...details, won, score }; draw(); pending?.check(); },
    dismissResult() {
      result = place = chosen = choices = null;
      shot = 0;
      $('post-review').open = false;
      showResultCard(null);
      if (!pending) note();
    },
    place(board, mine) { place = mine && { board, rank: mine.rank, value: mine.value }; draw(); },
    board,
  };
}
